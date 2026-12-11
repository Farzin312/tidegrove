import { z } from "zod";
import type { IdeaSummaryView } from "./types";

/**
 * Tidegrove Living Archipelago — Multi-Island World Map & Traversal Model.
 *
 * Islands are spatial memory palaces for the user's real life:
 *  - Hearth Isle (Home Sanctuary): active Idea Meadow, Sunlit Spring, Lantern Pier.
 *  - Tidemark Cove (Body & Endurance): coastal cliffs & turquoise tidepools mirroring 7-day Body Tide.
 *  - Atlas Sky-Spire (Learning Atlas): high cloud-terrace constellations for Learning Paths.
 *  - Wildrose Hollow (Habits & Mental Health): lantern-lit birch woods for habit roots & thorn alchemy.
 *  - User-Founded Venture / Cluster Islands: created by the user for major projects, books, or life themes,
 *    bound to real Idea tags and linked by golden sky-bridges when cross-island grafts exist.
 */

export type IslandBiomeId =
  | "ocean_meadow"
  | "coastal_cove"
  | "starlight_spire"
  | "wildrose_woods"
  | "alpine_atelier";

export type TravelVessel = "sky_skiff" | "cloud_glider" | "lantern_ferry";

export interface ArchipelagoIsland {
  id: string;
  name: string;
  subtitle: string;
  biome: IslandBiomeId;
  /** Real domain pillar or custom venture island. */
  pillar: "home" | "body" | "mastery" | "habits" | "venture";
  /** Optional tag filter linking this island to specific Idea Branch seeds. Empty = shows all active seeds. */
  ideaTagFilter: string[];
  /** Polar map position on the Sea Chart (angle in degrees, radius 0..100). */
  chartPos: { x: number; y: number };
  /** 3D biome palette overrides applied smoothly when the Sky-Skiff arrives! */
  biomePalette: {
    meadowTint: string;
    cliffTint: string;
    waterTint: string;
    accentHex: string;
  };
  /** Optional partner ecosystem link (contract-only, zero DB coupling). */
  partnerUrl?: string;
  partnerLabel?: string;
  /** Whether the user founded this custom island. */
  userFounded?: boolean;
  /** Calm fog-of-war status unlocked by real-life milestones (core islands always accessible to visit). */
  discoveryHint: string;
}

export const CustomIslandSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(2).max(48),
  subtitle: z.string().trim().max(120).default("Custom Idea Cluster Island"),
  biome: z.enum(["ocean_meadow", "coastal_cove", "starlight_spire", "wildrose_woods", "alpine_atelier"]).default("alpine_atelier"),
  ideaTagFilter: z.array(z.string().trim().min(1).max(32)).max(6).default([]),
});

export type CustomIslandSpec = z.infer<typeof CustomIslandSchema>;

export const CORE_ARCHIPELAGO_ISLANDS: ArchipelagoIsland[] = [
  {
    id: "hearth_isle",
    name: "Hearth Isle",
    subtitle: "Ocean Meadow & Home Sanctuary",
    biome: "ocean_meadow",
    pillar: "home",
    ideaTagFilter: [],
    chartPos: { x: 50, y: 52 },
    biomePalette: {
      meadowTint: "#74A859",
      cliffTint: "#9E7855",
      waterTint: "#4BA9D4",
      accentHex: "#E8B954",
    },
    discoveryHint: "Your home island — where daily Idea Seeds, Body Tide, and companions gather.",
  },
  {
    id: "tidemark_cove",
    name: "Tidemark Cove",
    subtitle: "Body Rhythm, Sleep & Endurance Cliffs",
    biome: "coastal_cove",
    pillar: "body",
    ideaTagFilter: ["health", "body", "fitness", "sleep", "tidemark", "energy"],
    chartPos: { x: 20, y: 34 },
    biomePalette: {
      meadowTint: "#78B36F",
      cliffTint: "#C4956E",
      waterTint: "#2FA4B8",
      accentHex: "#F0A84B",
    },
    partnerUrl: "https://tidemark-wheat.vercel.app",
    partnerLabel: "Open Live Tidemark ↗",
    discoveryHint: "Sails west to your coastal limestone sanctuary synced with Tidemark vitality.",
  },
  {
    id: "atlas_spire",
    name: "Atlas Sky-Spire",
    subtitle: "Learning Atlas Paths & Starlight Constellations",
    biome: "starlight_spire",
    pillar: "mastery",
    ideaTagFilter: ["learning", "systems", "ai", "architecture", "craft", "study"],
    chartPos: { x: 80, y: 28 },
    biomePalette: {
      meadowTint: "#58917D",
      cliffTint: "#7C798C",
      waterTint: "#3E79A8",
      accentHex: "#B5A0F0",
    },
    partnerUrl: "https://learning-atlas-kappa.vercel.app",
    partnerLabel: "Open Learning Atlas ↗",
    discoveryHint: "Ascends to floating stone terraces where built skills light permanent constellations.",
  },
  {
    id: "wildrose_hollow",
    name: "Wildrose Hollow",
    subtitle: "Calm Mental Health, Habits & Thorn Alchemy",
    biome: "wildrose_woods",
    pillar: "habits",
    ideaTagFilter: ["habits", "calm", "journal", "mindset", "focus", "reflection"],
    chartPos: { x: 24, y: 74 },
    biomePalette: {
      meadowTint: "#5A8E62",
      cliffTint: "#856B58",
      waterTint: "#4B8B9E",
      accentHex: "#E28E9A",
    },
    discoveryHint: "Quiet lantern woods where daily habits root deep and bad-habit urges soften into wildroses.",
  },
];

const BIOME_PALETTES: Record<IslandBiomeId, ArchipelagoIsland["biomePalette"]> = {
  ocean_meadow: { meadowTint: "#74A859", cliffTint: "#9E7855", waterTint: "#4BA9D4", accentHex: "#E8B954" },
  coastal_cove: { meadowTint: "#78B36F", cliffTint: "#C4956E", waterTint: "#2FA4B8", accentHex: "#F0A84B" },
  starlight_spire: { meadowTint: "#58917D", cliffTint: "#7C798C", waterTint: "#3E79A8", accentHex: "#B5A0F0" },
  wildrose_woods: { meadowTint: "#5A8E62", cliffTint: "#856B58", waterTint: "#4B8B9E", accentHex: "#E28E9A" },
  alpine_atelier: { meadowTint: "#4E8968", cliffTint: "#8C8478", waterTint: "#3F8CB2", accentHex: "#DFB25E" },
};

export function buildArchipelago(customIslands: CustomIslandSpec[] = []): ArchipelagoIsland[] {
  const slots = [
    { x: 78, y: 72 },
    { x: 52, y: 18 },
    { x: 50, y: 86 },
    { x: 14, y: 54 },
  ];
  const extras: ArchipelagoIsland[] = customIslands.map((spec, idx) => ({
    id: spec.id,
    name: spec.name,
    subtitle: spec.subtitle || "User-Founded Venture & Idea Island",
    biome: spec.biome,
    pillar: "venture",
    ideaTagFilter: spec.ideaTagFilter,
    chartPos: slots[idx % slots.length],
    biomePalette: BIOME_PALETTES[spec.biome],
    userFounded: true,
    discoveryHint: spec.ideaTagFilter.length
      ? `Dedicated island for #${spec.ideaTagFilter.join(" #")} ideas & branches.`
      : "Dedicated island founded by you for a focused life venture.",
  }));
  return [...CORE_ARCHIPELAGO_ISLANDS, ...extras];
}

/** Filters ideas belonging to a visited island (falls back gracefully to all ideas when an island has no tag matches yet). */
export function selectIslandIdeas(island: ArchipelagoIsland, allIdeas: IdeaSummaryView[]): {
  ideas: IdeaSummaryView[];
  matchedCount: number;
} {
  if (!island.ideaTagFilter.length) {
    return { ideas: allIdeas, matchedCount: allIdeas.length };
  }
  const needles = island.ideaTagFilter.map((t) => t.toLowerCase());
  const matched = allIdeas.filter((idea) => {
    const tags = idea.tags.map((t) => t.toLowerCase());
    const text = `${idea.title} ${idea.verbatimText}`.toLowerCase();
    return needles.some((n) => tags.includes(n) || text.includes(n));
  });
  return {
    ideas: matched.length > 0 ? matched : allIdeas.slice(0, 6),
    matchedCount: matched.length,
  };
}
