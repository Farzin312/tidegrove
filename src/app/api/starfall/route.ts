import { gameRoute } from "@/app/api/game-http";
import { assertFirstPartyHumanRequest, jsonOk, resolveHumanRequest } from "@/app/api/http";
import { library } from "@/domain/starfall";
import { atlasGuide } from "@/domain/atlas-library";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = gameRoute("story", async req => {
  assertFirstPartyHumanRequest(req);
  const { service, actor } = await resolveHumanRequest(req);
  const params = new URL(req.url).searchParams;
  if (params.get("spoken") === "1") {
    return jsonOk(await service.spokenSummary(actor));
  }
  const lesson = params.get("lesson");
  if (lesson !== null) {
    const guide = lesson.startsWith("atlas:") ? atlasGuide(lesson.slice(6)) : null;
    return guide ? jsonOk(guide) : jsonOk({ message: "Unknown lesson." }, 404);
  }
  const [view, spoken] = await Promise.all([service.adventure(actor), service.spokenSummary(actor)]);
  return jsonOk({ view, spoken, library });
});

export const POST = gameRoute("story", async (req, read) => {
  assertFirstPartyHumanRequest(req);
  const { service, actor } = await resolveHumanRequest(req);
  const body: unknown = await read();
  return jsonOk(await service.adventure(actor, body));
});
