/**
 * Tidegrove Sanctuary — Drift Spirits: gentle, Studio Ghibli-inspired luminous manifestations
 * of real-life friction (Fog Wisp, Static Shade, Doubt Owl, Briar Imp) that dissolve into golden petals
 * strictly when calmed by verified real-life actions.
 */
import * as THREE from "three";
import type { DriftEncounter, DriftSpiritKind } from "@/contracts/encounters";
import {
  ball,
  canvasTexture,
  disposeTree,
  glowMat,
  glowSprite,
  limb,
  mesh,
  pivot,
  rnd,
  softDotTexture,
  terrainY,
  toon,
} from "./sanctuary-kit";

const TAU = Math.PI * 2;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const easeOutBack = (x: number) => {
  const t = clamp01(x) - 1;
  return 1 + 2.7 * t * t * t + 1.7 * t * t;
};
const lathe = (pts: Array<[number, number]>, seg = 28) =>
  new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(pts.length * 4), seg);

type GlowMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

function spiritRingTexture(): THREE.Texture {
  return canvasTexture("fx:spirit-ring", 128, 128, (c) => {
    c.shadowBlur = 6;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(64, 64, 54, 0, TAU);
    c.stroke();
    c.lineWidth = 2;
    c.setLineDash([8, 10]);
    c.beginPath();
    c.arc(64, 64, 42, 0, TAU);
    c.stroke();
  });
}

interface Spirit {
  encounter: DriftEncounter;
  root: THREE.Group;
  hover: THREE.Group;
  ring: GlowMesh;
  halo: THREE.Sprite;
  motes: THREE.Sprite[];
  hit: THREE.Mesh;
  pop: number;
  seed: number;
  tick(time: number): void;
}

export interface EncounterField {
  pickables: THREE.Object3D[];
  sync(encounters: readonly DriftEncounter[], celebrate?: boolean): void;
  update(dt: number, time: number, wayfarer: THREE.Vector3): void;
  encounterOf(hit: THREE.Object3D): DriftEncounter | null;
  nearest(x: number, z: number): { encounter: DriftEncounter | null; distance: number; pos: THREE.Vector3 };
}

export function createEncounterField(parent: THREE.Object3D): EncounterField {
  const spirits = new Map<string, Spirit>();
  const pickables: THREE.Object3D[] = [];
  const rune = spiritRingTexture();
  const ringGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const found = { encounter: null as DriftEncounter | null, distance: Infinity, pos: new THREE.Vector3() };
  const hitGeo = new THREE.CylinderGeometry(0.62, 0.62, 1.9, 10).translate(0, 1.1, 0);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const ink = new THREE.MeshBasicMaterial({ color: "#2A2230" });
  const glint = new THREE.MeshBasicMaterial({ color: "#FFFFFF" });
  ringGeo.userData.shared = hitGeo.userData.shared = true;
  const fieldMats = new Set<THREE.Material>([hitMat, ink, glint]);

  const face = (g: THREE.Object3D, y: number, z: number, gap: number, sleepy = false) => {
    for (const sx of [-1, 1]) {
      const eye = ball(g, ink, [sx * gap, y, z], [0.03, sleepy ? 0.014 : 0.042, 0.016], false);
      ball(eye, glint, [0.3, 0.4, 0.7], [0.3, 0.24, 0.5], false);
    }
  };

  type Build = (g: THREE.Group, accent: string) => (time: number) => void;
  const BUILD: Record<DriftSpiritKind, Build> = {
    fog_wisp(g, accent) {
      const mist = toon("#FFF4D6", { emissive: accent, emissiveIntensity: 0.45 });
      mesh(g, lathe([[0, -0.42], [0.05, -0.36], [0.14, -0.24], [0.24, -0.06], [0.26, 0.08], [0.2, 0.22], [0.09, 0.3], [0, 0.32]], 28), mist);
      const curl = mesh(g, limb([[0, 0.26, 0], [0.03, 0.4, 0], [0.1, 0.47, 0], [0.15, 0.41, 0]], (u) => 0.075 * (1 - u) + 0.008, 12, 8), mist);
      face(g, 0.07, 0.235, 0.085, true);
      const veils = [0, 1, 2].map(() => {
        const s = glowSprite(g, "#FFF6E4", 0.8, [0, -0.3, 0], 0.4, false);
        s.scale.set(0.9, 0.42, 1);
        return s;
      });
      return (t) => {
        curl.rotation.y = Math.sin(t * 1.3) * 0.5;
        veils.forEach((s, k) => { s.position.set(Math.cos(t * 0.7 + k * 2.1) * 0.3, -0.3 + Math.sin(t * 1.1 + k) * 0.05, Math.sin(t * 0.7 + k * 2.1) * 0.3); });
      };
    },
    static_shade(g, accent) {
      const shade = toon("#DDEEFA", { emissive: accent, emissiveIntensity: 0.4 });
      const cloud = toon("#C9D8E4");
      mesh(g, lathe([[0, -0.3], [0.12, -0.27], [0.24, -0.12], [0.27, 0.04], [0.2, 0.2], [0.1, 0.33], [0.03, 0.42], [0, 0.45]], 28), shade);
      for (const [x, y, s] of [[-0.14, 0.6, 0.13], [0.02, 0.65, 0.17], [0.17, 0.6, 0.12]]) ball(g, cloud, [x, y, 0], [s, s * 0.72, s * 0.85]);
      face(g, 0.05, 0.25, 0.09, true);
      const sparks = [0, 1, 2, 3].map(() => glowSprite(g, "#EAF6FF", 0.12, [0, 0, 0], 0));
      return (t) => {
        sparks.forEach((s, k) => {
          const beat = Math.floor(t * 5 + k * 1.7);
          s.position.set((rnd(beat + k) - 0.5) * 0.7, 0.1 + rnd(beat + k + 9) * 0.5, (rnd(beat + k + 5) - 0.5) * 0.5);
          s.material.opacity = rnd(beat * 3 + k) > 0.55 ? 0.85 : 0;
        });
      };
    },
    doubt_phantom(g, accent) {
      const down = toon("#EDE6FF", { emissive: accent, emissiveIntensity: 0.35 });
      const pale = toon("#FFFFFF", { emissive: accent, emissiveIntensity: 0.12 });
      const beak = toon("#EDBB55");
      ball(g, down, [0, 0, 0], [0.25, 0.29, 0.22]);
      ball(g, pale, [0, -0.06, 0.07], [0.17, 0.19, 0.17]);
      for (const sx of [-1, 1]) {
        ball(g, down, [sx * 0.13, 0.27, 0], [0.05, 0.1, 0.04]).rotation.z = -sx * 0.38;
        ball(g, pale, [sx * 0.09, 0.08, 0.175], [0.078, 0.078, 0.04], false);
      }
      face(g, 0.08, 0.212, 0.09);
      ball(g, beak, [0, 0.015, 0.215], [0.024, 0.034, 0.03]);
      const wings = [-1, 1].map((sx) => {
        const w = pivot(g, [sx * 0.22, 0.04, 0]);
        ball(w, down, [sx * 0.05, -0.08, 0], [0.07, 0.17, 0.13]);
        return w;
      });
      const tail = glowSprite(g, "#FFFFFF", 0.6, [0, -0.36, 0], 0.4, false);
      tail.scale.set(0.6, 0.36, 1);
      return (t) => { wings.forEach((w, k) => { w.rotation.z = (k ? 1 : -1) * (0.28 + Math.sin(t * 3) * 0.24); }); };
    },
    briar_imp(g, accent) {
      const bud = toon("#F2A7B5", { emissive: accent, emissiveIntensity: 0.35 });
      const petal = toon("#FFD0DF");
      const heart = toon("#F2607F");
      const leaf = toon("#62B45C");
      ball(g, bud, [0, 0, 0], [0.22, 0.24, 0.22]);
      for (let k = 0; k < 5; k += 1) {
        const a = k * 1.2566;
        ball(g, petal, [Math.cos(a) * 0.1, 0.17, Math.sin(a) * 0.1], [0.13, 0.085, 0.13]);
      }
      ball(g, heart, [0, 0.25, 0], 0.075);
      for (let k = 0; k < 4; k += 1) {
        const a = k * 1.571 + 0.6;
        ball(g, leaf, [Math.cos(a) * 0.19, -0.17, Math.sin(a) * 0.19], [0.1, 0.03, 0.06]).rotation.y = -a;
      }
      face(g, 0.02, 0.212, 0.08);
      const tail = mesh(g, limb([[0, -0.2, 0], [0.06, -0.34, 0], [0, -0.44, 0.04], [-0.07, -0.4, 0]], (u) => 0.026 - u * 0.018, 14, 6), leaf);
      return (t) => { tail.rotation.y = Math.sin(t * 1.7) * 0.6; };
    },
  };

  const PER = 34;
  const BURSTS = 3;
  const bp = new THREE.BufferAttribute(new Float32Array(PER * BURSTS * 3).fill(-999), 3);
  const bc = new THREE.BufferAttribute(new Float32Array(PER * BURSTS * 4), 4);
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute("position", bp);
  bGeo.setAttribute("color", bc);
  for (let i = 0; i < PER * BURSTS; i += 1) bc.setXYZW(i, 1, i % 5 === 4 ? 0.62 : 0.66 + rnd(i) * 0.14, i % 5 === 4 ? 0.66 : 0.14, 0);
  const petals = new THREE.Points(bGeo, new THREE.PointsMaterial({ map: softDotTexture(), size: 0.4, vertexColors: true, transparent: true, depthWrite: false, fog: false }));
  petals.frustumCulled = false;
  petals.visible = false;
  parent.add(petals);
  const bursts = Array.from({ length: BURSTS }, () => ({ at: new THREE.Vector3(), age: 9 }));
  let nextBurst = 0;

  const release = (id: string, celebrate: boolean) => {
    const s = spirits.get(id);
    if (!s) return;
    if (celebrate) {
      const b = bursts[nextBurst];
      nextBurst = (nextBurst + 1) % BURSTS;
      b.at.set(s.root.position.x, s.root.position.y + s.hover.position.y, s.root.position.z);
      b.age = 0;
    }
    pickables.splice(pickables.indexOf(s.hit), 1);
    parent.remove(s.root);
    disposeTree(s.root, fieldMats);
    spirits.delete(id);
  };

  const summon = (encounter: DriftEncounter) => {
    const [x, , z] = encounter.worldPos;
    const root = pivot(parent, [x, terrainY(x, z), z]);
    const hover = pivot(root, [0, 1.15, 0]);
    const seed = rnd(spirits.size * 7.3 + x + z) * TAU;
    const ring = mesh(root, ringGeo, glowMat(encounter.accentHex, 0.5, rune), [0, 0.07, 0], false) as GlowMesh;
    ring.scale.setScalar(1.7);
    const tick = (BUILD[encounter.kind] ?? BUILD.fog_wisp)(hover, encounter.accentHex);
    const halo = glowSprite(hover, encounter.accentHex, 1.5, [0, 0, -0.05], 0.3);
    const motes = [0, 1, 2].map(() => glowSprite(hover, encounter.accentHex, 0.16, [0, 0, 0], 0.9));
    const hit = mesh(root, hitGeo, hitMat, [0, 0, 0], false);
    hit.userData = { kind: "encounter", id: encounter.id };
    pickables.push(hit);
    spirits.set(encounter.id, { encounter, root, hover, ring, halo, motes, hit, pop: 0, seed, tick });
  };

  return {
    pickables,
    sync(encounters, celebrate = true) {
      const live = new Set(encounters.map((e) => e.id));
      for (const id of [...spirits.keys()]) if (!live.has(id)) release(id, celebrate);
      for (const encounter of encounters) {
        const s = spirits.get(encounter.id);
        if (s && (s.encounter.kind !== encounter.kind || s.encounter.worldPos[0] !== encounter.worldPos[0] || s.encounter.worldPos[2] !== encounter.worldPos[2])) {
          release(encounter.id, false);
        }
        const kept = spirits.get(encounter.id);
        if (kept) kept.encounter = encounter;
        else summon(encounter);
      }
    },
    update(dt, time, wayfarer) {
      for (const s of spirits.values()) {
        const t = time + s.seed;
        const dx = wayfarer.x - s.root.position.x;
        const dz = wayfarer.z - s.root.position.z;
        const close = 1 - THREE.MathUtils.smoothstep(Math.hypot(dx, dz), 1.6, 4.2);
        s.pop = Math.min(1, s.pop + dt * 1.6);
        s.hover.position.y = 1.15 + Math.sin(t * 1.6) * 0.1;
        s.hover.scale.setScalar(Math.max(0.001, easeOutBack(s.pop)) * (1 + close * 0.08));
        s.hover.rotation.set(Math.sin(t * 1.1) * 0.05, s.hover.rotation.y + wrapAngle(Math.atan2(dx, dz) - s.hover.rotation.y) * (1 - Math.exp(-3 * dt)), Math.sin(t * 0.9) * 0.07);
        s.tick(t);
        s.halo.material.opacity = 0.22 + 0.1 * Math.sin(t * 2.1) + close * 0.2;
        s.motes.forEach((m, k) => {
          const a = t * (1.1 + k * 0.25) + k * 2.094;
          m.position.set(Math.cos(a) * 0.5, Math.sin(t * 1.9 + k * 1.3) * 0.22, Math.sin(a) * 0.5);
          m.material.opacity = 0.55 + 0.4 * Math.sin(t * 3.1 + k * 2);
        });
        s.ring.rotation.y = t * 0.35;
        s.ring.material.opacity = (0.3 + 0.14 * Math.sin(t * 1.8) + close * 0.3) * s.pop;
        s.ring.scale.setScalar(1.7 + Math.sin(t * 1.4) * 0.08);
      }
      let live = false;
      bursts.forEach((b, k) => {
        b.age += dt;
        if (b.age > 2.4) return;
        live = true;
        for (let i = 0; i < PER; i += 1) {
          const q = k * PER + i;
          const a = rnd(q + 0.5) * TAU;
          const out = (0.5 + rnd(q + 1.5) * 1.2) * (1 - Math.exp(-2.2 * b.age));
          bp.setXYZ(q, b.at.x + Math.cos(a + b.age * 0.6) * out, b.at.y + (0.9 + rnd(q + 2.5) * 1.4) * b.age - 0.85 * b.age * b.age, b.at.z + Math.sin(a + b.age * 0.6) * out);
          bc.setW(q, clamp01(1 - b.age / 2.4) * 0.95);
        }
      });
      petals.visible = live;
      if (live) bp.needsUpdate = bc.needsUpdate = true;
    },
    encounterOf: (hit) => spirits.get((hit.userData as { id?: string }).id ?? "")?.encounter ?? null,
    nearest(x, z) {
      found.encounter = null;
      found.distance = Infinity;
      for (const s of spirits.values()) {
        const d = Math.hypot(s.root.position.x - x, s.root.position.z - z);
        if (d < found.distance) {
          found.distance = d;
          found.encounter = s.encounter;
          found.pos.copy(s.root.position);
        }
      }
      return found;
    },
  };
}
