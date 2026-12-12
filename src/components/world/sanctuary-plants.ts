/**
 * Tidegrove Sanctuary — instanced 3D botanical plant renderer, species/stage visual resolver,
 * stage-calibrated breeze/settle kinematics, and smooth camera-player sightline parting/thinning.
 *
 * Uses instanced archetype pools (zero geometry/material allocation on `sync()`, zero leaks on unmount
 * via `disposeTree`), soft-toon shading with 3-channel botanical tinting, and ordered screen-door thinning
 * so the Wayfarer stays legible when walking behind tall trees or blooms.
 */
import * as THREE from "three";
import type { SeedSpecies } from "@/contracts/garden-economy";
import type { GrowthStage, IdeaSummaryView } from "@/contracts/types";
import { createBotanicalMaterial, createCrystalMaterial } from "./sanctuary-plant-materials";
import { pivot } from "./sanctuary-kit";
import { TAU, clamp01, easeOut, easeOutBack } from "./sanctuary-geom";
import { PLOT_POSITIONS } from "./sanctuary-beds";
import {
  SEALED_CRYSTAL_HEIGHT,
  SPECIES_BOTANICAL_PALETTE,
  SPECIES_CROWN_BUILDERS,
  STAGE_CROWN_ANCHOR,
  STAGE_GEOM_BUILDERS,
  STAGE_HEIGHT,
  STAGE_SWAY_PROFILE,
  buildSealedCrystalGeo,
} from "./sanctuary-plant-geom";

const { smoothstep } = THREE.MathUtils;
const PLOT_COUNT = PLOT_POSITIONS.length;
const PLANT_BASE_Y_OFFSET = 0.125;

const STAGES: readonly GrowthStage[] = ["seed", "sprout", "sapling", "tree", "bloom", "bulb"];
const SPECIES_LIST: readonly SeedSpecies[] = [
  "spark_acorn",
  "venture_sunflower",
  "story_moonpetal",
  "philosophy_sage",
  "private_crystal",
  "hybrid_graft",
];

export interface PlantVisualSpec {
  sealed: boolean;
  form: GrowthStage | "sealed";
  species: SeedSpecies | null;
  height: number;
  yaw: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  phase: number;
  swayAmp: number;
  swayFreq: number;
  settleAmp: number;
  dormant: boolean;
  ai: boolean;
  woodHex: string;
  foliageHex: string;
  accentHex: string;
}

export interface PlantMotionSample {
  popScale: number;
  bendX: number;
  bendZ: number;
}

export interface CameraOcclusionSample {
  targetOcclude: number;
  partDirX: number;
  partDirZ: number;
  partSign: number;
}

export interface PlantField {
  root: THREE.Group;
  syncPlot(index: number, spec: PlantVisualSpec | null, resetPop: boolean): void;
  update(
    dt: number,
    time: number,
    cameraPosition?: THREE.Vector3,
    focus?: THREE.Vector3,
    calm?: boolean,
  ): void;
  getPlotOcclusion(index: number): number;
  getPlotPop(index: number): number;
  getActiveDrawCallCount(): number;
}

/** Deterministic FNV-1a 32-bit hash in [0, 1) used ONLY for readable ideas' natural orientation/phase. */
function hashUnit(text: string, salt = 0): number {
  let h = (2166136261 ^ salt) >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h / 4294967296;
}

const SEALED_SPEC: Readonly<PlantVisualSpec> = Object.freeze({
  sealed: true,
  form: "sealed",
  species: null,
  height: SEALED_CRYSTAL_HEIGHT,
  yaw: 0,
  scaleX: 1,
  scaleY: 1,
  scaleZ: 1,
  phase: 0,
  swayAmp: 0,
  swayFreq: 0,
  settleAmp: 0,
  dormant: false,
  ai: false,
  woodHex: "#8CA8B8",
  foliageHex: "#B5DDE9",
  accentHex: "#D6F3FC",
});

const DORMANT_WOOD = new THREE.Color("#8B8098");
const DORMANT_FOLIAGE = new THREE.Color("#7E8DA0");
const DORMANT_ACCENT = new THREE.Color("#A892C8");
const HYDRATED_FOLIAGE = new THREE.Color("#8BE27A");
const AI_ACCENT_LIFT = new THREE.Color("#78CCFA");
const scratchColor = new THREE.Color();

/**
 * Resolves an idea into its 3D botanical specification.
 * Strictly private (`!idea.privacy.clientReadable`) ideas ALWAYS return the identical generic crystal spec
 * with zero stage, species, or per-idea variation.
 */
export function resolvePlantSpec(idea: IdeaSummaryView | null): PlantVisualSpec | null {
  if (!idea) return null;
  if (!idea.privacy.clientReadable) {
    return { ...SEALED_SPEC };
  }

  const stage = idea.growthStage;
  const species: SeedSpecies = idea.seedSpecies ?? "spark_acorn";
  const palette = SPECIES_BOTANICAL_PALETTE[species] ?? SPECIES_BOTANICAL_PALETTE.spark_acorn;
  const sway = STAGE_SWAY_PROFILE[stage];
  const dormant = idea.state === "dormant";
  const ai = idea.authorship === "ai_provisional" && !dormant;

  const hYaw = hashUnit(idea.id, 17);
  const hScale = hashUnit(idea.id, 53);
  const hPhase = hashUnit(idea.id, 131);

  const hydrated = Boolean(idea.hydratedRecently) && !dormant;
  const linkTotal = Math.min(4, (idea.branchCount ?? 0) + (idea.edgeCount ?? 0) + (idea.grafted ? 1 : 0));
  const maturityBoost =
    1 +
    Math.min(
      0.09,
      Math.max(0, (idea.ringCount ?? 1) - 1) * 0.02 + linkTotal * 0.008 + (hydrated ? 0.025 : 0),
    );
  const scaleVariance = 0.94 + hScale * 0.12;
  const scaleX = palette.widthScale * scaleVariance;
  const scaleY = palette.heightScale * scaleVariance * maturityBoost;
  const scaleZ = palette.widthScale * scaleVariance;

  const woodColor = scratchColor.set(palette.wood);
  if (dormant) woodColor.lerp(DORMANT_WOOD, 0.45);
  const woodHex = `#${woodColor.getHexString()}`;

  const foliageColor = scratchColor.set(palette.foliage);
  if (dormant) foliageColor.lerp(DORMANT_FOLIAGE, 0.58);
  else if (hydrated) foliageColor.lerp(HYDRATED_FOLIAGE, 0.14);
  const foliageHex = `#${foliageColor.getHexString()}`;

  const accentColor = scratchColor.set(palette.accent);
  if (dormant) accentColor.lerp(DORMANT_ACCENT, 0.52);
  else if (ai) accentColor.lerp(AI_ACCENT_LIFT, 0.34);
  const accentHex = `#${accentColor.getHexString()}`;

  return {
    sealed: false,
    form: stage,
    species,
    height: STAGE_HEIGHT[stage] * scaleY,
    yaw: hYaw * TAU,
    scaleX,
    scaleY,
    scaleZ,
    phase: hPhase * TAU,
    swayAmp: sway.amp * (dormant ? 0.55 : 1),
    swayFreq: sway.freq * (dormant ? 0.8 : 1),
    settleAmp: sway.settleAmp,
    dormant,
    ai,
    woodHex,
    foliageHex,
    accentHex,
  };
}

/**
 * Computes pop-in/settle scale and world-space breeze + elastic settle sway for a single plant.
 * Respects reduced motion (`calm === true`): removes spring overshoot, settle wobble, and breeze oscillation.
 */
export function computePlantMotion(
  spec: PlantVisualSpec,
  pop: number,
  time: number,
  plotX: number,
  plotZ: number,
  calm = false,
): PlantMotionSample {
  const tPop = clamp01(pop);
  if (spec.sealed) {
    return {
      popScale: calm ? easeOut(tPop) : easeOutBack(tPop),
      bendX: 0,
      bendZ: 0,
    };
  }

  if (calm) {
    return {
      popScale: easeOut(tPop),
      bendX: 0,
      bendZ: 0,
    };
  }

  const popScale = easeOutBack(tPop);
  const wave = time * spec.swayFreq + spec.phase + plotX * 0.34 + plotZ * 0.24;
  const gust = Math.sin(wave) + 0.36 * Math.sin(wave * 1.79 + spec.phase * 0.7);
  const cross = Math.cos(wave * 0.84 + 1.1) * 0.58 + 0.24 * Math.sin(wave * 1.43 - 0.6);

  // Damped elastic settle tilt right after planting or stage growth
  const settleEnv = tPop < 0.999 ? Math.exp(-tPop * 5.2) * Math.sin(tPop * 14.5) * spec.settleAmp : 0;
  const settleX = Math.cos(spec.yaw) * settleEnv;
  const settleZ = Math.sin(spec.yaw) * settleEnv;

  return {
    popScale,
    bendX: gust * spec.swayAmp + settleX,
    bendZ: cross * spec.swayAmp + settleZ,
  };
}

/**
 * Computes whether a plot sits directly between a close camera and the player (`focus`),
 * returning a smooth occlusion weight in [0, 1] and a stable perpendicular parting direction.
 */
export function computeCameraOcclusion(
  plotPos: { x: number; y: number; z: number },
  plantHeight: number,
  cameraPosition?: THREE.Vector3,
  focus?: THREE.Vector3,
  prevSign = 1,
): CameraOcclusionSample {
  const safeSign = prevSign < 0 ? -1 : 1;
  if (!cameraPosition || !focus || plantHeight <= 0.05) {
    return { targetOcclude: 0, partDirX: 0, partDirZ: 0, partSign: safeSign };
  }

  const dx = focus.x - cameraPosition.x;
  const dy = focus.y - cameraPosition.y;
  const dz = focus.z - cameraPosition.z;
  const segLen = Math.hypot(dx, dy, dz);
  if (segLen < 0.25 || segLen > 7.0) {
    return { targetOcclude: 0, partDirX: 0, partDirZ: 0, partSign: safeSign };
  }

  const horizLen = Math.hypot(dx, dz);
  if (horizLen < 0.2) {
    return { targetOcclude: 0, partDirX: 0, partDirZ: 0, partSign: safeSign };
  }

  // Only part/thin when the camera is close and low enough that foliage blocks the Wayfarer
  const closeWeight = 1 - smoothstep(segLen, 4.9, 6.9);
  const overheadSlope = (cameraPosition.y - focus.y) / segLen;
  const angleWeight = 1 - smoothstep(overheadSlope, 0.62, 0.84);
  if (closeWeight <= 0 || angleWeight <= 0) {
    return { targetOcclude: 0, partDirX: 0, partDirZ: 0, partSign: safeSign };
  }

  const fx = dx / horizLen;
  const fz = dz / horizLen;
  // Right-hand perpendicular vector to horizontal sightline
  const rx = -fz;
  const rz = fx;

  const px = plotPos.x - cameraPosition.x;
  const pz = plotPos.z - cameraPosition.z;
  const along = px * fx + pz * fz;
  const t = along / horizLen;

  // Strictly between camera and player (neither behind camera nor behind player)
  const betweenWeight = smoothstep(t, 0.06, 0.22) * (1 - smoothstep(t, 0.84, 0.97));
  if (betweenWeight <= 0) {
    return { targetOcclude: 0, partDirX: 0, partDirZ: 0, partSign: safeSign };
  }

  const signedSide = px * rx + pz * rz;
  const lateral = Math.abs(signedSide);
  const corridor = 0.44 + plantHeight * 0.28;
  const lateralWeight = 1 - smoothstep(lateral, corridor * 0.3, corridor);
  if (lateralWeight <= 0) {
    return { targetOcclude: 0, partDirX: 0, partDirZ: 0, partSign: safeSign };
  }

  // Check whether the 3D sightline ray actually intersects the plant's vertical span
  const rayY = cameraPosition.y + dy * t;
  const baseY = plotPos.y;
  const topY = baseY + plantHeight + 0.12;
  const vertWeight =
    smoothstep(rayY, baseY - 0.35, baseY + 0.05) * (1 - smoothstep(rayY, topY - 0.18, topY + 0.26));
  if (vertWeight <= 0) {
    return { targetOcclude: 0, partDirX: 0, partDirZ: 0, partSign: safeSign };
  }

  // Hysteresis prevents dead-center left/right flip jitter
  const partSign = Math.abs(signedSide) > 0.08 ? (signedSide >= 0 ? 1 : -1) : safeSign;
  const targetOcclude = clamp01(closeWeight * angleWeight * betweenWeight * lateralWeight * vertWeight);
  return {
    targetOcclude,
    partDirX: rx * partSign,
    partDirZ: rz * partSign,
    partSign,
  };
}

// ───────────────────────── Instanced Botanical Pool ─────────────────────────

interface BotanicalPool {
  im: THREE.InstancedMesh;
  woodAttr: THREE.InstancedBufferAttribute;
  foliageAttr: THREE.InstancedBufferAttribute;
  accentAttr: THREE.InstancedBufferAttribute;
  motionAttr: THREE.InstancedBufferAttribute;
  crownAttr: THREE.InstancedBufferAttribute;
  cursor: number;
}

interface CrystalPool {
  im: THREE.InstancedMesh;
  thinAttr: THREE.InstancedBufferAttribute;
  cursor: number;
}

function makeBotanicalPool(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  name: string,
): BotanicalPool {
  const woodAttr = new THREE.InstancedBufferAttribute(new Float32Array(PLOT_COUNT * 3), 3);
  const foliageAttr = new THREE.InstancedBufferAttribute(new Float32Array(PLOT_COUNT * 3), 3);
  const accentAttr = new THREE.InstancedBufferAttribute(new Float32Array(PLOT_COUNT * 3), 3);
  const motionAttr = new THREE.InstancedBufferAttribute(new Float32Array(PLOT_COUNT * 4), 4);
  const crownAttr = new THREE.InstancedBufferAttribute(new Float32Array(PLOT_COUNT * 4), 4);

  geo.setAttribute("aWoodTint", woodAttr);
  geo.setAttribute("aFoliageTint", foliageAttr);
  geo.setAttribute("aAccentTint", accentAttr);
  geo.setAttribute("aMotion", motionAttr);
  geo.setAttribute("aCrownInfo", crownAttr);

  const im = new THREE.InstancedMesh(geo, mat, PLOT_COUNT);
  im.name = name;
  im.castShadow = true;
  im.receiveShadow = true;
  im.frustumCulled = false;
  im.count = 0;
  im.visible = false;
  parent.add(im);

  return { im, woodAttr, foliageAttr, accentAttr, motionAttr, crownAttr, cursor: 0 };
}

function makeCrystalPool(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material): CrystalPool {
  const thinAttr = new THREE.InstancedBufferAttribute(new Float32Array(PLOT_COUNT), 1);
  geo.setAttribute("aCrystalThin", thinAttr);
  const im = new THREE.InstancedMesh(geo, mat, PLOT_COUNT);
  im.name = "plant-sealed-crystal";
  im.castShadow = true;
  im.receiveShadow = true;
  im.frustumCulled = false;
  im.count = 0;
  im.visible = false;
  parent.add(im);
  return { im, thinAttr, cursor: 0 };
}

interface PlotSlotState {
  index: number;
  spec: PlantVisualSpec | null;
  pop: number;
  occlude: number;
  partDirX: number;
  partDirZ: number;
  partSign: number;
  woodColor: THREE.Color;
  foliageColor: THREE.Color;
  accentColor: THREE.Color;
}

/**
 * Creates the instanced 3D idea-plant system for all 12 garden plots.
 * All geometries and materials are created once and attached under `parent` so `syncPlot`
 * never leaks and `disposeTree(scene)` frees everything cleanly on unmount.
 */
export function createPlantField(parent: THREE.Object3D, bedY: readonly number[]): PlantField {
  const root = pivot(parent);
  root.name = "sanctuary-idea-plants";

  const botanicalMat = createBotanicalMaterial();
  const crystalMat = createCrystalMaterial();

  const stagePools = Object.fromEntries(
    STAGES.map((stage) => [
      stage,
      makeBotanicalPool(root, STAGE_GEOM_BUILDERS[stage](), botanicalMat, `plant-stage-${stage}`),
    ]),
  ) as Record<GrowthStage, BotanicalPool>;

  const crownPools = Object.fromEntries(
    SPECIES_LIST.map((species) => [
      species,
      makeBotanicalPool(root, SPECIES_CROWN_BUILDERS[species](), botanicalMat, `plant-crown-${species}`),
    ]),
  ) as Record<SeedSpecies, BotanicalPool>;

  const crystalPool = makeCrystalPool(root, buildSealedCrystalGeo(), crystalMat);

  const slots: PlotSlotState[] = Array.from({ length: PLOT_COUNT }, (_, index) => ({
    index,
    spec: null,
    pop: 1,
    occlude: 0,
    partDirX: 0,
    partDirZ: 0,
    partSign: index % 2 === 0 ? 1 : -1,
    woodColor: new THREE.Color(),
    foliageColor: new THREE.Color(),
    accentColor: new THREE.Color(),
  }));

  const dummy = new THREE.Object3D();
  const plotPosScratch = { x: 0, y: 0, z: 0 };

  const writeBotanicalInstance = (
    pool: BotanicalPool,
    slot: PlotSlotState,
    localBendX: number,
    localBendZ: number,
    localPartX: number,
    localPartZ: number,
    thin: number,
    mountFlex: number,
    isCrown: number,
    aiGlow: number,
  ) => {
    const k = pool.cursor;
    pool.cursor += 1;
    dummy.updateMatrix();
    pool.im.setMatrixAt(k, dummy.matrix);
    pool.woodAttr.setXYZ(k, slot.woodColor.r, slot.woodColor.g, slot.woodColor.b);
    pool.foliageAttr.setXYZ(k, slot.foliageColor.r, slot.foliageColor.g, slot.foliageColor.b);
    pool.accentAttr.setXYZ(k, slot.accentColor.r, slot.accentColor.g, slot.accentColor.b);
    pool.motionAttr.setXYZW(k, localBendX, localBendZ, localPartX, localPartZ);
    pool.crownAttr.setXYZW(k, thin, mountFlex, isCrown, aiGlow);
  };

  const commitPool = (pool: BotanicalPool) => {
    const count = pool.cursor;
    pool.im.count = count;
    pool.im.visible = count > 0;
    if (count > 0) {
      pool.im.instanceMatrix.needsUpdate = true;
      pool.woodAttr.needsUpdate = true;
      pool.foliageAttr.needsUpdate = true;
      pool.accentAttr.needsUpdate = true;
      pool.motionAttr.needsUpdate = true;
      pool.crownAttr.needsUpdate = true;
    }
  };

  return {
    root,
    syncPlot(index, spec, resetPop) {
      const slot = slots[index];
      if (!slot) return;
      slot.spec = spec;
      if (resetPop) slot.pop = 0;
      if (!spec) {
        slot.occlude = 0;
        return;
      }
      slot.woodColor.set(spec.woodHex);
      slot.foliageColor.set(spec.foliageHex);
      slot.accentColor.set(spec.accentHex);
    },
    update(dt, time, cameraPosition, focus, calm = false) {
      for (const stage of STAGES) stagePools[stage].cursor = 0;
      for (const species of SPECIES_LIST) crownPools[species].cursor = 0;
      crystalPool.cursor = 0;

      const safeDt = Math.max(0, Math.min(0.1, dt));
      const popRate = calm ? 2.4 : 1.7;
      const occludeLerp = 1 - Math.exp(-(calm ? 5.5 : 8.5) * safeDt);

      for (let i = 0; i < PLOT_COUNT; i += 1) {
        const slot = slots[i];
        const spec = slot.spec;
        if (!spec) continue;

        slot.pop = Math.min(1, slot.pop + safeDt * popRate);
        const p = PLOT_POSITIONS[i];
        const baseY = bedY[i] + PLANT_BASE_Y_OFFSET;

        plotPosScratch.x = p.x;
        plotPosScratch.y = baseY;
        plotPosScratch.z = p.z;

        const occ = computeCameraOcclusion(plotPosScratch, spec.height, cameraPosition, focus, slot.partSign);
        slot.partSign = occ.partSign;
        slot.occlude += (occ.targetOcclude - slot.occlude) * occludeLerp;
        if (slot.occlude < 0.004 && occ.targetOcclude === 0) slot.occlude = 0;
        if (occ.targetOcclude > 0.001) {
          slot.partDirX += (occ.partDirX - slot.partDirX) * occludeLerp;
          slot.partDirZ += (occ.partDirZ - slot.partDirZ) * occludeLerp;
        }

        const motion = computePlantMotion(spec, slot.pop, time, p.x, p.z, calm);
        const popScale = Math.max(0.001, motion.popScale);

        if (spec.sealed || spec.form === "sealed") {
          const k = crystalPool.cursor;
          crystalPool.cursor += 1;
          dummy.position.set(p.x, baseY, p.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(popScale, popScale, popScale);
          dummy.updateMatrix();
          crystalPool.im.setMatrixAt(k, dummy.matrix);
          crystalPool.thinAttr.setX(k, slot.occlude);
          continue;
        }

        // Smooth sideways parting away from the close camera-to-player sightline
        const partStrength = slot.occlude * Math.min(0.46, 0.16 + spec.height * 0.16);
        const worldPartX = slot.partDirX * partStrength;
        const worldPartZ = slot.partDirZ * partStrength;

        // Convert world-space XZ bend & parting into the plant's local rotated XZ frame
        const cosY = Math.cos(spec.yaw);
        const sinY = Math.sin(spec.yaw);
        const sx = Math.max(0.1, spec.scaleX * popScale);
        const sy = Math.max(0.1, spec.scaleY * popScale);
        const sz = Math.max(0.1, spec.scaleZ * popScale);

        const localBendX = (cosY * motion.bendX - sinY * motion.bendZ) / sx;
        const localBendZ = (sinY * motion.bendX + cosY * motion.bendZ) / sz;
        const localPartX = (cosY * worldPartX - sinY * worldPartZ) / sx;
        const localPartZ = (sinY * worldPartX + cosY * worldPartZ) / sz;

        dummy.position.set(p.x, baseY, p.z);
        dummy.rotation.set(0, spec.yaw, 0);
        dummy.scale.set(sx, sy, sz);

        const bodyPool = stagePools[spec.form];
        writeBotanicalInstance(
          bodyPool,
          slot,
          localBendX,
          localBendZ,
          localPartX,
          localPartZ,
          slot.occlude,
          0,
          0,
          spec.ai ? 1 : 0,
        );

        // Species silhouette crown locked cleanly onto the stage's botanical apex
        const anchor = STAGE_CROWN_ANCHOR[spec.form];
        if (spec.species && anchor.scale > 0) {
          const ax = anchor.x * sx;
          const az = anchor.z * sz;
          const rotAx = cosY * ax + sinY * az;
          const rotAz = -sinY * ax + cosY * az;
          const crownScale = anchor.scale * popScale;
          const crownScaleXZ = crownScale * spec.scaleX;
          const crownScaleY = crownScale * spec.scaleY;

          // Match exact world-space apex displacement so the crown stays locked during sway & parting
          const crownBendX = (cosY * motion.bendX - sinY * motion.bendZ) / Math.max(0.08, crownScaleXZ);
          const crownBendZ = (sinY * motion.bendX + cosY * motion.bendZ) / Math.max(0.08, crownScaleXZ);
          const crownPartX = (cosY * worldPartX - sinY * worldPartZ) / Math.max(0.08, crownScaleXZ);
          const crownPartZ = (sinY * worldPartX + cosY * worldPartZ) / Math.max(0.08, crownScaleXZ);

          const totalWorldX = motion.bendX + worldPartX;
          const totalWorldZ = motion.bendZ + worldPartZ;
          const apexDrop = 0.14 * (totalWorldX * totalWorldX + totalWorldZ * totalWorldZ) * anchor.flex ** 4;
          dummy.position.set(p.x + rotAx, baseY + anchor.y * sy - apexDrop, p.z + rotAz);
          dummy.rotation.set(0, spec.yaw, 0);
          dummy.scale.set(crownScaleXZ, crownScaleY, crownScaleXZ);

          writeBotanicalInstance(
            crownPools[spec.species],
            slot,
            crownBendX,
            crownBendZ,
            crownPartX,
            crownPartZ,
            slot.occlude,
            anchor.flex,
            1,
            spec.ai ? 1 : 0,
          );
        }
      }

      for (const stage of STAGES) commitPool(stagePools[stage]);
      for (const species of SPECIES_LIST) commitPool(crownPools[species]);

      crystalPool.im.count = crystalPool.cursor;
      crystalPool.im.visible = crystalPool.cursor > 0;
      if (crystalPool.cursor > 0) {
        crystalPool.im.instanceMatrix.needsUpdate = true;
        crystalPool.thinAttr.needsUpdate = true;
      }
    },
    getPlotOcclusion: (index) => slots[index]?.occlude ?? 0,
    getPlotPop: (index) => slots[index]?.pop ?? 1,
    getActiveDrawCallCount() {
      let draws = crystalPool.im.visible ? 1 : 0;
      for (const stage of STAGES) if (stagePools[stage].im.visible) draws += 1;
      for (const species of SPECIES_LIST) if (crownPools[species].im.visible) draws += 1;
      return draws;
    },
  };
}
