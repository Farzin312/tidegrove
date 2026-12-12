import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  getLocalOwnerUser,
  isAuthRequired,
  resolveSessionAccount,
} from "@/domain/auth-service";
import { VIEWER_HEADER } from "@/contracts/garden-session";
import { parseCookieValue, viewerTag } from "@/app/api/http";
import { authFailure } from "../auth-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const token = parseCookieValue(req, SESSION_COOKIE_NAME);
    const authRequired = isAuthRequired();
    const user = await resolveSessionAccount(token);

    return NextResponse.json(
      { user: user ?? (authRequired ? null : getLocalOwnerUser()), signedIn: !!user, authRequired, inviteRequired: process.env.TIDEGROVE_BETA_KEY !== undefined },
      { status: 200, headers: { "cache-control": "private, no-store", [VIEWER_HEADER]: viewerTag(token, !!user) } },
    );
  } catch (err) {
    return authFailure(err);
  }
}
