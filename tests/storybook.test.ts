import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { viewerTag } from "@/app/api/http";
import { POST } from "@/app/api/starfall/books/route";
import { VIEWER_HEADER } from "@/contracts/garden-session";
import { CHAPTERS } from "@/contracts/starfall";
import type { Book, BookAction, BookRecord, Shelf } from "@/contracts/storybook";
import { registerAccount, SESSION_COOKIE_NAME } from "@/domain/auth-service";
import { atlasLessons } from "@/domain/atlas-library";
import { getGardenServiceForUser, HUMAN_ACTOR } from "@/domain/garden-service";
import { STORYBOOK_SHELF_LIMIT } from "@/domain/storybook";
import { getDb, resetDbForTests } from "@/storage/db";

const scene = {
  guide: "pip", place: "greenhouse", topic: CHAPTERS[0].id,
  story: "Three flowers bloom by the ferry.", lesson: "A pair has two members.",
  question: "How many flowers are in a pair?", choices: ["One", "Two", "Three"], correct: 1,
  hint: "Count both flowers.", explanation: "Pairs always contain two things.",
} satisfies Book["scenes"][number];
const book: Book = {
  version: 1, title: "Counting at the ferry", goal: "Practice counting.",
  scenes: [scene, { ...scene, topic: `atlas:${atlasLessons[0].id}`, correct: 2 }],
  ending: "Pip brings the flowers home.",
};

const origin = "https://storybook.test";
type Player = Awaited<ReturnType<typeof registerAccount>>;
let author: Player;
let reader: Player;
let other: Player;

function post(player: Player | null, data: unknown, extra?: Record<string, string>) {
  return postRaw(player, JSON.stringify(data), extra);
}

function postRaw(player: Player | null, body: string, extra?: Record<string, string>) {
  return POST(new Request(`${origin}/api/starfall/books`, {
    method: "POST",
    headers: {
      "x-idea-branch-ui": "1",
      "content-type": "application/json",
      host: "storybook.test",
      origin,
      ...(player ? { cookie: `${SESSION_COOKIE_NAME}=${player.sessionToken}` } : {}),
      ...extra,
    },
    body,
  }));
}

async function shelf(player: Player, action: BookAction = { action: "list" }): Promise<BookRecord[]> {
  const response = await post(player, action);
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const data = await response.json() as Shelf;
  expect(Object.keys(data)).toEqual(["books"]);
  return data.books;
}

function target({ id, revision }: BookRecord) {
  return { id, revision };
}

beforeAll(async () => {
  vi.stubEnv("TIDEGROVE_FORCE_SQLITE", "1");
  vi.stubEnv("IDEA_BRANCH_DB_PATH", ":memory:");
  vi.stubEnv("TIDEGROVE_AUTH_MODE", "required");
  vi.stubEnv("TIDEGROVE_BETA_KEY", undefined);
  await resetDbForTests();
  [author, reader, other] = await Promise.all(["Author", "Reader", "Other"].map(displayName => registerAccount({
    email: `${displayName.toLowerCase()}@books.test`, displayName, password: "only-a-storybook-fixture",
  })));
});

beforeEach(async () => {
  await (await getDb()).execute("DELETE FROM storybook_books");
});

afterAll(async () => {
  await resetDbForTests();
  vi.unstubAllEnvs();
});

describe("Private storybook shelf", () => {
  it("keeps classroom stories off the shared local garden", async () => {
    vi.stubEnv("TIDEGROVE_AUTH_MODE", "local_open");
    try {
      for (const action of [{ action: "list" }, { action: "save", book }, { action: "join", code: "x".repeat(32) }]) {
        expect((await post(null, action)).status).toBe(401);
      }
      expect(await shelf(author)).toEqual([]);
    } finally {
      vi.stubEnv("TIDEGROVE_AUTH_MODE", "required");
    }
  });

  it("requires same-origin human access and guards stale login tabs", async () => {
    const list = { action: "list" };
    expect((await post(null, list)).status).toBe(401);
    for (const headers of [
      { authorization: "Bearer visitor" },
      { "sec-fetch-site": "cross-site" },
      { origin: "https://foreign.test" },
      { "x-idea-branch-ui": "" },
    ] as Record<string, string>[]) {
      const response = await post(author, list, headers);
      expect(response.status).toBe(403);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
    }
    const stale = { [VIEWER_HEADER]: viewerTag(author.sessionToken, true) };
    expect((await post(reader, list, stale)).status).toBe(412);
    const service = await getGardenServiceForUser(author.user.id);
    await expect(service.books({ ...HUMAN_ACTOR, type: "external_client" }, list)).rejects.toMatchObject({ statusCode: 403 });
    expect(await shelf(author)).toEqual([]);
  });

  it("validates strict action, authored content, known topics and bounded JSON", async () => {
    const invalid = [
      { action: "list", ownerId: reader.user.id },
      { action: "edit", book },
      { action: "save", book, revision: 1 },
      { action: "save", book: { ...book, author: author.user.id } },
      { action: "save", book: { ...book, version: 2 } },
      { action: "save", book: { ...book, title: "See https://example.test" } },
      { action: "save", book: { ...book, scenes: [scene] } },
      { action: "save", book: { ...book, scenes: [{ ...scene, choices: ["One", "ONE", "Two"] }, scene] } },
      { action: "save", book: { ...book, scenes: [{ ...scene, correct: 3 }, scene] } },
      { action: "save", book: { ...book, scenes: [{ ...scene, topic: "not-a-chapter" }, scene] } },
      { action: "save", book: { ...book, scenes: [{ ...scene, topic: "atlas:removed-lesson" }, scene] } },
      { action: "save", book: { ...book, scenes: [{ ...scene, topic: atlasLessons[0].id }, scene] } },
      { action: "answer", id: randomUUID(), revision: 1, choice: "1" },
      { action: "remove", id: randomUUID(), revision: 0 },
      { action: "preview", code: "short" },
      { action: "preview", code: "a".repeat(31) + "\n" },
    ];
    for (const action of invalid) expect((await post(author, action)).status).toBe(400);
    expect((await postRaw(author, '{"action":')).status).toBe(400);
    expect((await postRaw(author, " ".repeat(65_536) + '{"action":"list"}', { "content-length": "17" })).status).toBe(413);
    expect((await post(author, { action: "list" }, { "content-length": "65537" })).status).toBe(413);
    const valid = { ...book, scenes: [{ ...scene, topic: "" }, ...book.scenes] };
    const [saved] = await shelf(author, { action: "save", book: valid });
    expect(saved).toMatchObject({ book: valid, step: 0, finishes: 0, revision: 1, imported: false });
    expect(await shelf(author)).toHaveLength(1);
  });

  it("checks revisions and advances each correct chapter once, independently of campaign data", async () => {
    const db = await getDb();
    const tables = ["starfall_profiles", "spoken_practice", "study_desk", "expedition_profiles", "garden_wallet", "operations"];
    const campaign = () => Promise.all(tables.map(table => db.query(`SELECT * FROM ${table} WHERE user_id = ?`, [author.user.id])));
    const before = await campaign();
    const [saved] = await shelf(author, { action: "save", book });
    const miss = { action: "answer", ...target(saved), choice: 0 } as const;
    expect(await shelf(author, miss)).toEqual([saved]);

    const actions = await Promise.all([1, 1].map(choice => post(author, { action: "answer", ...target(saved), choice })));
    expect(actions.map(response => response.status).sort()).toEqual([200, 409]);
    const [started] = await shelf(author);
    expect(started).toEqual({ ...saved, step: 1, revision: 2 });
    for (const action of ["answer", "share", "revoke", "remove", "restart"]) {
      const payload = { action, ...target(saved), ...(action === "answer" ? { choice: 2 } : {}) };
      const stale = await post(author, payload);
      expect(stale.status).toBe(409);
      expect(await stale.json()).toMatchObject({ error: "STALE_REVISION" });
    }
    const [finished] = await shelf(author, { action: "answer", ...target(started), choice: 2 });
    expect(finished).toEqual({ ...saved, step: 2, revision: 3, finishes: 1 });
    expect(await shelf(author, { action: "answer", ...target(finished), choice: 2 })).toEqual([finished]);
    const [restarted] = await shelf(author, { action: "restart", ...target(finished) });
    expect(restarted).toEqual({ ...saved, revision: 4, finishes: 1 });
    const [again] = await shelf(author, { action: "answer", ...target(restarted), choice: 1 });
    const [finishedAgain] = await shelf(author, { action: "answer", ...target(again), choice: 2 });
    expect(finishedAgain).toMatchObject({ step: 2, finishes: 2, book });
    expect(await campaign()).toEqual(before);
    expect(await shelf(author, { action: "remove", ...target(finishedAgain) })).toEqual([]);
  });

  it("previews content alone and keeps concurrent joins, progress and revocation private", async () => {
    const [first] = await shelf(author, { action: "save", book });
    const [newest] = await shelf(author, { action: "save", book: { ...book, title: "A second story" } });
    expect((await shelf(author)).map(item => item.id)).toEqual([newest.id, first.id]);
    const books = await shelf(author, { action: "answer", ...target(first), choice: 1 });
    const started = books[1];
    const earliest = Date.now();
    const shared = (await shelf(author, { action: "share", ...target(started) }))[1];
    const code = shared.code!;
    const lifetime = 7 * 24 * 60 * 60 * 1000;
    expect(code).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(shared.expires!).toBeGreaterThanOrEqual(earliest + lifetime);
    expect(shared.expires!).toBeLessThanOrEqual(Date.now() + lifetime);

    const badTargets = ["share", "revoke", "restart", "remove", "answer"];
    for (const action of badTargets) {
      const payload = { action, ...target(shared), ...(action === "answer" ? { choice: 1 } : {}) };
      expect((await post(reader, payload)).status).toBe(404);
    }
    expect(await shelf(reader)).toEqual([]);
    const preview = await post(reader, { action: "preview", code });
    expect(preview.status).toBe(200);
    expect(preview.headers.get("cache-control")).toBe("private, no-store");
    expect(await preview.json()).toEqual(book);
    expect(await shelf(reader)).toEqual([]);

    const [[copy], [duplicate]] = await Promise.all([
      shelf(reader, { action: "join", code }),
      shelf(reader, { action: "join", code }),
    ]);
    expect(copy.id).not.toBe(first.id);
    expect(copy).toEqual({ id: copy.id, book, imported: true, revision: 1, step: 0, finishes: 0 });
    expect(copy).toEqual(duplicate);
    expect(await shelf(reader)).toEqual([copy]);
    const [readerStarted] = await shelf(reader, { action: "answer", ...target(copy), choice: 1 });
    const [readerAuthored] = await shelf(reader, { action: "save", book });
    expect(await shelf(reader, { action: "join", code })).toEqual([readerStarted, readerAuthored]);
    expect(await shelf(author)).toEqual([newest, shared]);
    expect(await shelf(other)).toEqual([]);

    const revoked = (await shelf(author, { action: "revoke", ...target(shared) }))[1];
    expect(revoked.code).toBeUndefined();
    expect(revoked.expires).toBeUndefined();
    for (const action of ["preview", "join"]) expect((await post(other, { action, code })).status).toBe(404);
    const reshared = (await shelf(author, { action: "share", ...target(revoked) }))[1];
    const nextCode = reshared.code!;
    expect(nextCode).not.toBe(code);
    expect(await shelf(reader, { action: "join", code: nextCode })).toEqual([readerStarted, readerAuthored]);
    expect(await shelf(author, { action: "remove", ...target(reshared) })).toEqual([newest]);
    expect((await post(other, { action: "join", code: nextCode })).status).toBe(404);
    expect(await shelf(reader)).toEqual([readerStarted, readerAuthored]);
    const importedInvite = (await shelf(reader, { action: "share", ...target(readerStarted) }))[0];
    const [anotherCopy] = await shelf(other, { action: "join", code: importedInvite.code! });
    expect(anotherCopy).toMatchObject({ book, step: 0, finishes: 0, imported: true });
  });

  it("expires invites and makes a self-join an independent copy", async () => {
    const [saved] = await shelf(author, { action: "save", book });
    const [shared] = await shelf(author, { action: "share", ...target(saved) });
    const code = shared.code!;
    const [copy, original] = await shelf(author, { action: "join", code });
    expect(copy.id).not.toBe(saved.id);
    expect(copy.imported).toBe(true);
    expect(original).toEqual(shared);
    expect(await shelf(author, { action: "join", code })).toEqual([copy, shared]);

    const db = await getDb();
    await db.execute("UPDATE storybook_books SET invite_expires_at = ? WHERE id = ?", [new Date(0).toISOString(), saved.id]);
    expect((await post(reader, { action: "preview", code })).status).toBe(404);
    expect((await post(reader, { action: "join", code })).status).toBe(404);
    const [, expired] = await shelf(author);
    expect(expired.code).toBeUndefined();
    expect(expired.expires).toBeUndefined();
    expect(expired.revision).toBe(shared.revision);
  });

  it("caps concurrent saves and promotes existing copies even on a full shelf", async () => {
    const [source] = await shelf(author, { action: "save", book });
    const [shared] = await shelf(author, { action: "share", ...target(source) });
    const [copy] = await shelf(reader, { action: "join", code: shared.code! });
    const saves = await Promise.all(Array.from({ length: STORYBOOK_SHELF_LIMIT }, (_, n) =>
      post(reader, { action: "save", book: { ...book, title: `Story ${n}` } }),
    ));
    expect(saves.filter(response => response.status === 200)).toHaveLength(STORYBOOK_SHELF_LIMIT - 1);
    const failures = saves.filter(response => response.status !== 200);
    expect(failures).toHaveLength(1);
    expect(failures[0].status).toBe(409);
    expect(await failures[0].json()).toMatchObject({ error: "BOOK_SHELF_FULL" });
    const joined = await shelf(reader, { action: "join", code: shared.code! });
    expect(joined).toHaveLength(STORYBOOK_SHELF_LIMIT);
    expect(joined[0]).toEqual(copy);
    const [second] = await shelf(author, { action: "save", book });
    const [otherInvite] = await shelf(author, { action: "share", ...target(second) });
    expect((await post(reader, { action: "join", code: otherInvite.code })).status).toBe(409);
    expect(await shelf(reader)).toEqual(joined);
  });
});
