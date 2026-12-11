import { NextResponse } from "next/server";
import {
  AuthError,
  SESSION_COOKIE_NAME,
  assertAuthRateLimit,
  registerAccount,
} from "@/domain/auth-service";
import { getGardenServiceForUser } from "@/domain/garden-service";
import { assertFirstPartyHumanRequest, jsonError } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

function extractNormalizedEmail(body: unknown): string {
  if (!body || typeof body !== "object") return "";
  const rawEmail = (body as Record<string, unknown>).email;
  return typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
}

export async function POST(req: Request) {
  try {
    assertFirstPartyHumanRequest(req);

    const ip = getClientIp(req);
    assertAuthRateLimit(`register:ip:${ip}`);

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      throw new AuthError("INVALID_JSON", 400, "Please send a valid JSON request body.");
    }

    const email = extractNormalizedEmail(body);
    if (email) {
      assertAuthRateLimit(`register:pair:${ip}:${email}`);
    }

    const result = await registerAccount(body, req.headers.get("user-agent") ?? "");
    const service = await getGardenServiceForUser(result.user.id);
    await service.ensureBootstrapped("typical");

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
      await service.updateSanctuarySettings({ wayfarer: { ...candidate, customized: true } }).catch(() => {});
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
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: err.code, message: err.message },
        { status: err.statusCode, headers: { "cache-control": "no-store" } },
      );
    }
    return jsonError(err);
  }
}
