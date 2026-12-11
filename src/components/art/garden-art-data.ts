/**
 * Art slot data — where each illustration lives, how big it is, and the
 * hand-placed particle choreography the sprites animate. No components here.
 */
import type { GrowthStage } from "@/contracts/types";

/** GrowthStage → transparent plant portrait. */
export const STAGE_ART_MAP: Record<GrowthStage, string> = {
  seed: "/art/stage-seed.webp",
  sprout: "/art/stage-sprout.webp",
  sapling: "/art/stage-sapling.webp",
  tree: "/art/stage-tree.webp",
  bloom: "/art/stage-bloom.webp",
  bulb: "/art/stage-bulb.webp",
};

export const STAGE_LABELS: Record<GrowthStage, string> = {
  seed: "Seed",
  sprout: "Sprout",
  sapling: "Sapling",
  tree: "Tree",
  bloom: "Bloom",
  bulb: "Dormant bulb",
};

/** The living journey, in order. `bulb` is a resting state outside it. */
export const GROWTH_JOURNEY: GrowthStage[] = ["seed", "sprout", "sapling", "tree", "bloom"];

/** Intrinsic pixel sizes, so sprites reserve their space before they load. */
export const STAGE_ART_SIZE: Record<GrowthStage, { w: number; h: number }> = {
  seed: { w: 344, h: 420 },
  sprout: { w: 214, h: 420 },
  sapling: { w: 282, h: 420 },
  tree: { w: 389, h: 420 },
  bloom: { w: 420, h: 398 },
  bulb: { w: 420, h: 389 },
};
export const GREENHOUSE_ART = { src: "/art/greenhouse-glass.webp", w: 273, h: 420, label: "Private greenhouse cloche" };
export const WATERING_CAN_ART = { src: "/art/watering-can.webp", w: 420, h: 397 };
export const BRASS_WATERING_CAN_ART = { src: "/art/upgrade-brass-can.webp", w: 420, h: 341 };
export const SPROUTLING_ART = { src: "/art/ai-gardener-sproutling.webp", w: 357, h: 420 };

/** Native transparent RGBA storybook character portraits for all 4 AI Gardener companions. */
export const COMPANION_ART = {
  sproutling: SPROUTLING_ART,
  bramble: { src: "/art/companion-bramble.webp", w: 397, h: 420 },
  pip: { src: "/art/companion-pip.webp", w: 420, h: 411 },
  barnaby: { src: "/art/companion-barnaby.webp", w: 350, h: 420 },
} as const;

/** Native transparent RGBA collectible sprites for the Seed Stall upgrades & mystery packets. */
export const STALL_UPGRADE_ART = {
  brass_can: BRASS_WATERING_CAN_ART,
  lanterns: { src: "/art/upgrade-lanterns.webp", w: 253, h: 420 },
  butterflies: { src: "/art/upgrade-butterflies.webp", w: 420, h: 345 },
  mystery_pack: { src: "/art/upgrade-mystery-pack.webp", w: 316, h: 420 },
} as const;

/** 16:9 storybook panoramas. `focus` keeps the subject in frame when cropped. */
export const WORLD_SCENES = {
  meadow: {
    src: "/art/garden-meadow-hero.webp",
    alt: "A sunlit meadow clearing: a great treehouse oak above spiral flower beds, a wooden path and a small glass greenhouse.",
    focus: "50% 58%",
    zoom: 1,
  },
  canopy: {
    src: "/art/canopy-tree-hero.webp",
    alt: "Golden-hour oak treehouse boughs linked by rope bridges, glowing parchment lanterns and glass sprout bottles.",
    focus: "50% 44%",
    zoom: 1,
  },
  "sky-lab": {
    src: "/art/weather-storm-lab.webp",
    alt: "Bramble the crow in aviator goggles watches a frosty storm cloud part as sunbeams reach a young sapling.",
    focus: "50% 50%",
    zoom: 1.07,
  },
  dew: {
    src: "/art/cross-pollinate-bee.webp",
    alt: "Pip the bee trails golden pollen between a blue bellflower and a tall sunflower in a dewy meadow.",
    focus: "50% 40%",
    zoom: 1,
  },
  conservatory: {
    src: "/art/writing-desk-studio.webp",
    alt: "A conservatory writing desk with an open sketchbook, a fountain pen, watercolors, tea and potted seedlings.",
    focus: "42% 60%",
    zoom: 1,
  },
  gate: {
    src: "/art/garden-gate-mcp.webp",
    alt: "A rose-covered wooden archway with two lanterns and a half-open garden gate onto a cobbled path.",
    focus: "50% 45%",
    zoom: 1,
  },
  market: {
    src: "/art/seed-stall-market.webp",
    alt: "A cozy seed stall under cherry blossoms, shelves of glowing seed jars and bunting, with two gardeners trading packets.",
    focus: "38% 55%",
    zoom: 1,
  },
} as const;

export type WorldSceneId = keyof typeof WORLD_SCENES;

/* ───────────── SVG shapes (drawn around the origin) ───────────── */

export const STAR = "M0-5 1.3-1.3 5 0 1.3 1.3 0 5-1.3 1.3-5 0-1.3-1.3Z";
export const TEAR = "M0-3.4C1.5-1.2 2.4.2 2.4 1.4a2.4 2.4 0 0 1-4.8 0C-2.4.2-1.5-1.2 0-3.4Z";
export const PETAL = "M0-4.5C2.6-2.6 2.6 2.6 0 4.5-2.6 2.6-2.6-2.6 0-4.5Z";

/* ───────────── Watering ritual. FX stage is 100×100; the plant fills x 17–83, y 33–100. ───────────── */

export const DROPLETS = [
  { x: 61, y: 28, dx: -6, dy: 20, delay: 0.9 },
  { x: 59, y: 30, dx: -11, dy: 26, delay: 0.98 },
  { x: 62, y: 29, dx: -3, dy: 30, delay: 1.06 },
  { x: 58, y: 31, dx: -15, dy: 22, delay: 1.14 },
  { x: 60, y: 30, dx: -8, dy: 34, delay: 1.2 },
  { x: 61, y: 31, dx: -12, dy: 30, delay: 1.28 },
  { x: 59, y: 29, dx: -4, dy: 24, delay: 1.34 },
];
export const SPLASHES = [{ rx: 13, delay: 1.3 }, { rx: 18, delay: 1.6 }, { rx: 23, delay: 1.9 }];
export const SPARKS = [
  { x: 27, y: 52, s: 1.1, delay: 1.7 },
  { x: 74, y: 58, s: 0.9, delay: 1.85 },
  { x: 40, y: 36, s: 0.7, delay: 2 },
  { x: 68, y: 80, s: 0.8, delay: 2.1 },
];
export const DEW = [{ x: 36, y: 50, s: 0.55, delay: 0 }, { x: 62, y: 44, s: 0.45, delay: 0.9 }, { x: 54, y: 66, s: 0.4, delay: 1.7 }];
export const PETALS = [
  { x: -30, y: -44, spin: -160 }, { x: -17, y: -58, spin: 120 }, { x: -6, y: -40, spin: -90 }, { x: 4, y: -62, spin: 200 },
  { x: 15, y: -46, spin: -140 }, { x: 27, y: -54, spin: 170 }, { x: 36, y: -36, spin: -110 }, { x: -38, y: -30, spin: 150 },
];

/* ───────────── Ambient meadow. Positions are % of the overlay; drift is px. ───────────── */

export const FIREFLIES = [
  { x: 9, y: 58, fx: 28, fy: -24, t: 9, d: 0 }, { x: 22, y: 30, fx: -20, fy: -16, t: 11, d: -3 },
  { x: 34, y: 72, fx: 24, fy: -30, t: 10, d: -6 }, { x: 47, y: 22, fx: 18, fy: 14, t: 12, d: -2 },
  { x: 58, y: 64, fx: -26, fy: -20, t: 9.5, d: -7 }, { x: 69, y: 38, fx: 22, fy: -18, t: 10.5, d: -4 },
  { x: 78, y: 76, fx: -18, fy: -28, t: 11.5, d: -1 }, { x: 88, y: 48, fx: -24, fy: 16, t: 9, d: -5 },
  { x: 94, y: 20, fx: -16, fy: 20, t: 12.5, d: -8 },
];
export const POLLEN = [
  { x: 14, y: 84, fx: 18, t: 12, d: -2 }, { x: 31, y: 90, fx: -12, t: 14, d: -8 }, { x: 52, y: 86, fx: 22, t: 11, d: -5 },
  { x: 66, y: 92, fx: -16, t: 13, d: -11 }, { x: 83, y: 88, fx: 12, t: 15, d: -1 },
];
export const LANTERNS = [{ x: 16, drop: 34, d: 0 }, { x: 50, drop: 22, d: -1.6 }, { x: 82, drop: 40, d: -3.1 }];
export const BUTTERFLIES = [
  { x: 24, y: 46, fx: 150, fy: -46, t: 17, d: -4, wing: "wing--plum" },
  { x: 62, y: 62, fx: -130, fy: -38, t: 21, d: -11, wing: "wing--sun" },
];
