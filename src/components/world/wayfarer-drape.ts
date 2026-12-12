import * as THREE from "three";
import { TAU, cloth, type Cloth } from "./wayfarer-forms";

/** Skeleton landmarks in body space (feet on y = 0, +z forward, +x the figure's left). About 6.6 heads tall. */
export const RIG = {
  hipY: 0.9, hipX: 0.078, thigh: 0.405, shin: 0.405, ankle: 0.09, spineY: 1.035,
  shoulderY: 1.372, shoulderX: 0.162, upperArm: 0.27, forearm: 0.235, neckY: 1.488, headY: 0.13, eyeY: 1.585, crownY: 1.734,
} as const;

/** A cloth sheet plus per-vertex drape weights: hang, outward x/z, and two skin weights each for the left and right limb. */
export interface DrapeRig { cloth: Cloth; w: Float32Array }

export function drapeRig(geo: THREE.BufferGeometry, span: (t: number) => [number, number], weigh: (theta: number, t: number, out: number[]) => void): DrapeRig {
  const c = cloth(geo), w = new Float32Array(c.count * 7), out = [0, 0, 0, 0, 0];
  for (let i = 0; i < c.count; i += 1) {
    const t = 1 - c.uv[i * 2 + 1], [a0, a1] = span(t), theta = (a0 + c.uv[i * 2] * (a1 - a0)) * TAU;
    weigh(theta, t, out);
    w.set([out[0], Math.sin(theta), -Math.cos(theta), out[1], out[2], out[3], out[4]], i * 7);
  }
  return { cloth: c, w };
}


// ───────────────────────── Drape ─────────────────────────
export interface Drape {
  time: number; speed: number;
  /** How far the cloth streams behind (0 at rest, ~1 at a sprint; overshoots as it settles). */
  trail: number;
  /** Cloth floating up (falling, hop apex) or pressed down (< 0). */
  lift: number;
  /** Centrifugal bell from spinning. */
  flare: number;
  /** Sideways sling from turning (+ toward the figure's left). */
  shear: number;
  /** Ground height in body space, for cloth pooling when kneeling. */
  floor: number;
  /** Hip pitch of the left and right thigh. */
  thigh: [number, number];
  /** Shoulder rotations, left and right, and half the shoulder span they turn about. */
  arm: [THREE.Quaternion, THREE.Quaternion];
  shoulderX: number;
}

export function drapeSkirt({ cloth: c, w }: DrapeRig, d: Drape): void {
  const { rest, at, count } = c, flutterAmp = 0.003 + 0.016 * d.speed + 0.03 * Math.max(0, d.trail - 0.7), floor = d.floor + 0.02;
  const [tl, tr] = d.thigh;
  for (let i = 0, k = 0, j = 0; i < count; i += 1, k += 3, j += 7) {
    const hang = w[j], nx = w[j + 1], nz = w[j + 2];
    let x = rest[k], y = rest[k + 1], z = rest[k + 2];
    const a = Math.min(0, tl) * w[j + 3] + Math.max(0, tl) * w[j + 4] + Math.min(0, tr) * w[j + 5] + Math.max(0, tr) * w[j + 6];
    if (a !== 0) { const cs = Math.cos(a), sn = Math.sin(a), dy = y - RIG.hipY; y = RIG.hipY + dy * cs - z * sn; z = dy * sn + z * cs; }
    const back = nz < 0 ? -nz : 0, push = hang * (d.flare * 0.2 + Math.max(0, d.lift) * 0.07) + Math.sin(d.time * 7.4 - hang * 4.6 + nx * 2.6 + nz * 1.7) * hang * flutterAmp;
    x += nx * push + hang * d.shear * 0.07;
    z += nz * push - hang * d.trail * (0.035 + 0.15 * back);
    y += hang * (d.lift * 0.13 + d.flare * 0.07 + d.trail * 0.05 * back);
    if (y < floor) { const sink = floor - y; y = floor + sink * (0.2 + back * 0.1) + Math.sin(nx * 9 + nz * 7) * sink * 0.05; x += nx * sink * 0.64; z += nz * sink * (0.64 + back * 0.12); }
    at[k] = x; at[k + 1] = y; at[k + 2] = z;
  }
  c.commit();
}

const AXIS = [new THREE.Vector3(), new THREE.Vector3()], TURN = [0, 0];

export function drapeMantle({ cloth: c, w }: DrapeRig, d: Drape): void {
  const { rest, at, count } = c, flutterAmp = 0.002 + 0.014 * d.speed + 0.03 * Math.max(0, d.trail - 0.7);
  for (const s of [0, 1]) {
    const q = d.arm[s], half = Math.sqrt(Math.max(0, 1 - q.w * q.w)), sign = q.w < 0 ? -1 : 1;
    TURN[s] = Math.min(1.25, 2 * Math.acos(Math.min(1, Math.abs(q.w))));
    if (half < 1e-4) AXIS[s].set(1, 0, 0); else AXIS[s].set(q.x, q.y, q.z).multiplyScalar(sign / half);
  }
  for (let i = 0, k = 0, j = 0; i < count; i += 1, k += 3, j += 7) {
    const hang = w[j], nx = w[j + 1], nz = w[j + 2];
    let x = rest[k], y = rest[k + 1], z = rest[k + 2];
    for (const s of [0, 1]) {
      const a = TURN[s] * w[j + 3 + s * 2];
      if (a < 0.002) continue;
      // Rodrigues turn about the shoulder, so the mantle rides up over a lifted arm
      const ax = AXIS[s], sx = s ? -d.shoulderX : d.shoulderX, px = x - sx, py = y - RIG.shoulderY, pz = z + 0.004, cs = Math.cos(a), sn = Math.sin(a), dot = (ax.x * px + ax.y * py + ax.z * pz) * (1 - cs);
      x = sx + px * cs + (ax.y * pz - ax.z * py) * sn + ax.x * dot;
      y = RIG.shoulderY + py * cs + (ax.z * px - ax.x * pz) * sn + ax.y * dot;
      z = -0.004 + pz * cs + (ax.x * py - ax.y * px) * sn + ax.z * dot;
    }
    const back = nz < 0 ? -nz : 0, push = hang * (d.flare * 0.18 + Math.max(0, d.lift) * 0.05) + Math.sin(d.time * 8.3 - hang * 4.1 + nx * 2.3) * hang * flutterAmp;
    x += nx * push + hang * d.shear * 0.06;
    z += nz * push - hang * d.trail * (0.03 + 0.19 * back);
    y += hang * (d.lift * 0.14 + d.flare * 0.05 + d.trail * 0.11 * back);
    at[k] = x; at[k + 1] = y; at[k + 2] = z;
  }
  c.commit();
}
