import { gameRoute } from "@/app/api/game-http";
import { NextResponse } from "next/server";
import { assertFirstPartyHumanRequest, checkViewer, parseCookieValue } from "@/app/api/http";
import { AuthError, resolveSessionAccount, SESSION_COOKIE_NAME } from "@/domain/auth-service";
import { DomainError } from "@/domain/base";
import { getExpeditionService } from "@/domain/expedition-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "cache-control": "no-store" };

async function player(req: Request) {
  if (req.headers.has("authorization")) throw new DomainError("FORBIDDEN_ACTOR", 403, "Together requires two signed-in players.");
  const account = await resolveSessionAccount(parseCookieValue(req, SESSION_COOKIE_NAME));
  checkViewer(req, !!account);
  if (!account) throw new AuthError("AUTH_REQUIRED", 401, "Sign in with your own account to play Together.");
  return account.id;
}

export const GET = gameRoute("together", async req => {
  const userId = await player(req);
  const query = new URL(req.url).searchParams;
  const id = query.get("id");
  const service = await getExpeditionService();
  if (query.get("statsOnly") === "1") return NextResponse.json({ stats: await service.getStats(userId) }, { headers });
  return NextResponse.json(await service.getLobby(userId, id), { headers });
});

export const POST = gameRoute("together", async (req, read) => {
  assertFirstPartyHumanRequest(req);
  const userId = await player(req);
  const body: unknown = await read();
  const service = await getExpeditionService();
  const lobby = await service.act(userId, body);
  return NextResponse.json(lobby, { headers, status: (body as { action: string }).action === "create" ? 201 : 200 });
});
