import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSessionUser, isAuthRequired, registerUser } from "@/storage/auth";
import { openSqliteDb, type DbClient } from "@/storage/db";

const input = { email: "Willow@example.test", password: "synthetic-password", displayName: "Willow" };

describe("account creation and sessions", () => {
  let db: DbClient;
  beforeEach(async () => { db = await openSqliteDb(":memory:"); });
  afterEach(async () => { await db.close(); vi.unstubAllEnvs(); });

  it("rolls back the user and both defaults if the session cannot be saved", async () => {
    await db.execBatch(`CREATE TRIGGER fail_session BEFORE INSERT ON user_sessions
      BEGIN SELECT RAISE(ABORT, 'test session failure'); END;`);
    await expect(registerUser(db, input)).rejects.toThrow("test session failure");
    expect(await db.query("SELECT id FROM users")).toEqual([]);
    expect(await db.query("SELECT user_id FROM garden_wallet WHERE user_id <> 'usr_local_owner'")).toEqual([]);
    expect(await db.query("SELECT user_id FROM review_preferences WHERE user_id <> 'usr_local_owner'")).toEqual([]);
    await db.execBatch("DROP TRIGGER fail_session;");
    await expect(registerUser(db, input)).resolves.toMatchObject({ user: { email: "willow@example.test" } });
  });

  it("creates just one account and gives the concurrent loser the sign-in hint", async () => {
    const results = await Promise.allSettled([
      registerUser(db, input),
      registerUser(db, { ...input, email: " willow@EXAMPLE.test " }),
    ]);
    expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
    expect(results.find(result => result.status === "rejected")).toMatchObject({
      reason: { code: "EMAIL_TAKEN", statusCode: 409, message: expect.stringContaining("signing in") },
    });
    expect(await db.query("SELECT user_id FROM user_sessions")).toHaveLength(1);
  });

  it("rejects expired and malformed expiry times", async () => {
    const { sessionToken } = await registerUser(db, input);
    expect(await getSessionUser(db, sessionToken)).toMatchObject({ displayName: "Willow" });
    for (const expiresAt of ["2001-01-01T00:00:00.000Z", "invalid"]) {
      await db.execute("UPDATE user_sessions SET expires_at = ?", [expiresAt]);
      expect(await getSessionUser(db, sessionToken)).toBeNull();
    }
  });

  it("forces sign-in on Vercel even with a local-open override", () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("TIDEGROVE_AUTH_MODE", "local_open");
    vi.stubEnv("TIDEGROVE_BETA_KEY", undefined);
    expect(isAuthRequired()).toBe(true);
  });
});
