import { z } from "zod";
import type { IdeaSummaryView } from "./types";
import type { LifeSanctuaryState } from "./vitality";
import type { HabitSystemRecord, LearningNodeRecord, LifeQuestRecord } from "./quests";

/**
 * Tidegrove Wayfarer Character System & Real-Life Unlock Law.
 *
 * Starter expression is rich and personal from Day 1 (choose or craft your Wayfarer
 * right on the starting screen or live in 3D). Prestige garments, headgear, tools,
 * and traversal wings unlock STRICTLY through verified real-life milestones — never
 * through fake clicks or paid lootboxes.
 */

export type WayfarerHairStyle = "windswept" | "curly_crown" | "long_flow" | "short_crop" | "braided_bun";
export type WayfarerHeadgear = "blossom" | "sunhat" | "hood" | "sprout_leaf" | "starlight_circlet" | "wildrose_crown";
export type WayfarerTool = "lantern_crook" | "copper_wand" | "oak_staff" | "astrolabe_staff";
export type WayfarerFamiliar = "sproutling" | "pip" | "bramble" | "barnaby";
export type WayfarerEmote = "wave" | "reflect" | "lantern" | "celebrate";
export type WayfarerCloakId =
  | "meadow_sage"
  | "cobalt_indigo"
  | "terracotta_clay"
  | "oatmeal_linen"
  | "sunbreak_mantle"
  | "twilight_aurora";

export interface WayfarerProfile {
  archetypeId: string;
  wayfarerTitle: string;
  skinTone: string;
  hairStyle: WayfarerHairStyle;
  hairColor: string;
  cloakId: WayfarerCloakId;
  headgear: WayfarerHeadgear;
  tool: WayfarerTool;
  familiar: WayfarerFamiliar;
  /** True once user has reviewed or confirmed their Wayfarer (set at register or first studio save). */
  customized: boolean;
}

export const DEFAULT_WAYFARER_PROFILE: WayfarerProfile = {
  archetypeId: "meadow_botanist",
  wayfarerTitle: "Meadow Botanist",
  skinTone: "#F5CFA8",
  hairStyle: "windswept",
  hairColor: "#7A4F35",
  cloakId: "meadow_sage",
  headgear: "blossom",
  tool: "lantern_crook",
  familiar: "sproutling",
  customized: false,
};

export const WayfarerProfileSchema = z.object({
  archetypeId: z.string().trim().min(1).max(48).default("meadow_botanist"),
  wayfarerTitle: z.string().trim().min(1).max(48).default("Meadow Botanist"),
  skinTone: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#F5CFA8"),
  hairStyle: z.enum(["windswept", "curly_crown", "long_flow", "short_crop", "braided_bun"]).default("windswept"),
  hairColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#7A4F35"),
  cloakId: z
    .enum([
      "meadow_sage",
      "cobalt_indigo",
      "terracotta_clay",
      "oatmeal_linen",
      "sunbreak_mantle",
      "twilight_aurora",
    ])
    .default("meadow_sage"),
  headgear: z
    .enum(["blossom", "sunhat", "hood", "sprout_leaf", "starlight_circlet", "wildrose_crown"])
    .default("blossom"),
  tool: z.enum(["lantern_crook", "copper_wand", "oak_staff", "astrolabe_staff"]).default("lantern_crook"),
  familiar: z.enum(["sproutling", "pip", "bramble", "barnaby"]).default("sproutling"),
  customized: z.boolean().default(true),
});

export interface WayfarerArchetype {
  id: string;
  name: string;
  tagline: string;
  focusPillar: "mind" | "body" | "mastery" | "habits" | "craft";
  profile: WayfarerProfile;
}

export const WAYFARER_ARCHETYPES: WayfarerArchetype[] = [
  {
    id: "meadow_botanist",
    name: "Meadow Botanist",
    tagline: "Tends living ideas patiently from quiet acorn to branching oak.",
    focusPillar: "mind",
    profile: {
      archetypeId: "meadow_botanist",
      wayfarerTitle: "Meadow Botanist",
      skinTone: "#F5CFA8",
      hairStyle: "windswept",
      hairColor: "#7A4F35",
      cloakId: "meadow_sage",
      headgear: "blossom",
      tool: "lantern_crook",
      familiar: "sproutling",
      customized: true,
    },
  },
  {
    id: "starlight_archivist",
    name: "Starlight Archivist",
    tagline: "Charts Learning Atlas paths and turns study into built mastery.",
    focusPillar: "mastery",
    profile: {
      archetypeId: "starlight_archivist",
      wayfarerTitle: "Starlight Archivist",
      skinTone: "#E6B98E",
      hairStyle: "braided_bun",
      hairColor: "#2C2836",
      cloakId: "cobalt_indigo",
      headgear: "hood",
      tool: "oak_staff",
      familiar: "bramble",
      customized: true,
    },
  },
  {
    id: "tide_runner",
    name: "Sunlit Tide Runner",
    tagline: "Builds real-life stamina, sleep rhythm, and steady Tidemark aura.",
    focusPillar: "body",
    profile: {
      archetypeId: "tide_runner",
      wayfarerTitle: "Sunlit Tide Runner",
      skinTone: "#C68B59",
      hairStyle: "short_crop",
      hairColor: "#3D291C",
      cloakId: "terracotta_clay",
      headgear: "sunhat",
      tool: "copper_wand",
      familiar: "pip",
      customized: true,
    },
  },
  {
    id: "hearth_artisan",
    name: "Hearth Artisan",
    tagline: "Shapes essays, deep craft, and calm daily systems that stick.",
    focusPillar: "craft",
    profile: {
      archetypeId: "hearth_artisan",
      wayfarerTitle: "Hearth Artisan",
      skinTone: "#8D5B3E",
      hairStyle: "curly_crown",
      hairColor: "#1F1A17",
      cloakId: "oatmeal_linen",
      headgear: "sprout_leaf",
      tool: "lantern_crook",
      familiar: "barnaby",
      customized: true,
    },
  },
  {
    id: "sky_navigator",
    name: "Sky-Skiff Navigator",
    tagline: "Sails between venture islands grafting unexpected cross-pollinations.",
    focusPillar: "mind",
    profile: {
      archetypeId: "sky_navigator",
      wayfarerTitle: "Sky-Skiff Navigator",
      skinTone: "#F8DEC3",
      hairStyle: "long_flow",
      hairColor: "#A95B34",
      cloakId: "cobalt_indigo",
      headgear: "sunhat",
      tool: "copper_wand",
      familiar: "pip",
      customized: true,
    },
  },
  {
    id: "briar_keeper",
    name: "Wildrose Keeper",
    tagline: "Faces distractions honestly and composts thorns into calm focus.",
    focusPillar: "habits",
    profile: {
      archetypeId: "briar_keeper",
      wayfarerTitle: "Wildrose Keeper",
      skinTone: "#D7A276",
      hairStyle: "long_flow",
      hairColor: "#4F3B52",
      cloakId: "meadow_sage",
      headgear: "hood",
      tool: "oak_staff",
      familiar: "sproutling",
      customized: true,
    },
  },
];

export const WAYFARER_SKIN_TONES = [
  { id: "porcelain", label: "Warm Ivory", hex: "#F8DEC3" },
  { id: "apricot", label: "Sunlit Peach", hex: "#F5CFA8" },
  { id: "honey", label: "Golden Honey", hex: "#E6B98E" },
  { id: "amber", label: "Warm Amber", hex: "#D7A276" },
  { id: "sienna", label: "Cinnamon", hex: "#C68B59" },
  { id: "umber", label: "Deep Umber", hex: "#8D5B3E" },
] as const;

export const WAYFARER_HAIR_STYLES: Array<{ id: WayfarerHairStyle; label: string }> = [
  { id: "windswept", label: "Windswept" },
  { id: "curly_crown", label: "Curly Crown" },
  { id: "long_flow", label: "Long Flowing" },
  { id: "short_crop", label: "Short Crop" },
  { id: "braided_bun", label: "Topknot Braid" },
];

export const WAYFARER_HAIR_COLORS = [
  { id: "chestnut", label: "Chestnut", hex: "#7A4F35" },
  { id: "espresso", label: "Espresso", hex: "#2A1F1A" },
  { id: "midnight", label: "Night Ink", hex: "#2C2836" },
  { id: "auburn", label: "Autumn Copper", hex: "#A95B34" },
  { id: "wheat", label: "Sun Wheat", hex: "#D6A85B" },
  { id: "plum", label: "Mulberry", hex: "#4F3B52" },
  { id: "silver", label: "Moon Silver", hex: "#C8CCD4" },
] as const;

export interface CloakOption {
  id: WayfarerCloakId;
  label: string;
  primaryHex: string;
  accentHex: string;
  trimHex: string;
  unlockKey?: RealLifeUnlockKey;
}

export const WAYFARER_CLOAKS: CloakOption[] = [
  { id: "meadow_sage", label: "Meadow Sage", primaryHex: "#4D7E5C", accentHex: "#78A984", trimHex: "#E9B954" },
  { id: "cobalt_indigo", label: "Harbor Indigo", primaryHex: "#385A7C", accentHex: "#5B84AA", trimHex: "#E6C77E" },
  { id: "terracotta_clay", label: "Terracotta Clay", primaryHex: "#A8563A", accentHex: "#CE7D5D", trimHex: "#F3D9A4" },
  { id: "oatmeal_linen", label: "Oatmeal Linen", primaryHex: "#C7B89E", accentHex: "#E3D8C3", trimHex: "#7A593A" },
  { id: "sunbreak_mantle", label: "Sunbreak Mantle", primaryHex: "#C88424", accentHex: "#E6B254", trimHex: "#FFF4D1", unlockKey: "body_tide_steady" },
  { id: "twilight_aurora", label: "Aurora Weave", primaryHex: "#2E5E68", accentHex: "#5EA69D", trimHex: "#EED68A", unlockKey: "sky_mastery_built" },
];

export interface HeadgearOption {
  id: WayfarerHeadgear;
  label: string;
  unlockKey?: RealLifeUnlockKey;
}

export const WAYFARER_HEADGEAR: HeadgearOption[] = [
  { id: "blossom", label: "Meadow Blossom" },
  { id: "sunhat", label: "Woven Sunhat" },
  { id: "hood", label: "Traveler Hood" },
  { id: "sprout_leaf", label: "Sprout Leaf" },
  { id: "starlight_circlet", label: "Starlight Circlet", unlockKey: "sky_mastery_built" },
  { id: "wildrose_crown", label: "Wildrose Crown", unlockKey: "thorns_composted" },
];

export interface ToolOption {
  id: WayfarerTool;
  label: string;
  detail: string;
  unlockKey?: RealLifeUnlockKey;
}

export const WAYFARER_TOOLS: ToolOption[] = [
  { id: "lantern_crook", label: "Brass Lantern Crook", detail: "Warm firefly lantern that brightens dark thoughts." },
  { id: "copper_wand", label: "Copper Dew Wand", detail: "Channels gentle spring rain into growing seeds." },
  { id: "oak_staff", label: "Carved Oak Staff", detail: "Grounded walking stave with meadow leaf finial." },
  { id: "astrolabe_staff", label: "Canopy Astrolabe", detail: "Spinning brass rings earned by growing an Idea to Tree or Bloom.", unlockKey: "idea_canopy_grown" },
];

export const WAYFARER_FAMILIARS: Array<{ id: WayfarerFamiliar; label: string; role: string; art: string }> = [
  { id: "sproutling", label: "Sproutling", role: "Daily Capture & Gentle Surfacing", art: "/art/ai-gardener-sproutling.webp" },
  { id: "pip", label: "Pip", role: "Cross-Pollinator & Idea Grafter", art: "/art/companion-pip.webp" },
  { id: "bramble", label: "Bramble", role: "Pre-Mortem & Learning Atlas Guide", art: "/art/companion-bramble.webp" },
  { id: "barnaby", label: "Barnaby", role: "Archivist & MCP Gate Steward", art: "/art/companion-barnaby.webp" },
];

export type RealLifeUnlockKey =
  | "body_tide_steady"
  | "idea_canopy_grown"
  | "sky_mastery_built"
  | "thorns_composted"
  | "cloud_glider_wings";

export interface RealLifeUnlockStatus {
  key: RealLifeUnlockKey;
  title: string;
  rewardLabel: string;
  requirement: string;
  progressText: string;
  unlocked: boolean;
  ratio: number;
}

export interface RealLifeEvidenceInput {
  lifeState?: LifeSanctuaryState | null;
  ideas: IdeaSummaryView[];
  learningNodes: LearningNodeRecord[];
  habits: HabitSystemRecord[];
  quests: LifeQuestRecord[];
  /**
   * Server-verified counts strictly from append-only `life_events` (starter fixtures never write life_events).
   * Prevents Day-1 starter fixtures from handing out unearned unlocks!
   */
  verifiedEvents?: {
    thornCompostDays: number;
    builtSkillsLogged: number;
    userGrownIdeas: number;
    userBloomedQuests: number;
  };
}

/**
 * Pure deterministic unlock evaluator.
 * Every prestige garment, tool, and flight upgrade requires verifiable real-life state
 * (backed by append-only `life_events` so starter fixtures can NEVER hand out fake Day-1 unlocks).
 */
export function evaluateRealLifeUnlocks(input: RealLifeEvidenceInput): Record<RealLifeUnlockKey, RealLifeUnlockStatus> {
  const auraPct = Math.round((input.lifeState?.vitalityAura ?? 0.35) * 100);
  const ev = input.verifiedEvents;
  const grownIdeas = ev
    ? ev.userGrownIdeas
    : input.ideas.filter((i) => (i.growthStage === "tree" || i.growthStage === "bloom") && !i.id.includes("idea_")).length;
  const builtSkills = ev
    ? ev.builtSkillsLogged
    : input.learningNodes.filter((n) => (n.level === "built" || n.level === "mastered") && !n.id.includes("learn_")).length;
  const compostedDays = ev ? ev.thornCompostDays : 0;
  const bloomQuests = ev
    ? ev.userBloomedQuests
    : input.quests.filter((q) => (q.stage === "tree" || q.stage === "bloom") && q.targetValue !== q.startValue && !q.id.includes("quest_")).length;

  const bodyUnlocked = auraPct >= 65;
  const canopyUnlocked = grownIdeas >= 1;
  const masteryUnlocked = builtSkills >= 2;
  const thornsUnlocked = compostedDays >= 3;
  const gliderUnlocked = (bodyUnlocked && canopyUnlocked) || (masteryUnlocked && bloomQuests >= 1);

  return {
    body_tide_steady: {
      key: "body_tide_steady",
      title: "Steady Body Tide",
      rewardLabel: "Sunbreak Mantle Cloak",
      requirement: "Reach 65%+ 7-day Tidemark Body Tide across multiple real days of sleep, movement, fuel & hydration.",
      progressText: `${auraPct}% / 65% Body Tide`,
      unlocked: bodyUnlocked,
      ratio: Math.min(1, auraPct / 65),
    },
    idea_canopy_grown: {
      key: "idea_canopy_grown",
      title: "Living Canopy",
      rewardLabel: "Canopy Astrolabe Staff",
      requirement: "Grow one of your own Idea Branches to Tree or Bloom through real multi-day tending.",
      progressText: `${grownIdeas} / 1 Tree or Bloom`,
      unlocked: canopyUnlocked,
      ratio: Math.min(1, grownIdeas / 1),
    },
    sky_mastery_built: {
      key: "sky_mastery_built",
      title: "Verified Craft",
      rewardLabel: "Starlight Circlet & Aurora Weave",
      requirement: "Advance 2 Learning Atlas skills to Built or Mastered with verified build evidence.",
      progressText: `${builtSkills} / 2 Verified Skills`,
      unlocked: masteryUnlocked,
      ratio: Math.min(1, builtSkills / 2),
    },
    thorns_composted: {
      key: "thorns_composted",
      title: "Thorn Alchemy",
      rewardLabel: "Wildrose Crown",
      requirement: "Redirect bad-habit urges honestly on 3 separate calendar days.",
      progressText: `${compostedDays} / 3 Separate Days`,
      unlocked: thornsUnlocked,
      ratio: Math.min(1, compostedDays / 3),
    },
    cloud_glider_wings: {
      key: "cloud_glider_wings",
      title: "Horizon Voyager",
      rewardLabel: "Cloud-Glider Wings for Archipelago Flight",
      requirement: "Pair Steady Body Tide with a Living Canopy (or Verified Craft + a grown Life Aim).",
      progressText: gliderUnlocked ? "Unlocked for Archipelago Flights" : "Keep tending Body + Ideas",
      unlocked: gliderUnlocked,
      ratio: gliderUnlocked ? 1 : Math.min(0.95, (bodyUnlocked ? 0.5 : (auraPct / 65) * 0.45) + (canopyUnlocked ? 0.5 : 0)),
    },
  };
}
