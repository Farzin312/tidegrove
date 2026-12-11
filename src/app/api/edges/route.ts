import { jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const centerId = url.searchParams.get("centerId");
    const depth = Number(url.searchParams.get("depth") ?? 2);
    const { service, actor } = await resolveHumanRequest(req);
    return jsonOk(await service.getNeighborhoodGraph(centerId, depth, actor));
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { service, actor } = await resolveHumanRequest(req);
    if (body.mode === "graft") {
      return jsonOk(
        await service.graftCrossPollination(
          body.leftIdeaId,
          body.rightIdeaId,
          body.title,
          body.verbatimText,
          actor,
        ),
        201,
      );
    }
    return jsonOk(await service.linkIdeas(body, actor), 201);
  } catch (err) {
    return jsonError(err);
  }
}
