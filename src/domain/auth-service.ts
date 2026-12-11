import type { ClientScope } from "@/contracts/types";
import { getDb, type DbClient } from "@/storage/db";
import {
  AuthError,
  SESSION_COOKIE_NAME,
  assertAuthRateLimit,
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

export {
  AuthError,
  LOCAL_OWNER_USER_ID,
  SESSION_COOKIE_NAME,
  assertAuthRateLimit,
  getLocalOwnerUser,
  isAuthRequired,
  type AuthUser,
};

export async function registerAccount(rawInput: unknown, userAgent = "", dbOverride?: DbClient) {
  const db = dbOverride ?? (await getDb());
  return registerUser(db, rawInput, userAgent);
}

export async function loginAccount(rawInput: unknown, userAgent = "", dbOverride?: DbClient) {
  const db = dbOverride ?? (await getDb());
  return loginUser(db, rawInput, userAgent);
}

export async function resolveSessionAccount(rawToken: string | null | undefined, dbOverride?: DbClient) {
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
