import { afterEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import type { SeedSpecies } from "@/contracts/garden-economy";
import type { GrowthStage, IdeaSummaryView } from "@/contracts/types";
import { disposeSharedTextures, disposeTree } from "./sanctuary-kit";
import {
  SEALED_CRYSTAL_HEIGHT,
  SPECIES_CROWN_BUILDERS,
  STAGE_GEOM_BUILDERS,
  STAGE_HEIGHT,
  buildSealedCrystalGeo,
} from "./sanctuary-plant-geom";
import {
  computeCameraOcclusion,
  computePlantMotion,
  resolvePlantSpec,
} from "./sanctuary-plants";
import { PLOT_POSITIONS, createPlotField } from "./sanctuary-plots";

const STAGES: GrowthStage[] = ["seed", "sprout", "sapling", "tree", "bloom", "bulb"];
const SPECIES: SeedSpecies[] = [
  "spark_acorn",
  "venture_sunflower",
  "story_moonpetal",
  "philosophy_sage",
  "private_crystal",
  "hybrid_graft",
];

function makeIdea(overrides: Partial<IdeaSummaryView> = {}): IdeaSummaryView {
  return {
    id: overrides.id ?? "idea-1",
    sourceId: "src-1",
    batchId: null,
    sourceSpan: null,
    title: "Test Idea",
    verbatimText: "A test thought",
    assistantSummary: null,
    state: "garden",
    authorship: "human",
    stance: "exploring",
    ringCount: 1,
    grafted: false,
    tags: [],
    openQuestions: [],
    privacy: { clientReadable: true, embeddable: true, resurfaceable: true },
    sourceFidelity: "typed",
    attestedConnectionId: null,
    claimedClientLabel: "test",
    revision: 1,
    revisitCount: 0,
    lastUserEngagedAt: "2026-12-12T00:00:00.000Z",
    createdAt: "2026-12-12T00:00:00.000Z",
    updatedAt: "2026-12-12T00:00:00.000Z",
    growthStage: "sprout",
    seedSpecies: "spark_acorn",
    hydratedRecently: false,
    branchCount: 0,
    edgeCount: 0,
    draftCount: 0,
    scenarioCount: 0,
    ...overrides,
  };
}

function checkBotanicalGeometry(geo: THREE.BufferGeometry, label: string) {
  for (const attrName of ["position", "normal", "color", "uv"]) {
    const attr = geo.getAttribute(attrName);
    expect(attr, `${label} missing ${attrName}`).toBeDefined();
    expect(attr.count).toBe(geo.getAttribute("position").count);
    expect(Array.prototype.every.call(attr.array, Number.isFinite), `${label}.${attrName} must stay finite`).toBe(true);
  }
  const uv = geo.getAttribute("uv");
  let uvInRange = true;
  for (let i = 0; i < uv.count; i += 1) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    if (u < 0 || u > 1 || v < 0 || v > 1) {
      uvInRange = false;
      break;
    }
  }
  expect(uvInRange, `${label}.uv must stay in [0, 1]`).toBe(true);
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  expect(geo.boundingSphere!.radius).toBeGreaterThan(0.05);
  expect(Number.isFinite(geo.boundingSphere!.radius)).toBe(true);
}

/** Minimal DOM canvas stub so `createPlotField` can be tested directly in Node/Vitest. */
function installCanvasStub(): () => void {
  const prevDoc = (globalThis as Record<string, unknown>).document;
  const noop = () => undefined;
  const grad = { addColorStop: noop };
  const fakeCtx = {
    strokeStyle: "",
    fillStyle: "",
    shadowColor: "",
    shadowBlur: 0,
    lineCap: "round",
    lineWidth: 1,
    globalCompositeOperation: "source-over",
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    fillRect: noop,
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    stroke: noop,
    fill: noop,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    setLineDash: noop,
  };
  (globalThis as Record<string, unknown>).document = {
    createElement: () => ({
      width: 64,
      height: 64,
      getContext: () => fakeCtx,
    }),
  };
  return () => {
    disposeSharedTextures();
    if (prevDoc === undefined) delete (globalThis as Record<string, unknown>).document;
    else (globalThis as Record<string, unknown>).document = prevDoc;
  };
}

describe("Procedural 3D sanctuary plant geometries", () => {
  it("builds valid, grounded, distinctive volumetric geometries for all six stages and the generic crystal", () => {
    const heights: Record<string, number> = {};
    const silhouettes = new Set<string>();

    for (const stage of STAGES) {
      const geo = STAGE_GEOM_BUILDERS[stage]();
      checkBotanicalGeometry(geo, `stage:${stage}`);
      const box = geo.boundingBox!;
      expect(box.min.y, `${stage} should sit grounded in soil`).toBeLessThanOrEqual(0.02);
      expect(box.min.y, `${stage} should not sink excessively`).toBeGreaterThan(-0.18);
      heights[stage] = box.max.y;
      silhouettes.add(
        `${geo.getAttribute("position").count}:${(box.max.x - box.min.x).toFixed(2)}:${box.max.y.toFixed(2)}:${(box.max.z - box.min.z).toFixed(2)}`,
      );
      const triCount = (geo.index ? geo.index.count : geo.getAttribute("position").count) / 3;
      expect(triCount, `${stage} triangle budget should stay lean`).toBeLessThan(6500);
      geo.dispose();
    }

    // All six stages must have distinct volumetric silhouettes & progressive stature
    expect(silhouettes.size).toBe(6);
    expect(heights.seed).toBeLessThan(heights.sprout);
    expect(heights.sprout).toBeLessThan(heights.sapling);
    expect(heights.sapling).toBeLessThan(heights.tree);
    expect(heights.bulb).toBeLessThan(heights.sapling);
    expect(heights.bloom).toBeGreaterThan(1.45);

    const crystal = buildSealedCrystalGeo();
    checkBotanicalGeometry(crystal, "sealed:crystal");
    expect(crystal.boundingBox!.min.y).toBeLessThanOrEqual(0.02);
    // Fits comfortably inside the 0.86-scaled bell cloche (glass interior ~1.27u)
    expect(crystal.boundingBox!.max.y).toBeLessThan(1.12);
    expect(crystal.boundingBox!.max.y).toBeGreaterThan(0.8);
    crystal.dispose();
  });

  it("builds valid, distinctive 3D crown signatures for all six species", () => {
    const signatures = new Set<string>();
    for (const species of SPECIES) {
      const geo = SPECIES_CROWN_BUILDERS[species]();
      checkBotanicalGeometry(geo, `crown:${species}`);
      const box = geo.boundingBox!;
      const sig = `${geo.getAttribute("position").count}:${box.max.y.toFixed(2)}:${(box.max.x - box.min.x).toFixed(2)}`;
      signatures.add(sig);
      const triCount = (geo.index ? geo.index.count : geo.getAttribute("position").count) / 3;
      expect(triCount, `${species} crown triangle budget should stay lean`).toBeLessThan(2600);
      geo.dispose();
    }
    expect(signatures.size).toBe(6);
  });
});

describe("Plant spec resolution, strict privacy, breeze/settle motion, and camera parting", () => {
  it("enforces strict privacy for unreadable ideas (identical generic crystal with zero stage or personal leaks)", () => {
    const privateSeed = makeIdea({
      id: "secret-alpha",
      growthStage: "seed",
      seedSpecies: "spark_acorn",
      ringCount: 1,
      branchCount: 0,
      grafted: false,
      authorship: "human",
      state: "garden",
      privacy: { clientReadable: false, embeddable: false, resurfaceable: false },
    });
    const privateBloom = makeIdea({
      id: "secret-omega-999",
      growthStage: "bloom",
      seedSpecies: "hybrid_graft",
      ringCount: 5,
      branchCount: 9,
      grafted: true,
      authorship: "ai_provisional",
      state: "dormant",
      privacy: { clientReadable: false, embeddable: false, resurfaceable: false },
    });

    const specA = resolvePlantSpec(privateSeed);
    const specB = resolvePlantSpec(privateBloom);
    expect(specA).not.toBeNull();
    expect(specA).toEqual(specB);
    expect(specA!.sealed).toBe(true);
    expect(specA!.form).toBe("sealed");
    expect(specA!.species).toBeNull();
    expect(specA!.height).toBe(SEALED_CRYSTAL_HEIGHT);
    expect(specA!.yaw).toBe(0);
    expect(specA!.swayAmp).toBe(0);

    const mA = computePlantMotion(specA!, 1, 4.2, 2, 3, false);
    const mB = computePlantMotion(specB!, 1, 9.8, -4, 1, false);
    expect(mA).toEqual(mB);
    expect(mA.bendX).toBe(0);
    expect(mA.bendZ).toBe(0);
  });

  it("produces distinct palettes and proportions across readable species and respects stage-calibrated motion and calm mode", () => {
    const accents = new Set<string>();
    const foliages = new Set<string>();
    for (const species of SPECIES) {
      const spec = resolvePlantSpec(makeIdea({ id: "same-id", growthStage: "bloom", seedSpecies: species }))!;
      expect(spec.sealed).toBe(false);
      expect(spec.species).toBe(species);
      accents.add(spec.accentHex);
      foliages.add(spec.foliageHex);
    }
    expect(accents.size).toBe(6);
    expect(foliages.size).toBe(6);

    const bulbSpec = resolvePlantSpec(makeIdea({ id: "motion-id", growthStage: "bulb" }))!;
    const sproutSpec = resolvePlantSpec(makeIdea({ id: "motion-id", growthStage: "sprout" }))!;
    const treeSpec = resolvePlantSpec(makeIdea({ id: "motion-id", growthStage: "tree" }))!;
    expect(bulbSpec.swayAmp).toBeLessThan(treeSpec.swayAmp);
    expect(treeSpec.swayAmp).toBeLessThan(sproutSpec.swayAmp);

    // Active breeze moves smoothly with time
    const t0 = computePlantMotion(sproutSpec, 1, 0.5, 5.8, 0, false);
    const t1 = computePlantMotion(sproutSpec, 1, 2.1, 5.8, 0, false);
    expect(Math.hypot(t0.bendX - t1.bendX, t0.bendZ - t1.bendZ)).toBeGreaterThan(0.01);

    // Reduced motion (`calm`) eliminates breeze and pop overshoot
    const calmMid = computePlantMotion(sproutSpec, 0.65, 2.1, 5.8, 0, true);
    expect(calmMid.bendX).toBe(0);
    expect(calmMid.bendZ).toBe(0);
    expect(calmMid.popScale).toBeLessThanOrEqual(1);
    const livelyMid = computePlantMotion(sproutSpec, 0.65, 2.1, 5.8, 0, false);
    expect(livelyMid.popScale).toBeGreaterThan(calmMid.popScale);
  });

  it("smoothly parts and thins only when a plant sits directly between a close camera and the player", () => {
    const plot = { x: 0, y: 0.12, z: 0 };
    const focus = new THREE.Vector3(0, 0.9, -1.6);

    // Close low-angle follow camera directly looking through the tall bloom at the player
    const closeCam = new THREE.Vector3(0.06, 1.55, 1.8);
    const blocking = computeCameraOcclusion(plot, STAGE_HEIGHT.bloom, closeCam, focus, 1);
    expect(blocking.targetOcclude).toBeGreaterThan(0.65);
    expect(Math.hypot(blocking.partDirX, blocking.partDirZ)).toBeCloseTo(1, 4);

    // Plot behind the player (camera -> player doesn't cross plot)
    const camInFront = new THREE.Vector3(0, 1.5, -4.8);
    expect(computeCameraOcclusion(plot, STAGE_HEIGHT.bloom, camInFront, focus, 1).targetOcclude).toBe(0);

    // Plot off to the side outside the sightline corridor
    const sideCam = new THREE.Vector3(2.4, 1.55, 1.8);
    const sideFocus = new THREE.Vector3(2.4, 0.9, -1.6);
    expect(computeCameraOcclusion(plot, STAGE_HEIGHT.bloom, sideCam, sideFocus, 1).targetOcclude).toBe(0);

    // Distant overhead camera should not thin plants
    const overheadCam = new THREE.Vector3(0, 7.6, 4.5);
    expect(computeCameraOcclusion(plot, STAGE_HEIGHT.bloom, overheadCam, focus, 1).targetOcclude).toBe(0);

    // Dead-center hysteresis keeps previous sign without flip jitter
    const deadCenterA = computeCameraOcclusion(plot, STAGE_HEIGHT.tree, new THREE.Vector3(0.02, 1.5, 1.8), focus, -1);
    const deadCenterB = computeCameraOcclusion(plot, STAGE_HEIGHT.tree, new THREE.Vector3(-0.02, 1.5, 1.8), focus, -1);
    expect(deadCenterA.partSign).toBe(-1);
    expect(deadCenterB.partSign).toBe(-1);
  });
});

describe("createPlotField integration: low draw calls, markers, picking, strict privacy, and zero sync leaks", () => {
  let restoreCanvas: (() => void) | null = null;

  afterEach(() => {
    restoreCanvas?.();
    restoreCanvas = null;
  });

  it("renders instanced 3D plants without flat billboards, enforces privacy on markers, and never leaks across repeated syncs", () => {
    restoreCanvas = installCanvasStub();
    const scene = new THREE.Scene();
    const field = createPlotField(scene);

    expect(field.pickables).toHaveLength(PLOT_POSITIONS.length);
    field.pickables.forEach((p, idx) => {
      expect(p.userData).toEqual({ kind: "plot", index: idx });
    });

    // Capture baseline scene object, geometry, and material counts right after creation
    const countSceneResources = () => {
      let objects = 0;
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      scene.traverse((obj) => {
        objects += 1;
        const m = obj as Partial<Pick<THREE.Mesh, "geometry" | "material">>;
        if (m.geometry) geometries.add(m.geometry);
        if (Array.isArray(m.material)) m.material.forEach((mat) => materials.add(mat));
        else if (m.material) materials.add(m.material);
      });
      return { objects, geometries: geometries.size, materials: materials.size };
    };
    const baseline = countSceneResources();

    const origin = new THREE.Vector3(0, 0, 0);
    const twelveIdeas: IdeaSummaryView[] = [
      ...STAGES.map((stage, i) =>
        makeIdea({
          id: `readable-${stage}`,
          growthStage: stage,
          seedSpecies: SPECIES[i % SPECIES.length],
          ringCount: (i % 3) + 1,
          grafted: i === 2,
          authorship: i === 1 ? "ai_provisional" : "human",
          state: stage === "bulb" ? "dormant" : "garden",
        }),
      ),
      makeIdea({
        id: "private-1",
        growthStage: "seed",
        seedSpecies: "spark_acorn",
        ringCount: 1,
        grafted: false,
        privacy: { clientReadable: false, embeddable: false, resurfaceable: false },
      }),
      makeIdea({
        id: "private-2",
        growthStage: "bloom",
        seedSpecies: "hybrid_graft",
        ringCount: 4,
        grafted: true,
        authorship: "ai_provisional",
        state: "dormant",
        privacy: { clientReadable: false, embeddable: false, resurfaceable: false },
      }),
      ...Array.from({ length: 4 }, (_, k) =>
        makeIdea({
          id: `extra-${k}`,
          growthStage: "tree",
          seedSpecies: "spark_acorn",
        }),
      ),
    ];

    field.sync(twelveIdeas, "readable-bloom", origin);
    // Support both legacy 2-arg update and new 5-arg update
    field.update(0.016, 1.0);

    // Verify instanced plant pools are populated and keep draw calls compact
    const plantRoot = scene.getObjectByName("sanctuary-idea-plants")!;
    expect(plantRoot).toBeDefined();
    const visiblePools = plantRoot.children.filter(
      (c): c is THREE.InstancedMesh => c instanceof THREE.InstancedMesh && c.visible && c.count > 0,
    );
    const totalRenderedBodies = visiblePools
      .filter((m) => m.name.startsWith("plant-stage-") || m.name === "plant-sealed-crystal")
      .reduce((sum, m) => sum + m.count, 0);
    expect(totalRenderedBodies).toBe(12);

    const crystalPool = plantRoot.getObjectByName("plant-sealed-crystal") as THREE.InstancedMesh;
    expect(crystalPool.visible).toBe(true);
    expect(crystalPool.count).toBe(2);

    // Strict privacy: both sealed plots must have identical picking height regardless of seed vs bloom
    const pIdx1 = field.indexOf("private-1");
    const pIdx2 = field.indexOf("private-2");
    expect(pIdx1).toBeGreaterThanOrEqual(0);
    expect(pIdx2).toBeGreaterThanOrEqual(0);
    expect(field.pickables[pIdx1].scale.y).toBe(field.pickables[pIdx2].scale.y);
    expect(field.pickables[pIdx1].scale.y).toBeCloseTo(SEALED_CRYSTAL_HEIGHT + 0.34, 4);

    // No flat billboard plant sprites exist — occupied plots have zero visible sprites
    const sealedPlotGroup = field.pickables[pIdx2].parent!;
    const sealedVisibleMeshes = sealedPlotGroup.children.filter((c) => c.visible);
    // Only ground ring + cloche group + invisible hit cylinder (hit.visible is true on Object3D, material.visible is false)
    expect(sealedVisibleMeshes.some((c) => c instanceof THREE.Sprite)).toBe(false);
    // Cloche is shown, while bloom halo / grafted vine / AI dash ring stay hidden on sealed bloom+grafted+ai idea
    expect(sealedVisibleMeshes.filter((c) => c instanceof THREE.Group)).toHaveLength(1);
    expect(sealedVisibleMeshes.filter((c) => c instanceof THREE.Mesh)).toHaveLength(2); // ring + hit only

    // When all 12 plots share a stage and species, instancing collapses all 12 plants into just 2 draw calls
    const uniformTwelve = Array.from({ length: 12 }, (_, k) =>
      makeIdea({ id: `uniform-${k}`, growthStage: "sapling", seedSpecies: "venture_sunflower" }),
    );
    field.sync(uniformTwelve, null, origin);
    field.update(0.016, 1.5);
    const uniformPools = plantRoot.children.filter(
      (c): c is THREE.InstancedMesh => c instanceof THREE.InstancedMesh && c.visible && c.count > 0,
    );
    expect(uniformPools).toHaveLength(2);
    expect(uniformPools.every((m) => m.count === 12)).toBe(true);

    // Restore diverse 12 ideas for occlusion and churn checks
    field.sync(twelveIdeas, "readable-bloom", origin);
    field.update(0.016, 1.6);

    // Test 5-arg camera occlusion + calm mode update
    const bloomIdx = field.indexOf("readable-bloom");
    const bloomPos = PLOT_POSITIONS[bloomIdx];
    const dirToCenter = bloomPos.clone().normalize();
    const camPos = bloomPos.clone().addScaledVector(dirToCenter, 1.7).setY(1.55);
    const focus = bloomPos.clone().addScaledVector(dirToCenter, -1.6).setY(0.88);
    for (let step = 0; step < 25; step += 1) {
      field.update(0.032, 1.0 + step * 0.032, camPos, focus, false);
    }
    field.update(0.032, 2.0, camPos, focus, true);

    // Repeated sync churn (clear, re-sync, mutate stages & privacy) must create ZERO new resources
    for (let round = 0; round < 6; round += 1) {
      field.sync([], null, origin);
      field.update(0.016, 3.0 + round);
      field.sync(
        twelveIdeas.map((idea, idx) => ({
          ...idea,
          growthStage: STAGES[(idx + round) % STAGES.length],
          ringCount: ((idx + round) % 4) + 1,
        })),
        twelveIdeas[round % twelveIdeas.length].id,
        origin,
      );
      field.update(0.016, 3.5 + round, camPos, focus, round % 2 === 0);
    }

    const afterChurn = countSceneResources();
    expect(afterChurn).toEqual(baseline);

    // Clean teardown via existing sanctuary-kit `disposeTree`
    expect(() => disposeTree(scene)).not.toThrow();
  });
});
