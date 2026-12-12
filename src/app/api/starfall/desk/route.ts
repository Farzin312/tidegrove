import { assertFirstPartyHumanRequest, jsonOk, resolveHumanRequest } from "@/app/api/http";
import { gameRoute } from "@/app/api/game-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = gameRoute("desk", async req => {
  assertFirstPartyHumanRequest(req);
  const { service, actor } = await resolveHumanRequest(req);
  const topic = new URL(req.url).searchParams.get("topic");
  return jsonOk(await service.desk(actor, topic === null ? { action: "ledger" } : { action: "open", topic }));
});

export const POST = gameRoute("desk", async (req, read) => {
  assertFirstPartyHumanRequest(req);
  const { service, actor } = await resolveHumanRequest(req);
  return jsonOk(await service.desk(actor, await read()));
});
