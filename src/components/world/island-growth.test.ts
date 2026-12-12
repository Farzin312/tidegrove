import { afterEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import type { GardenWallet } from "@/contracts/garden-economy";
import type { IdeaSummaryView } from "@/contracts/types";
import { COTTAGE, disposeSharedTextures, disposeTree } from "./sanctuary-kit";
import { PLOT_POSITIONS, createPlotField } from "./sanctuary-plots";
import {
  computeIslandGrowth,
  computePlotGrowthProfile,
  createIslandGrowth,
} from "./island-growth";

function makeIdea(overrides: Partial<IdeaSummaryView> = {}): IdeaSummaryView {
  return {
    id: overrides.id ?? "idea-1",
    sourceId: "src-1",
    batchId: null,
    sourceSpan: null,
    title: "Garden Spark",
    verbatimText: "A fresh thought",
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
    growthStage: "seed",
    seedSpecies: "spark_acorn",
    hydratedRecently: false,
    branchCount: 0,
    edgeCount: 0,
    draftCount: 0,
    scenarioCount: 0,
    ...overrides,
  };
}

function makeWallet(overrides: Partial<GardenWallet> = {}): GardenWallet {
  return {
    sunbeams: 40,
    dewdrops: 25,
    wateringCanTier: "tin",
    unlockedUpgrades: [],
    totalWaterings: 0,
    ...overrides,
  };
}

function emptyPlots(): Array<IdeaSummaryView | null> {
  return Array.from({ length: PLOT_POSITIONS.length }, () => null);
}

/** Minimal canvas stub so procedural textures & `createIslandGrowth` run cleanly in Node/Vitest. */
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

describe("computeIslandGrowth — planting, watering, connecting, and strict privacy", () => {
  it("starts quiet with zero growth clutter and points to the nearest open plot from spawn", () => {
    const snap = computeIslandGrowth(emptyPlots(), makeWallet(), { x: -0.35, z: 5.65 });
    expect(snap.plantedCount).toBe(0);
    expect(snap.wateredScore).toBe(0);
    expect(snap.connectedScore).toBe(0);
    expect(snap.hearthWarmth).toBe(0);
    expect(snap.routes).toHaveLength(0);
    expect(snap.nearestOpenPlot).toBe(0); // Plot 0 (SW front) is closest to spawn (-0.35, 5.65)
    for (const plot of snap.plots) {
      expect(plot.occupied).toBe(false);
      expect(plot.borderLushness).toBeLessThan(0.2);
    }
  });

  it("grows progressively where you plant, water, and connect readable ideas", () => {
    // 1. Plant one fresh seed on Plot 0
    const step1 = emptyPlots();
    step1[0] = makeIdea({ id: "a", growthStage: "seed", tags: ["ecology"] });
    const s1 = computeIslandGrowth(step1, makeWallet());
    expect(s1.plantedCount).toBe(1);
    expect(s1.plots[0].borderLushness).toBeGreaterThan(s1.plots[1].borderLushness);
    expect(s1.routes).toHaveLength(0);
    expect(s1.hearthWarmth).toBeGreaterThan(0);

    // 2. Water it and advance its stage -> watered score & border lushness rise
    const step2 = emptyPlots();
    step2[0] = makeIdea({
      id: "a",
      growthStage: "sapling",
      ringCount: 3,
      hydratedRecently: true,
      tags: ["ecology"],
    });
    const s2 = computeIslandGrowth(step2, makeWallet({ totalWaterings: 4 }));
    expect(s2.plots[0].hydrated).toBe(true);
    expect(s2.plots[0].watered).toBeGreaterThan(s1.plots[0].watered);
    expect(s2.plots[0].borderLushness).toBeGreaterThan(s1.plots[0].borderLushness);
    expect(s2.wateredScore).toBeGreaterThan(s1.wateredScore);

    // 3. Connect it with an adjacent readable idea on Plot 1 -> root runners + ring vine appear
    const step3 = emptyPlots();
    step3[0] = makeIdea({
      id: "a",
      growthStage: "tree",
      ringCount: 3,
      hydratedRecently: true,
      edgeCount: 2,
      branchCount: 1,
      tags: ["ecology"],
    });
    step3[1] = makeIdea({
      id: "b",
      growthStage: "sprout",
      edgeCount: 1,
      tags: ["ecology"],
    });
    const s3 = computeIslandGrowth(step3, makeWallet({ totalWaterings: 6 }));
    expect(s3.connectedScore).toBeGreaterThan(0);
    expect(s3.hearthWarmth).toBeGreaterThan(s2.hearthWarmth);
    expect(s3.routes.some((r) => r.kind === "ring" && r.fromPlot === 0 && r.toPlot === 1)).toBe(true);
    expect(s3.routes.some((r) => r.kind === "tree" && r.fromPlot === 0)).toBe(true);
    expect(s3.routes.some((r) => r.kind === "tree" && r.fromPlot === 1)).toBe(true);
  });

  it("never bridges a ring vine across the South avenue between Plot 11 and Plot 0", () => {
    const plots = emptyPlots();
    plots[0] = makeIdea({ id: "sw", growthStage: "bloom", edgeCount: 2, grafted: true, tags: ["shared"] });
    plots[11] = makeIdea({ id: "se", growthStage: "bloom", edgeCount: 2, grafted: true, tags: ["shared"] });
    const snap = computeIslandGrowth(plots, makeWallet());
    expect(snap.routes.filter((r) => r.kind === "ring")).toHaveLength(0);
    expect(snap.routes.filter((r) => r.kind === "tree")).toHaveLength(2);
  });

  it("never leaks sealed status, watering, dormancy, authorship, or connections", () => {
    const sealedSeed = makeIdea({
      id: "priv-1",
      growthStage: "seed",
      seedSpecies: "spark_acorn",
      ringCount: 1,
      hydratedRecently: false,
      branchCount: 0,
      edgeCount: 0,
      grafted: false,
      state: "garden",
      authorship: "human",
      tags: ["secret"],
      privacy: { clientReadable: false, embeddable: false, resurfaceable: false },
    });
    const sealedBloom = makeIdea({
      id: "priv-2",
      growthStage: "bloom",
      seedSpecies: "hybrid_graft",
      ringCount: 6,
      hydratedRecently: true,
      branchCount: 5,
      edgeCount: 8,
      grafted: true,
      state: "dormant",
      authorship: "ai_provisional",
      tags: ["shared"],
      privacy: { clientReadable: false, embeddable: false, resurfaceable: false },
    });

    expect(computePlotGrowthProfile(sealedSeed, 3)).toEqual(computePlotGrowthProfile(sealedBloom, 3));

    const plotsA = emptyPlots();
    plotsA[0] = sealedSeed;
    plotsA[1] = makeIdea({ id: "pub", growthStage: "sprout", edgeCount: 1, tags: ["shared"] });

    const plotsB = emptyPlots();
    plotsB[0] = sealedBloom;
    plotsB[1] = makeIdea({ id: "pub", growthStage: "sprout", edgeCount: 1, tags: ["shared"] });

    const snapA = computeIslandGrowth(plotsA, makeWallet({ totalWaterings: 2 }));
    const snapB = computeIslandGrowth(plotsB, makeWallet({ totalWaterings: 19 }));
    expect(snapA).toEqual(snapB);
    expect(snapA.routes.some((r) => r.fromPlot === 0 || r.toPlot === 0)).toBe(false);

    // Even a garden with ONLY a sealed idea must not leak wallet watering progress
    const sealedOnly = emptyPlots();
    sealedOnly[2] = sealedBloom;
    const snapOnly = computeIslandGrowth(sealedOnly, makeWallet({ totalWaterings: 14 }));
    expect(snapOnly.plantedCount).toBe(0);
    expect(snapOnly.wateredScore).toBe(0);
    expect(snapOnly.connectedScore).toBe(0);
    expect(snapOnly.hearthWarmth).toBe(0);
    expect(snapOnly.routes).toHaveLength(0);
  });
});

describe("createIslandGrowth & plot integration — starting place, 3D visuals, calm mode, and cleanup", () => {
  let restoreCanvas: (() => void) | null = null;

  afterEach(() => {
    restoreCanvas?.();
    restoreCanvas = null;
  });

  it("renders the starting place cleanly, keeps empty garden uncluttered, grows on plant/water/connect, respects calm mode, and never leaks resources", () => {
    restoreCanvas = installCanvasStub();
    const scene = new THREE.Scene();
    const plotField = createPlotField(scene);
    const growth = createIslandGrowth(scene);

    const countResources = () => {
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
    const baseline = countResources();

    const startingPlace = scene.getObjectByName("wayfarer-starting-place")!;
    expect(startingPlace).toBeDefined();
    startingPlace.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const pos = obj.geometry.getAttribute("position");
        expect(Array.prototype.every.call(pos.array, Number.isFinite)).toBe(true);
      }
    });

    const spawn = new THREE.Vector3(-0.35, 0, 5.65);

    // 1. Fresh empty garden: all 12 empty plots reachable, only 1 gentle invite spark visible, growth pools idle
    plotField.sync([], null, spawn);
    growth.sync(plotField.plotIdeas(), makeWallet(), spawn);
    plotField.update(0.016, 1.0, undefined, spawn, false);
    growth.update(0.016, 1.0, spawn, 0.25, false);

    expect(plotField.pickables).toHaveLength(PLOT_POSITIONS.length);
    const visibleEmptySparks = plotField.pickables.filter((hit) =>
      hit.parent!.children.some((c) => c instanceof THREE.Sprite && c.visible),
    );
    expect(visibleEmptySparks).toHaveLength(1);

    const meadowBlooms = scene.getObjectByName("island-growth-meadow-blooms") as THREE.InstancedMesh;
    const pathLanterns = scene.getObjectByName("island-growth-lantern-bodies") as THREE.InstancedMesh;
    const vines = scene.getObjectByName("island-growth-connection-vines") as THREE.InstancedMesh;
    const blossoms = scene.getObjectByName("island-growth-connection-blossoms") as THREE.InstancedMesh;
    const dewMotes = scene.getObjectByName("island-growth-dew-motes") as THREE.Points;

    expect(meadowBlooms.visible).toBe(false);
    expect(pathLanterns.visible).toBe(false);
    expect(vines.visible).toBe(false);
    expect(blossoms.visible).toBe(false);
    expect(dewMotes.visible).toBe(false);

    // 2. Plant, water, and connect two readable ideas + one sealed idea
    const activeIdeas: IdeaSummaryView[] = [
      makeIdea({
        id: "first-seed",
        growthStage: "tree",
        seedSpecies: "spark_acorn",
        ringCount: 3,
        hydratedRecently: true,
        edgeCount: 2,
        branchCount: 1,
        tags: ["craft"],
      }),
      makeIdea({
        id: "second-seed",
        growthStage: "sapling",
        seedSpecies: "venture_sunflower",
        ringCount: 2,
        hydratedRecently: false,
        edgeCount: 1,
        tags: ["craft"],
      }),
      makeIdea({
        id: "sealed-secret",
        growthStage: "bloom",
        ringCount: 5,
        hydratedRecently: true,
        edgeCount: 4,
        grafted: true,
        privacy: { clientReadable: false, embeddable: false, resurfaceable: false },
      }),
    ];

    plotField.sync(activeIdeas, "first-seed", spawn);
    growth.sync(plotField.plotIdeas(), makeWallet({ totalWaterings: 5 }), spawn);
    growth.triggerSpell({ id: 1, kind: "water", targetIdeaId: "first-seed" }, plotField.indexOf("first-seed"));
    growth.triggerSpell({ id: 2, kind: "water", targetIdeaId: "sealed-secret" }, plotField.indexOf("sealed-secret"));

    // Step frames so smooth growth unfurls
    for (let f = 0; f < 30; f += 1) {
      plotField.update(0.05, 2.0 + f * 0.05, undefined, spawn, false);
      growth.update(0.05, 2.0 + f * 0.05, spawn, 0.5, false);
    }

    expect(meadowBlooms.visible).toBe(true);
    expect(meadowBlooms.count).toBeGreaterThan(0);
    expect(pathLanterns.visible).toBe(true);
    expect(pathLanterns.count).toBeGreaterThanOrEqual(2);
    expect(vines.visible).toBe(true);
    expect(vines.count).toBeGreaterThan(0);
    expect(blossoms.visible).toBe(true);
    expect(blossoms.count).toBeGreaterThan(0);
    expect(dewMotes.visible).toBe(true);

    // Verify no vine segment pierces the Root Cottage footprint
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    for (let i = 0; i < vines.count; i += 1) {
      vines.getMatrixAt(i, m);
      p.setFromMatrixPosition(m);
      expect(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)).toBe(true);
      expect(Math.hypot(p.x - COTTAGE.x, p.z - COTTAGE.z)).toBeGreaterThan(COTTAGE.r);
    }

    // 3. Calm mode snaps cleanly without NaN and suppresses pulsing
    growth.update(0.05, 10.0, spawn, 0.5, true);
    const snapBefore = blossoms.instanceMatrix.array.slice();
    growth.update(0.05, 14.5, spawn, 0.5, true);
    expect(Array.from(blossoms.instanceMatrix.array)).toEqual(Array.from(snapBefore));

    // 4. Repeated churn must allocate ZERO new objects, geometries, or materials
    for (let round = 0; round < 5; round += 1) {
      plotField.sync([], null, spawn);
      growth.sync(plotField.plotIdeas(), makeWallet(), spawn);
      growth.update(0.05, 20 + round, spawn, 0.3, round % 2 === 0);
      plotField.sync(activeIdeas, null, spawn);
      growth.sync(plotField.plotIdeas(), makeWallet({ totalWaterings: round * 2 }), spawn);
      growth.update(0.05, 21 + round, spawn, 0.7, round % 2 === 1);
    }
    expect(countResources()).toEqual(baseline);

    expect(() => disposeTree(scene)).not.toThrow();
  });

  it("immediately shows an existing player's grown garden on first sync", () => {
    restoreCanvas = installCanvasStub();
    const scene = new THREE.Scene();
    const plotField = createPlotField(scene);
    const growth = createIslandGrowth(scene);
    const spawn = new THREE.Vector3(-0.35, 0, 5.65);

    const existingGarden = Array.from({ length: 6 }, (_, k) =>
      makeIdea({
        id: `existing-${k}`,
        growthStage: k % 2 === 0 ? "tree" : "bloom",
        ringCount: 3,
        hydratedRecently: k < 3,
        edgeCount: 2,
        tags: ["home"],
      }),
    );

    plotField.sync(existingGarden, null, spawn);
    growth.sync(plotField.plotIdeas(), makeWallet({ totalWaterings: 12 }), spawn);
    // Even on the very first 16ms frame, existing player's flora & vines are already visible
    growth.update(0.016, 0.1, spawn, 0.4, false);

    const meadowBlooms = scene.getObjectByName("island-growth-meadow-blooms") as THREE.InstancedMesh;
    const vines = scene.getObjectByName("island-growth-connection-vines") as THREE.InstancedMesh;
    expect(meadowBlooms.visible).toBe(true);
    expect(meadowBlooms.count).toBeGreaterThan(20);
    expect(vines.visible).toBe(true);
    expect(vines.count).toBeGreaterThan(30);

    expect(() => disposeTree(scene)).not.toThrow();
  });
});
