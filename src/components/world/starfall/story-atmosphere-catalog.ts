import { normalizeSceneKey } from "./scene-key";
import type { ArcPalette } from "./story-performance";
import { beacon, botanical, dust, glow, mist, rain, stars, water } from "./story-atmosphere-layers";
import type { AtmosphereLayerSpec } from "./story-atmosphere-layers";
import { REALM_ATMOSPHERES } from "./story-atmosphere-realms";

export type { AtmosphereLayerKind, AtmosphereLayerSpec, AtmosphereToken } from "./story-atmosphere-layers";

export interface SceneAtmosphereSpec {
  key: string;
  palette: ArcPalette;
  label: string;
  layers: readonly AtmosphereLayerSpec[];
}

/**
 * Curated layered atmospheric plates covering every campaign, place, shore, and Atlas realm plate.
 * Focal coordinates align with the actual watercolor artwork in `public/art/starfall/`.
 */
export const STORY_ATMOSPHERE_CATALOG: Record<string, SceneAtmosphereSpec> = {
  // ─── Campaign top-level plates ───
  pier: {
    key: "pier",
    palette: "tide",
    label: "Dusk lantern and lake mist on Lantern Pier",
    layers: [
      glow(47, 34, "firefly", 1.05, 5.2),
      water(12, "gold", 6.2),
      mist(38, 52, 3, "mist", 24),
      stars(26, 5, "haze"),
    ],
  },
  ledger: {
    key: "ledger",
    palette: "hearth",
    label: "Candlelit ink dust over the ferry ledger",
    layers: [
      glow(62, 36, "firefly", 1.1, 4.8),
      dust(18, 84, 16, 72, 6, "gold", 11.5),
    ],
  },
  answer: {
    key: "answer",
    palette: "starlight",
    label: "Answering lantern beacon across the night water",
    layers: [
      glow(64, 48, "firefly", 0.48, 4.4),
      water(10, "gold", 5.8),
      stars(36, 6, "sparkle"),
    ],
  },
  moths: {
    key: "moths",
    palette: "botanical",
    label: "Luminous nectar moths and dusk pollen",
    layers: [
      botanical(18, 84, 18, 72, 7, "firefly", 9.6),
      mist(44, 62, 2, "mist", 22),
      stars(28, 4, "sparkle"),
    ],
  },
  engine: {
    key: "engine",
    palette: "brass",
    label: "Burnished workshop dust and copper glint",
    layers: [
      glow(50, 46, "gold", 0.95, 5.8),
      dust(16, 84, 18, 76, 6, "firefly", 10.4),
    ],
  },
  underpier: {
    key: "underpier",
    palette: "brass",
    label: "Subterranean sluice shimmer and relay pulse",
    layers: [
      water(6, "dew", 6.6),
      beacon(68, 40, "gold", 2, 5.2),
      mist(46, 64, 2, "mist", 26),
    ],
  },
  tree: {
    key: "tree",
    palette: "botanical",
    label: "Canopy starlight and drifting fireflies",
    layers: [
      glow(50, 62, "firefly", 1.0, 5.6),
      botanical(14, 86, 14, 66, 6, "sparkle", 10.8),
      stars(32, 5, "haze"),
    ],
  },
  stag: {
    key: "stag",
    palette: "starlight",
    label: "Guardian clearing starlight and hush mist",
    layers: [
      stars(42, 6, "sparkle"),
      mist(52, 74, 3, "mist", 24),
      dust(24, 76, 20, 68, 5, "dew", 12),
    ],
  },

  // ─── Story Studio & Campaign Places ───
  "places/greenhouse": {
    key: "places/greenhouse",
    palette: "botanical",
    label: "Sunlit glasshouse pollen and golden moth drift",
    layers: [
      glow(50, 46, "firefly", 1.15, 6.4),
      botanical(24, 76, 18, 78, 7, "petal", 10.2),
      dust(14, 86, 14, 72, 5, "haze", 12.5),
    ],
  },
  "places/ford": {
    key: "places/ford",
    palette: "tide",
    label: "River crossing current shimmer and valley mist",
    layers: [
      water(7, "dew", 5.8),
      mist(34, 54, 3, "mist", 21),
    ],
  },
  "places/signal": {
    key: "places/signal",
    palette: "starlight",
    label: "Signal tower beacon pulses and arched twilight stars",
    layers: [
      beacon(50, 32, "firefly", 2, 4.2),
      glow(50, 32, "gold", 0.95, 4.2),
      stars(38, 6, "sparkle"),
    ],
  },
  "places/cottage": {
    key: "places/cottage",
    palette: "hearth",
    label: "Root Cottage brass lamp warmth and drifting hearth dust",
    layers: [
      glow(75, 64, "firefly", 1.0, 4.8),
      dust(18, 78, 18, 72, 5, "gold", 12.2),
      stars(42, 4, "haze", 50, 34),
    ],
  },
  "places/clock": {
    key: "places/clock",
    palette: "brass",
    label: "Tide clock sluice glint and cool stone mist",
    layers: [
      water(6, "dew", 6.2),
      dust(24, 76, 18, 64, 5, "gold", 11.4),
      mist(48, 68, 2, "mist", 24),
    ],
  },
  "places/lens": {
    key: "places/lens",
    palette: "starlight",
    label: "Lantern room prism pulse and night sky glints",
    layers: [
      beacon(50, 36, "sparkle", 2, 4.8),
      dust(20, 80, 18, 68, 5, "gold", 10.6),
      stars(36, 5, "dew"),
    ],
  },
  "places/cistern": {
    key: "places/cistern",
    palette: "tide",
    label: "Rain vault droplets and cool cavern water shimmer",
    layers: [
      rain(6, "dew", 2.9),
      water(5, "sky", 6.4),
      mist(44, 64, 2, "mist", 25),
    ],
  },
  "places/homecoming": {
    key: "places/homecoming",
    palette: "hearth",
    label: "Warm harbour reunion lamplight and dusk fireflies",
    layers: [
      glow(36, 33, "firefly", 0.74, 5.4),
      water(5, "gold", 6.6),
      stars(20, 5, "sparkle"),
    ],
  },
  "places/island": {
    key: "places/island",
    palette: "tide",
    label: "Coastal water glint and sunlit sea breeze",
    layers: [
      water(6, "dew", 6.4),
      mist(28, 48, 2, "haze", 24),
      botanical(20, 80, 20, 62, 4, "petal", 11.8),
    ],
  },

  // ─── Far Shores ───
  "shores/orchard": {
    key: "shores/orchard",
    palette: "botanical",
    label: "Cloud-high pear blossoms and soft ridge mist",
    layers: [
      botanical(10, 90, 12, 74, 7, "blush", 11.2),
      mist(44, 66, 3, "haze", 22),
    ],
  },
  "shores/archive": {
    key: "shores/archive",
    palette: "starlight",
    label: "Glowing memory-bottle motes and quiet stairwell dust",
    layers: [
      glow(50, 44, "firefly", 0.9, 6.2),
      dust(16, 84, 14, 76, 7, "sparkle", 11.8),
    ],
  },
  "shores/dawn": {
    key: "shores/dawn",
    palette: "starlight",
    label: "Lifting fjord dawn mist and fading morning stars",
    layers: [
      mist(42, 64, 3, "haze", 20),
      water(5, "gold", 6.8),
      stars(28, 5, "sparkle"),
    ],
  },

  ...REALM_ATMOSPHERES,
};

const FALLBACK_SPEC: SceneAtmosphereSpec = {
  key: "default",
  palette: "hearth",
  label: "Gentle storybook dust and lantern warmth",
  layers: [
    glow(50, 44, "firefly", 0.9, 6.0),
    dust(16, 84, 18, 72, 5, "gold", 12),
  ],
};

/** Resolves a normalized scene key to its dedicated layered atmosphere specification. */
export function resolveAtmosphereSpec(scene?: string | null): SceneAtmosphereSpec | null {
  const key = normalizeSceneKey(scene);
  if (!key) return null;
  if (Object.hasOwn(STORY_ATMOSPHERE_CATALOG, key)) {
    return STORY_ATMOSPHERE_CATALOG[key];
  }
  return { ...FALLBACK_SPEC, key };
}

/**
 * Reduces layers and motif counts gracefully for low-power/coarse-pointer devices
 * while preserving the primary signature atmosphere of every scene.
 */
export function adaptLayersForPower(
  layers: readonly AtmosphereLayerSpec[],
  lowPower: boolean,
): readonly AtmosphereLayerSpec[] {
  if (!lowPower) return layers;
  const essentials = layers.filter(layer => layer.essential !== false);
  const chosen = (essentials.length > 0 ? essentials : layers).slice(0, 2);
  return chosen.map(layer => ({
    ...layer,
    count: layer.count <= 2 ? layer.count : Math.max(2, Math.ceil(layer.count * 0.5)),
  }));
}

/** Deterministic pseudo-random helper in [0, 1) so SSR and client hydration always match identically. */
export function seededUnit(seed: string, index: number, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= index * 2654435761;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
