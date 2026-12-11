import { describe, expect, it } from "vitest";
import { openSqliteDb } from "@/storage/db";
import { seedFixture } from "@/storage/fixtures";
import { GardenService, HUMAN_ACTOR } from "@/domain/garden-service";

async function setupService() {
  const db = await openSqliteDb(":memory:");
  await seedFixture(db, "typical");
  return new GardenService(db);
}

describe("Living garden watering rituals, growth progression, and Seed Stall economy", () => {
  it("waters an inbox seed into a garden sprout, awards Dewdrops, and adopts provisional AI sprouts", async () => {
    const svc = await setupService();
    const initialWallet = await svc.getWallet();

    // 1. Watering a raw inbox seed promotes it from seed -> sprout & awards Dewdrops
    const waterInbox = await svc.waterIdea(
      "idea_walk_batch_1",
      { openQuestion: "Does walking outdoors spark more analogies than treadmills?" },
      HUMAN_ACTOR,
    );
    expect(waterInbox.previousStage).toBe("seed");
    expect(waterInbox.newStage).toBe("sprout");
    expect(waterInbox.leveledUp).toBe(true);
    expect(waterInbox.reward.dewdrops).toBe(10);
    expect(waterInbox.reward.sunbeams).toBe(10);
    expect(waterInbox.idea.openQuestions).toContain(
      "Does walking outdoors spark more analogies than treadmills?",
    );
    expect(waterInbox.wallet.dewdrops).toBe(initialWallet.dewdrops + 10);

    // 2. Watering a provisional AI sprout adopts it into solid ink!
    const adoptResult = await svc.waterIdea("idea_counter_curiosity", {}, HUMAN_ACTOR);
    expect(adoptResult.adoptedProvisional).toBe(true);
    expect(adoptResult.idea.authorship).toBe("ai_adopted");
  });

  it("supports buying Brass Watering Can upgrades, Mystery Seed Packs, and listing mature ideas while blocking Private Greenhouse", async () => {
    const svc = await setupService();

    // 1. Buy Heirloom Brass Watering Can (45 dewdrops) -> boosts watering bonus to +15 Dewdrops!
    const canBuy = await svc.purchaseMarketItem("mkt_upgrade_brass_can", HUMAN_ACTOR);
    expect(canBuy.wallet.wateringCanTier).toBe("brass");
    expect(canBuy.wallet.unlockedUpgrades).toContain("brass_can");

    const brassWater = await svc.waterIdea("idea_curiosity", {}, HUMAN_ACTOR);
    expect(brassWater.reward.dewdrops).toBe(15);

    // 2. Buy a Mystery Seed Pack -> plants a real seed into the garden
    const packBuy = await svc.purchaseMarketItem("mkt_pack_philosophy", HUMAN_ACTOR);
    expect(packBuy.plantedIdea).toBeTruthy();
    expect(packBuy.plantedIdea?.tags).toContain("seed-stall");

    // 3. List a mature open idea on the Seed Stall -> rewards +30 Sunbeams & returns portable packet
    const beforeList = (await svc.getWallet()).sunbeams;
    const listed = await svc.listIdeaOnMarket("idea_curiosity", 35, HUMAN_ACTOR);
    expect(listed.wallet.sunbeams).toBe(beforeList + 30);
    expect(listed.portablePacket.schema).toBe("idea-branch-seed-packet-v1");

    // 4. Private Greenhouse seed is STRICTLY BLOCKED from entering the Seed Stall!
    await expect(svc.listIdeaOnMarket("idea_private_career", 30, HUMAN_ACTOR)).rejects.toThrowError(
      /Private Greenhouse/,
    );
  });
});
