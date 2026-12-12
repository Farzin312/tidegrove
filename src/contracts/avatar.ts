import { z } from "zod";
import type { RealLifeUnlockKey } from "./real-life-unlocks";

export * from "./real-life-unlocks";

/** Appearance, starting choices and compatibility with older Wayfarer profiles. */
export type WayfarerHairStyle = "windswept" | "curly_crown" | "long_flow" | "short_crop" | "braided_bun";
export type WayfarerPresentation = "male" | "female" | "neutral";
/** Backstory keys; narrative copy lives in `./origins` (ORIGINS). */
export type WayfarerOriginId = "promise" | "wonder" | "repair";

export const WAYFARER_PRESENTATION_IDS = ["male", "female", "neutral"] as const satisfies readonly WayfarerPresentation[];
export const WAYFARER_ORIGIN_IDS = ["promise", "wonder", "repair"] as const satisfies readonly WayfarerOriginId[];
export const WAYFARER_HAIR_STYLE_IDS = [
  "windswept",
  "curly_crown",
  "long_flow",
  "short_crop",
  "braided_bun",
] as const satisfies readonly WayfarerHairStyle[];

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;
export type WayfarerHeadgear = "none" | "blossom" | "sunhat" | "hood" | "sprout_leaf" | "starlight_circlet" | "wildrose_crown";
export type WayfarerTool = "lantern_crook" | "copper_wand" | "oak_staff" | "astrolabe_staff" | "tide_orb" | "signal_orb";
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
  /** Body/face presentation for the rig. Absent on legacy saves (renders as neutral). */
  presentation?: WayfarerPresentation;
  /** `#RRGGBB` iris color. Absent on legacy saves. */
  eyeColor?: string;
  /** Chosen backstory (see `ORIGINS` in `./origins`). Absent until the player picks one. */
  origin?: WayfarerOriginId;
  /** True once user has reviewed or confirmed their Wayfarer (set at register or first studio save). */
  customized: boolean;
}

/** Elegant dark, windswept indigo mage — the look every brand-new Wayfarer starts with. */
export const DEFAULT_WAYFARER_PROFILE: WayfarerProfile = {
  archetypeId: "indigo_mage",
  wayfarerTitle: "Indigo Wind Mage",
  skinTone: "#E6B98E",
  hairStyle: "windswept",
  hairColor: "#1E1B2E",
  cloakId: "cobalt_indigo",
  headgear: "none",
  tool: "oak_staff",
  familiar: "sproutling",
  presentation: "neutral",
  eyeColor: "#6E5BA8",
  customized: false,
};

/**
 * The starter look shipped before the indigo mage. Saves that still hold exactly this look
 * and were never customized are upgraded to the new default by `resolveWayfarerProfile`.
 */
export const LEGACY_DEFAULT_WAYFARER_PROFILE: WayfarerProfile = {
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
  archetypeId: z.string().trim().min(1).max(48).default(DEFAULT_WAYFARER_PROFILE.archetypeId),
  wayfarerTitle: z.string().trim().min(1).max(48).default(DEFAULT_WAYFARER_PROFILE.wayfarerTitle),
  skinTone: z.string().regex(HEX_COLOR).default(DEFAULT_WAYFARER_PROFILE.skinTone),
  hairStyle: z.enum(WAYFARER_HAIR_STYLE_IDS).default(DEFAULT_WAYFARER_PROFILE.hairStyle),
  hairColor: z.string().regex(HEX_COLOR).default(DEFAULT_WAYFARER_PROFILE.hairColor),
  cloakId: z
    .enum([
      "meadow_sage",
      "cobalt_indigo",
      "terracotta_clay",
      "oatmeal_linen",
      "sunbreak_mantle",
      "twilight_aurora",
    ])
    .default(DEFAULT_WAYFARER_PROFILE.cloakId),
  headgear: z
    .enum(["none", "blossom", "sunhat", "hood", "sprout_leaf", "starlight_circlet", "wildrose_crown"])
    .default(DEFAULT_WAYFARER_PROFILE.headgear),
  tool: z.enum(["lantern_crook", "copper_wand", "oak_staff", "astrolabe_staff", "tide_orb", "signal_orb"]).default(DEFAULT_WAYFARER_PROFILE.tool),
  familiar: z.enum(["sproutling", "pip", "bramble", "barnaby"]).default(DEFAULT_WAYFARER_PROFILE.familiar),
  presentation: z.enum(WAYFARER_PRESENTATION_IDS).optional(),
  eyeColor: z.string().regex(HEX_COLOR).optional(),
  origin: z.enum(WAYFARER_ORIGIN_IDS).optional(),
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
    id: "indigo_mage",
    name: "Indigo Wind Mage",
    tagline: "Reads the night winds and turns quiet study into luminous craft.",
    focusPillar: "mastery",
    profile: { ...DEFAULT_WAYFARER_PROFILE, customized: true },
  },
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

export interface WayfarerSwatch {
  id: string;
  label: string;
  hex: string;
}

export const WAYFARER_SKIN_TONES: readonly WayfarerSwatch[] = [
  { id: "moonlit", label: "Moonlit Pearl", hex: "#FBE7D5" },
  { id: "porcelain", label: "Warm Ivory", hex: "#F8DEC3" },
  { id: "apricot", label: "Sunlit Peach", hex: "#F5CFA8" },
  { id: "honey", label: "Golden Honey", hex: "#E6B98E" },
  { id: "amber", label: "Warm Amber", hex: "#D7A276" },
  { id: "sienna", label: "Cinnamon", hex: "#C68B59" },
  { id: "chestnut", label: "Chestnut", hex: "#A86E4C" },
  { id: "umber", label: "Deep Umber", hex: "#8D5B3E" },
  { id: "cocoa", label: "Rich Cocoa", hex: "#6B4330" },
  { id: "ebony", label: "Ebony", hex: "#4A2E22" },
];

export const WAYFARER_PRESENTATIONS: Array<{ id: WayfarerPresentation; label: string; detail: string }> = [
  { id: "male", label: "Male", detail: "Broader shoulders, stronger brow" },
  { id: "female", label: "Female", detail: "Softer jaw, lighter frame" },
  { id: "neutral", label: "Neutral", detail: "Balanced, androgynous build" },
];

export const WAYFARER_HAIR_STYLES: Array<{ id: WayfarerHairStyle; label: string }> = [
  { id: "windswept", label: "Windswept" },
  { id: "curly_crown", label: "Curly Crown" },
  { id: "long_flow", label: "Long Flowing" },
  { id: "short_crop", label: "Short Crop" },
  { id: "braided_bun", label: "Topknot Braid" },
];

export const WAYFARER_HAIR_COLORS: readonly WayfarerSwatch[] = [
  { id: "raven_indigo", label: "Raven Indigo", hex: "#1E1B2E" },
  { id: "espresso", label: "Espresso", hex: "#2A1F1A" },
  { id: "midnight", label: "Night Ink", hex: "#2C2836" },
  { id: "storm", label: "Storm Blue", hex: "#2F4A6B" },
  { id: "chestnut", label: "Chestnut", hex: "#7A4F35" },
  { id: "auburn", label: "Autumn Copper", hex: "#A95B34" },
  { id: "ember", label: "Ember Red", hex: "#8E2F25" },
  { id: "wheat", label: "Sun Wheat", hex: "#D6A85B" },
  { id: "rose_gold", label: "Rose Gold", hex: "#C98B7A" },
  { id: "plum", label: "Mulberry", hex: "#4F3B52" },
  { id: "lilac", label: "Twilight Lilac", hex: "#9A86B8" },
  { id: "sea_glass", label: "Sea Glass", hex: "#5E8F86" },
  { id: "silver", label: "Moon Silver", hex: "#C8CCD4" },
  { id: "snow", label: "First Snow", hex: "#EDEAE4" },
];

export const WAYFARER_EYE_COLORS: readonly WayfarerSwatch[] = [
  { id: "amethyst", label: "Amethyst", hex: "#6E5BA8" },
  { id: "deep_brown", label: "Deep Brown", hex: "#4A2F1E" },
  { id: "hazel", label: "Hazel", hex: "#8A6A34" },
  { id: "amber", label: "Lantern Amber", hex: "#B7791F" },
  { id: "forest", label: "Forest Green", hex: "#3F6B45" },
  { id: "sea", label: "Sea Blue", hex: "#2F6F9A" },
  { id: "ice", label: "Glacier Blue", hex: "#8FB8D6" },
  { id: "storm_grey", label: "Storm Grey", hex: "#6B7480" },
  { id: "ink", label: "Ink Black", hex: "#1C1A22" },
];

/** Returns `#RRGGBB` (uppercase) for any 3/6-digit hex input, otherwise null. */
export function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim().replace(/^#/, "");
  if (/^[0-9A-Fa-f]{3}$/.test(raw)) {
    return `#${raw.split("").map((c) => c + c).join("").toUpperCase()}`;
  }
  return /^[0-9A-Fa-f]{6}$/.test(raw) ? `#${raw.toUpperCase()}` : null;
}

export function sameHexColor(a: string | undefined, b: string | undefined): boolean {
  const na = normalizeHexColor(a);
  return na !== null && na === normalizeHexColor(b);
}

/** Finds the named swatch for a color, or null when it is a custom pick. */
export function findSwatch(swatches: readonly WayfarerSwatch[], hex: string | undefined): WayfarerSwatch | null {
  return swatches.find((s) => sameHexColor(s.hex, hex)) ?? null;
}

/**
 * Applies an archetype preset while keeping the player's personal identity choices:
 * skin tone, presentation, eye color, and backstory origin always survive a preset swap.
 */
export function applyArchetypePreset(current: WayfarerProfile, archetype: WayfarerArchetype): WayfarerProfile {
  const next: WayfarerProfile = {
    ...archetype.profile,
    skinTone: current.skinTone,
    customized: true,
  };
  const presentation = current.presentation ?? archetype.profile.presentation;
  const eyeColor = current.eyeColor ?? archetype.profile.eyeColor;
  if (presentation) next.presentation = presentation;
  else delete next.presentation;
  if (eyeColor) next.eyeColor = eyeColor;
  else delete next.eyeColor;
  if (current.origin) next.origin = current.origin;
  else delete next.origin;
  return next;
}

const LOOK_KEYS = [
  "archetypeId",
  "wayfarerTitle",
  "skinTone",
  "hairStyle",
  "hairColor",
  "cloakId",
  "headgear",
  "tool",
  "familiar",
] as const satisfies ReadonlyArray<keyof WayfarerProfile>;

function isUntouchedLegacyDefault(raw: Record<string, unknown>): boolean {
  if (raw.customized === true) return false;
  if (raw.presentation !== undefined || raw.eyeColor !== undefined || raw.origin !== undefined) return false;
  return LOOK_KEYS.every((key) => raw[key] === undefined || raw[key] === LEGACY_DEFAULT_WAYFARER_PROFILE[key]);
}

/**
 * Tolerant loader for stored Wayfarer profiles (old saves, partial MCP patches, hand-edited JSON).
 * - Missing/invalid fields fall back field-by-field to `DEFAULT_WAYFARER_PROFILE`.
 * - A never-customized save that still holds the legacy Meadow Botanist starter upgrades to the
 *   new indigo mage default; anything the player actually chose is retained verbatim.
 * - `origin` is never invented: it stays absent until the player picks one.
 */
export function resolveWayfarerProfile(raw: unknown): WayfarerProfile {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ...DEFAULT_WAYFARER_PROFILE };
  const source = raw as Record<string, unknown>;
  if (isUntouchedLegacyDefault(source)) return { ...DEFAULT_WAYFARER_PROFILE };
  const shape = WayfarerProfileSchema.shape;
  const out: Record<string, unknown> = { ...DEFAULT_WAYFARER_PROFILE };
  for (const key of Object.keys(shape) as Array<keyof typeof shape>) {
    if (source[key] === undefined) continue;
    const parsed = shape[key].safeParse(source[key]);
    if (parsed.success && parsed.data !== undefined) out[key] = parsed.data;
  }
  for (const key of ["skinTone", "hairColor", "eyeColor"] as const) {
    const hex = normalizeHexColor(out[key]);
    if (hex) out[key] = hex;
  }
  if (typeof source.customized !== "boolean") out.customized = DEFAULT_WAYFARER_PROFILE.customized;
  return out as unknown as WayfarerProfile;
}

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
  { id: "none", label: "No headwear" },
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
  { id: "tide_orb", label: "Tideglass Orb", detail: "A pearl floats inside a moving tide. Water and climate skills strengthen Ward." },
  { id: "signal_orb", label: "Signal Orb", detail: "An ember circled by coded lights. Logic and programming strengthen Nova." },
  { id: "astrolabe_staff", label: "Canopy Astrolabe", detail: "Spinning brass rings earned by growing an Idea to Tree or Bloom.", unlockKey: "idea_canopy_grown" },
];

export const WAYFARER_FAMILIARS: Array<{ id: WayfarerFamiliar; label: string; role: string; art: string }> = [
  { id: "sproutling", label: "Sproutling", role: "Daily Capture & Gentle Surfacing", art: "/art/ai-gardener-sproutling.webp" },
  { id: "pip", label: "Pip", role: "Cross-Pollinator & Idea Grafter", art: "/art/companion-pip.webp" },
  { id: "bramble", label: "Bramble", role: "Pre-Mortem & Learning Atlas Guide", art: "/art/companion-bramble.webp" },
  { id: "barnaby", label: "Barnaby", role: "Archivist & MCP Gate Steward", art: "/art/companion-barnaby.webp" },
];
