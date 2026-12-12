import { gameRoute } from "@/app/api/game-http";
import { NextResponse } from "next/server";
import { DuelActionSchema } from "@/contracts/duel";
import { AuthError, SESSION_COOKIE_NAME, resolveSessionAccount } from "@/domain/auth-service";
import { DomainError } from "@/domain/base";
import { getDuelService, type DuelPlayer } from "@/domain/duel-service";
import { assertFirstPartyHumanRequest, checkViewer, parseCookieValue } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" };

/**
 * Duels are strictly human-to-human: a real signed-in session account is required for both
 * wayfarers (no local-owner fallback), and agents / Visitor Pass bearer tokens are refused.
 */
async function resolveDuelPlayer(req: Request): Promise<DuelPlayer> {
  if (req.headers.get("authorization")) {
    throw new DomainError("FORBIDDEN_ACTOR", 403, "Agents and Visitor Passes cannot take part in Knowledge Duels.");
  }
  const user = await resolveSessionAccount(parseCookieValue(req, SESSION_COOKIE_NAME));
  checkViewer(req, !!user);
  if (!user) {
    throw new AuthError("AUTH_REQUIRED", 401, "Sign in with your own account to duel.");
  }
  return { id: user.id, displayName: user.displayName };
}

export const GET = gameRoute("duel", async req => {
  const player = await resolveDuelPlayer(req);
  const duelId = new URL(req.url).searchParams.get("id");
  const service = await getDuelService();
  return NextResponse.json(await service.getLobby(player, duelId), { status: 200, headers: NO_STORE });
});

export const POST = gameRoute("duel", async (req, read) => {
  assertFirstPartyHumanRequest(req);
  const player = await resolveDuelPlayer(req);
  const body = DuelActionSchema.parse(await read());
  const service = await getDuelService();
  switch (body.action) {
    case "create":
      return NextResponse.json({ duel: await service.create(player, body.config) }, { status: 201, headers: NO_STORE });
    case "join":
      return NextResponse.json({ duel: await service.join(player, body.code) }, { status: 200, headers: NO_STORE });
    case "answer":
      return NextResponse.json(
        { duel: await service.answer(player, body.duelId, body.round, body.choice) },
        { status: 200, headers: NO_STORE },
      );
    case "abandon":
      return NextResponse.json({ duel: await service.abandon(player, body.duelId) }, { status: 200, headers: NO_STORE });
  }
});
