import { createHash } from "node:crypto";
import { VIEWER_CHANGED, VIEWER_HEADER } from "@/contracts/garden-session";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  AuthError,
  SESSION_COOKIE_NAME,
  authenticateBearerGlobal,
  getLocalOwnerUser,
  isAuthRequired,
  resolveSessionAccount,
  type AuthUser,
} from "@/domain/auth-service";
import {
  DomainError,
  getGardenServiceForUser,
  HUMAN_ACTOR,
  type ActorContext,
  type GardenService,
} from "@/domain/garden-service";

export function jsonOk(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "cache-control": "private, no-store" } });
}

/**
 * Guard sensitive first-party human routes (Gate approvals, permanent delete, backup/restore, fixture resets)
 * so external MCP bearer tokens and cross-site requests can never approve their own requests or bypass the Gate.
 */
export function assertFirstPartyHumanRequest(req: Request): void {
  if (req.headers.get("authorization")) {
    throw new DomainError(
      "FORBIDDEN_ACTOR",
      403,
      "External bearer-token clients must use /api/mcp and cannot call first-party human Gate endpoints directly.",
    );
  }
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    throw new DomainError("CROSS_SITE_BLOCKED", 403, "Cross-site requests to first-party Gate endpoints are blocked.");
  }
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        throw new DomainError("ORIGIN_MISMATCH", 403, "Origin header does not match this Asterweave server.");
      }
    } catch (err) {
      if (err instanceof DomainError) throw err;
      throw new DomainError("ORIGIN_INVALID", 403, "Invalid Origin header.");
    }
  }
  const hasUiHeader = req.headers.get("x-idea-branch-ui") === "1";
  if (!hasUiHeader && fetchSite !== "same-origin") {
    throw new DomainError(
      "FIRST_PARTY_UI_REQUIRED",
      403,
      "Sensitive Gate actions require explicit first-party confirmation from Asterweave.",
    );
  }
}

export function parseCookieValue(req: Request, name: string): string | null {
  const header = req.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1 || part.slice(0, eq).trim() !== name) continue;
    const value = part.slice(eq + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return null;
}

/** Not a credential. It binds a tab to one login without exposing a session cookie or an account id. */
export function viewerTag(token: string | null, signedIn: boolean): string {
  return signedIn && token ? createHash("sha256").update("asterweave-page-v1\0").update(token).digest("base64url")
    : isAuthRequired() ? "signed-out" : "local";
}

export function checkViewer(req: Request, signedIn: boolean) {
  const expected = req.headers.get(VIEWER_HEADER);
  if (expected !== null && expected !== viewerTag(parseCookieValue(req, SESSION_COOKIE_NAME), signedIn)) {
    throw new DomainError("VIEWER_CHANGED", VIEWER_CHANGED, "The account in this browser changed. Reload to continue.");
  }
}

/** Resolve the signed-in human (or the local owner in local-open mode) to their own Sanctuary. */
export async function resolveHumanRequest(
  req: Request,
): Promise<{ service: GardenService; actor: ActorContext; user: AuthUser }> {
  if (req.method !== "GET" && req.method !== "HEAD") assertFirstPartyHumanRequest(req);
  const user = await resolveSessionAccount(parseCookieValue(req, SESSION_COOKIE_NAME));
  checkViewer(req, !!user);
  if (user) {
    const service = await getGardenServiceForUser(user.id);
    return { service, actor: { ...HUMAN_ACTOR, label: user.displayName }, user };
  }
  if (!isAuthRequired()) {
    const owner = getLocalOwnerUser();
    const service = await getGardenServiceForUser(owner.id);
    return { service, actor: HUMAN_ACTOR, user: owner };
  }
  throw new AuthError("AUTH_REQUIRED", 401, "Please sign in to access your Asterweave Sanctuary.");
}

/** Resolve an external Visitor Pass to the Sanctuary of the user who issued it. */
export async function resolveBearerRequest(
  req: Request,
): Promise<{ service: GardenService; actor: ActorContext; userId: string }> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.trim()) {
    throw new DomainError("UNAUTHORIZED", 401, "Missing Bearer Visitor Pass token. Create one at the Garden Gate.");
  }
  const client = await authenticateBearerGlobal(authHeader);
  if (!client) {
    throw new DomainError("UNAUTHORIZED", 401, "Invalid Visitor Pass token.");
  }
  const service = await getGardenServiceForUser(client.userId);
  return {
    service,
    userId: client.userId,
    actor: {
      type: "external_client",
      connectionId: client.connectionId,
      label: client.name,
      scopes: client.scopes,
      claimedModelName: req.headers.get("x-idea-branch-model") ?? req.headers.get("x-claimed-model") ?? null,
    },
  };
}

export function jsonError(err: unknown) {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.code, message: err.message }, { status: err.statusCode });
  }
  if (err instanceof DomainError) {
    return NextResponse.json(
      {
        error: err.code,
        message: err.message,
        details: err.details ?? null,
      },
      { status: err.statusCode },
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: "VALIDATION_ERROR",
        message: err.errors.map((e) => `${e.path.join(".")}: ${e.message}`).join("; "),
        details: err.errors,
      },
      { status: 400 },
    );
  }
  if (err instanceof SyntaxError) return jsonOk({ error: "INVALID_JSON", message: "Check the request format." }, 400);
  const reference = crypto.randomUUID();
  console.error(JSON.stringify({ event: "garden.request_failed", reference }));
  return jsonOk({ error: "INTERNAL_ERROR", message: "We couldn’t complete your request. Try again.", reference }, 500);
}
