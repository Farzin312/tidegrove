import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authClientIp } from "@/app/api/auth/auth-http";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as register } from "@/app/api/auth/register/route";
import { GET as me } from "@/app/api/auth/me/route";
import { SESSION_COOKIE_NAME, registerAccount } from "@/domain/auth-service";
import { consumeAuthAttempt } from "@/storage/auth-limits";
import { getDb, resetDbForTests, type DbClient } from "@/storage/db";
import { POSTGRES_SCHEMA_SQL } from "@/storage/schema";

function request(body: string, headers: Record<string, string> = {}) {
  return new Request("https://game.test/api/auth/login", {
    method: "POST", headers: { "x-idea-branch-ui": "1", ...headers }, body,
  });
}

describe("shared authentication limits", () => {
  let db: DbClient;
  beforeEach(async () => {
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("TIDEGROVE_FORCE_SQLITE", "1");
    vi.stubEnv("TIDEGROVE_AUTH_MODE", "required");
    vi.stubEnv("TIDEGROVE_BETA_KEY", undefined);
    vi.stubEnv("IDEA_BRANCH_DB_PATH", ":memory:");
    await resetDbForTests();
    db = await getDb();
  });
  afterEach(async () => {
    await resetDbForTests();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("trusts a single Vercel address only on Vercel, ignoring spoofed proxy chains", () => {
    const spoofed = { "x-forwarded-for": "192.0.2.11", "x-real-ip": "192.0.2.12" };
    const ip = (value: string) => authClientIp(request("", { ...spoofed, "x-vercel-forwarded-for": value }));
    expect(ip("192.0.2.1")).toBe("unknown");
    vi.stubEnv("VERCEL", "1");
    expect(authClientIp(request("", spoofed))).toBe("unknown");
    expect(ip("192.0.2.1")).toBe("192.0.2.1");
    expect(ip("2001:db8::1")).toBe(ip("2001:0db8:0:0::1"));
    expect(ip("2001:db8::1")).not.toBe("unknown");
    for (const value of ["192.0.2.1, 192.0.2.2", "invalid", "fe80::1%test"]) expect(ip(value)).toBe("unknown");
  });

  it("atomically admits only 25 attempts across workers, recycles expired buckets, and never stores identities", async () => {
    expect(POSTGRES_SCHEMA_SQL).toContain("CREATE TABLE IF NOT EXISTS auth_limits");
    vi.stubEnv("DATABASE_URL", "postgres://synthetic.invalid/garden");
    // Exercise the hosted key derivation and shared upsert using the isolated SQLite engine.
    const workers = [Object.create(db), Object.create(db)] as DbClient[];
    for (const worker of workers) Object.defineProperty(worker, "dialect", { value: "postgres" });
    const spy = vi.spyOn(db, "execute");
    const clock = vi.spyOn(Date, "now").mockReturnValue(1_800_000_000_000);
    const email = "willow@example.test";
    const attempts = await Promise.all(Array.from({ length: 30 }, (_, i) =>
      consumeAuthAttempt(workers[i % 2], "login", "email", email)));
    expect(attempts.filter(Boolean)).toHaveLength(25);
    expect(await consumeAuthAttempt(db, "register", "ip", "192.0.2.3")).toBe(true);
    expect(await db.query("SELECT attempts FROM auth_limits ORDER BY attempts")).toEqual([{ attempts: 1 }, { attempts: 25 }]);
    expect(JSON.stringify(spy.mock.calls)).not.toMatch(/willow|192\.0\.2\.3|synthetic\.invalid/);
    clock.mockReturnValue(1_800_000_600_000);
    expect(await consumeAuthAttempt(workers[0], "login", "email", email)).toBe(true);
    expect(await consumeAuthAttempt(workers[1], "login", "ip", "192.0.2.4")).toBe(true);
    expect(await db.query("SELECT attempts FROM auth_limits")).toEqual([{ attempts: 1 }, { attempts: 1 }]);
  });

  it("counts invalid JSON before parsing and separates login from registration", async () => {
    for (let i = 0; i < 180; i++) {
      expect((await login(request("{", { "x-forwarded-for": `192.0.2.${i}` }))).status).toBe(400);
    }
    const blocked = await login(request("{}"));
    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toMatchObject({ error: "RATE_LIMITED" });
    expect((await register(request("{}"))).status).toBe(400);
  });

  it("fails closed without exposing storage diagnostics", async () => {
    await db.execBatch("DROP TABLE auth_limits;");
    const response = await login(request("{}"));
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("auth_limits");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("reports a missing or expired session without clearing a newer sign-in cookie", async () => {
    const { sessionToken } = await registerAccount({ email: "ivy@example.test", displayName: "Ivy", password: "synthetic-password" });
    await db.execute("UPDATE user_sessions SET expires_at = ?", ["2001-01-01T00:00:00.000Z"]);
    for (const cookie of ["", SESSION_COOKIE_NAME + "=" + sessionToken]) {
      const response = await me(new Request("https://game.test/api/auth/me", { headers: { cookie } }));
      expect(await response.json()).toMatchObject({ signedIn: false, user: null, authRequired: true });
      expect(response.headers.get("set-cookie")).toBeNull();
    }
  });
});
