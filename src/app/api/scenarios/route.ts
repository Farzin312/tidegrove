import { jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const { service, actor } = await resolveHumanRequest(req);
    const compareA = url.searchParams.get("compareA");
    const compareB = url.searchParams.get("compareB");
    if (compareA && compareB) {
      return jsonOk(await service.compareIdeas(compareA, compareB, actor));
    }
    const ideaId = url.searchParams.get("ideaId") ?? undefined;
    return jsonOk({
      scenarios: await service.listScenarios(ideaId, actor),
      goals: await service.listGoals(),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { service, actor } = await resolveHumanRequest(req);
    return jsonOk(await service.saveScenarioRun(body, actor), 201);
  } catch (err) {
    return jsonError(err);
  }
}
