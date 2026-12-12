import { assertFirstPartyHumanRequest, jsonOk, resolveHumanRequest } from "@/app/api/http";
import { gameRoute } from "@/app/api/game-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = gameRoute("books", async (req, read) => {
  assertFirstPartyHumanRequest(req);
  const { service, actor } = await resolveHumanRequest(req);
  return jsonOk(await service.books(actor, await read()));
});
