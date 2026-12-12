import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resetDbForTests } from "@/storage/db";
import { registerAccount } from "@/domain/auth-service";
import { GET, POST } from "@/app/api/duels/route";

const ORIGIN = "http://127.0.0.1:3000";
let tmpDir: string;
const savedEnv: Record<string, string | undefined> = {};
let tokenA = "";
let tokenC = "";

function req(method: "GET" | "POST", opts: { token?: string; body?: unknown; ui?: boolean; query?: string; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.token) headers.cookie = `tidegrove_session=${encodeURIComponent(opts.token)}`;
  if (opts.ui) headers["x-idea-branch-ui"] = "1";
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  return new Request(`${ORIGIN}/api/duels${opts.query ?? ""}`, {
    method,
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
}

beforeAll(async () => {
  for (const key of ["TIDEGROVE_FORCE_SQLITE", "IDEA_BRANCH_DB_PATH", "TIDEGROVE_AUTH_MODE"]) savedEnv[key] = process.env[key];
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "tidegrove-duel-"));
  process.env.TIDEGROVE_FORCE_SQLITE = "1";
  process.env.IDEA_BRANCH_DB_PATH = path.join(tmpDir, "duel.db");
  process.env.TIDEGROVE_AUTH_MODE = "local_open"; // even in local-open mode, duels demand a real account
  await resetDbForTests();
  tokenA = (await registerAccount({ email: "route-a@duel.test", password: "route-password-A", displayName: "Rowan Ash" })).sessionToken;
  tokenC = (await registerAccount({ email: "route-c@duel.test", password: "route-password-C", displayName: "Cedar" })).sessionToken;
});

afterAll(async () => {
  await resetDbForTests();
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("/api/duels route guards", () => {
  it("refuses agents and Visitor Pass bearer tokens outright", async () => {
    const res = await GET(req("GET", { token: tokenA, headers: { authorization: "Bearer tg_live_agent" } }));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe("FORBIDDEN_ACTOR");
    const post = await POST(req("POST", { token: tokenA, ui: true, body: { action: "create" }, headers: { authorization: "Bearer x" } }));
    expect(post.status).toBe(403);
  });

  it("requires a real signed-in account (no local-owner fallback)", async () => {
    const res = await GET(req("GET"));
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const bogus = await GET(req("GET", { token: "tg_sess_forged" }));
    expect(bogus.status).toBe(401);
  });

  it("requires first-party UI provenance for mutations and rejects cross-site posts", async () => {
    const noUi = await POST(req("POST", { token: tokenA, body: { action: "create" } }));
    expect(noUi.status).toBe(403);
    const crossSite = await POST(req("POST", { token: tokenA, ui: true, body: { action: "create" }, headers: { "sec-fetch-site": "cross-site" } }));
    expect(crossSite.status).toBe(403);
  });

  it("creates, resumes, and isolates a duel with a minimal payload", async () => {
    const invalid = await POST(req("POST", { token: tokenA, ui: true, body: { action: "create", config: { rounds: 5, gear: "oak_staff" } } }));
    expect(invalid.status).toBe(400);

    const created = await POST(req("POST", { token: tokenA, ui: true, body: { action: "create", config: { rounds: 5, roundSeconds: 20, band: "summit" } } }));
    expect(created.status).toBe(201);
    const { duel } = await created.json();
    expect(duel).toMatchObject({ status: "open", role: "host", config: { rounds: 5, roundSeconds: 20, band: "summit" } });
    expect(duel.inviteCode).toMatch(/^[A-Z2-9]{8}$/);
    expect(JSON.stringify(duel)).not.toMatch(/route-a@|usr_|seed|hostUserId|password/);

    const resumed = await GET(req("GET", { token: tokenA }));
    const lobby = await resumed.json();
    expect(lobby.duel.id).toBe(duel.id);
    expect(typeof lobby.serverNow).toBe("string");

    const outsider = await GET(req("GET", { token: tokenC, query: `?id=${duel.id}` }));
    expect(outsider.status).toBe(404);
    const outsiderAbandon = await POST(req("POST", { token: tokenC, ui: true, body: { action: "abandon", duelId: duel.id } }));
    expect(outsiderAbandon.status).toBe(404);

    const again = await POST(req("POST", { token: tokenA, ui: true, body: { action: "create" } }));
    expect(again.status).toBe(409);
    expect((await again.json()).error).toBe("ALREADY_IN_DUEL");

    const cancelled = await POST(req("POST", { token: tokenA, ui: true, body: { action: "abandon", duelId: duel.id } }));
    expect(cancelled.status).toBe(200);
    expect((await cancelled.json()).duel.result.reason).toBe("cancelled");
  });
});
