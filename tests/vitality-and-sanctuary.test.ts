import { describe, expect, it } from "vitest";
import { openSqliteDb } from "@/storage/db";
import { DEMO_CLIENT_TOKENS, seedFixture } from "@/storage/fixtures";
import { GardenService, HUMAN_ACTOR } from "@/domain/garden-service";
import { invokeMcpToolOverTransport } from "@/mcp/helpers";
import { runGardenerTurn } from "@/mcp/gardener-agent";

async function setupService() {
  const db = await openSqliteDb(":memory:");
  await seedFixture(db, "typical");
  return new GardenService(db);
}

describe("Unified Life Growth Engine (Idea Branch + Tidemark Vitality + Daily Crossroads + MCP)", () => {
  it("logs Tidemark fuel/training/hydration rituals, raises Vitality Aura, and updates Life Attributes", async () => {
    const svc = await setupService();
    const before = await svc.getLifeSanctuaryState(HUMAN_ACTOR);
    expect(before.tidemark.baseUrl).toBe("https://tidemark-wheat.vercel.app");

    const train = await svc.logVitalityRitual(
      { category: "training", title: "45 min Push Workout", amountLabel: "45 min", metricValue: 45, metricUnit: "min" },
      HUMAN_ACTOR,
    );
    expect(train.log.sunbeamsAwarded).toBe(30);
    expect(train.log.dewdropsAwarded).toBe(10);
    expect(train.state.attributes.vitality).toBeGreaterThan(before.attributes.vitality);
    expect(train.state.vitalityAura).toBeGreaterThan(before.vitalityAura);
    expect(train.state.wallet.sunbeams).toBe(before.wallet.sunbeams + 30);

    const hydrate = await svc.logVitalityRitual(
      { category: "hydration", title: "Electrolytes & Water", amountLabel: "600 ml" },
      HUMAN_ACTOR,
    );
    expect(hydrate.state.attributes.calm).toBeGreaterThan(before.attributes.calm);
    expect(hydrate.state.todayCounts.hydration).toBe(1);
  });

  it("resolves Daily Crossroads choices idempotently and optionally plants a reflection seed or logs vitality", async () => {
    const svc = await setupService();
    const initial = await svc.getLifeSanctuaryState(HUMAN_ACTOR);
    expect(initial.dailyChoice.chosenOptionId).toBeNull();

    const firstOption = initial.dailyChoice.options[0];
    const resolved = await svc.resolveDailyChoice(
      { promptId: initial.dailyChoice.id, optionId: firstOption.id },
      HUMAN_ACTOR,
    );
    expect(resolved.alreadyChosen).toBe(false);
    expect(resolved.state.dailyChoice.chosenOptionId).toBe(firstOption.id);

    // Re-submitting same day's choice is safely idempotent (no coin farming)
    const walletAfterFirst = resolved.state.wallet.sunbeams;
    const second = await svc.resolveDailyChoice(
      { promptId: initial.dailyChoice.id, optionId: firstOption.id },
      HUMAN_ACTOR,
    );
    expect(second.alreadyChosen).toBe(true);
    expect(second.state.wallet.sunbeams).toBe(walletAfterFirst);
  });

  it("exposes log_vitality_ritual and get_life_sanctuary over real Streamable HTTP MCP and in-app Gardener", async () => {
    const svc = await setupService();
    const claude = await svc.authenticateBearerToken(DEMO_CLIENT_TOKENS.claudeDesktop);

    const mcpLog = await invokeMcpToolOverTransport(svc, claude, "log_vitality_ritual", {
      category: "fuel",
      title: "Salmon bowl (52g protein)",
      amount_label: "52g protein",
      metric_value: 52,
      metric_unit: "g",
    });
    expect(mcpLog.ok).toBe(true);
    expect(JSON.stringify(mcpLog.data)).toContain("untrusted_user_content");

    const mcpRead = await invokeMcpToolOverTransport(svc, claude, "get_life_sanctuary", {});
    expect(mcpRead.ok).toBe(true);
    expect(JSON.stringify(mcpRead.data)).toContain("Salmon bowl");

    // In-app Gardener natural language triggers real MCP vitality logging + status check
    const turn = await runGardenerTurn(svc, {
      message: "I just trained legs for 40 min",
      companionId: "sproutling",
    });
    expect(turn.mcpTraces.some((t) => t.toolName === "log_vitality_ritual" && t.ok)).toBe(true);

    const statusTurn = await runGardenerTurn(svc, {
      message: "How is my vitality?",
      companionId: "barnaby",
    });
    expect(statusTurn.mcpTraces.some((t) => t.toolName === "get_life_sanctuary" && t.ok)).toBe(true);
  });

  it("creates custom measurable Life Quests, logs progress toward targets, and updates Sanctuary play style via MCP", async () => {
    const svc = await setupService();
    const claude = await svc.authenticateBearerToken(DEMO_CLIENT_TOKENS.claudeDesktop);

    const created = await invokeMcpToolOverTransport(svc, claude, "manage_life_quests", {
      action: "create",
      title: "Bench Press 225 lb",
      pillar: "body",
      unit: "lbs",
      start_value: 175,
      current_value: 185,
      target_value: 225,
      step_size: 5,
    });
    expect(created.ok).toBe(true);
    const createdData = (created.data as { data: { quest: { id: string; progressRatio: number } } }).data;
    expect(createdData.quest.progressRatio).toBeCloseTo(0.2, 2);

    const progressed = await invokeMcpToolOverTransport(svc, claude, "manage_life_quests", {
      action: "log_metric",
      quest_id: createdData.quest.id,
      delta: 15,
      note: "Hit 200 lb for 3x5",
    });
    expect(progressed.ok).toBe(true);
    const progData = (progressed.data as { data: { quest: { currentValue: number; stage: string }; leveledUp: boolean } }).data;
    expect(progData.quest.currentValue).toBe(200);
    expect(progData.quest.stage).toBe("sapling");
    expect(progData.leveledUp).toBe(true);

    const modeChange = await invokeMcpToolOverTransport(svc, claude, "manage_life_quests", {
      action: "update_settings",
      play_style: "direct_fast",
    });
    expect(modeChange.ok).toBe(true);
    expect((await svc.getSanctuarySettings()).playStyle).toBe("direct_fast");
  });
});
