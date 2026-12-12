import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  loginAccount,
} from "@/domain/auth-service";
import { authFailure, readAuthRequest } from "../auth-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export async function POST(req: Request) {
  try {
    const body = await readAuthRequest(req, "login");
    const result = await loginAccount(body, req.headers.get("user-agent") ?? "");

    const res = NextResponse.json(
      { user: result.user },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
    res.cookies.set(SESSION_COOKIE_NAME, result.sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    return res;
  } catch (err) {
    return authFailure(err);
  }
}
