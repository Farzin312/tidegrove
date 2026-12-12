import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as viewer } from "@/app/api/auth/me/route";
import { POST as unlock } from "@/app/api/ideas/pouch/route";
import { GET as ideas, POST as plant } from "@/app/api/ideas/route";
import { VIEWER_HEADER } from "@/contracts/garden-session";
import { loginAccount, registerAccount, SESSION_COOKIE_NAME } from "@/domain/auth-service";
import { getGardenServiceForUser, HUMAN_ACTOR } from "@/domain/garden-service";
import { resetDbForTests } from "@/storage/db";

const origin = "https://pouch.test";
const player = { displayName: "Mina", email: "mina@example.test", password: "synthetic-seeds-only" };
let first: string, second: string, user: string;

function request(token: string, tag?: string, payload?: object, extra: Record<string, string> = {}) {
  return new Request(origin + "/api/ideas", {
    method: payload ? "POST" : "GET",
    headers: {
      cookie: SESSION_COOKIE_NAME + "=" + token,
      "x-idea-branch-ui": "1",
      ...(tag ? { [VIEWER_HEADER]: tag } : {}), ...extra,
    },
    ...(payload ? { body: JSON.stringify(payload) } : {}),
  });
}
async function tag(token: string) {
  return (await viewer(request(token))).headers.get(VIEWER_HEADER)!;
}

beforeAll(async () => {
  vi.stubEnv("TIDEGROVE_FORCE_SQLITE", "1");
  vi.stubEnv("IDEA_BRANCH_DB_PATH", ":memory:");
  vi.stubEnv("TIDEGROVE_AUTH_MODE", "required");
  vi.stubEnv("TIDEGROVE_BETA_KEY", undefined);
  await resetDbForTests();
  const a = await registerAccount(player);
  user = a.user.id;
  first = a.sessionToken;
  second = (await registerAccount({ ...player, email: "avi@example.test" })).sessionToken;
});
afterAll(async () => {
  await resetDbForTests();
  vi.unstubAllEnvs();
});

describe("Garden-bound offline capture", () => {
  it("shares one key across two first openings and new logins, never across accounts", async () => {
    const owner = await tag(first);
    const [one, two] = await Promise.all([unlock(request(first, owner, {})), unlock(request(first, owner, {}))]);
    expect(one.status).toBe(200);
    expect(one.headers.get("cache-control")).toBe("private, no-store");
    const { key } = await one.json();
    expect(Buffer.from(key, "base64")).toHaveLength(32);
    expect(await two.json()).toEqual({ key });
    const next = (await loginAccount(player)).sessionToken;
    expect(await tag(next)).not.toBe(owner);
    expect(await (await unlock(request(next, await tag(next), {}))).json()).toEqual({ key });
    expect((await (await unlock(request(second, await tag(second), {}))).json()).key).not.toBe(key);
    expect((await viewer(request(first))).headers.get(VIEWER_HEADER)).not.toContain(key);
    expect(await (await viewer(request(first))).text()).not.toContain(key);
    const service = await getGardenServiceForUser(user);
    await expect(service.unlockSeedPouch({ ...HUMAN_ACTOR, type: "external_client" })).rejects.toMatchObject({ statusCode: 403 });
  });

  it("refuses an unbound tab, cross-site call, visitor pass and signed-out account", async () => {
    const owner = await tag(first);
    expect((await unlock(request(first, undefined, {}))).status).toBe(403);
    expect((await unlock(request(first, owner, {}, { "sec-fetch-site": "cross-site" }))).status).toBe(403);
    expect((await unlock(request(first, owner, {}, { authorization: "Bearer synthetic" }))).status).toBe(403);
    expect((await unlock(request("", await tag(""), {}))).status).toBe(401);
  });

  it("rejects both pending writes and the key request after a cookie switch", async () => {
    const owner = await tag(first);
    const draft = { rawText: "Only in Mina’s greenhouse", idempotencyKey: "mina-once", privacy: { clientReadable: false } };
    expect((await unlock(request(second, owner, {}))).status).toBe(412);
    expect((await plant(request(second, owner, draft))).status).toBe(412);
    expect((await ideas(request(second, owner))).status).toBe(412);
    const [a, b] = await Promise.all([plant(request(first, owner, draft)), plant(request(first, owner, draft))]);
    expect(a.status).toBe(201);
    expect((await b.json()).ideas[0].id).toBe((await a.json()).ideas[0].id);
    expect((await (await ideas(request(first, owner))).json()).ideas).toHaveLength(1);
    expect((await (await ideas(request(second, await tag(second)))).json()).ideas).toHaveLength(0);
  });
});
