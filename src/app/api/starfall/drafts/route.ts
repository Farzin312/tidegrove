import { gameRoute } from "@/app/api/game-http";
import { assertFirstPartyHumanRequest, checkViewer, jsonOk, parseCookieValue } from "@/app/api/http";
import { AuthError, LOCAL_OWNER_USER_ID, SESSION_COOKIE_NAME, resolveSessionAccount } from "@/domain/auth-service";
import { DomainError } from "@/domain/base";
import { createBookDraft, getBookDraftCredits, recoverBookDraft, forgetBookDraft } from "@/domain/book-drafts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function signedInUserId(req: Request): Promise<string | null> {
  const token = parseCookieValue(req, SESSION_COOKIE_NAME);
  const user = token?.trim() ? await resolveSessionAccount(token) : null;
  checkViewer(req, !!user);
  return user && user.id !== LOCAL_OWNER_USER_ID ? user.id : null;
}

export const GET = gameRoute("drafts", async req => {
  if (new URL(req.url).searchParams.get("recovery") === "1") {
    assertFirstPartyHumanRequest(req);
    const userId = await signedInUserId(req);
    return jsonOk({ latest: userId ? await recoverBookDraft(userId) : null });
  }
  let credits = 0;
  const fetchSite = req.headers.get("sec-fetch-site");
  if (!req.headers.has("authorization") && (!fetchSite || fetchSite === "same-origin" || fetchSite === "none")) {
    try {
      const userId = await signedInUserId(req);
      if (userId) credits = await getBookDraftCredits(userId);
    } catch (error) {
      if (error instanceof DomainError && error.code === "VIEWER_CHANGED") throw error;
      // Availability is advisory. A failed auth or database lookup grants no credits.
    }
  }
  return jsonOk({ credits });
});

export const POST = gameRoute("drafts", async (req, read) => {
  assertFirstPartyHumanRequest(req);
  const userId = await signedInUserId(req);
  if (!userId) throw new AuthError("AUTH_REQUIRED", 401, "Sign in with your own account to draft a storybook.");
  const input: unknown = await read();
  if (input && typeof input === "object" && "discard" in input) return jsonOk(await forgetBookDraft(userId, input));
  return jsonOk(await createBookDraft(userId, input, req.signal));
});
