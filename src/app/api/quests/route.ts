import { WAYFARER_CLOAKS, WAYFARER_HEADGEAR, WAYFARER_TOOLS } from "@/contracts/avatar";
import { DomainError } from "@/domain/base";
import { jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { service, actor } = await resolveHumanRequest(req);
    return jsonOk({
      quests: await service.listLifeQuests(actor),
      starfall: await service.studyPlan(actor, true),
      learningNodes: await service.listLearningNodes(actor),
      habits: await service.listHabitSystems(actor),
      settings: await service.getSanctuarySettings(),
      wallet: await service.getWallet(),
      weather: await service.getLivingWeather(),
      unlocks: await service.getRealLifeUnlocks(actor),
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
      case "update_settings": {
        const input = (body.input ?? body) as Record<string, unknown>;
        const wayfarerPatch = input?.wayfarer as Record<string, unknown> | undefined;
        const wantsPrestige =
          input?.preferredVessel === "cloud_glider" ||
          Boolean(wayfarerPatch?.cloakId || wayfarerPatch?.headgear || wayfarerPatch?.tool);
        if (wantsPrestige) {
          const unlocks = await service.getRealLifeUnlocks(actor);
          if (input?.preferredVessel === "cloud_glider" && !unlocks.cloud_glider_wings.unlocked) {
            throw new DomainError("REAL_LIFE_UNLOCK_REQUIRED", 403, unlocks.cloud_glider_wings.requirement);
          }
          const cloakOpt = WAYFARER_CLOAKS.find((c) => c.id === wayfarerPatch?.cloakId);
          if (cloakOpt?.unlockKey && !unlocks[cloakOpt.unlockKey].unlocked) {
            throw new DomainError("REAL_LIFE_UNLOCK_REQUIRED", 403, unlocks[cloakOpt.unlockKey].requirement);
          }
          const headOpt = WAYFARER_HEADGEAR.find((h) => h.id === wayfarerPatch?.headgear);
          if (headOpt?.unlockKey && !unlocks[headOpt.unlockKey].unlocked) {
            throw new DomainError("REAL_LIFE_UNLOCK_REQUIRED", 403, unlocks[headOpt.unlockKey].requirement);
          }
          const toolOpt = WAYFARER_TOOLS.find((t) => t.id === wayfarerPatch?.tool);
          if (toolOpt?.unlockKey && !unlocks[toolOpt.unlockKey].unlocked) {
            throw new DomainError("REAL_LIFE_UNLOCK_REQUIRED", 403, unlocks[toolOpt.unlockKey].requirement);
          }
        }
        return jsonOk({
          settings: await service.updateSanctuarySettings(input),
          weather: await service.getLivingWeather(),
          unlocks: await service.getRealLifeUnlocks(actor),
        });
      }
      case "add_learning":
        return jsonOk(await service.upsertLearningNode(body.input ?? body, actor), 201);
      case "advance_learning":
        return jsonOk(await service.advanceLearningNode(body.nodeId, actor, typeof body.evidenceNote === "string" ? body.evidenceNote : undefined));
      case "log_habit":
        return jsonOk(await service.logHabitOrThorn(body.input ?? body, actor));
      default:
        return jsonOk({ error: "UNKNOWN_ACTION" }, 400);
    }
  } catch (err) {
    return jsonError(err);
  }
}
