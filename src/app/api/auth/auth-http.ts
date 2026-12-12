import { isIP } from "node:net";
import { NextResponse } from "next/server";
import { assertFirstPartyHumanRequest } from "@/app/api/http";
import { AuthError, assertAuthRateLimit } from "@/domain/auth-service";
import { DomainError } from "@/domain/base";

export function authClientIp(req: Request): string {
  // Only the platform can vouch for this header. Never accept a caller-supplied proxy chain.
  const ip = process.env.VERCEL === "1" ? req.headers.get("x-vercel-forwarded-for")?.trim() : null;
  if (!ip || ip.includes("%")) return "unknown";
  switch (isIP(ip)) {
    case 4: return ip;
    case 6: return new URL(`http://[${ip}]`).hostname;
    default: return "unknown";
  }
}

export async function readAuthRequest(req: Request, action: "login" | "register"): Promise<unknown> {
  assertFirstPartyHumanRequest(req);
  await assertAuthRateLimit(action, "ip", authClientIp(req));
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new AuthError("INVALID_JSON", 400, "Please send a valid JSON request body.");
  }
  const email = (body as { email?: unknown } | null)?.email;
  if (typeof email === "string") {
    const normalized = email.trim().toLowerCase();
    if (normalized && normalized.length <= 180) await assertAuthRateLimit(action, "email", normalized);
  }
  return body;
}

export function authFailure(err: unknown) {
  const known = err instanceof AuthError || err instanceof DomainError;
  return NextResponse.json(
    known ? { error: err.code, message: err.message }
      : { error: "INTERNAL_ERROR", message: "Could not complete the account request. Please try again." },
    { status: known ? err.statusCode : 500, headers: { "cache-control": "no-store" } },
  );
}
