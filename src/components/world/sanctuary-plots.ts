/**
 * Tidegrove Sanctuary — 12 varied wildflower & perennial garden plots bound to live ideas.
 * Empty beds read as lush, natural grassy garden nooks with varied cottage perennials and a modest
 * carved mossy-stone botanical marker; cultivated beds host original procedural 3D idea plants
 * rendered via instanced soft-toon botanical archetypes.
 */
import * as THREE from "three";
import type { SeedSpecies } from "@/contracts/garden-economy";
import type { IdeaSummaryView } from "@/contracts/types";
import { glowMat, glowSprite, limb, mesh, pivot, scatter, tile, toon, type Vec3Tuple } from "./sanctuary-kit";
import {
  TAU,
  bellClocheBrassGeo,
  bellClocheGlassGeo,
  dashRingTexture,
  flatTorus,
  fuse,
  runeRingTexture,
  wickerTexture,
} from "./sanctuary-geom";
import { SPECIES_HUE } from "./world-types";
import { createGardenBeds, PLOT_POSITIONS } from "./sanctuary-beds";
import { computePlotGrowthProfile } from "./island-growth";
import { SEALED_CRYSTAL_HEIGHT } from "./sanctuary-plant-geom";
import { createPlantField, resolvePlantSpec } from "./sanctuary-plants";

export { PLOT_POSITIONS };

const RUNE = {
  ai: "#58B4F2",
  dormant: "#9B7EC8",
  open: "#D9C77A",
  wicker: "#B89463",
  brassOpen: "#E2BA5E",
  soilDry: "#754F33",
  soilMoist: "#4B2E1B",
  soilNeutral: "#68452C",
};

type GlowMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

interface Plot {
  index: number;
  pos: THREE.Vector3;
  idea: IdeaSummaryView | null;
  sig: string;
  height: number;
  ai: boolean;
  dormant: boolean;
  ring: GlowMesh;
  dash: GlowMesh;
  cloche: THREE.Group;
  halo: THREE.Mesh;
  crest: THREE.Mesh;
  spark: THREE.Sprite;
  sparkBase: Vec3Tuple;
  hit: THREE.Mesh;
}

export interface PlotField {
  pickables: THREE.Object3D[];
  /** Binds ideas to plots: known ideas keep their plot, new ones sprout in the free plot nearest `near`. */
  sync(ideas: IdeaSummaryView[], selectedId: string | null, near: THREE.Vector3): void;
  update(
    dt: number,
    time: number,
    cameraPosition?: THREE.Vector3,
    focus?: THREE.Vector3,
    calm?: boolean,
  ): void;
  ideaAt(index: number): IdeaSummaryView | null;
  indexOf(ideaId: string): number;
  plotIdeas(): readonly (IdeaSummaryView | null)[];
}

/** Architectural double-ring compass selection reticle fused into 1 draw call. */
function selectionReticleGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    flatTorus(0.92, 0.024, 56),
    flatTorus(0.82, 0.011, 48),
  ];
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * TAU;
    const tick = new THREE.SphereGeometry(0.052, 10, 8)
      .scale(1.65, 0.32, 0.62)
      .rotateY(-a)
      .translate(Math.cos(a) * 0.94, 0.006, Math.sin(a) * 0.94);
    parts.push(tick);
  }
  return fuse(parts, false);
}

/** Bloom stage floating golden halo (2 tilted rings + 4 beads) fused into 1 draw call. */
function bloomHaloGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    flatTorus(0.38, 0.02, 40).rotateX(0.28),
    flatTorus(0.28, 0.013, 36).rotateZ(-0.32).translate(0, 0.05, 0),
  ];
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * TAU;
    parts.push(new THREE.SphereGeometry(0.026, 10, 8).translate(Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38));
  }
  return fuse(parts, false);
}

/** Twin helical grafted vines fused into 1 draw call. */
function graftCrestGeo(): THREE.BufferGeometry {
  const makeStrand = (turn: number) =>
    limb(
      Array.from({ length: 13 }, (_, k): Vec3Tuple => [
        Math.cos(k * 1.05 + turn) * 0.34,
        0.08 + k * 0.068,
        Math.sin(k * 1.05 + turn) * 0.34,
      ]),
      (u) => 0.021 * (1 - u * 0.55),
      36,
      6,
    );
  return fuse([makeStrand(0), makeStrand(Math.PI)], false);
}

export function createPlotField(parent: THREE.Object3D): PlotField {
  const tmpColor = new THREE.Color();
  const wickerTone = new THREE.Color(RUNE.wicker);
  const brassOpenTone = new THREE.Color(RUNE.brassOpen);
  const dummy = new THREE.Object3D();

  const { bedY, markerCrests, markerPos, setPlotGrassState, setPlotBorderLushness, grassWindTime } =
    createGardenBeds(parent, brassOpenTone);
  const plants = createPlantField(parent, bedY);

  const soilCultivatedMat = toon("#FFFFFF");
  const wickerMat = toon("#FFFFFF", { map: wickerTexture() });
  const brassMat = toon("#DDA94B", { emissive: "#6F4B10", emissiveIntensity: 0.4 });
  const clocheGlassMat = new THREE.MeshStandardMaterial({
    color: "#E4F6F8",
    transparent: true,
    opacity: 0.24,
    roughness: 0.1,
    metalness: 0.06,
    depthWrite: false,
  });
  const vineMat = toon("#F2BE8C", { emissive: "#D08444", emissiveIntensity: 0.55 });
  const hoopMat = glowMat("#FFD76E", 0.72);
  const haloMat = toon("#F4C452", { emissive: "#B87814", emissiveIntensity: 0.65 });
  const selectMat = glowMat("#FFE07A", 0.92);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  // ── Cultivated planter curbs, tended loam cushions, and growth rings (3 instanced draw calls) ──
  const cultivatedRimGeo = tile(new THREE.TorusGeometry(0.58, 0.055, 10, 40).rotateX(Math.PI / 2), 14, 2);
  const cultivatedRims = scatter(
    parent,
    cultivatedRimGeo,
    wickerMat,
    12,
    (i, o, c) => {
      o.position.set(PLOT_POSITIONS[i].x, bedY[i] + 0.055, PLOT_POSITIONS[i].z);
      o.scale.setScalar(0);
      c.set(RUNE.wicker);
    },
    true,
  );

  const cultivatedSoilGeo = new THREE.SphereGeometry(0.55, 24, 10, 0, TAU, 0, Math.PI / 2).scale(1, 0.32, 1);
  const cultivatedSoils = scatter(
    parent,
    cultivatedSoilGeo,
    soilCultivatedMat,
    12,
    (i, o, c) => {
      o.position.set(PLOT_POSITIONS[i].x, bedY[i] + 0.01, PLOT_POSITIONS[i].z);
      o.scale.setScalar(0);
      c.set(RUNE.soilNeutral);
    },
    true,
  );

  const HOOP_RADII = [0.68, 0.77, 0.86];
  const growthHoops = scatter(parent, flatTorus(1, 0.014, 52), hoopMat, 12 * 3, (i, o) => {
    const pIdx = Math.floor(i / 3);
    o.position.set(PLOT_POSITIONS[pIdx].x, bedY[pIdx] + 0.06, PLOT_POSITIONS[pIdx].z);
    o.scale.setScalar(0);
  });

  // ── Per-plot interactive targets and special cultivated gameplay markers ──
  const ringGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const clocheGlass = bellClocheGlassGeo();
  const clocheBrass = bellClocheBrassGeo();
  const haloGeo = bloomHaloGeo();
  const crestGeo = graftCrestGeo();
  const hitGeo = new THREE.CylinderGeometry(0.86, 0.86, 1, 12).translate(0, 0.5, 0);
  const rune = runeRingTexture();
  const dashes = dashRingTexture();
  const pickables: THREE.Object3D[] = [];

  const plots: Plot[] = PLOT_POSITIONS.map((pos, index) => {
    const g = pivot(parent, [pos.x, bedY[index], pos.z]);
    const ring = mesh(g, ringGeo, glowMat(RUNE.open, 0.14, rune), [0, 0.04, 0], false) as GlowMesh;
    const dash = mesh(g, ringGeo, glowMat(RUNE.ai, 0.85, dashes), [0, 0.14, 0], false) as GlowMesh;
    ring.scale.setScalar(1.32);
    dash.scale.setScalar(1.66);
    dash.visible = false;

    const cloche = pivot(g, [0, 0.08, 0]);
    cloche.scale.setScalar(0.86);
    cloche.visible = false;
    const glassMesh = mesh(cloche, clocheGlass, clocheGlassMat, [0, 0.02, 0], false);
    glassMesh.renderOrder = 2;
    mesh(cloche, clocheBrass, brassMat, [0, 0, 0], true);

    const halo = mesh(g, haloGeo, haloMat, [0, 0, 0], false);
    halo.visible = false;

    const crest = mesh(g, crestGeo, vineMat, [0, 0, 0], false);
    crest.visible = false;

    const m = markerPos[index];
    const sparkBase: Vec3Tuple = [(m.x - pos.x) * 0.55, 0.34, (m.z - pos.z) * 0.55];
    const spark = glowSprite(g, "#FFE69E", 0.22, sparkBase, 0.55);
    spark.visible = index === 0;

    const hit = mesh(g, hitGeo, hitMat, [0, 0, 0], false);
    hit.userData = { kind: "plot", index };
    pickables.push(hit);

    return {
      index,
      pos,
      idea: null,
      sig: "?",
      height: 0.46,
      ai: false,
      dormant: false,
      ring,
      dash,
      cloche,
      halo,
      crest,
      spark,
      sparkBase,
      hit,
    };
  });

  // ── Deliberate architectural selection reticle ──
  const select = pivot(parent);
  select.visible = false;
  mesh(select, selectionReticleGeo(), selectMat, [0, 0.09, 0], false);
  for (let k = 0; k < 3; k += 1) {
    const a = (k / 3) * TAU;
    glowSprite(select, "#FFE9A6", 0.28, [Math.cos(a) * 0.92, 0.16, Math.sin(a) * 0.92], 0.85);
  }
  let selected = -1;
  let nearestOpen = 0;

  const findNearestOpen = (ref: { x: number; z: number }): number => {
    let best = -1;
    let bestDistSq = Infinity;
    for (let i = 0; i < plots.length; i += 1) {
      if (plots[i].idea) continue;
      const dx = plots[i].pos.x - ref.x;
      const dz = plots[i].pos.z - ref.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        best = i;
      }
    }
    return best;
  };

  const apply = (p: Plot, idea: IdeaSummaryView | null) => {
    const sealed = !!idea && !idea.privacy.clientReadable;
    const species: SeedSpecies = sealed ? "private_crystal" : idea?.seedSpecies ?? "spark_acorn";
    // Strictly private ideas share one opaque visual signature so metadata changes never leak visually
    const sig = !idea
      ? ""
      : sealed
        ? "sealed"
        : `${idea.id}|${idea.growthStage}|${idea.authorship}|${idea.state}|${species}|${idea.ringCount}|${idea.branchCount}|${idea.edgeCount}|${idea.grafted}|${idea.hydratedRecently ? 1 : 0}`;

    p.idea = idea;
    if (sig === p.sig) return;
    p.sig = sig;

    const spec = resolvePlantSpec(idea);
    plants.syncPlot(p.index, spec, true);
    const growth = computePlotGrowthProfile(idea, p.index);

    p.dormant = !!idea && !sealed && idea.state === "dormant";
    p.ai = !!idea && !sealed && idea.authorship === "ai_provisional" && !p.dormant;

    const accentHex = !idea ? RUNE.open : p.dormant ? RUNE.dormant : SPECIES_HUE[species];
    p.ring.material.color.set(accentHex);
    p.ring.scale.setScalar(idea ? 1.88 : 1.24);

    // Toggle natural inner grass vs tended cultivated planter bed, and grow border perennials per plot
    setPlotGrassState(p.index, !!idea);
    setPlotBorderLushness(p.index, growth.borderLushness);

    dummy.position.set(p.pos.x, bedY[p.index] + 0.055, p.pos.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(idea ? 1 : 0);
    dummy.updateMatrix();
    cultivatedRims.setMatrixAt(p.index, dummy.matrix);
    cultivatedRims.setColorAt(
      p.index,
      tmpColor.set(idea ? SPECIES_HUE[species] : RUNE.wicker).lerp(wickerTone, idea ? 0.36 : 0),
    );
    cultivatedRims.instanceMatrix.needsUpdate = true;
    if (cultivatedRims.instanceColor) cultivatedRims.instanceColor.needsUpdate = true;

    dummy.position.set(p.pos.x, bedY[p.index] + 0.01, p.pos.z);
    dummy.scale.setScalar(idea ? 1 : 0);
    dummy.updateMatrix();
    cultivatedSoils.setMatrixAt(p.index, dummy.matrix);
    cultivatedSoils.setColorAt(
      p.index,
      tmpColor.set(sealed ? RUNE.soilNeutral : growth.hydrated ? RUNE.soilMoist : RUNE.soilDry),
    );
    cultivatedSoils.instanceMatrix.needsUpdate = true;
    if (cultivatedSoils.instanceColor) cultivatedSoils.instanceColor.needsUpdate = true;

    markerCrests.setColorAt(
      p.index,
      idea ? tmpColor.set(p.ai ? RUNE.ai : accentHex) : brassOpenTone,
    );
    if (markerCrests.instanceColor) markerCrests.instanceColor.needsUpdate = true;

    const rings = idea && !sealed ? Math.max(0, (idea.ringCount ?? 1) - 1) : 0;
    for (let k = 0; k < 3; k += 1) {
      const slot = p.index * 3 + k;
      dummy.position.set(p.pos.x, bedY[p.index] + 0.055 + k * 0.008, p.pos.z);
      dummy.rotation.set(0, 0, 0);
      if (k < rings) dummy.scale.set(HOOP_RADII[k], 1, HOOP_RADII[k]);
      else dummy.scale.setScalar(0);
      dummy.updateMatrix();
      growthHoops.setMatrixAt(slot, dummy.matrix);
    }
    growthHoops.instanceMatrix.needsUpdate = true;

    p.dash.visible = p.ai;
    p.spark.visible = !idea && p.index === nearestOpen;
    p.crest.visible = !!idea && !sealed && (idea.grafted || species === "hybrid_graft");
    p.cloche.visible = !!idea && (sealed || species === "private_crystal");
    p.halo.visible = !!idea && !sealed && idea.growthStage === "bloom";

    p.height = !idea ? 0.46 : sealed ? SEALED_CRYSTAL_HEIGHT : spec?.height ?? 0.78;
    p.hit.scale.y = idea ? p.height + 0.34 : 0.78;

    if (p.cloche.visible) {
      if (sealed) {
        p.cloche.scale.set(0.86, 0.86, 0.86);
      } else {
        const fitY = Math.max(0.86, (p.height + 0.22) / 1.44);
        const fitXZ = Math.min(1.02, Math.max(0.86, fitY * 0.88));
        p.cloche.scale.set(fitXZ, fitY, fitXZ);
      }
    }
  };

  return {
    pickables,
    sync(ideas, selectedId, near) {
      const live = new Set(ideas.map((idea) => idea.id));
      for (const p of plots) if (!p.idea || !live.has(p.idea.id)) apply(p, null);
      for (const idea of ideas) {
        const home =
          plots.find((p) => p.idea?.id === idea.id) ??
          plots
            .filter((p) => !p.idea)
            .sort((a, b) => a.pos.distanceToSquared(near) - b.pos.distanceToSquared(near))[0];
        if (home) apply(home, idea);
      }
      selected = selectedId ? plots.findIndex((p) => p.idea?.id === selectedId) : -1;
      nearestOpen = findNearestOpen(near);
      for (const p of plots) p.spark.visible = !p.idea && p.index === nearestOpen;
    },
    update(dt, time, cameraPosition, focus, calm = false) {
      grassWindTime.value = calm ? 0 : time;
      plants.update(dt, time, cameraPosition, focus, calm);

      if (focus) {
        nearestOpen = findNearestOpen(focus);
      }

      const bob = calm ? 0 : 1;
      plots.forEach((p, i) => {
        const occlude = plants.getPlotOcclusion(i);
        p.spark.visible = !p.idea && i === nearestOpen;
        p.ring.rotation.y = time * (p.idea ? 0.14 : 0.05) + i;
        p.dash.rotation.y = -time * 0.75;
        p.ring.material.opacity = !p.idea
          ? i === nearestOpen
            ? 0.14 + 0.05 * bob * Math.sin(time * 1.1 + i)
            : 0.055
          : p.dormant
            ? 0.34 + 0.14 * bob * Math.sin(time * 0.8 + i)
            : 0.56 + 0.16 * bob * Math.sin(time * 1.4 + i);
        p.dash.material.opacity = 0.58 + 0.22 * bob * Math.sin(time * 2.0 + i);
        if (p.spark.visible) {
          p.spark.position.set(
            p.sparkBase[0] + Math.cos(time * 0.9 + i * 2.1) * 0.14 * bob,
            p.sparkBase[1] + Math.sin(time * 1.8 + i * 1.7) * 0.05 * bob,
            p.sparkBase[2] + Math.sin(time * 0.9 + i * 2.1) * 0.14 * bob,
          );
          p.spark.material.opacity = 0.34 + 0.18 * bob * Math.sin(time * 1.6 + i);
        }
        if (p.halo.visible) {
          p.halo.position.y = p.height + 0.24 + Math.sin(time * 1.3 + i) * 0.04 * bob;
          p.halo.rotation.y = time * (calm ? 0.25 : 0.85);
          const haloScale = Math.max(0.35, 1 - occlude * 0.55);
          p.halo.scale.setScalar(haloScale);
        }
        if (p.crest.visible) {
          p.crest.rotation.y = time * (calm ? 0.15 : 0.42) + i;
          const crestXZ = Math.max(0.5, 1 - occlude * 0.42);
          p.crest.scale.set(crestXZ, Math.min(1.1, 0.52 + p.height * 0.34), crestXZ);
        }
      });
      hoopMat.opacity = 0.56 + 0.2 * bob * Math.sin(time * 1.6);
      select.visible = selected >= 0;
      if (selected >= 0) {
        const p = plots[selected];
        select.position.set(p.pos.x, bedY[selected], p.pos.z);
        select.rotation.y = time * (calm ? 0.25 : 0.85);
        select.scale.setScalar(1 + Math.sin(time * 3.0) * 0.025 * bob);
      }
    },
    ideaAt: (index) => plots[index]?.idea ?? null,
    indexOf: (ideaId) => plots.findIndex((p) => p.idea?.id === ideaId),
    plotIdeas: () => plots.map((p) => p.idea),
  };
}
