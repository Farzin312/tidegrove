import { createHmac, randomBytes } from "node:crypto";
import type { DbClient } from "./db";

export const AUTH_LIMITS_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS auth_limits (
  bucket INTEGER PRIMARY KEY,
  attempts INTEGER NOT NULL,
  expires_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auth_limits_expiry ON auth_limits(expires_at);
`;

const WINDOW_MS = 10 * 60 * 1000;
// A classroom may share a single address. Keep the tighter limit on each account.
const ATTEMPTS = { ip: 180, email: 25 };
const localSecret = randomBytes(32);

/**
 * PostgreSQL workers share the deployment's database secret. SQLite only needs a local key.
 * Separate 22-bit spaces for each action and subject bound storage even under constant churn.
 * Collisions can share a quota, never reset it. No address or email goes into SQL.
 */
export async function consumeAuthAttempt(
  db: DbClient,
  action: "login" | "register",
  subject: "ip" | "email",
  value: string,
): Promise<boolean> {
  const secret = db.dialect === "postgres" ? process.env.DATABASE_URL : localSecret;
  if (!secret) throw new Error("Authentication throttling is unavailable.");
  const digest = createHmac("sha256", secret)
    .update(`asterweave:auth:v1:${action}:${subject}:${value}`).digest();
  const bucket = (digest.readUInt32BE(0) >>> 10)
    + (action === "login" ? 0 : 1 << 23) + (subject === "ip" ? 0 : 1 << 22);
  const now = Date.now();
  if (subject === "ip") {
    // Bound cleanup work per request. Recheck expiry in case another worker renewed the row.
    await db.execute(
      `DELETE FROM auth_limits WHERE expires_at <= ? AND bucket IN
       (SELECT bucket FROM auth_limits WHERE expires_at <= ? ORDER BY expires_at LIMIT 32)`,
      [now, now],
    );
  }

  // One conditional upsert serializes admissions at the row, including the first hit after expiry.
  const { changes } = await db.execute(
    `INSERT INTO auth_limits (bucket, attempts, expires_at) VALUES (?, 1, ?)
     ON CONFLICT (bucket) DO UPDATE SET
       attempts = CASE WHEN auth_limits.expires_at <= ? THEN 1 ELSE auth_limits.attempts + 1 END,
       expires_at = CASE WHEN auth_limits.expires_at <= ? THEN excluded.expires_at ELSE auth_limits.expires_at END
     WHERE auth_limits.attempts < ? OR auth_limits.expires_at <= ?`,
    [bucket, now + WINDOW_MS, now, now, ATTEMPTS[subject], now],
  );
  return changes === 1;
}
