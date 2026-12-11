import crypto from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import type { ClientScope } from "@/contracts/types";
import type { DbClient } from "./db";
import { ensureUserDefaults, isPostgresConfigured } from "./db";
import { LOCAL_OWNER_USER_ID } from "./schema";

const scryptAsync = promisify(crypto.scrypt);
const SCRYPT_KEYLEN = 64;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const SESSION_COOKIE_NAME = "tidegrove_session";

// Precomputed dummy scrypt hash used to keep missing-email login constant-time.
const DUMMY_HASH =
  "scrypt$00112233445566778899aabbccddeeff$" + "00".repeat(SCRYPT_KEYLEN);

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  islandName: string;
  timezone: string;
  role: "member" | "owner";
  createdAt: string;
}

export class AuthError extends Error {
  constructor(
    public readonly code: string,
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export const RegisterInputSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(180),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
  displayName: z.string().trim().min(1, "Please enter your name.").max(80),
  islandName: z.string().trim().min(1).max(80).optional(),
  timezone: z.string().trim().min(2).max(64).optional(),
});

export const LoginInputSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(180),
  password: z.string().min(1, "Password is required.").max(128),
});

function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function isAuthRequired(): boolean {
  if (process.env.TIDEGROVE_AUTH_MODE === "local_open") return false;
  if (process.env.TIDEGROVE_AUTH_MODE === "required") return true;
  // Require real accounts automatically whenever running on Postgres / Vercel cloud
  return isPostgresConfigured() || process.env.VERCEL === "1";
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = (await scryptAsync(password, salt, SCRYPT_KEYLEN)) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hexKey] = parts;
  const expected = Buffer.from(hexKey, "hex");
  if (expected.length !== SCRYPT_KEYLEN) return false;
  const derived = (await scryptAsync(password, salt, SCRYPT_KEYLEN)) as Buffer;
  return crypto.timingSafeEqual(expected, derived);
}

// Simple per-instance sliding-window rate limiter for auth endpoints.
const authAttempts = new Map<string, number[]>();
const AUTH_WINDOW_MS = 10 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 25;

export function assertAuthRateLimit(key: string): void {
  const now = Date.now();
  const hits = (authAttempts.get(key) ?? []).filter((ts) => now - ts < AUTH_WINDOW_MS);
  if (hits.length >= AUTH_MAX_ATTEMPTS) {
    throw new AuthError("RATE_LIMITED", 429, "Too many authentication attempts. Please wait a few minutes.");
  }
  hits.push(now);
  authAttempts.set(key, hits);
}

function rowToAuthUser(row: Record<string, unknown>): AuthUser {
  return {
    id: String(row.id),
    email: String(row.email),
    displayName: String(row.display_name),
    islandName: String(row.island_name ?? "My Tidegrove"),
    timezone: String(row.timezone ?? "America/New_York"),
    role: row.role === "owner" ? "owner" : "member",
    createdAt: String(row.created_at),
  };
}

async function createSession(
  db: DbClient,
  userId: string,
  userAgent: string,
): Promise<{ sessionToken: string; expiresAt: string }> {
  const rawToken = `tg_sess_${crypto.randomBytes(32).toString("base64url")}`;
  const tokenHash = sha256Hex(rawToken);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  const sessionId = `sess_${crypto.randomBytes(8).toString("hex")}`;
  await db.execute(
    `INSERT INTO user_sessions (id, user_id, token_hash, user_agent, expires_at, revoked_at, created_at, last_seen_at)
     VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`,
    [sessionId, userId, tokenHash, userAgent.slice(0, 200), expiresAt, now, now],
  );
  return { sessionToken: rawToken, expiresAt };
}

export async function registerUser(
  db: DbClient,
  rawInput: unknown,
  userAgent = "",
): Promise<{ user: AuthUser; sessionToken: string; expiresAt: string }> {
  const parsed = RegisterInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AuthError("INVALID_INPUT", 400, parsed.error.issues[0]?.message ?? "Invalid registration details.");
  }
  const email = parsed.data.email.toLowerCase();
  const existing = await db.queryOne<{ id: string }>("SELECT id FROM users WHERE email = ?", [email]);
  if (existing) {
    throw new AuthError("EMAIL_TAKEN", 409, "An account with this email already exists. Try signing in instead.");
  }

  const userId = `usr_${crypto.randomBytes(8).toString("hex")}`;
  const passwordHash = await hashPassword(parsed.data.password);
  const now = new Date().toISOString();
  const islandName = parsed.data.islandName?.trim() || `${parsed.data.displayName.split(" ")[0]}'s Tidegrove`;
  const timezone = parsed.data.timezone?.trim() || "America/New_York";

  await db.execute(
    `INSERT INTO users (id, email, display_name, island_name, password_hash, timezone, role, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'member', ?, ?)`,
    [userId, email, parsed.data.displayName.trim(), islandName, passwordHash, timezone, now, now],
  );
  await ensureUserDefaults(db, userId);

  const session = await createSession(db, userId, userAgent);
  return {
    user: {
      id: userId,
      email,
      displayName: parsed.data.displayName.trim(),
      islandName,
      timezone,
      role: "member",
      createdAt: now,
    },
    ...session,
  };
}

export async function loginUser(
  db: DbClient,
  rawInput: unknown,
  userAgent = "",
): Promise<{ user: AuthUser; sessionToken: string; expiresAt: string }> {
  const parsed = LoginInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AuthError("INVALID_INPUT", 400, parsed.error.issues[0]?.message ?? "Invalid login credentials.");
  }
  const email = parsed.data.email.toLowerCase();
  const row = await db.queryOne<Record<string, unknown>>(
    "SELECT id, email, display_name, island_name, password_hash, timezone, role, created_at FROM users WHERE email = ?",
    [email],
  );

  if (!row) {
    await verifyPassword(parsed.data.password, DUMMY_HASH);
    throw new AuthError("INVALID_CREDENTIALS", 401, "Invalid email or password.");
  }

  const valid = await verifyPassword(parsed.data.password, String(row.password_hash));
  if (!valid) {
    throw new AuthError("INVALID_CREDENTIALS", 401, "Invalid email or password.");
  }

  const user = rowToAuthUser(row);
  await ensureUserDefaults(db, user.id);
  const session = await createSession(db, user.id, userAgent);
  return { user, ...session };
}

export async function getSessionUser(db: DbClient, rawToken: string | null | undefined): Promise<AuthUser | null> {
  if (!rawToken || !rawToken.trim()) return null;
  const tokenHash = sha256Hex(rawToken.trim());
  const row = await db.queryOne<Record<string, unknown>>(
    `SELECT u.id, u.email, u.display_name, u.island_name, u.timezone, u.role, u.created_at,
            s.id AS session_id, s.expires_at, s.revoked_at
     FROM user_sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`,
    [tokenHash],
  );
  if (!row) return null;
  if (row.revoked_at) return null;
  if (Date.parse(String(row.expires_at)) <= Date.now()) return null;
  await db.execute("UPDATE user_sessions SET last_seen_at = ? WHERE id = ?", [
    new Date().toISOString(),
    String(row.session_id),
  ]);
  return rowToAuthUser(row);
}

export async function logoutSession(db: DbClient, rawToken: string | null | undefined): Promise<void> {
  if (!rawToken || !rawToken.trim()) return;
  const tokenHash = sha256Hex(rawToken.trim());
  await db.execute("UPDATE user_sessions SET revoked_at = ? WHERE token_hash = ?", [
    new Date().toISOString(),
    tokenHash,
  ]);
}

export async function resolveBearerClientGlobal(
  db: DbClient,
  rawToken: string | null | undefined,
): Promise<{
  userId: string;
  connectionId: string;
  name: string;
  scopes: ClientScope[];
} | null> {
  if (!rawToken || !rawToken.trim()) return null;
  const token = rawToken.replace(/^Bearer\s+/i, "").trim();
  const hash = sha256Hex(token);
  const row = await db.queryOne<Record<string, unknown>>(
    `SELECT id, user_id, name, scopes_json, revoked_at FROM client_connections WHERE token_hash = ?`,
    [hash],
  );
  if (!row) return null;
  if (row.revoked_at) {
    throw new AuthError("TOKEN_REVOKED", 403, `Visitor Pass '${String(row.name)}' was revoked.`);
  }
  await db.execute("UPDATE client_connections SET last_used_at = ? WHERE id = ?", [
    new Date().toISOString(),
    String(row.id),
  ]);
  let scopes: ClientScope[] = [];
  try {
    scopes = JSON.parse(String(row.scopes_json)) as ClientScope[];
  } catch {
    scopes = [];
  }
  return {
    userId: String(row.user_id || LOCAL_OWNER_USER_ID),
    connectionId: String(row.id),
    name: String(row.name),
    scopes,
  };
}

export function getLocalOwnerUser(): AuthUser {
  return {
    id: LOCAL_OWNER_USER_ID,
    email: "local@tidegrove.app",
    displayName: "Local Keeper",
    islandName: "Local Tidegrove",
    timezone: "America/New_York",
    role: "owner",
    createdAt: new Date(0).toISOString(),
  };
}
