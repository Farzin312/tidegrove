export type AtmosphereToken =
  | "gold"
  | "firefly"
  | "sparkle"
  | "dew"
  | "mint"
  | "sky"
  | "petal"
  | "blush"
  | "clay"
  | "plum"
  | "haze"
  | "mist"
  | "surface";

export type AtmosphereLayerKind =
  | "hearthGlow"
  | "embers"
  | "steam"
  | "waterShimmer"
  | "mistDrift"
  | "botanicalDrift"
  | "starfield"
  | "beaconWave"
  | "snowDrift"
  | "rainDrift"
  | "sunDust";

export interface AtmosphereLayerSpec {
  kind: AtmosphereLayerKind;
  token: AtmosphereToken;
  /** Number of individual motifs in this layer on full-power devices (kept lean for DOM budgets). */
  count: number;
  /** Optional focal point in 0..100 percentage of the 600x400 SVG stage. */
  x?: number;
  y?: number;
  /** Optional bounding band in 0..100 coordinates for distributed particles. */
  xMin?: number;
  xMax?: number;
  yMin?: number;
  yMax?: number;
  /** Base cycle duration in seconds. */
  durationSec?: number;
  /** Visual scale multiplier (default 1). */
  scale?: number;
  /** Keep layer when low-power reduction is active. */
  essential?: boolean;
}

export const glow = (
  x: number,
  y: number,
  token: AtmosphereToken = "firefly",
  scale = 1,
  durationSec = 5.4,
): AtmosphereLayerSpec => ({
  kind: "hearthGlow",
  token,
  count: 1,
  x,
  y,
  scale,
  durationSec,
  essential: true,
});

export const embers = (
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  count = 6,
  token: AtmosphereToken = "petal",
  durationSec = 6.2,
): AtmosphereLayerSpec => ({
  kind: "embers",
  token,
  count,
  xMin,
  xMax,
  yMin,
  yMax,
  durationSec,
  essential: true,
});

export const steam = (
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  count = 4,
  token: AtmosphereToken = "haze",
  durationSec = 8.5,
): AtmosphereLayerSpec => ({
  kind: "steam",
  token,
  count,
  xMin,
  xMax,
  yMin,
  yMax,
  durationSec,
  essential: true,
});

export const water = (count: number, token: AtmosphereToken, durationSec: number): AtmosphereLayerSpec =>
  ({ kind: "waterShimmer", token, count, durationSec, essential: true });

export const mist = (
  yMin: number,
  yMax: number,
  count = 3,
  token: AtmosphereToken = "mist",
  durationSec = 22,
): AtmosphereLayerSpec => ({
  kind: "mistDrift",
  token,
  count,
  xMin: 12,
  xMax: 88,
  yMin,
  yMax,
  durationSec,
  essential: false,
});

export const botanical = (
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  count = 6,
  token: AtmosphereToken = "petal",
  durationSec = 10.5,
): AtmosphereLayerSpec => ({
  kind: "botanicalDrift",
  token,
  count,
  xMin,
  xMax,
  yMin,
  yMax,
  durationSec,
  essential: true,
});

export const stars = (
  yMax = 44,
  count = 7,
  token: AtmosphereToken = "sparkle",
  x?: number,
  y?: number,
): AtmosphereLayerSpec => ({
  kind: "starfield",
  token,
  count,
  x,
  y,
  xMin: 8,
  xMax: 92,
  yMin: 6,
  yMax,
  durationSec: 4.8,
  essential: true,
});

export const beacon = (
  x: number,
  y: number,
  token: AtmosphereToken = "gold",
  count = 2,
  durationSec = 4.6,
): AtmosphereLayerSpec => ({
  kind: "beaconWave",
  token,
  count,
  x,
  y,
  durationSec,
  essential: true,
});

export const snow = (count = 8, token: AtmosphereToken = "surface", durationSec = 10): AtmosphereLayerSpec => ({
  kind: "snowDrift",
  token,
  count,
  xMin: 6,
  xMax: 94,
  yMin: 4,
  yMax: 78,
  durationSec,
  essential: true,
});

export const rain = (count = 7, token: AtmosphereToken = "dew", durationSec = 2.6): AtmosphereLayerSpec => ({
  kind: "rainDrift",
  token,
  count,
  xMin: 8,
  xMax: 92,
  yMin: 6,
  yMax: 72,
  durationSec,
  essential: true,
});

export const dust = (
  xMin = 12,
  xMax = 88,
  yMin = 14,
  yMax = 76,
  count = 6,
  token: AtmosphereToken = "firefly",
  durationSec = 11,
): AtmosphereLayerSpec => ({
  kind: "sunDust",
  token,
  count,
  xMin,
  xMax,
  yMin,
  yMax,
  durationSec,
  essential: false,
});
