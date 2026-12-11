import { NextResponse } from "next/server";
import {
  AuthError,
  SESSION_COOKIE_NAME,
  logoutAccount,
} from "@/domain/auth-service";
import { assertFirstPartyHumanRequest, jsonError } from "@/app/api/http";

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

export async function POST(req: Request) {
  try {
    assertFirstPartyHumanRequest(req);

    const token = readCookie(req, SESSION_COOKIE_NAME);
    await logoutAccount(token);

    const res = NextResponse.json(
      { ok: true },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
    res.cookies.set(SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 0,
    });
    return res;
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
