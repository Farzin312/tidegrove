import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  logoutAccount,
  resolveSessionAccount,
} from "@/domain/auth-service";
import { assertFirstPartyHumanRequest, checkViewer, parseCookieValue } from "@/app/api/http";
import { authFailure } from "../auth-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    assertFirstPartyHumanRequest(req);

    const token = parseCookieValue(req, SESSION_COOKIE_NAME);
    checkViewer(req, !!(await resolveSessionAccount(token)));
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
    return authFailure(err);
  }
}
