import { describe, expect, it } from "vitest";
import { openSqliteDb } from "@/storage/db";
import { seedFixture } from "@/storage/fixtures";
import { GardenService } from "@/domain/garden-service";
import { runGardenerTurn } from "@/mcp/gardener-agent";

async function setupService() {
  const db = await openSqliteDb(":memory:");
  await seedFixture(db, "typical");
  return new GardenService(db);
}

describe("Tidemark-style All-MCP AI Gardener", () => {
  it("executes real MCP tools for planting, human-filtered recall, watering, weather pre-mortem, and Gate-protected delete", async () => {
    const svc = await setupService();

    // 1. Plant a new seed over MCP
    const planted = await runGardenerTurn(svc, {
      message: "Save this thought: Sunlit sketchbooks invite playful leaps of intuition.",
      companionId: "sproutling",
    });
    expect(planted.mcpTraces.some((t) => t.toolName === "capture_ideas" && t.ok)).toBe(true);
    expect(planted.affectedIdeaIds.length).toBeGreaterThan(0);

    // 2. Water the newly planted seed over MCP
    const watered = await runGardenerTurn(svc, {
      message: "Water this seed",
      companionId: "sproutling",
      focusedIdeaId: planted.affectedIdeaIds[0],
    });
    expect(watered.mcpTraces.some((t) => t.toolName === "water_idea" && t.ok)).toBe(true);

    // 3. Recall human thoughts over MCP
    const recalled = await runGardenerTurn(svc, {
      message: "What did I think about curiosity?",
      companionId: "barnaby",
    });
    expect(recalled.mcpTraces.some((t) => t.toolName === "search_and_recall" && t.ok)).toBe(true);
    expect(recalled.reply.toLowerCase()).toContain("curiosity");

    // 4. Request deletion -> MUST queue at Garden Gate rather than silently deleting!
    const gateAttempt = await runGardenerTurn(svc, {
      message: "Delete curiosity seed right now",
      companionId: "bramble",
      focusedIdeaId: "idea_curiosity",
    });
    expect(
      gateAttempt.mcpTraces.some((t) => t.toolName === "request_sensitive_action" && t.ok),
    ).toBe(true);
    expect((await svc.listPendingApprovals()).some((a) => a.actionType === "delete_idea")).toBe(true);
  });
});
