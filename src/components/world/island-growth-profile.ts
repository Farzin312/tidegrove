import * as THREE from "three";
import type { GardenWallet, SeedSpecies } from "@/contracts/garden-economy";
import type { GrowthStage, IdeaSummaryView } from "@/contracts/types";
import { clamp01 } from "./sanctuary-geom";
import { PLOT_POSITIONS } from "./sanctuary-beds";
import { SPECIES_HUE, type ActiveSpellCast } from "./world-types";

export const PLOT_COUNT = PLOT_POSITIONS.length;
export const RING_ROUTE_COUNT = PLOT_COUNT - 1; // 0-1 .. 10-11 (never bridges 11-0 across South avenue)
export const TOTAL_ROUTES = RING_ROUTE_COUNT + PLOT_COUNT; // 11 ring arcs + 12 tree-root runners = 23
export const SEGMENTS_PER_ROUTE = 10;
export const BLOSSOMS_PER_ROUTE = 5;
export const MEADOW_BLOOMS_PER_PLOT = 7;
export const DEW_MOTES_PER_PLOT = 6;

const NEUTRAL_SEALED_ACCENT = "#BFE6F2";
const EMPTY_ACCENT = "#9BB8A8";
export const STARTING_COURT = { x: 0, z: 5.55 } as const;

const STAGE_MATURITY: Record<GrowthStage, number> = {
  seed: 0.14,
  bulb: 0.18,
  sprout: 0.36,
  sapling: 0.6,
  tree: 0.84,
  bloom: 1.0,
};

const STAGE_BORDER_LUSHNESS: Record<GrowthStage, number> = {
  seed: 0.5,
  bulb: 0.38,
  sprout: 0.68,
  sapling: 0.86,
  tree: 1.02,
  bloom: 1.16,
};

export interface PlotGrowthProfile {
  plotIndex: number;
  occupied: boolean;
  sealed: boolean;
  planted: number;
  watered: number;
  connected: number;
  hydrated: boolean;
  dormant: boolean;
  borderLushness: number;
  accentHex: string;
}

export interface ConnectionRoute {
  id: string;
  routeSlot: number;
  kind: "ring" | "tree";
  fromPlot: number;
  toPlot: number | null;
  strength: number;
  accentHex: string;
}

export interface IslandGrowthSnapshot {
  plots: PlotGrowthProfile[];
  routes: ConnectionRoute[];
  plantedCount: number;
  wateredScore: number;
  connectedScore: number;
  hearthWarmth: number;
  nearestOpenPlot: number;
}

export interface IslandGrowthSystem {
  root: THREE.Group;
  sync(
    plotIdeas: readonly (IdeaSummaryView | null)[],
    wallet: GardenWallet | null,
    focusPos?: { x: number; z: number },
  ): IslandGrowthSnapshot;
  triggerSpell(spell: ActiveSpellCast, plotIndex: number): void;
  update(
    dt: number,
    time: number,
    playerPos: { x: number; z: number },
    warmth: number,
    calm?: boolean,
  ): void;
  getSnapshot(): IslandGrowthSnapshot;
}

/** Pure per-plot visual growth resolver. Sealed ideas ALWAYS return one fixed neutral profile. */
export function computePlotGrowthProfile(
  idea: IdeaSummaryView | null,
  plotIndex: number,
): PlotGrowthProfile {
  if (!idea) {
    return {
      plotIndex,
      occupied: false,
      sealed: false,
      planted: 0,
      watered: 0,
      connected: 0,
      hydrated: false,
      dormant: false,
      borderLushness: 0.14,
      accentHex: EMPTY_ACCENT,
    };
  }

  if (!idea.privacy.clientReadable) {
    return {
      plotIndex,
      occupied: true,
      sealed: true,
      planted: 1,
      watered: 0,
      connected: 0,
      hydrated: false,
      dormant: false,
      borderLushness: 0.42,
      accentHex: NEUTRAL_SEALED_ACCENT,
    };
  }

  const dormant = idea.state === "dormant" || idea.growthStage === "bulb";
  const species: SeedSpecies = idea.seedSpecies ?? "spark_acorn";
  const accentHex = dormant ? "#9B7EC8" : SPECIES_HUE[species] ?? SPECIES_HUE.spark_acorn;
  const hydrated = Boolean(idea.hydratedRecently) && !dormant;

  const extraRings = Math.max(0, (idea.ringCount ?? 1) - 1);
  const stageMaturity = STAGE_MATURITY[idea.growthStage] ?? 0.2;
  const watered = dormant
    ? 0.15
    : clamp01(stageMaturity * 0.65 + Math.min(0.35, extraRings * 0.14) + (hydrated ? 0.24 : 0));

  const links =
    Math.max(0, idea.edgeCount ?? 0) +
    Math.max(0, idea.branchCount ?? 0) +
    (idea.grafted ? 1 : 0);
  const connected = links > 0 ? clamp01(0.42 + Math.min(4, links - 1) * 0.15) : 0;

  const baseLush = dormant ? 0.38 : (STAGE_BORDER_LUSHNESS[idea.growthStage] ?? 0.52);
  const borderLushness = dormant
    ? 0.38
    : Math.min(1.24, baseLush + (hydrated ? 0.1 : 0) + Math.min(0.12, extraRings * 0.04) + connected * 0.08);

  return {
    plotIndex,
    occupied: true,
    sealed: false,
    planted: 1,
    watered,
    connected,
    hydrated,
    dormant,
    borderLushness,
    accentHex,
  };
}

function shareReadableTag(a: IdeaSummaryView | null, b: IdeaSummaryView | null): boolean {
  if (!a || !b || !a.privacy.clientReadable || !b.privacy.clientReadable) return false;
  if (!a.tags?.length || !b.tags?.length) return false;
  for (const tag of a.tags) {
    const clean = tag.trim().toLowerCase();
    if (!clean) continue;
    for (const other of b.tags) {
      if (other.trim().toLowerCase() === clean) return true;
    }
  }
  return false;
}

/**
 * Computes deterministic spatial & island-wide growth state from the 12 plot bindings.
 * Strictly ignores every hidden attribute of sealed ideas.
 */
export function computeIslandGrowth(
  plotIdeas: readonly (IdeaSummaryView | null)[],
  _wallet: GardenWallet | null,
  focusPos: { x: number; z: number } = STARTING_COURT,
): IslandGrowthSnapshot {
  const plots: PlotGrowthProfile[] = Array.from({ length: PLOT_COUNT }, (_, i) =>
    computePlotGrowthProfile(plotIdeas[i] ?? null, i),
  );

  let plantedCount = 0;
  let waterSum = 0;
  let connectSum = 0;
  let nearestOpenPlot = -1;
  let nearestOpenDistSq = Infinity;

  for (let i = 0; i < PLOT_COUNT; i += 1) {
    const profile = plots[i];
    if (!profile.occupied) {
      const p = PLOT_POSITIONS[i];
      const dx = p.x - focusPos.x;
      const dz = p.z - focusPos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < nearestOpenDistSq) {
        nearestOpenDistSq = d2;
        nearestOpenPlot = i;
      }
      continue;
    }
    if (profile.sealed) continue;
    plantedCount += 1;
    waterSum += profile.watered;
    connectSum += profile.connected;
  }

  // Wallet totals include private plants. Use evidence from visible plots only.
  const wateredScore = clamp01(waterSum / 5);
  const connectedScore = plantedCount > 0 ? clamp01(connectSum / 4) : 0;
  const plantedScore = clamp01(plantedCount / 6);
  const hearthWarmth =
    plantedCount > 0
      ? clamp01(plantedScore * 0.42 + wateredScore * 0.36 + connectedScore * 0.22)
      : 0;

  const routes: ConnectionRoute[] = [];

  // 1. Adjacent ring vines (never crosses South avenue between plot 11 and plot 0)
  for (let i = 0; i < RING_ROUTE_COUNT; i += 1) {
    const a = plots[i];
    const b = plots[i + 1];
    if (!a.occupied || !b.occupied || a.sealed || b.sealed) continue;
    const bothConnected = a.connected > 0 && b.connected > 0;
    const linkedByTag =
      (a.connected > 0 || b.connected > 0) && shareReadableTag(plotIdeas[i] ?? null, plotIdeas[i + 1] ?? null);
    if (!bothConnected && !linkedByTag) continue;
    const strength = clamp01(Math.max(a.connected, b.connected) * (bothConnected ? 1 : 0.78));
    routes.push({
      id: `ring:${i}-${i + 1}`,
      routeSlot: i,
      kind: "ring",
      fromPlot: i,
      toPlot: i + 1,
      strength,
      accentHex: a.connected >= b.connected ? a.accentHex : b.accentHex,
    });
  }

  // 2. Plot-to-Great-Tree root runners for every connected readable plot
  for (let i = 0; i < PLOT_COUNT; i += 1) {
    const p = plots[i];
    if (!p.occupied || p.sealed || p.connected <= 0) continue;
    routes.push({
      id: `tree:${i}`,
      routeSlot: RING_ROUTE_COUNT + i,
      kind: "tree",
      fromPlot: i,
      toPlot: null,
      strength: p.connected,
      accentHex: p.accentHex,
    });
  }

  return {
    plots,
    routes,
    plantedCount,
    wateredScore,
    connectedScore,
    hearthWarmth,
    nearestOpenPlot,
  };
}
