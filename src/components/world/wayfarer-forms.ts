/**
 * Tidegrove Wayfarer — sculpting helpers shared by the figure, hair and attire modules:
 * lofted elliptical forms (torso, limbs, coat, mantle), tapered flat hair locks, and deformable cloth sheets.
 */
import * as THREE from "three";
import type { Vec3Tuple } from "./sanctuary-kit";

export const TAU = Math.PI * 2;
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth01 = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
export const ramp = (x: number, a: number, b: number) => smooth01((x - a) / (b - a));

/** Small shared sphere for hands, studs, buds and beads: a fifth of the kit BALL's triangles. Never disposed. */
export const BEAD = new THREE.SphereGeometry(1, 14, 10);
BEAD.userData.shared = true;

/** One elliptical cross-section: height, half-width, front half-depth, then optional centre z, back half-depth and centre x. */
export type Ring = [y: number, rx: number, rz: number, z?: number, rzBack?: number, x?: number];

export interface LoftOptions {
  sides?: number;
  /** Rows interpolated between each pair of rings. */
  sub?: number;
  /** Open sheet: start and end of the sweep (in turns, 0 = back, 0.5 = front) for a row `t` (0 top, 1 bottom). Omit for a closed tube. */
  span?: (t: number) => [number, number];
  cap?: "top" | "bottom" | "both";
  /** Final per-vertex sculpt: `u` across the sweep, `t` down the form, `theta` the sweep angle. */
  warp?: (p: THREE.Vector3, u: number, t: number, theta: number) => void;
}

const spline = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/**
 * Smooth form through elliptical rings listed top to bottom. The sweep starts at the back (-z) and passes the figure's
 * left (+x), front (+z) and right, so `u = 0.5` is centre front; `v` runs 1 at the top ring to 0 at the bottom.
 */
export function loft(rings: Ring[], o: LoftOptions = {}): THREE.BufferGeometry {
  const sides = o.sides ?? 20, sub = o.sub ?? 4, rows = (rings.length - 1) * sub, last = rings.length - 1, w = sides + 1;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], p = new THREE.Vector3();
  const pick = (j: number, k: number) => { const r = rings[Math.min(last, Math.max(0, j))]; return k === 4 ? r[4] ?? r[2] : r[k] ?? 0; };
  for (let i = 0; i <= rows; i += 1) {
    const f = Math.min(last - 1, Math.floor(i / sub)), s = i / sub - f, t = i / rows;
    const at = (k: number) => spline(pick(f - 1, k), pick(f, k), pick(f + 1, k), pick(f + 2, k), s);
    const y = at(0), rx = at(1), rz = at(2), cz = at(3), rb = at(4), cx = at(5), [a0, a1] = o.span ? o.span(t) : [0, 1];
    for (let j = 0; j <= sides; j += 1) {
      const u = j / sides, theta = (a0 + u * (a1 - a0)) * TAU, c = Math.cos(theta);
      p.set(cx + rx * Math.sin(theta), y, cz - (c > 0 ? rb : rz) * c);
      o.warp?.(p, u, t, theta);
      pos.push(p.x, p.y, p.z);
      uv.push(u, 1 - t);
    }
  }
  for (let i = 0; i < rows; i += 1) {
    for (let j = 0; j < sides; j += 1) { const a = i * w + j, b = a + w; idx.push(a, a + 1, b + 1, a, b + 1, b); }
  }
  const fan = (row: number, top: boolean) => {
    const c = pos.length / 3, r = rings[top ? 0 : last];
    pos.push(r[5] ?? 0, r[0], r[3] ?? 0);
    uv.push(0.5, top ? 1 : 0);
    for (let j = 0; j < sides; j += 1) { const a = row * w + j; if (top) idx.push(c, a + 1, a); else idx.push(c, a, a + 1); }
  };
  if (o.cap === "top" || o.cap === "both") fan(0, true);
  if (o.cap === "bottom" || o.cap === "both") fan(rows, false);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  if (!o.span) weldSeam(geo, rows + 1, w);
  return geo;
}

/** Averages the normals of the first and last vertex of each ring so a closed tube shades without a crease. */
function weldSeam(geo: THREE.BufferGeometry, ringCount: number, ringSize: number, offset = 0): void {
  const n = geo.attributes.normal as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i < ringCount; i += 1) {
    const a = offset + i * ringSize, b = a + ringSize - 1;
    v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
}

export interface LockOptions { segs?: number; /** Root width as a fraction of the full width. */ root?: number; /** Higher keeps the lock broad for longer before it points (default 2.5). */ taper?: number; /** Sideways ripple (metres) and its wave count, for curls. */ wave?: number; waves?: number; twist?: number }

/**
 * Collects tapered, flattened locks into one geometry (one draw call per head of hair). Each lock lies with its broad face
 * tangent to the skull (`center` is the point the locks bulge away from) and narrows to a point: layered anime strands.
 */
export class Strands {
  private pos: number[] = [];
  private uv: number[] = [];
  private idx: number[] = [];
  private spans: Array<[number, number]> = [];
  /** `vOf` overrides the lengthwise texture coordinate from a vertex height (e.g. a highlight ring at one level around the head). */
  constructor(private readonly center = new THREE.Vector3(), private readonly sides = 6, private readonly vOf?: (y: number) => number) {}

  lock(points: Vec3Tuple[], width: number, thick = width * 0.36, o: LockOptions = {}): this {
    const segs = o.segs ?? Math.max(6, points.length * 3), root = o.root ?? 0.4, n = this.sides, base = this.pos.length / 3;
    const curve = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(q[0], q[1], q[2])));
    const c = new THREE.Vector3(), t = new THREE.Vector3(), out = new THREE.Vector3(), side = new THREE.Vector3(), keep = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i <= segs; i += 1) {
      const u = i / segs;
      curve.getPoint(u, c);
      curve.getTangent(u, t);
      out.copy(c).sub(this.center);
      out.addScaledVector(t, -out.dot(t));
      if (out.lengthSq() < 1e-8) out.copy(keep); else keep.copy(out.normalize());
      side.crossVectors(t, out).normalize();
      if (o.wave) c.addScaledVector(side, Math.sin(u * (o.waves ?? 2) * TAU) * o.wave * smooth01(u * 3)).addScaledVector(out, Math.cos(u * (o.waves ?? 2) * TAU) * o.wave * 0.5 * smooth01(u * 3));
      const swell = (root + (1 - root) * smooth01(u / 0.24)) * Math.max(0.03, Math.pow(1 - Math.pow(u, o.taper ?? 2.5), 0.9));
      for (let j = 0; j <= n; j += 1) {
        const a = (j / n) * TAU + (o.twist ?? 0) * u, ca = Math.cos(a) * width * 0.5 * swell, sa = Math.sin(a) * thick * 0.5 * swell;
        const y = c.y + side.y * ca + out.y * sa;
        this.pos.push(c.x + side.x * ca + out.x * sa, y, c.z + side.z * ca + out.z * sa);
        this.uv.push(j / n, this.vOf ? this.vOf(y) : 1 - u);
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
    for (const [base, ringCount] of this.spans) weldSeam(geo, ringCount, this.sides + 1, base);
    return geo;
  }
}

/** A sheet whose vertices are re-posed every frame (coat skirt, mantle): `rest` keeps the tailored shape, `at` the live one. */
export interface Cloth { geo: THREE.BufferGeometry; rest: Float32Array; at: Float32Array; uv: Float32Array; count: number; commit(): void }

export function cloth(geo: THREE.BufferGeometry): Cloth {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  pos.setUsage(THREE.DynamicDrawUsage);
  return {
    geo, rest: Float32Array.from(pos.array), at: pos.array as Float32Array, uv: geo.attributes.uv.array as Float32Array, count: pos.count,
    commit() { pos.needsUpdate = true; geo.computeVertexNormals(); },
  };
}

/** Hex colour helpers for painted fabric and face textures. */
export const tint = (hex: string, mul: number) => `#${new THREE.Color(hex).multiplyScalar(mul).getHexString()}`;
export const blend = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
