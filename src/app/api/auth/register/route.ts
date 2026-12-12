import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  registerAccount,
} from "@/domain/auth-service";
import { getGardenServiceForUser } from "@/domain/garden-service";
import { authFailure, readAuthRequest } from "../auth-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export async function POST(req: Request) {
  try {
    const body = await readAuthRequest(req, "register");
    const result = await registerAccount(body, req.headers.get("user-agent") ?? "");

    // Persist starter Wayfarer customization chosen on the starting screen (starter items only — prestige items require real-life proof).
    const rawWayfarer = body && typeof body === "object" ? (body as Record<string, unknown>).wayfarer : undefined;
    if (rawWayfarer && typeof rawWayfarer === "object") {
      const candidate = { ...(rawWayfarer as Record<string, unknown>) };
      if (candidate.cloakId === "sunbreak_mantle" || candidate.cloakId === "twilight_aurora") {
        candidate.cloakId = "meadow_sage";
      }
      if (candidate.headgear === "starlight_circlet" || candidate.headgear === "wildrose_crown") {
        candidate.headgear = "blossom";
      }
      if (candidate.tool === "astrolabe_staff") {
        candidate.tool = "lantern_crook";
      }
      // The account is already committed. A cosmetic failure must not strand its session.
      await getGardenServiceForUser(result.user.id)
        .then(service => service.updateSanctuarySettings({ wayfarer: { ...candidate, customized: true } }))
        .catch(() => {});
    }

    const res = NextResponse.json(
      { user: result.user },
      { status: 201, headers: { "cache-control": "no-store" } },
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
