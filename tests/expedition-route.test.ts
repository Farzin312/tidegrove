import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as viewer } from "@/app/api/auth/me/route";
import { POST as solo } from "@/app/api/starfall/route";
import { VIEWER_HEADER } from "@/contracts/garden-session";
import { GET, POST } from "@/app/api/expeditions/route";
import type { ExpeditionLobbyView } from "@/contracts/expedition";
import { registerAccount, SESSION_COOKIE_NAME } from "@/domain/auth-service";
import { resetDbForTests } from "@/storage/db";

const url = "https://together.test/api/expeditions";
const saved: Record<string, string | undefined> = {};
let west: string, east: string, outsider: string;
const create = () => ({
  action: "create", requestId: randomUUID(),
  config: { mission: "nectar", difficulty: "foundation", mode: "peaceful" },
});

function req(token?: string, body?: unknown, extra?: Record<string, string>, suffix = "") {
  const headers = new Headers({ host: "together.test", ...extra });
  if (token) headers.set("cookie", SESSION_COOKIE_NAME + "=" + encodeURIComponent(token));
  if (body === undefined) return new Request(url + suffix, { headers });
  headers.set("content-type", "application/json");
  return new Request(url, { method: "POST", headers, body: JSON.stringify(body) });
}
const post = (token: string, body: unknown, headers?: Record<string, string>) =>
  POST(req(token, body, { "x-idea-branch-ui": "1", ...headers }));
const get = (token: string, id: string) => GET(req(token, undefined, undefined, "?id=" + id));

beforeAll(async () => {
  for (const key of ["TIDEGROVE_FORCE_SQLITE", "IDEA_BRANCH_DB_PATH", "TIDEGROVE_AUTH_MODE", "TIDEGROVE_BETA_KEY"]) {
    saved[key] = process.env[key];
  }
  process.env.TIDEGROVE_FORCE_SQLITE = "1";
  process.env.IDEA_BRANCH_DB_PATH = ":memory:";
  process.env.TIDEGROVE_AUTH_MODE = "local_open";
  delete process.env.TIDEGROVE_BETA_KEY;
  await resetDbForTests();
  const register = async (name: string) => (await registerAccount({
    email: name + "@private.test", password: "route-test-password", displayName: name + " Sensitive",
  })).sessionToken;
  west = await register("Rowan");
  east = await register("Cedar");
  outsider = await register("Wren");
});
afterAll(async () => {
  await resetDbForTests();
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("Together first-party HTTP boundary", () => {
  it("binds a page to its opening session across account changes, even with matching solo revisions", async () => {
    const westViewer = await viewer(req(west));
    const tag = westViewer.headers.get(VIEWER_HEADER)!;
    expect(tag).toBeTruthy();
    expect(tag).not.toContain(west);
    expect(await westViewer.json()).toMatchObject({ signedIn: true, authRequired: false });
    expect(await (await viewer(req())).json()).toMatchObject({ signedIn: false, authRequired: false });
    const headers = { [VIEWER_HEADER]: tag, "x-idea-branch-ui": "1" };
    expect((await GET(req(west, undefined, headers))).status).toBe(200);
    expect((await GET(req(east, undefined, headers))).status).toBe(412);
    expect((await post(east, create(), headers)).status).toBe(412);
    const start = { action: "start", topic: "pier", timed: false, revision: 0 };
    expect((await solo(req(east, start, headers))).status).toBe(412);
    expect((await solo(req(undefined, start, headers))).status).toBe(412);
    const before = await GET(req(east, undefined, undefined, "?statsOnly=1"));
    expect(Object.keys(await before.json())).toEqual(["stats"]);
    expect((await GET(req(undefined, undefined, undefined, "?statsOnly=1"))).status).toBe(401);
    const after = await (await GET(req(east))).json();
    expect(after.expedition).toBeNull();
  });

  it("requires real accounts even on a local-open server and refuses bearer actors", async () => {
    for (const response of [await GET(req()), await GET(req("bogus")), await post("", create())]) {
      expect(response.status).toBe(401);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
    const auth = { authorization: "Bearer fake-visitor-pass" };
    expect((await GET(req(west, undefined, auth))).status).toBe(403);
    expect((await post(west, create(), auth)).status).toBe(403);
  });

  it("checks UI provenance and origin, returning only safe structured errors", async () => {
    expect((await POST(req(west, create()))).status).toBe(403);
    expect((await post(west, create(), { origin: "https://other.test" })).status).toBe(403);
    expect((await post(west, create(), { "sec-fetch-site": "cross-site" })).status).toBe(403);
    for (const invalid of [
      { ...create(), "private-field": 1 }, { ...create(), config: { ...create().config, reward: 100 } },
      { action: "signal", signal: "private-field", requestId: randomUUID() },
    ]) {
      const bad = await post(west, invalid);
      expect(bad.status).toBe(400);
      expect(bad.headers.get("cache-control")).toBe("no-store");
      expect(await bad.text()).not.toContain("private-field");
    }
    expect((await (await GET(req(west))).json()).expedition).toBeNull();
  });

  it("burns the code, resumes each seat, masks membership and blocks a stolen task ID", async () => {
    const response = await post(west, create(), { origin: "https://together.test" });
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const room = (await response.json() as ExpeditionLobbyView).expedition!;
    expect(room.inviteCode).toMatch(/^[A-Z2-9]{8}$/);
    const join = { requestId: randomUUID(), action: "join", code: room.inviteCode };
    const joined = await post(east, join);
    expect(joined.status).toBe(200);
    const guest = (await joined.json() as ExpeditionLobbyView).expedition!;
    expect(guest).toMatchObject({ status: "active", inviteCode: null, role: "guest" });
    expect((await (await post(east, join)).json()).expedition).toEqual(guest);
    const host = (await (await GET(req(west))).json() as ExpeditionLobbyView).expedition!;
    const hostWire = JSON.stringify(host);
    expect(hostWire).not.toMatch(/usr_|Rowan|Cedar|Sensitive|private.test|solution|answer|seed/);
    expect(hostWire).not.toContain(guest.task!.id);
    expect(hostWire).not.toContain(room.inviteCode!);
    const missing = await get(outsider, "exp_" + "0".repeat(24));
    const hidden = await get(outsider, room.id);
    expect(hidden.status).toBe(404);
    expect(await hidden.json()).toEqual(await missing.json());
    expect((await post(outsider, { ...join, requestId: randomUUID() })).status).toBe(404);
    const find = {
      action: "find", phase: "find", turn: 1, expeditionId: room.id, taskId: guest.task!.id,
      requestId: randomUUID(), answer: 0, target: "west", tactic: "focus",
    };
    expect((await post(west, find)).status).toBe(409);
    expect((await post(outsider, find)).status).toBe(404);
    const honest = await post(east, find);
    expect(honest.status).toBe(200);
    expect((await honest.json()).expedition.task.feedback).toBeTruthy();
    expect((await (await get(west, room.id)).json()).expedition.task.feedback).toBeNull();
    const leave = { requestId: randomUUID(), action: "leave", expeditionId: room.id };
    expect((await post(outsider, leave)).status).toBe(404);
    expect((await post(west, leave)).status).toBe(200);
    expect((await (await get(east, room.id)).json()).expedition.status).toBe("left");
  });
});
