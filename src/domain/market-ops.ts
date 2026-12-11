import type {
  GardenWallet,
  MarketCatalogItem,
  SeedSpecies,
} from "@/contracts/garden-economy";
import type { IdeaSummaryView } from "@/contracts/types";
import {
  DomainCore,
  DomainError,
  HUMAN_ACTOR,
  nowIso,
  parseJson,
  uid,
  type ActorContext,
} from "./base";
import type { CaptureAndSearchOps } from "./capture-ops";

export class MarketOperations {
  constructor(
    private readonly core: DomainCore,
    private readonly capture: CaptureAndSearchOps,
  ) {}

  async listMarketCatalog(): Promise<{ wallet: GardenWallet; items: MarketCatalogItem[] }> {
    const rows = await this.core.query<Record<string, unknown>>(
      "SELECT * FROM market_items WHERE user_id = ? ORDER BY kind ASC, created_at DESC",
      [this.core.userId],
    );
    const items: MarketCatalogItem[] = rows.map((r) => ({
      id: String(r.id),
      kind: String(r.kind) as MarketCatalogItem["kind"],
      title: String(r.title),
      subtitle: String(r.subtitle),
      description: String(r.description),
      species: String(r.species) as SeedSpecies,
      currency: String(r.currency) as MarketCatalogItem["currency"],
      price: Number(r.price),
      sellerLabel: String(r.seller_label),
      sourceIdeaId: r.source_idea_id ? String(r.source_idea_id) : null,
      owned: Boolean(Number(r.owned ?? 0)),
      payloadSeedText: r.payload_seed_text ? String(r.payload_seed_text) : null,
      payloadTags: parseJson<string[]>(r.payload_tags_json, []),
      createdAt: String(r.created_at),
    }));
    return { wallet: await this.core.getWallet(), items };
  }

  async purchaseMarketItem(
    itemId: string,
    actor: ActorContext = HUMAN_ACTOR,
  ): Promise<{
    item: MarketCatalogItem;
    wallet: GardenWallet;
    plantedIdea: IdeaSummaryView | null;
    message: string;
  }> {
    this.core.assertScope(actor, "admin");
    const userId = this.core.userId;
    const { wallet, items } = await this.listMarketCatalog();
    const item = items.find((i) => i.id === itemId);
    if (!item) throw new DomainError("NOT_FOUND", 404, `Market item '${itemId}' not found.`);
    if (item.kind === "user_listing") {
      throw new DomainError("OWN_LISTING", 400, "You already own this blueprint in your garden.");
    }
    if (item.owned && item.kind === "upgrade") {
      throw new DomainError("ALREADY_OWNED", 409, `You already own '${item.title}'.`);
    }
    const balance = item.currency === "sunbeams" ? wallet.sunbeams : wallet.dewdrops;
    if (balance < item.price) {
      throw new DomainError(
        "INSUFFICIENT_FUNDS",
        400,
        `Need ${item.price} ${item.currency}, you have ${balance}. Water or tend ideas to earn more!`,
      );
    }

    const delta =
      item.currency === "sunbeams"
        ? { sunbeams: -item.price }
        : { dewdrops: -item.price };

    let nextWallet: GardenWallet;
    let plantedIdea: IdeaSummaryView | null = null;
    let message = "";

    if (item.kind === "upgrade") {
      // Fixture ids may carry a per-user prefix (e.g. `a1b2c3d4_mkt_upgrade_brass_can`).
      const upgradeKey = item.id.replace(/^.*mkt_upgrade_/, "");
      nextWallet = await this.core.awardWallet({
        ...delta,
        setCanTier: upgradeKey === "brass_can" ? "brass" : undefined,
        addUpgrade: upgradeKey,
      });
      await this.core.execute("UPDATE market_items SET owned = 1 WHERE user_id = ? AND id = ?", [
        userId,
        itemId,
      ]);
      message = `Unlocked '${item.title}' in your living meadow!`;
    } else {
      nextWallet = await this.core.awardWallet(delta);
      await this.core.execute("UPDATE market_items SET owned = 1 WHERE user_id = ? AND id = ?", [
        userId,
        itemId,
      ]);
      const captured = await this.capture.captureIdeas(
        {
          items: [
            {
              title: item.title.replace(/^Blueprint:\s*/i, ""),
              verbatimText: item.payloadSeedText ?? item.description,
              state: "garden",
              stance: "spark",
              tags: Array.from(new Set([...item.payloadTags, "seed-stall"])),
            },
          ],
          fidelity: "assistant_relayed",
          claimedClientLabel: item.sellerLabel,
        },
        actor,
      );
      plantedIdea = captured.ideas[0];
      message = `Planted '${plantedIdea.title}' from the Seed Stall into your meadow!`;
      // Capture awarded its own sunbeams; return the wallet as it stands now.
      nextWallet = await this.core.getWallet();
    }

    await this.core.recordOperation({
      action: "market_purchase",
      entityType: "market_item",
      entityId: itemId,
      actor,
      summary: message,
      beforeSnapshot: null,
      afterSnapshot: { itemId, plantedIdeaId: plantedIdea?.id ?? null },
    });

    return { item: { ...item, owned: true }, wallet: nextWallet, plantedIdea, message };
  }

  async listIdeaOnMarket(ideaId: string, price = 30, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "admin");
    const userId = this.core.userId;
    const idea = await this.core.getIdeaRawOrThrow(ideaId, HUMAN_ACTOR);
    if (!idea.privacy.clientReadable) {
      throw new DomainError(
        "PRIVATE_GREENHOUSE_BLOCKED",
        403,
        "Private Greenhouse seeds can never be listed on the Seed Stall.",
      );
    }
    const existingListing = await this.core.queryOne(
      "SELECT id FROM market_items WHERE user_id = ? AND source_idea_id = ? LIMIT 1",
      [userId, idea.id],
    );
    if (existingListing) {
      throw new DomainError(
        "ALREADY_LISTED",
        409,
        "This blueprint is already shared on your Seed Stall.",
      );
    }
    const enriched = await this.core.enrichOne(idea);
    const id = uid("mkt_usr");
    const ts = nowIso();
    const clampedPrice = Math.max(10, Math.min(200, Math.round(price)));

    await this.core.execute(
      `INSERT INTO market_items (id, user_id, kind, title, subtitle, description, species, currency, price, seller_label, source_idea_id, owned, payload_seed_text, payload_tags_json, created_at)
       VALUES (?, ?, 'user_listing', ?, ?, ?, ?, 'sunbeams', ?, 'Your Garden Stall', ?, 1, ?, ?, ?)`,
      [
        id,
        userId,
        idea.title,
        `Harvested ${enriched.growthStage} blueprint · ${enriched.branchCount} branch(es)`,
        idea.assistantSummary ?? idea.verbatimText.slice(0, 220),
        enriched.seedSpecies,
        clampedPrice,
        idea.id,
        idea.verbatimText,
        JSON.stringify(idea.tags),
        ts,
      ],
    );

    const wallet = await this.core.awardWallet({ sunbeams: 30 });
    const listing: MarketCatalogItem = {
      id,
      kind: "user_listing",
      title: idea.title,
      subtitle: `Harvested ${enriched.growthStage} blueprint · ${enriched.branchCount} branch(es)`,
      description: idea.assistantSummary ?? idea.verbatimText.slice(0, 220),
      species: enriched.seedSpecies,
      currency: "sunbeams",
      price: clampedPrice,
      sellerLabel: "Your Garden Stall",
      sourceIdeaId: idea.id,
      owned: true,
      payloadSeedText: idea.verbatimText,
      payloadTags: idea.tags,
      createdAt: ts,
    };

    const portablePacket = {
      schema: "idea-branch-seed-packet-v1",
      exportedAt: ts,
      title: idea.title,
      species: enriched.seedSpecies,
      verbatimText: idea.verbatimText,
      tags: idea.tags,
      openQuestions: idea.openQuestions,
      stance: idea.stance,
      ringCount: idea.ringCount,
    };

    await this.core.recordOperation({
      action: "market_list_idea",
      entityType: "market_item",
      entityId: id,
      actor,
      summary: `Shared '${idea.title}' at the Seed Stall (+30 Sunbeams)`,
      beforeSnapshot: null,
      afterSnapshot: { listingId: id, ideaId: idea.id },
    });

    return { listing, wallet, portablePacket };
  }
}
