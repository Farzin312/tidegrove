export type SeedSpecies =
  | "spark_acorn"
  | "venture_sunflower"
  | "story_moonpetal"
  | "philosophy_sage"
  | "private_crystal"
  | "hybrid_graft";

export interface SeedSpeciesMeta {
  id: SeedSpecies;
  label: string;
  shortLabel: string;
  mood: string;
  accentToken: string;
  softToken: string;
  idealRitual: string;
}

export const SEED_SPECIES: Record<SeedSpecies, SeedSpeciesMeta> = {
  spark_acorn: {
    id: "spark_acorn",
    label: "Acorn Spark",
    shortLabel: "Spark",
    mood: "Quick everyday observation or curiosity",
    accentToken: "var(--color-accent-leaf)",
    softToken: "var(--color-tint-leaf)",
    idealRitual: "Water with one follow-up question",
  },
  venture_sunflower: {
    id: "venture_sunflower",
    label: "Sunburst Venture",
    shortLabel: "Venture",
    mood: "Product, project, or practical ambition",
    accentToken: "var(--color-accent-sun)",
    softToken: "var(--color-tint-sun)",
    idealRitual: "Test in Bramble's Sky Lab",
  },
  story_moonpetal: {
    id: "story_moonpetal",
    label: "Moonpetal Story",
    shortLabel: "Story",
    mood: "Fiction, character, scene, or metaphor",
    accentToken: "var(--color-accent-plum)",
    softToken: "var(--color-tint-plum)",
    idealRitual: "Cross-pollinate in Morning Dew",
  },
  philosophy_sage: {
    id: "philosophy_sage",
    label: "Sage Inquiry",
    shortLabel: "Inquiry",
    mood: "Essay thesis, belief, or counter-question",
    accentToken: "var(--color-accent-sky)",
    softToken: "var(--color-tint-sky)",
    idealRitual: "Grow a counter-branch in Canopy",
  },
  private_crystal: {
    id: "private_crystal",
    label: "Crystal Cloche",
    shortLabel: "Private",
    mood: "Personal reflection behind frosted glass",
    accentToken: "var(--color-accent-frost)",
    softToken: "var(--color-tint-frost)",
    idealRitual: "Protected inside Private Greenhouse",
  },
  hybrid_graft: {
    id: "hybrid_graft",
    label: "Wild Graft",
    shortLabel: "Hybrid",
    mood: "Rare cross-pollinated union of two ideas",
    accentToken: "var(--color-accent-berry)",
    softToken: "var(--color-tint-berry)",
    idealRitual: "Harvest into Conservatory Writing",
  },
};

export function inferSeedSpecies(input: {
  tags?: string[];
  text?: string;
  grafted?: boolean;
  clientReadable?: boolean;
}): SeedSpecies {
  if (input.clientReadable === false) return "private_crystal";
  if (input.grafted) return "hybrid_graft";
  const hay = `${(input.tags ?? []).join(" ")} ${input.text ?? ""}`.toLowerCase();
  if (/(story|fiction|novel|baker|character|poem|world|plot)/.test(hay)) {
    return "story_moonpetal";
  }
  if (/(product|startup|app|build|venture|business|launch|architecture|protocol|tool)/.test(hay)) {
    return "venture_sunflower";
  }
  if (/(curiosity|philosophy|essay|believe|truth|education|learning|question|ethics)/.test(hay)) {
    return "philosophy_sage";
  }
  return "spark_acorn";
}

export type WateringCanTier = "tin" | "brass" | "starlight";

export interface GardenWallet {
  sunbeams: number;
  dewdrops: number;
  wateringCanTier: WateringCanTier;
  unlockedUpgrades: string[];
  totalWaterings: number;
}

export interface MarketCatalogItem {
  id: string;
  kind: "upgrade" | "seed_pack" | "community_idea" | "user_listing";
  title: string;
  subtitle: string;
  description: string;
  species: SeedSpecies;
  currency: "sunbeams" | "dewdrops";
  price: number;
  sellerLabel: string;
  sourceIdeaId: string | null;
  owned: boolean;
  payloadSeedText: string | null;
  payloadTags: string[];
  createdAt: string;
}

export interface WateringResult {
  idea: import("./types").IdeaSummaryView;
  previousStage: import("./types").GrowthStage;
  newStage: import("./types").GrowthStage;
  leveledUp: boolean;
  adoptedProvisional: boolean;
  reward: {
    dewdrops: number;
    sunbeams: number;
    celebrationText: string;
  };
  wallet: GardenWallet;
  operationId: string;
}

export interface GardenerToolTrace {
  toolName: string;
  arguments: Record<string, unknown>;
  ok: boolean;
  summary: string;
  rawResult: unknown;
}

export interface GardenerTurnResponse {
  companionId: "sproutling" | "bramble" | "pip" | "barnaby";
  reply: string;
  mcpTraces: GardenerToolTrace[];
  affectedIdeaIds: string[];
  suggestedFollowUps: string[];
  desk?: import("./spoken-study").VoiceBookmark;
  wallet: GardenWallet;
}
