import { NextResponse } from "next/server";
import {
  AuthError,
  SESSION_COOKIE_NAME,
  getLocalOwnerUser,
  isAuthRequired,
  resolveSessionAccount,
} from "@/domain/auth-service";
import { jsonError } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function readCookie(req: Request, name: string): string | null {
  const raw = req.headers.get("cookie");
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) {
      const value = part.slice(eq + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return null;
}

export async function GET(req: Request) {
  try {
    const token = readCookie(req, SESSION_COOKIE_NAME);
    const authRequired = isAuthRequired();
    const user = await resolveSessionAccount(token);

    if (!user && !authRequired) {
      return NextResponse.json(
        { user: getLocalOwnerUser(), authRequired: false },
        { status: 200, headers: { "cache-control": "no-store" } },
      );
    }

    return NextResponse.json(
      { user, authRequired },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: err.code, message: err.message },
        { status: err.statusCode, headers: { "cache-control": "no-store" } },
      );
    }
    return jsonError(err);
  }
}
