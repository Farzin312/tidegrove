/**
 * Tidegrove Wayfarer — sculpted hair locks. Each lock is a cupped, tapered ribbon (full outer face, flat inner face, edges
 * hugging the head) that sweeps over the skull from a parting or whorl, leaves it, falls in a soft S-wave and finishes in a
 * rolled anime curl. The scalp is a fitted cap with a soft, natural hairline whose edge tucks into the skin under the locks.
 */
import * as THREE from "three";
import type { Vec3Tuple } from "./sanctuary-kit";
import { TAU, ramp, smooth01 } from "./wayfarer-forms";

/** Hair volume around the skull (head space: brows at y 0, chin -0.146, +z the face, +x the figure's left). */
export const E = { x: 0.111, y: 0.123, z: 0.125, cz: -0.008 } as const;
export const CENTER = new THREE.Vector3(0, 0, E.cz);

/**
 * A point `lift` off the skull. Below the brow line it follows the real head as it narrows toward the jaw and curves in
 * under the occiput, so nape hair hugs the neck instead of leaving a ledge.
 */
export const onSkull = (az: number, pol: number, lift: number): Vec3Tuple => {
  const s = Math.sin(pol) * (1 + lift), y = E.y * Math.cos(pol) * (1 + lift * 0.6), k = Math.max(0, -y / 0.146);
  let x = E.x * s * Math.sin(az), dz = E.z * s * Math.cos(az);
  if (k > 0) {
    x *= 1 - 0.3 * ramp(k, 0.1, 1);
    if (dz < 0) dz *= 1 - 0.42 * ramp(k, 0.1, 0.9);
    dz += Math.pow(k, 1.3) * 0.062;
  }
  return [x, y, E.cz + dz];
};

export interface Lock {
  /** Azimuth where the lock leaves the skull: 0 centre front, + the figure's left, PI centre back. */
  az: number;
  /** Height of the lowest point (head space). */
  tip: number;
  w: number;
  th?: number;
  /** Volume off the skull over the crown, and an extra outward belly mid-arc. */
  lift?: number;
  bulge?: number;
  /** Root azimuth relative to `az` (a fringe swept from a parting) and root polar angle (0 = crown). */
  sweep?: number;
  from?: number;
  /** Polar angle where the lock stops following the skull and hangs free (default just below the ear line). */
  exit?: number;
  /** Hanging part, metres: eased drift outward, forward (+z) and sideways (+ toward rising azimuth). */
  out?: number;
  fwd?: number;
  swing?: number;
  /** Outward spread that grows toward the tip. */
  flare?: number;
  /** Sideways S-wave amplitude, wave count and phase along the hanging length. */
  wave?: number;
  waves?: number;
  phase?: number;
  /** Rolled tip: total turn (radians), arc length, and direction in the (outward, sideways) plane (0 outward, PI/2 toward +az, PI inward). */
  curl?: number;
  curlLen?: number;
  curlDir?: number;
  /** Ribbon shape: root width fraction, taper (higher stays broad longer), tip width floor (rounder ends), cup (edges toward the head) and twist (radians). */
  root?: number;
  taper?: number;
  blunt?: number;
  cup?: number;
  twist?: number;
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Path of one lock: over the skull from the root, free fall below the exit, then the rolled tip. */
export function lockPath(f: Lock): Vec3Tuple[] {
  const lift = f.lift ?? 0.04, from = f.from ?? 0.2, bulge = f.bulge ?? 0, curl = f.curl ?? 0, curlLen = f.curlLen ?? 0.04;
  const tipY = f.tip + (curl ? Math.min(curlLen * 0.55, curlLen / Math.max(0.6, curl)) : 0);
  const ky = E.y * (1 + lift * 0.6), tipPol = Math.acos(clamp(tipY / ky, -0.97, 0.99));
  const end = Math.max(from + 0.12, Math.min(f.exit ?? 1.78, tipPol)), steps = Math.max(3, Math.ceil((end - from) / 0.24));
  const pts: Vec3Tuple[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const s = i / steps, hump = Math.sin(Math.PI * Math.min(1, s * 1.15));
    pts.push(onSkull(f.az + (f.sweep ?? 0) * (1 - smooth01(s * 1.2)), from + (end - from) * s, lift * (0.6 + 0.4 * hump) + bulge * hump));
  }
  const [bx, by, bz] = pts[pts.length - 1], r = Math.hypot(bx, bz - E.cz) || 1, nx = bx / r, nz = (bz - E.cz) / r, tx = nz, tz = -nx;
  const drop = by - tipY;
  if (drop > 0.008) {
    const n = Math.max(2, Math.ceil(drop / 0.045)), wave = f.wave ?? 0, waves = f.waves ?? 1.4, ph = f.phase ?? 0;
    for (let i = 1; i <= n; i += 1) {
      const s = i / n, d = drop * s, e = 1 - Math.exp(-d / 0.11), grow = smooth01(s * 2.2), ang = ph + s * waves * TAU;
      const side = (f.swing ?? 0) * e + wave * Math.sin(ang) * grow - wave * Math.sin(ph) * (1 - grow);
      const rad = (f.out ?? 0) * e + (f.flare ?? 0) * s * s + wave * 0.35 * Math.cos(ang) * grow - 0.004 * Math.sin(Math.PI * s);
      pts.push([bx + nx * rad + tx * side, by - d, bz + nz * rad + tz * side + (f.fwd ?? 0) * e]);
    }
  }
  if (curl) {
    const p = new THREE.Vector3(...pts[pts.length - 1]), d = p.clone().sub(new THREE.Vector3(...pts[pts.length - 2])).normalize();
    const cd = new THREE.Vector3(nx * Math.cos(f.curlDir ?? 0) + tx * Math.sin(f.curlDir ?? 0), 0, nz * Math.cos(f.curlDir ?? 0) + tz * Math.sin(f.curlDir ?? 0));
    cd.addScaledVector(d, -cd.dot(d)).normalize();
    const R = curlLen / curl, k = Math.max(3, Math.ceil(curl / 0.55));
    for (let i = 1; i <= k; i += 1) {
      const a = (curl * i) / k, q = p.clone().addScaledVector(d, R * Math.sin(a)).addScaledVector(cd, R * (1 - Math.cos(a)));
      pts.push([q.x, q.y, q.z]);
    }
  }
  return pts;
}

/** Length of a polyline, for choosing ribbon resolution. */
const length = (pts: Vec3Tuple[]) => pts.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]) : 0), 0);

/** Averages the normals of a ring's first and last vertex so each closed ribbon shades without a seam. */
function weld(n: THREE.BufferAttribute, base: number, rings: number, size: number): void {
  const v = new THREE.Vector3();
  for (let i = 0; i < rings; i += 1) {
    const a = base + i * size, b = a + size - 1;
    v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
}

/** Collects sculpted locks into one geometry (one draw call per head of hair). */
export class Locks {
  private pos: number[] = [];
  private uv: number[] = [];
  private idx: number[] = [];
  private spans: Array<[number, number]> = [];
  constructor(private readonly vOf: (y: number) => number, private readonly sides = 8, private readonly center = CENTER) {}

  get count(): number { return this.pos.length / 3; }

  add(f: Lock): this { return this.ribbon(lockPath(f), f.w, f.th ?? f.w * 0.34, f); }

  ribbon(points: Vec3Tuple[], width: number, thick: number, o: Pick<Lock, "root" | "taper" | "blunt" | "cup" | "twist"> = {}): this {
    const n = this.sides, base = this.count, segs = clamp(Math.round(Math.max(length(points) / 0.016, points.length * 2.2)), 6, 26), root = o.root ?? 0.5, cup = o.cup ?? 0.28;
    const curve = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(q[0], q[1], q[2])), false, "centripetal");
    const c = new THREE.Vector3(), t = new THREE.Vector3(), out = new THREE.Vector3(), side = new THREE.Vector3(), keep = new THREE.Vector3(0, 0, 1), sd = new THREE.Vector3(), od = new THREE.Vector3();
    for (let i = 0; i <= segs; i += 1) {
      const u = i / segs;
      curve.getPoint(u, c);
      curve.getTangent(u, t);
      out.copy(c).sub(this.center);
      out.y *= 0.5;
      out.addScaledVector(t, -out.dot(t));
      if (out.lengthSq() < 1e-8 || out.dot(keep) < -0.2) out.copy(keep); else keep.copy(out.normalize());
      side.crossVectors(t, out).normalize();
      const tw = (o.twist ?? 0) * u * u, ct = Math.cos(tw), st = Math.sin(tw);
      sd.copy(side).multiplyScalar(ct).addScaledVector(out, st);
      od.copy(out).multiplyScalar(ct).addScaledVector(side, -st);
      const swell = (root + (1 - root) * smooth01(u / 0.22)) * Math.max(o.blunt ?? 0.025, Math.pow(1 - Math.pow(u, o.taper ?? 2.2), 0.85));
      for (let j = 0; j <= n; j += 1) {
        const a = (j / n) * TAU, cx = Math.cos(a), sy = Math.sin(a), half = width * 0.5 * swell;
        const lat = cx * half, nor = (sy > 0 ? 0.62 : 0.38) * sy * thick * swell - cup * cx * cx * half;
        const x = c.x + sd.x * lat + od.x * nor, y = c.y + sd.y * lat + od.y * nor, z = c.z + sd.z * lat + od.z * nor;
        this.pos.push(x, y, z);
        this.uv.push(j / n, this.vOf(y));
      }
    }
    for (let i = 0; i < segs; i += 1) {
      for (let j = 0; j < n; j += 1) { const a = base + i * (n + 1) + j, b = a + n + 1; this.idx.push(a, b + 1, a + 1, a, b, b + 1); }
    }
    this.spans.push([base, segs + 1]);
    return this;
  }

  build(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setIndex(this.idx);
    geo.computeVertexNormals();
    for (const [base, rings] of this.spans) weld(geo.attributes.normal as THREE.BufferAttribute, base, rings, this.sides + 1);
    return geo;
  }
}

/** Polar angle of the hairline at each azimuth: forehead, temples/above the ears, and nape. */
export const hairline = (front: number, side: number, back: number) => (az: number) => {
  const c = Math.cos(az);
  return c >= 0 ? side + (front - side) * Math.pow(c, 1.4) : side + (back - side) * Math.pow(-c, 1.2);
};

/** Fitted scalp cap: full over the crown, its edge easing down onto the skin so no ledge shows between the locks. */
export function scalpGeometry(edge: (az: number) => number, vOf: (y: number) => number, grow = 1): THREE.BufferGeometry {
  const A = 36, P = 12, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= P; i += 1) {
    for (let j = 0; j <= A; j += 1) {
      const s = i / P, az = -Math.PI + (j / A) * TAU, p = onSkull(az, s * edge(az), grow * (1.012 - 0.05 * smooth01((s - 0.62) / 0.38)) - 1);
      pos.push(...p);
      uv.push(j / A, vOf(p[1]));
    }
  }
  for (let i = 0; i < P; i += 1) {
    for (let j = 0; j < A; j += 1) { const a = i * (A + 1) + j, b = a + A + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const n = geo.attributes.normal as THREE.BufferAttribute;
  weld(n, 0, P + 1, A + 1);
  for (let j = 0; j <= A; j += 1) n.setXYZ(j, 0, 1, 0);
  return geo;
}
