import { jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { service, actor } = await resolveHumanRequest(req);
    return jsonOk({
      ...(await service.getLifeSanctuaryState(actor)),
      weather: await service.getLivingWeather(),
      trajectoryBaseline: await service.getTrajectoryBaseline(),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { service, actor } = await resolveHumanRequest(req);
    switch (body.action) {
      case "log_vitality":
        return jsonOk(await service.logVitalityRitual(body.input ?? body, actor), 201);
      case "resolve_choice":
        return jsonOk(await service.resolveDailyChoice(body.input ?? body, actor));
      case "update_tidemark":
        return jsonOk({
          tidemark: await service.updateTidemarkBridge(body.input ?? body),
          state: await service.getLifeSanctuaryState(actor),
        });
      case "simulate_trajectory":
        return jsonOk(await service.simulateTrajectory(body.input ?? body, actor));
      default:
        return jsonOk({ error: "UNKNOWN_ACTION" }, 400);
    }
  } catch (err) {
    return jsonError(err);
  }
}
