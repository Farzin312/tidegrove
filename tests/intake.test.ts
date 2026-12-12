import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/v1/intake/route";
import { getGardenService, type GardenService } from "@/domain/garden-service";
import { getDb, resetDbForTests } from "@/storage/db";

let garden: GardenService;
let token: string;

beforeAll(async () => {
  vi.stubEnv("TIDEGROVE_FORCE_SQLITE", "1");
  vi.stubEnv("IDEA_BRANCH_DB_PATH", ":memory:");
  await resetDbForTests();
  garden = await getGardenService();
  token = (await garden.createClientConnection({
    name: "Ferry notes", clientKind: "voice_shortcut", scopes: ["capture_only"],
  })).plainTokenOnce;
});
afterAll(async () => {
  await resetDbForTests();
  vi.unstubAllEnvs();
});

const send = (text: string, header?: string, key?: string) => POST(new Request("https://garden.test/api/v1/intake", {
  method: "POST",
  headers: { authorization: "Bearer " + token, ...(header ? { "Idempotency-Key": header } : {}) },
  body: JSON.stringify({ kind: "idea", text, autoSplit: true, idempotencyKey: key }),
}));

describe("Visitor Pass captures", () => {
  it("accepts the header used by existing shortcuts and the JSON key as one receipt", async () => {
    const text = "Count empty seats.\n\nDraw the ferry timetable.";
    const a = await (await send(text, "dock-001")).json();
    expect(a.ideas).toHaveLength(2);
    expect(a.deduplicated).toBe(false);
    for (const replay of [await send(text, "dock-001"), await send(text, undefined, "dock-001")]) {
      expect(await replay.json()).toEqual({ ...a, deduplicated: true });
    }
    expect((await send("A different thought", "dock-001")).status).toBe(409);
    expect((await send(text, "dock-001", "dock-002")).status).toBe(400);
  });

  it("commits a simultaneous split capture and its wallet reward only once", async () => {
    const text = "Look for the bellflower.\n\nRemember the toll.";
    const before = await garden.getWallet();
    const receipts = await Promise.all(Array.from({ length: 4 }, async () =>
      (await send(text, undefined, "two-seeds")).json()));
    expect(receipts.filter(r => !r.deduplicated)).toHaveLength(1);
    expect(new Set(receipts.map(r => r.batchId))).toHaveLength(1);
    expect((await garden.getWallet()).sunbeams).toBe(before.sunbeams + 10);
  });

  it("checks the current privacy of every seed before replaying a prior capture", async () => {
    const text = "Map the eastern bank.\n\nVisit the boatbuilder.";
    const batch = await (await send(text, undefined, "boatyard")).json();
    const item = batch.ideas[1];
    await garden.updateIdea(item.id, {
      expectedRevision: item.revision, title: "For my eyes only", privacy: { clientReadable: false },
    });
    expect((await send(text, undefined, "boatyard")).status).toBe(404);
    const sameNote = await send("Visit the boatbuilder.", undefined, "boatyard-retry");
    expect(sameNote.status).toBe(404);
    expect(await sameNote.text()).not.toContain("For my eyes only");
  });

  it("never returns a human revision to a capture-only client on content deduplication", async () => {
    const text = "A sketch at high tide.";
    const item = (await (await send(text)).json()).ideas[0];
    await garden.updateIdea(item.id, { expectedRevision: item.revision, title: "A later human edit" });
    const result = await send(text);
    expect(result.status).toBe(409);
    expect(await result.text()).not.toContain("A later human edit");
  });

  it("rolls back the batch, search index and reward if the receipt cannot be stored", async () => {
    const db = await getDb();
    const before = await garden.getWallet();
    const text = "Opalwind lantern.\n\nOpalwind harbour.";
    await db.execBatch(`CREATE TEMP TRIGGER fail_receipt BEFORE INSERT ON idempotency_keys
      BEGIN SELECT RAISE(ABORT, 'receipt unavailable'); END;`);
    try {
      await expect(garden.captureIdeas({
        rawText: text, autoSplit: true, idempotencyKey: "receipt-failure",
      })).rejects.toThrow("receipt unavailable");
    } finally {
      await db.execBatch("DROP TRIGGER fail_receipt");
    }
    expect(await garden.getWallet()).toEqual(before);
    expect((await garden.searchIdeas({ query: "Opalwind" })).ideas).toHaveLength(0);
    const retry = await garden.captureIdeas({ rawText: text, autoSplit: true, idempotencyKey: "receipt-failure" });
    expect(retry.ideas).toHaveLength(2);
    expect(retry.deduplicated).toBe(false);
    expect((await garden.getWallet()).sunbeams).toBe(before.sunbeams + 10);
  });

  it("rolls back the question, growth and wallet if the watering history cannot be saved", async () => {
    const db = await getDb();
    const { ideas: [seed] } = await garden.captureIdeas({ rawText: "Time the mill on the ebb" });
    const before = await garden.getWallet();
    const question = { openQuestion: "How fast does it turn?" };
    await db.execBatch(`CREATE TEMP TRIGGER fail_watering BEFORE INSERT ON life_events
      WHEN NEW.event_type = 'idea_watered' BEGIN SELECT RAISE(ABORT, 'history unavailable'); END;`);
    try {
      await expect(garden.waterIdea(seed.id, question)).rejects.toThrow("history unavailable");
    } finally {
      await db.execBatch("DROP TRIGGER fail_watering");
    }
    expect((await garden.getIdeaDetail(seed.id)).idea).toMatchObject({
      revision: seed.revision, openQuestions: [], growthStage: seed.growthStage, revisitCount: 0,
    });
    expect(await garden.getWallet()).toEqual(before);
    const results = await Promise.all([garden.waterIdea(seed.id, question), garden.waterIdea(seed.id, question)]);
    expect(results.filter(item => item.reward.dewdrops > 0)).toHaveLength(1);
    const { idea } = await garden.getIdeaDetail(seed.id);
    expect(idea.openQuestions).toEqual([question.openQuestion]);
    expect(idea.revisitCount).toBe(1);
  });

  it.each(["root", "branch"])("checks privacy on the %s before returning a cached branch", async side => {
    const connection = await garden.createClientConnection({
      name: "Study assistant", clientKind: "custom_mcp", scopes: ["read", "cultivate"],
    });
    const assistant = await garden.authenticateBearerToken(connection.plainTokenOnce);
    const { ideas: [root] } = await garden.captureIdeas({ rawText: "Picture the lens " + side });
    const plan = { parentIdeaId: root.id, title: "A light", verbatimText: "Try a prism", idempotencyKey: "optics-" + side };
    const [left, right] = await Promise.all([garden.createBranch(plan, assistant), garden.createBranch(plan, assistant)]);
    expect(left.branch.id).toBe(right.branch.id);
    const hidden = side === "root" ? root.id : left.branch.id;
    const current = await garden.getIdeaDetail(hidden);
    await garden.updateIdea(hidden, { expectedRevision: current.idea.revision, privacy: { clientReadable: false } });
    await expect(garden.createBranch(plan, assistant)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
