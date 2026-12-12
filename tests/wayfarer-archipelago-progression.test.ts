import { describe, expect, it } from "vitest";
import { buildArchipelago, selectIslandIdeas } from "@/contracts/archipelago";
import { deriveDriftEncounters } from "@/contracts/encounters";
import { GardenService } from "@/domain/garden-service";
import { openSqliteDb } from "@/storage/db";

describe("Wayfarer Real-Life Unlocks, Archipelago & Daily Surfacing", () => {
  async function freshUserService(userId = "user_fresh_unlock_check") {
    const db = await openSqliteDb(":memory:");
    const service = new GardenService(db, userId);
    await service.ensureBootstrapped("typical");
    return { db, service };
  }

  it("never hands out unearned Day-1 unlocks from starter fixtures", async () => {
    const { service } = await freshUserService();
    const unlocks = await service.getRealLifeUnlocks();
    expect(unlocks.body_tide_steady.unlocked).toBe(false);
    expect(unlocks.idea_canopy_grown.unlocked).toBe(false);
    expect(unlocks.sky_mastery_built.unlocked).toBe(false);
    expect(unlocks.thorns_composted.unlocked).toBe(false);
    expect(unlocks.cloud_glider_wings.unlocked).toBe(false);
  });

  it("persists Wayfarer customization and User-Founded Archipelago Islands without losing nested fields", async () => {
    const { service } = await freshUserService("user_island_persist");
    const updated = await service.updateSanctuarySettings({
      wayfarer: {
        archetypeId: "starlight_archivist",
        wayfarerTitle: "Starlight Archivist",
        hairStyle: "braided_bun",
        cloakId: "cobalt_indigo",
        familiar: "bramble",
      },
      customIslands: [
        {
          id: "isle_ventures",
          name: "Venture Atoll",
          subtitle: "Product & Startup Ideas",
          biome: "alpine_atelier",
          ideaTagFilter: ["product", "design"],
        },
      ],
      activeIslandId: "isle_ventures",
    });

    expect(updated.wayfarer.archetypeId).toBe("starlight_archivist");
    expect(updated.wayfarer.hairStyle).toBe("braided_bun");
    expect(updated.wayfarer.familiar).toBe("bramble");
    expect(updated.activeIslandId).toBe("isle_ventures");
    expect(updated.customIslands).toHaveLength(1);

    // Updating playStyle later must NOT wipe nested wayfarer or customIslands
    const afterMode = await service.updateSanctuarySettings({ playStyle: "calm_garden" });
    expect(afterMode.wayfarer.hairStyle).toBe("braided_bun");
    expect(afterMode.customIslands[0]?.name).toBe("Venture Atoll");
    expect(afterMode.tutorialCompleted).toBe(false);

    // Completing or skipping the in-game tutorial persists cleanly without touching nested settings
    const afterTour = await service.updateSanctuarySettings({ tutorialCompleted: true });
    expect(afterTour.tutorialCompleted).toBe(true);
    expect(afterTour.wayfarer.hairStyle).toBe("braided_bun");
    expect((await service.getSanctuarySettings()).tutorialCompleted).toBe(true);

    const islands = buildArchipelago(afterMode.customIslands);
    expect(islands.map((i) => i.id)).toContain("isle_ventures");
    const { ideas } = await service.searchIdeas({ limit: 40 });
    const filtered = selectIslandIdeas(islands[islands.length - 1], ideas);
    expect(filtered.ideas.length).toBeGreaterThan(0);
  });

  it("advances Learning Atlas paths only with real build evidence and unlocks Verified Craft after 2 built skills", async () => {
    const { service } = await freshUserService("user_learning_evidence");
    const created1 = await service.upsertLearningNode({
      domain: "Systems Architecture",
      topic: "Postgres Multi-Tenant RLS",
      level: "practiced",
      evidenceNote: "",
    });
    const created2 = await service.upsertLearningNode({
      domain: "Systems Architecture",
      topic: "Deterministic Replay Engines",
      level: "practiced",
      evidenceNote: "",
    });

    // Missing build evidence must fail with EVIDENCE_REQUIRED
    await expect(service.advanceLearningNode(created1.nodeId, undefined, "ok")).rejects.toThrow(/at least 6 characters/i);

    // Real evidence succeeds on both
    await service.advanceLearningNode(created1.nodeId, undefined, "Shipped tenant-scoped schema and 7 isolation tests.");
    await service.advanceLearningNode(created2.nodeId, undefined, "Built event-sourced replay verifier with CI checks.");

    const unlocks = await service.getRealLifeUnlocks();
    expect(unlocks.sky_mastery_built.unlocked).toBe(true);
  });

  it("surfaces Drift Spirits & Daily Surfacing over MCP while strictly hiding Private Greenhouse seeds and private Thorns", async () => {
    const { service } = await freshUserService("user_surfacing_privacy");

    // Plant a private greenhouse seed + private thorn
    await service.captureIdeas({
      items: [{ title: "SECRET_DIARY_CANARY", verbatimText: "Never expose SECRET_DIARY_CANARY to external MCP." }],
      fidelity: "typed",
      privacy: { clientReadable: false, embeddable: false, resurfaceable: false },
    });
    await service.logHabitSystem({
      title: "SECRET_THORN_CANARY late night spiral",
      polarity: "thorn",
      pillar: "calm",
      outcome: "noticed",
    });

    const externalActor = {
      type: "external_client" as const,
      id: "cli_ext_surfacing",
      connectionId: "conn_ext_surfacing",
      label: "External Claude",
      scopes: ["read" as const],
    };

    const surfacing = await service.getDailySurfacing(externalActor);
    const serialized = JSON.stringify(surfacing);
    expect(serialized).not.toContain("SECRET_DIARY_CANARY");
    expect(serialized).not.toContain("SECRET_THORN_CANARY");
    expect(surfacing.weather.label).toBeTruthy();
    expect(surfacing.activeIsland.id).toBe("hearth_isle");
    expect(surfacing.suggestedNextStep.length).toBeGreaterThan(5);

    // Human view sees active Drift Spirits (including private thorn Briar Imp)
    const [ideaSearch, lifeState, learningNodes, habits] = await Promise.all([
      service.searchIdeas({ limit: 40 }),
      service.getLifeSanctuaryState(),
      service.listLearningNodes(),
      service.listHabitSystems(),
    ]);
    const humanEncounters = deriveDriftEncounters({ ideas: ideaSearch.ideas, lifeState, learningNodes, habits });
    expect(humanEncounters.some((e) => e.kind === "briar_imp")).toBe(true);
    expect(humanEncounters.some((e) => e.kind === "static_shade")).toBe(false);
    expect(JSON.stringify(humanEncounters)).not.toContain("SECRET_DIARY_CANARY");
  });
});
