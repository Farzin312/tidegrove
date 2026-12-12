import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/starfall/desk/route";
import { viewerTag } from "@/app/api/http";
import { VIEWER_HEADER } from "@/contracts/garden-session";
import { registerAccount, SESSION_COOKIE_NAME } from "@/domain/auth-service";
import { deskShelf, type DeskKey } from "@/domain/desk-library";
import { getGardenServiceForUser, HUMAN_ACTOR } from "@/domain/garden-service";
import { getDb, resetDbForTests } from "@/storage/db";

const topic = "atlas:why-electrons-dont-collapse";
const other = "atlas:voltage-and-flow";
const shelf = deskShelf(topic);
const rule = shelf.find(card => card.kind === "expression")!;
const linked = shelf.find(card => card.kind === "multi_step")!;
const writing = shelf.find(card => card.kind === "written")!;
const explanation = { topic, id: writing.id };
const player = { displayName: "Iris", email: "iris@example.test", password: "only-a-desk-fixture" };
let first: string, second: string, owner: string;

function request(token: string, data?: object, query?: string, extra?: Record<string, string>) {
  const url = new URL("https://desk.test/api/starfall/desk");
  if (query !== undefined) url.searchParams.set("topic", query);
  return new Request(url, {
    method: data ? "POST" : "GET",
    headers: {
      cookie: SESSION_COOKIE_NAME + "=" + token, "x-idea-branch-ui": "1",
      [VIEWER_HEADER]: viewerTag(token, !!token), ...extra,
    },
    ...(data ? { body: JSON.stringify(data) } : {}),
  });
}
async function read(token: string, section?: string) {
  const response = await GET(request(token, undefined, section));
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.status).toBe(200);
  return response.json();
}
function solve(card: DeskKey) {
  const entries = card.parts.map(part => ({ text: part.kind === "expression" ? part.formula : String(part.answer) }));
  return { action: "check", topic, id: card.id, entries };
}
async function write(data: object) {
  const response = await POST(request(first, data));
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  return response.json();
}

beforeAll(async () => {
  vi.stubEnv("TIDEGROVE_FORCE_SQLITE", "1");
  vi.stubEnv("IDEA_BRANCH_DB_PATH", ":memory:");
  vi.stubEnv("TIDEGROVE_AUTH_MODE", "required");
  vi.stubEnv("TIDEGROVE_BETA_KEY", undefined);
  await resetDbForTests();
  const session = await registerAccount(player);
  first = session.sessionToken;
  owner = session.user.id;
  second = (await registerAccount({ ...player, email: "noor@example.test" })).sessionToken;
});
afterAll(async () => {
  await resetDbForTests();
  vi.unstubAllEnvs();
});

describe("Study desk and private marks", () => {
  it("keeps a learner's marks and submissions separate from visitors and stale tabs", async () => {
    expect((await GET(request(""))).status).toBe(401);
    const callers: Record<string, string>[] = [{ authorization: "Bearer synthetic" }, { "sec-fetch-site": "cross-site" }];
    for (const headers of callers) {
      expect((await GET(request(first, undefined, topic, headers))).status).toBe(403);
      expect((await POST(request(first, solve(rule), undefined, headers))).status).toBe(403);
    }
    const stale = { [VIEWER_HEADER]: viewerTag(first, true) };
    expect((await GET(request(second, undefined, topic, stale))).status).toBe(412);
    expect((await POST(request(second, solve(rule), undefined, stale))).status).toBe(412);
    const service = await getGardenServiceForUser(owner);
    await expect(service.desk({ ...HUMAN_ACTOR, type: "external_client" }, solve(rule))).rejects.toMatchObject({ statusCode: 403 });
    expect(await read(second)).toEqual({});
  });

  it("rejects mismatched lessons, incomplete parts and prose without changing marks", async () => {
    const before = await read(first);
    for (const data of [
      { ...solve(rule), topic: other }, { ...solve(linked), entries: [{ text: "2" }] },
      { ...explanation, action: "compare", words: "This should never be saved." },
      { ...explanation, action: "review", covered: [true] },
      { action: "compare", topic, id: rule.id }, { ...explanation, action: "check", entries: [{ text: "1" }] },
      { ...solve(rule), userId: "someone-else" }, { ...solve(rule), entries: [{ text: "1/0" }] },
    ]) expect((await POST(request(first, data))).status).toBe(400);
    expect((await GET(request(first, undefined, "atlas:removed-lesson"))).status).toBe(404);
    expect(await read(first)).toEqual(before);
  });

  it("keeps a single permanent mark through retries, seals a lesson without quest credit, and never stores writing", async () => {
    const service = await getGardenServiceForUser(owner);
    const profile = (await service.adventure(HUMAN_ACTOR)).profile;
    const page = await read(first, topic);
    expect(page.marks).toEqual({});
    expect(JSON.stringify(page.cards)).not.toMatch(/"(?:answer|carry|formula|example|criteria|note)":/);
    const miss = { ...solve(rule), entries: [{ text: "0" }] };
    expect((await write(miss)).marks).toEqual({ [rule.id]: "revisit" });
    await Promise.all([write(solve(rule)), write(miss), write(solve(rule))]);
    expect((await write(miss)).marks).toEqual({ [rule.id]: "solved" });
    await write(solve(linked));
    const { comparison } = await write({ ...explanation, action: "compare" });
    expect(comparison.example).toBe(writing.example);
    expect(await read(first)).toEqual({ [topic]: { finished: 2, sealed: false } });
    const review = { ...explanation, action: "review", covered: comparison.criteria.map(() => false) };
    await Promise.all([write(review), write(review)]);
    expect((await read(first, topic)).marks).toEqual({ [rule.id]: "solved", [linked.id]: "solved", [writing.id]: "reviewed" });
    expect(await read(first)).toEqual({ [topic]: { finished: 3, sealed: true } });
    expect(await read(second)).toEqual({});
    expect((await read(second, topic)).marks).toEqual({});
    expect((await service.adventure(HUMAN_ACTOR)).profile).toEqual(profile);
    const db = await getDb();
    const rows = await db.query("SELECT * FROM study_desk WHERE user_id = ?", [owner]);
    expect(rows).toHaveLength(3);
    expect(rows).toContainEqual({ user_id: owner, topic, card_id: writing.id, finished: 1 });
  });

  it("grades stages on the account, rejects unrelated ticks and protects a completed experiment", async () => {
    const lesson = "atlas:why-electrons-dont-collapse";
    const { stages } = await read(first, lesson);
    const play = (i: number, tick: number) => ({ action: "read", topic: lesson, id: stages[i].id, tick });
    expect(stages.at(-1).control.gauge).toBeUndefined();
    expect((await POST(request(first, { ...play(0, 86), topic: other }))).status).toBe(400);
    expect((await POST(request(first, play(0, 1000)))).status).toBe(400);
    expect((await POST(request(first, { ...play(0, 86), id: rule.id }))).status).toBe(400);
    expect((await write(play(0, 0))).reading.correct).toBe(false);
    await Promise.all([write(play(0, 86)), write(play(1, 32)), write(play(0, 86))]);
    expect((await read(first))[lesson].experiment).toEqual({ solved: 2, total: 3, complete: false });
    expect((await write(play(2, 15))).reading.correct).toBe(true);
    expect((await write(play(2, 0))).reading.correct).toBe(false);
    expect((await read(first))[lesson].experiment).toEqual({ solved: 3, total: 3, complete: true });
    expect(await read(second)).toEqual({});
  });

  it("ignores marks for withdrawn cards and lessons", async () => {
    const db = await getDb();
    const before = await read(first);
    for (const id of [topic, "atlas:retired"]) await db.execute(
      "INSERT INTO study_desk (user_id, topic, card_id, finished) VALUES (?, ?, ?, ?)", [owner, id, "old-id", 1],
    );
    expect(await read(first)).toEqual(before);
    expect((await read(first, topic)).marks).not.toHaveProperty("old-id");
  });
});
