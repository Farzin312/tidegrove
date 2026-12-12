/**
 * Tidegrove Sanctuary — orchestrator for the five Garden Realms + Daily Crossroads compass,
 * preserving `STATION_SOLIDS` and delegating station construction to west/east realm modules.
 */
import * as THREE from "three";
import { LEAF_CLUSTER } from "./sanctuary-leaf-cluster";
import { TUFT, mesh, pivot, terrainY, type Atmosphere, type Vec3Tuple } from "./sanctuary-kit";
import { artSprite, fitSprite, stonePillowGeo } from "./sanctuary-geom";
import { createStationMaterials } from "./sanctuary-station-craft";
import { buildSpringStation, buildStallStation, type StationBuildHelpers } from "./sanctuary-stations-west";
import { buildCrossroadsStation, buildObservatoryStation } from "./sanctuary-stations-east";
import { buildPierStation } from "./sanctuary-pier";
import { createStationCompanion, type StationCompanion } from "./sanctuary-companions";
import { speciesFromArt } from "./companion-rigs";
import { SANCTUARY_STATIONS } from "./world-types";

/** Solid footprints the Wayfarer walks around (trunk, cottage and plots are added by the canvas). */
export const STATION_SOLIDS: Array<{ x: number; z: number; r: number }> = [
  { x: -9.75, z: -6.05, r: 2.05 },
  { x: -7.43, z: -6.69, r: 0.62 },
  { x: 8.2, z: 5.2, r: 0.9 },
  { x: 9.4, z: -4.4, r: 0.9 },
  { x: -9.88, z: 5.27, r: 1.15 },
  { x: -1.25, z: 11.2, r: 0.42 },
  { x: 1.25, z: 11.2, r: 0.42 },
  { x: -2.05, z: 10.85, r: 0.7 },
];

export interface StationFrame {
  time: number;
  aura: number;
  choicePending: boolean;
  gatePending: boolean;
  gateCount: number;
  mastery: number;
  atmos: Atmosphere;
  /** Wayfarer world position: keepers turn, greet and attend when it comes near. */
  player?: THREE.Vector3;
  /** Quiet mode / prefers-reduced-motion: keepers drop flourishes and move gently. */
  calm?: boolean;
}

export function createStations(parent: THREE.Object3D): {
  pickables: THREE.Object3D[];
  skiffLights: THREE.Sprite[];
  update(f: StationFrame): void;
} {
  const mats = createStationMaterials();
  const hitGeo = new THREE.CylinderGeometry(1.45, 1.45, 3.2, 12).translate(0, 1.6, 0);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const ringPlane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const stonePillow = stonePillowGeo();
  const pickables: THREE.Object3D[] = [];
  const companions: Array<[THREE.Sprite, number, number]> = [];
  const keepers: StationCompanion[] = [];
  let lastTime: number | null = null;
  const lampGlows: THREE.Sprite[] = [];

  const [hearth, cross, spire, stall, gate] = SANCTUARY_STATIONS.map((info, index) => {
    const g = pivot(parent, [info.worldPos[0], terrainY(info.worldPos[0], info.worldPos[2]), info.worldPos[2]]);
    g.rotation.y = Math.atan2(-info.worldPos[0], -info.worldPos[2]); // local +Z faces the Great Tree
    const hit = mesh(g, hitGeo, hitMat, [0, 0, 0], false);
    hit.userData = { kind: "station", index };
    pickables.push(hit);
    return g;
  });

  const helpers: StationBuildHelpers = {
    mats,
    stonePillow,
    ringPlane,
    lampGlows,
    rise(g, x, z) {
      const c = Math.cos(g.rotation.y);
      const s = Math.sin(g.rotation.y);
      return terrainY(g.position.x + x * c + z * s, g.position.z - x * s + z * c) - g.position.y;
    },
    tuft(p, mat, pos, scale) {
      const m = mesh(p, mat === mats.rock ? TUFT : LEAF_CLUSTER, mat, pos);
      m.scale.set(scale[0], scale[1], scale[2]);
      m.rotation.y = pos[0] * 2.3 + pos[2];
      return m;
    },
    companion(g, path, h, pos: Vec3Tuple) {
      const pick = { kind: "station", index: [hearth, cross, spire, stall, gate].indexOf(g) };
      const species = speciesFromArt(path);
      if (species) {
        // Living, articulated keeper: Barnaby walks the meadow; Bramble keeps to his lectern, Pip to her post in the air.
        const ground = species === "barnaby" || species === "sproutling" ? (x: number, z: number) => helpers.rise(g, x, z) : undefined;
        const keeper = createStationCompanion(g, { species, height: h, home: pos, ground, pick });
        pickables.push(keeper.hit);
        keepers.push(keeper);
        return;
      }
      const sprite = artSprite(g, path, pos);
      sprite.userData = pick;
      pickables.push(sprite);
      companions.push([sprite, h, pos[1]]);
    },
  };

  const updateSpring = buildSpringStation(hearth, helpers);
  const updateCross = buildCrossroadsStation(cross, helpers);
  const updateObs = buildObservatoryStation(spire, helpers);
  buildStallStation(stall, helpers);
  const skiffLights: THREE.Sprite[] = [];
  const updatePier = buildPierStation(gate, skiffLights, helpers);

  return {
    pickables, skiffLights,
    update({ time: t, aura: v, choicePending, gatePending, gateCount, mastery, atmos, player, calm = false }) {
      const dt = lastTime === null ? 0 : Math.min(0.1, Math.max(0, t - lastTime));
      lastTime = t;
      for (const keeper of keepers) keeper.update(dt, t, player, calm);
      const lit = 0.5 + atmos.warmth * 0.85;
      const flick = 0.92 + Math.sin(t * 8.1) * 0.05 + Math.sin(t * 13.3) * 0.03;
      mats.amber.color.copy(mats.amberTone).multiplyScalar(lit * flick);
      for (const g of lampGlows) g.material.opacity = (0.2 + atmos.warmth * 0.58) * flick;

      updateSpring(t, v, atmos, flick);
      updateCross(t, choicePending);
      updateObs(t, mastery, atmos);
      updatePier(t, gatePending, gateCount, atmos, lit, flick);

      companions.forEach(([s, h, y], i) => {
        fitSprite(s, h);
        s.position.y = y + Math.sin(t * 1.5 + i * 2) * 0.04;
      });
    },
  };
}
