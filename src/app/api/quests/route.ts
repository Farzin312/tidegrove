import { jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { service, actor } = await resolveHumanRequest(req);
    return jsonOk({
      quests: await service.listLifeQuests(actor),
      learningNodes: await service.listLearningNodes(actor),
      habits: await service.listHabitSystems(actor),
      settings: await service.getSanctuarySettings(),
      wallet: await service.getWallet(),
      weather: await service.getLivingWeather(),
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
      case "create":
        return jsonOk(await service.createLifeQuest(body.input ?? body, actor), 201);
      case "log_metric":
        return jsonOk(await service.logQuestMetric(body.input ?? body, actor));
      case "update_settings":
        return jsonOk({
          settings: await service.updateSanctuarySettings(body.input ?? body),
          weather: await service.getLivingWeather(),
        });
      case "add_learning":
        return jsonOk(await service.upsertLearningNode(body.input ?? body, actor), 201);
      case "advance_learning":
        return jsonOk(await service.advanceLearningNode(body.nodeId, actor));
      case "log_habit":
        return jsonOk(await service.logHabitOrThorn(body.input ?? body, actor));
      default:
        return jsonOk({ error: "UNKNOWN_ACTION" }, 400);
    }
  } catch (err) {
    return jsonError(err);
  }
}
