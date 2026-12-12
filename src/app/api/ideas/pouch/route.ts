import { assertFirstPartyHumanRequest, jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";
import { VIEWER_HEADER } from "@/contracts/garden-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Only a bound Meadow tab may open the current owner's device queue. */
export async function POST(req: Request) {
  try {
    assertFirstPartyHumanRequest(req);
    if (!req.headers.has(VIEWER_HEADER)) return jsonOk({ message: "Confirm the current garden first." }, 403);
    const { service, actor } = await resolveHumanRequest(req);
    const response = jsonOk(await service.unlockSeedPouch(actor));
    response.headers.set("cache-control", "private, no-store");
    return response;
  } catch (error) {
    return jsonError(error);
  }
}
