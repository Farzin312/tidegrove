import { jsonError, jsonOk, resolveBearerRequest } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Universal Bearer-Authenticated Intake Webhook for external specialist apps
 * (Tidemark, Learning Atlas), iOS Action Button / Siri Shortcuts, Codex CLI,
 * custom agents, or local Ollama scripts. Enforces the exact same attested
 * client scopes as /api/mcp (never trusts self-reported identity or bypasses Private Greenhouse).
 */
export async function POST(req: Request) {
  try {
    const { service, actor } = await resolveBearerRequest(req);
    const body = (await req.json()) as Record<string, unknown>;
    const kind = String(body.kind ?? "idea");

    switch (kind) {
      case "idea": {
        const header = req.headers.get("Idempotency-Key");
        const key = typeof body.idempotencyKey === "string" ? body.idempotencyKey.trim() : body.idempotencyKey;
        if (header !== null && key !== undefined && key !== header) {
          return jsonOk({ error: "INCONSISTENT_KEY", message: "Use the same retry key in the header and body." }, 400);
        }
        return jsonOk(
          await service.captureIdeas(
            {
              rawText: typeof body.text === "string" ? body.text : undefined,
              autoSplit: Boolean(body.autoSplit),
              idempotencyKey: header ?? key,
            },
            actor,
          ),
          201,
        );
      }
      case "vitality":
        return jsonOk(await service.logVitalityRitual(body, actor), 201);
      case "quest_metric":
        return jsonOk(await service.logQuestMetric(body, actor));
      case "learning":
        return jsonOk(
          body.nodeId
            ? await service.advanceLearningNode(String(body.nodeId), actor)
            : await service.upsertLearningNode(body, actor),
          201,
        );
      case "habit":
        return jsonOk(await service.logHabitOrThorn(body, actor));
      default:
        return jsonOk({ error: "UNKNOWN_INTAKE_KIND", supported: ["idea", "vitality", "quest_metric", "learning", "habit"] }, 400);
    }
  } catch (err) {
    return jsonError(err);
  }
}
