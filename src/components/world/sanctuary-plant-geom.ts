/**
 * Tidegrove Sanctuary — procedural 3D botanical geometry builders for all six idea growth stages,
 * six species silhouette signatures, and the strictly generic sealed privacy crystal.
 *
 * Every merged geometry stores:
 *  - `color`: baked painterly light/shade gradients (warm sunlit tips, cool creases, bright midribs)
 *  - `uv.x`: botanical material channel (`0` wood/bark/shell, `0.5` stem/foliage, `1` bud/flower/fruit)
 *  - `uv.y`: bend flexibility (`0` rooted at soil → `1` upper canopy / crown tip)
 */
import type * as THREE from "three";
import type { SeedSpecies } from "@/contracts/garden-economy";
import type { GrowthStage } from "@/contracts/types";
import {
  buildSeedPlantGeo,
  buildSproutPlantGeo,
} from "./sanctuary-plant-geom-young-stages";
import {
  buildSaplingPlantGeo,
  buildTreePlantGeo,
  buildBloomPlantGeo,
  buildBulbPlantGeo,
} from "./sanctuary-plant-geom-mature-stages";
import {
  buildAcornCrownGeo,
  buildSunflowerCrownGeo,
  buildMoonpetalCrownGeo,
  buildSageCrownGeo,
  buildCrystalCrownGeo,
  buildHybridCrownGeo,
} from "./sanctuary-plant-geom-crowns";

export { buildSealedCrystalGeo } from "./sanctuary-plant-geom-crystal";
export {
  buildSeedPlantGeo,
  buildSproutPlantGeo,
  buildSaplingPlantGeo,
  buildTreePlantGeo,
  buildBloomPlantGeo,
  buildBulbPlantGeo,
  buildAcornCrownGeo,
  buildSunflowerCrownGeo,
  buildMoonpetalCrownGeo,
  buildSageCrownGeo,
  buildCrystalCrownGeo,
  buildHybridCrownGeo,
};

/** Natural plant display heights calibrated to a 1.15-unit tall Wayfarer. */
export const STAGE_HEIGHT: Record<GrowthStage, number> = {
  seed: 0.68,
  sprout: 1.0,
  sapling: 1.34,
  tree: 1.76,
  bloom: 1.82,
  bulb: 0.74,
};

/** Fixed height of the strictly generic sealed crystal (fits cleanly inside the bell cloche). */
export const SEALED_CRYSTAL_HEIGHT = 0.98;

export interface StageCrownAnchor {
  x: number;
  y: number;
  z: number;
  scale: number;
  /** Bending weight at the anchor point so the species crown stays locked to the stage body. */
  flex: number;
}

/** Exact botanical crown mount on each stage (`bulb` omits the species crown to stay unmistakably dormant). */
export const STAGE_CROWN_ANCHOR: Record<GrowthStage, StageCrownAnchor> = {
  seed: { x: 0.03, y: 0.48, z: 0.015, scale: 0.28, flex: 0.88 },
  sprout: { x: 0.04, y: 0.88, z: 0.02, scale: 0.48, flex: 0.96 },
  sapling: { x: 0.02, y: 1.24, z: 0.01, scale: 0.68, flex: 0.95 },
  tree: { x: 0.01, y: 1.66, z: 0.0, scale: 0.84, flex: 0.92 },
  bloom: { x: 0.03, y: 1.56, z: 0.02, scale: 1.02, flex: 0.98 },
  bulb: { x: 0, y: 0, z: 0, scale: 0, flex: 0 },
};

export interface StageSwayProfile {
  amp: number;
  freq: number;
  settleAmp: number;
}

/** Stage-calibrated breeze amplitude, natural frequency, and elastic settle wobble. */
export const STAGE_SWAY_PROFILE: Record<GrowthStage, StageSwayProfile> = {
  seed: { amp: 0.02, freq: 1.95, settleAmp: 0.07 },
  sprout: { amp: 0.056, freq: 1.78, settleAmp: 0.14 },
  sapling: { amp: 0.048, freq: 1.46, settleAmp: 0.12 },
  tree: { amp: 0.034, freq: 1.06, settleAmp: 0.08 },
  bloom: { amp: 0.052, freq: 1.32, settleAmp: 0.13 },
  bulb: { amp: 0.008, freq: 0.82, settleAmp: 0.04 },
};

export interface SpeciesBotanicalPalette {
  wood: string;
  foliage: string;
  accent: string;
  widthScale: number;
  heightScale: number;
}

/** Distinct 3-channel soft-toon palettes and natural silhouette proportions per Idea Species. */
export const SPECIES_BOTANICAL_PALETTE: Record<SeedSpecies, SpeciesBotanicalPalette> = {
  spark_acorn: {
    wood: "#8C613F",
    foliage: "#5BC46E",
    accent: "#F4C24D",
    widthScale: 1.02,
    heightScale: 1.0,
  },
  venture_sunflower: {
    wood: "#7F7842",
    foliage: "#7AC450",
    accent: "#FFB833",
    widthScale: 1.06,
    heightScale: 1.04,
  },
  story_moonpetal: {
    wood: "#7B657E",
    foliage: "#59B59E",
    accent: "#CFA4F6",
    widthScale: 0.98,
    heightScale: 1.03,
  },
  philosophy_sage: {
    wood: "#888E83",
    foliage: "#62B8B2",
    accent: "#6CD8E6",
    widthScale: 0.94,
    heightScale: 1.05,
  },
  private_crystal: {
    wood: "#98B0BD",
    foliage: "#80D2CE",
    accent: "#CCF2FF",
    widthScale: 0.96,
    heightScale: 0.96,
  },
  hybrid_graft: {
    wood: "#9E6650",
    foliage: "#66B87A",
    accent: "#F59482",
    widthScale: 1.04,
    heightScale: 1.02,
  },
};

export const STAGE_GEOM_BUILDERS: Record<GrowthStage, () => THREE.BufferGeometry> = {
  seed: buildSeedPlantGeo,
  sprout: buildSproutPlantGeo,
  sapling: buildSaplingPlantGeo,
  tree: buildTreePlantGeo,
  bloom: buildBloomPlantGeo,
  bulb: buildBulbPlantGeo,
};

export const SPECIES_CROWN_BUILDERS: Record<SeedSpecies, () => THREE.BufferGeometry> = {
  spark_acorn: buildAcornCrownGeo,
  venture_sunflower: buildSunflowerCrownGeo,
  story_moonpetal: buildMoonpetalCrownGeo,
  philosophy_sage: buildSageCrownGeo,
  private_crystal: buildCrystalCrownGeo,
  hybrid_graft: buildHybridCrownGeo,
};
