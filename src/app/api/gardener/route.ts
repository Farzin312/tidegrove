import { DomainError } from "@/domain/garden-service";
import { runGardenerTurn, type CompanionId, type GardenerByokConfig } from "@/mcp/gardener-agent";
import { assertFirstPartyHumanRequest, jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_COMPANIONS = new Set<CompanionId>(["sproutling", "bramble", "pip", "barnaby"]);

export async function POST(req: Request) {
  try {
    assertFirstPartyHumanRequest(req);
    const raw = (await req.json()) as Record<string, unknown>;
    const message = typeof raw?.message === "string" ? raw.message.trim() : "";
    if (!message) {
      throw new DomainError("VALIDATION_ERROR", 400, "Field 'message' must be a non-empty string.");
    }
    const companionId =
      typeof raw.companionId === "string" && VALID_COMPANIONS.has(raw.companionId as CompanionId)
        ? (raw.companionId as CompanionId)
        : "sproutling";
    const focusedIdeaId =
      typeof raw.focusedIdeaId === "string" && raw.focusedIdeaId.trim()
        ? raw.focusedIdeaId.trim()
        : null;
    const rawByok = process.env.VERCEL !== "1" && raw.byok && typeof raw.byok === "object" ? (raw.byok as Record<string, unknown>) : undefined;
    const byok: GardenerByokConfig | undefined = rawByok
      ? {
          baseUrl: typeof rawByok.baseUrl === "string" ? rawByok.baseUrl : undefined,
          apiKey: typeof rawByok.apiKey === "string" ? rawByok.apiKey : undefined,
          model: typeof rawByok.model === "string" ? rawByok.model : undefined,
        }
      : undefined;

    const { service } = await resolveHumanRequest(req);
    const result = await runGardenerTurn(service, {
      message,
      companionId,
      focusedIdeaId,
      practiceTaskId: typeof raw.practiceTaskId === "string" ? raw.practiceTaskId : undefined,
      turnId: typeof raw.turnId === "string" ? raw.turnId : undefined,
      byok,
    });
    return jsonOk(result);
  } catch (err) {
    return jsonError(err);
  }
}
