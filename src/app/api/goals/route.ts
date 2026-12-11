import { jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { service } = await resolveHumanRequest(req);
    return jsonOk({ goals: await service.listGoals() });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { service, actor } = await resolveHumanRequest(req);
    return jsonOk({ goal: await service.createGoal(body, actor) }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
