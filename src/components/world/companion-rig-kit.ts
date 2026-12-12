/**
 * Tidegrove Sanctuary — shared craft for the articulated companion rigs: a planted-feet skeleton (legs hang from the
 * body, the torso pitches about the hips so leaning never slides the feet), painted anime eyes with catch-lights that
 * blink, smiles that open, cupped leaves, a hanging oil lantern with a real pendulum, little springs for follow-through,
 * and the small woven textures (gingham, plaid, bee stripes, knitted scarf). No faceted low-poly primitives.
 */
import * as THREE from "three";
import { canvasTexture, glowSprite, mesh, pivot, toon, type Vec3Tuple } from "./sanctuary-kit";
import { BEAD } from "./wayfarer-forms";
import type { CritterPose } from "./companion-brain";

export const TAU = Math.PI * 2;
const Z = new THREE.Vector3(0, 0, 1);

/** Small rounded part on the shared low-poly bead (eyes, toes, buttons, feathers): far cheaper than a full sphere. */
export function nub(parent: THREE.Object3D, mat: THREE.Material, pos: Vec3Tuple, scale: number | Vec3Tuple, cast = false): THREE.Mesh {
  const m = mesh(parent, BEAD, mat, pos, cast);
  if (typeof scale === "number") m.scale.setScalar(scale);
  else m.scale.set(scale[0], scale[1], scale[2]);
  return m;
}

/** Critically-damped-ish 1D spring for follow-through (antennae, sprout leaves, scarf tails, lantern swing). */
export class Spring {
  x = 0;
  v = 0;
  step(target: number, dt: number, k = 70, c = 9): number {
    let left = Math.min(dt, 0.1);
    while (left > 1e-5) {
      const h = Math.min(left, 1 / 60);
      this.v += ((target - this.x) * k - this.v * c) * h;
      this.x += this.v * h;
      left -= h;
    }
    return this.x;
  }
  kick(dv: number): void { this.v += dv; }
}

/** Point and outward normal on an ellipsoid (`centre`, `radii`) for a front-facing direction (dx right, dy up). */
export function onBall(centre: Vec3Tuple, radii: Vec3Tuple, dx: number, dy: number, lift = 0): { at: THREE.Vector3; n: THREE.Vector3 } {
  const d = new THREE.Vector3(dx, dy, Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy)));
  const n = new THREE.Vector3(d.x / radii[0], d.y / radii[1], d.z / radii[2]).normalize();
  const at = new THREE.Vector3(centre[0] + d.x * radii[0], centre[1] + d.y * radii[1], centre[2] + d.z * radii[2]).addScaledVector(n, lift);
  return { at, n };
}

/** A pivot sitting on a surface point, its +Z along the normal. */
export function facing(parent: THREE.Object3D, at: THREE.Vector3, n: THREE.Vector3): THREE.Group {
  const g = pivot(parent, [at.x, at.y, at.z]);
  g.quaternion.setFromUnitVectors(Z, n);
  return g;
}

export interface FaceMats { iris: THREE.Material; shine: THREE.Material; mouth: THREE.Material; blush: THREE.Material }
export function faceMats(irisHex: string, mouthHex = "#6E2A22"): FaceMats {
  return {
    iris: toon(irisHex),
    shine: new THREE.MeshBasicMaterial({ color: "#FFFFFF" }),
    mouth: new THREE.MeshBasicMaterial({ color: mouthHex }),
    blush: new THREE.MeshBasicMaterial({ color: "#F4927F", transparent: true, opacity: 0.5, depthWrite: false }),
  };
}

/** Glossy storybook eye: a tall dark iris with two catch-lights. Scale its `y` to blink. */
export function eye(parent: THREE.Object3D, centre: Vec3Tuple, radii: Vec3Tuple, dx: number, dy: number, size: number, m: FaceMats): THREE.Group {
  const { at, n } = onBall(centre, radii, dx, dy, -size * 0.12);
  const g = facing(parent, at, n);
  nub(g, m.iris, [0, 0, 0], [size * 0.78, size, size * 0.42], false);
  nub(g, m.shine, [size * 0.26, size * 0.36, size * 0.3], size * 0.27, false);
  nub(g, m.shine, [-size * 0.24, -size * 0.38, size * 0.3], size * 0.12, false);
  return g;
}

export function blush(parent: THREE.Object3D, centre: Vec3Tuple, radii: Vec3Tuple, dx: number, dy: number, size: number, m: FaceMats): void {
  const { at, n } = onBall(centre, radii, dx, dy, size * 0.05);
  nub(facing(parent, at, n), m.blush, [0, 0, 0], [size, size * 0.62, size * 0.18], false).renderOrder = 2;
}

/** A small curved smile plus an open mouth that grows with `pose.mouth`. Returns the open part. */
export function smile(parent: THREE.Object3D, at: THREE.Vector3, n: THREE.Vector3, r: number, m: FaceMats): THREE.Object3D {
  const g = facing(parent, at, n);
  const arc = mesh(g, new THREE.TorusGeometry(r, r * 0.17, 6, 14, Math.PI), m.mouth, [0, r * 0.35, 0], false);
  arc.rotation.z = Math.PI;
  const open = nub(g, m.mouth, [0, -r * 0.2, -r * 0.05], [r * 0.82, r * 0.7, r * 0.25], false);
  open.userData.openHeight = r * 0.7;
  open.scale.y = 0.001;
  open.visible = false;
  return open;
}

/** Cupped leaf blade growing along +Y from its stem at the origin (double-sided). */
export function leafGeo(w: number, h: number, cup = 0.35, curl = 0.18): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(w * 0.62, h * 0.14, w * 0.56, h * 0.74, 0, h);
  s.bezierCurveTo(-w * 0.56, h * 0.74, -w * 0.62, h * 0.14, 0, 0);
  const geo = new THREE.ShapeGeometry(s, 10);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, cup * w * (x / (w * 0.5)) ** 2 * 0.5 - curl * h * (y / h) ** 2);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Fuzzy (gently swollen) unit sphere for fur, feathers and plush bodies. */
export function plush(amount: number, freq: number, seed: number, w = 26, hgt = 18): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, w, hgt);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + amount * (Math.sin(x * freq + seed) * Math.sin(y * freq * 1.3 + seed * 2) * 0.6 + Math.sin(z * freq * 1.7 - seed) * 0.4);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

// ───────────────────────── Woven textures ─────────────────────────
export const ginghamTexture = () => canvasTexture("critter:gingham", 64, 64, (c) => {
  c.fillStyle = "#F4EAD2"; c.fillRect(0, 0, 64, 64);
  c.fillStyle = "rgba(160,110,70,0.45)";
  for (let i = 0; i < 64; i += 16) { c.fillRect(i, 0, 8, 64); c.fillRect(0, i, 64, 8); }
});
export const plaidTexture = () => canvasTexture("critter:plaid", 64, 64, (c) => {
  c.fillStyle = "#5E8A55"; c.fillRect(0, 0, 64, 64);
  c.fillStyle = "rgba(38,74,44,0.55)";
  for (let i = 0; i < 64; i += 16) { c.fillRect(i, 0, 6, 64); c.fillRect(0, i, 64, 6); }
  c.fillStyle = "rgba(214,220,170,0.35)";
  for (let i = 10; i < 64; i += 16) { c.fillRect(i, 0, 1.5, 64); c.fillRect(0, i, 64, 1.5); }
});
export const beeStripeTexture = () => canvasTexture("critter:bee", 4, 128, (c) => {
  c.fillStyle = "#F2BF3E"; c.fillRect(0, 0, 4, 128);
  c.fillStyle = "#4E3220";
  for (const [y, h] of [[0, 22], [44, 20], [86, 18]] as const) c.fillRect(0, y, 4, h);
});
export const scarfTexture = () => canvasTexture("critter:scarf", 128, 8, (c) => {
  c.fillStyle = "#B8423A"; c.fillRect(0, 0, 128, 8);
  c.fillStyle = "#E9B44C";
  for (let i = 0; i < 128; i += 16) c.fillRect(i, 0, 5, 8);
});

// ───────────────────────── Lantern ─────────────────────────
export interface Lantern { root: THREE.Group; glass: THREE.MeshBasicMaterial; halo: THREE.Sprite; light(k: number, t: number): void }
/** A small hanging oil lantern; its hang point is the root's origin. */
export function lantern(parent: THREE.Object3D, iron: THREE.Material, scale = 1): Lantern {
  const root = pivot(parent);
  root.scale.setScalar(scale);
  mesh(root, new THREE.TorusGeometry(0.028, 0.0055, 6, 18), iron, [0, -0.012, 0], false);
  mesh(root, new THREE.LatheGeometry([0.003, 0.03, 0.044, 0.046].map((r, i) => new THREE.Vector2(r, -0.035 - i * 0.008)), 16), iron, [0, 0, 0], false);
  const glass = new THREE.MeshBasicMaterial({ color: "#FFC46A" });
  mesh(root, new THREE.CylinderGeometry(0.034, 0.036, 0.066, 16), glass, [0, -0.1, 0], false);
  for (const y of [-0.066, -0.134]) mesh(root, new THREE.TorusGeometry(0.038, 0.005, 6, 18), iron, [0, y, 0], false).rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + Math.PI / 4;
    mesh(root, new THREE.CylinderGeometry(0.0035, 0.0035, 0.07, 5), iron, [Math.cos(a) * 0.037, -0.1, Math.sin(a) * 0.037], false);
  }
  mesh(root, new THREE.CylinderGeometry(0.044, 0.04, 0.014, 16), iron, [0, -0.141, 0], false);
  const halo = glowSprite(root, "#FFC56B", 0.34, [0, -0.1, 0], 0.4);
  const tone = new THREE.Color("#FFC46A");
  return {
    root, glass, halo,
    light(k, t) {
      const flick = 0.93 + Math.sin(t * 8.3) * 0.04 + Math.sin(t * 13.7) * 0.03;
      glass.color.copy(tone).multiplyScalar((0.9 + k * 0.45) * flick);
      halo.material.opacity = (0.32 + k * 0.38) * flick;
      halo.scale.setScalar(0.3 + k * 0.14);
    },
  };
}

// ───────────────────────── Skeleton ─────────────────────────
export interface Skeleton {
  root: THREE.Group;
  /** Normalising group: the rig always stands exactly 1 unit tall with its lowest point at y = 0. */
  unit: THREE.Group;
  body: THREE.Group;
  hips: THREE.Group;
  head: THREE.Group;
  arms: [THREE.Group, THREE.Group];
  legs: [THREE.Group, THREE.Group];
  eyes: THREE.Object3D[];
  mouth: THREE.Object3D | null;
  hipY: number;
  legY: number;
}
export interface SkeletonTuning {
  /** Arm hang angle and how far a raise of 1 swings it out (radians). */
  armRest: number; armSpan: number;
  armSwing: number; legSwing: number; footLift: number;
  sitDrop: number; sitLeg: number;
  bob: number; walkLean: number; waddle: number;
}

export function skeleton(hipY: number, legY: number): Skeleton {
  const root = new THREE.Group(), unit = pivot(root), body = pivot(unit), hips = pivot(body, [0, hipY, 0]);
  const blank = new THREE.Group();
  return { root, unit, body, hips, head: blank, arms: [blank, blank], legs: [blank, blank], eyes: [], mouth: null, hipY, legY };
}

/** Normalise to 1 unit tall, feet on y = 0 (meshes only, so glow sprites never skew the bounds). */
export function normalise(sk: Skeleton): number {
  sk.root.updateMatrixWorld(true);
  const box = new THREE.Box3(), part = new THREE.Box3();
  sk.unit.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.material === undefined || (o.material as THREE.Material).visible === false) return;
    o.geometry.computeBoundingBox();
    if (o.geometry.boundingBox) box.union(part.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
  });
  const height = Math.max(1e-3, box.max.y - box.min.y), s = 1 / height;
  sk.unit.scale.setScalar(s);
  sk.unit.position.y = -box.min.y * s;
  return height;
}

const euler = new THREE.Euler();
export function poseSkeleton(sk: Skeleton, p: CritterPose, c: SkeletonTuning): void {
  sk.body.position.y = p.lift;
  sk.body.rotation.y = p.turn;
  const gait = Math.abs(Math.sin(p.stride)) * p.step;
  sk.hips.position.y = sk.hipY - p.sit * c.sitDrop + gait * c.bob;
  sk.hips.rotation.set(p.pitch + p.step * c.walkLean, 0, p.roll + Math.sin(p.stride) * p.step * c.waddle);
  const sq = THREE.MathUtils.clamp(p.squash, -0.3, 0.3);
  sk.hips.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
  sk.head.rotation.copy(euler.set(p.headPitch, p.headYaw, p.headRoll, "YXZ"));
  for (let i = 0; i < 2; i += 1) {
    const sgn = i === 0 ? 1 : -1, raise = i === 0 ? p.armL : p.armR, reach = i === 0 ? p.reachL : p.reachR;
    const swing = Math.sin(p.stride + (i === 0 ? Math.PI : 0)) * p.step * c.armSwing;
    sk.arms[i].rotation.set(-(reach + swing), 0, sgn * (c.armRest + Math.max(-0.3, raise) * c.armSpan));
    const phase = p.stride + i * Math.PI;
    sk.legs[i].rotation.x = Math.sin(phase) * p.step * c.legSwing - p.sit * c.sitLeg;
    sk.legs[i].position.y = sk.legY - p.sit * c.sitDrop + Math.max(0, Math.cos(phase)) * p.step * c.footLift;
  }
  const open = Math.max(0.08, 1 - p.blink * 0.94);
  for (const e of sk.eyes) e.scale.y = open;
  if (sk.mouth) {
    sk.mouth.visible = p.mouth > 0.04;
    sk.mouth.scale.y = (sk.mouth.userData.openHeight ?? 1) * Math.max(0.001, Math.min(1.2, p.mouth));
  }
}

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
/**
 * Keeps a held object (lantern) hanging plumb under a hand, swinging as a damped pendulum when the arm or body moves.
 * `chain` lists the rotating joints between the body's yaw frame and the hand, outermost first.
 */
export function hanger(hold: THREE.Object3D, chain: THREE.Object3D[]) {
  const sx = new Spring(), sz = new Spring();
  let lastX = 0, lastZ = 0, primed = false;
  return (dt: number, sway = 0) => {
    let tx = 0, tz = 0;
    for (const j of chain) { tx += j.rotation.x; tz += j.rotation.z; }
    if (primed && dt > 0) { sx.kick(-(tx - lastX) * 0.9); sz.kick(-(tz - lastZ) * 0.9); }
    primed = true; lastX = tx; lastZ = tz;
    const ax = sx.step(0, dt, 38, 3.2), az = sz.step(sway * 0.12, dt, 38, 3.2);
    qa.identity();
    for (const j of chain) qa.multiply(j.quaternion);
    hold.quaternion.copy(qa.invert()).multiply(qb.setFromEuler(euler.set(THREE.MathUtils.clamp(ax, -0.7, 0.7), 0, THREE.MathUtils.clamp(az, -0.7, 0.7))));
  };
}
