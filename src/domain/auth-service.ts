import type { ClientScope } from "@/contracts/types";
import { consumeAuthAttempt } from "@/storage/auth-limits";
import { getDb, type DbClient } from "@/storage/db";
import {
  AuthError,
  SESSION_COOKIE_NAME,
  getLocalOwnerUser,
  getSessionUser,
  isAuthRequired,
  loginUser,
  logoutSession,
  registerUser,
  resolveBearerClientGlobal,
  type AuthUser,
} from "@/storage/auth";
import { LOCAL_OWNER_USER_ID } from "@/storage/schema";
import { acceptsInvite } from "./beta-invite";

export {
  AuthError,
  LOCAL_OWNER_USER_ID,
  SESSION_COOKIE_NAME,
  getLocalOwnerUser,
  isAuthRequired,
  type AuthUser,
};

export async function assertAuthRateLimit(
  action: "login" | "register",
  subject: "ip" | "email",
  value: string,
  dbOverride?: DbClient,
) {
  const db = dbOverride ?? (await getDb());
  if (!await consumeAuthAttempt(db, action, subject, value)) {
    throw new AuthError("RATE_LIMITED", 429, "Too many authentication attempts. Please wait a few minutes.");
  }
}

export async function registerAccount(rawInput: unknown, userAgent = "", dbOverride?: DbClient) {
  const key = process.env.TIDEGROVE_BETA_KEY;
  if (key !== undefined) {
    const input = rawInput as { email?: unknown; invite?: unknown } | null;
    if (typeof input?.email !== "string" || !acceptsInvite(input.email, input.invite, key)) {
      throw new AuthError("INVITE_REQUIRED", 403, "Enter a current free beta invitation for this email address.");
    }
  }
  const db = dbOverride ?? (await getDb());
  return registerUser(db, rawInput, userAgent);
}

export async function loginAccount(rawInput: unknown, userAgent = "", dbOverride?: DbClient) {
  const db = dbOverride ?? (await getDb());
  return loginUser(db, rawInput, userAgent);
}

export async function resolveSessionAccount(rawToken: string | null | undefined, dbOverride?: DbClient) {
  if (!rawToken?.trim()) return null;
  const db = dbOverride ?? (await getDb());
  return getSessionUser(db, rawToken);
}

export async function logoutAccount(rawToken: string | null | undefined, dbOverride?: DbClient) {
  const db = dbOverride ?? (await getDb());
  return logoutSession(db, rawToken);
}

export async function authenticateBearerGlobal(
  rawToken: string | null | undefined,
  dbOverride?: DbClient,
): Promise<{ userId: string; connectionId: string; name: string; scopes: ClientScope[] } | null> {
  const db = dbOverride ?? (await getDb());
  return resolveBearerClientGlobal(db, rawToken);
}
