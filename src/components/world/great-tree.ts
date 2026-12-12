/**
 * The Great Tree — one old, slow-twisting trunk that leans into an S, splits into two leaders and spreads fourteen boughs under separate clouds of
 * leaves (great-tree-canopy.ts), gripping the mound with knuckled roots that fold round the Root Cottage. Golden sap runs in its bark: a quiet
 * thread while the tree is untaught, then a light that climbs from the roots to the crown as lessons, reviews and routes are remembered.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { limb, mesh, pivot, rnd, soften, terrainY, type Vec3Tuple } from "./sanctuary-kit";

const TAU = Math.PI * 2, { clamp, lerp, smoothstep } = THREE.MathUtils, UP = new THREE.Vector3(0, 1, 0);

/** Bearing (x = sin, z = cos) the opening lens looks from. The tree is composed for it: x runs to the lens's right, z toward it. */
export const LENS = 0.42;
export const fromLens = (x: number, y: number, z: number): Vec3Tuple => [x * Math.cos(LENS) + z * Math.sin(LENS), y, z * Math.cos(LENS) - x * Math.sin(LENS)];

/** A grown limb: its centre line and its thickness along it. */
export interface Bough { curve: THREE.CatmullRomCurve3; radius: (u: number) => number }
export interface GreatTree {
  root: THREE.Group;
  /** Point on the trunk's real surface at a height and world bearing, pushed `out` from the bark. */
  barkAt(y: number, bearing: number, out?: number): Vec3Tuple;
  /** The two low boughs the opening lens reads, right then left. */
  low: [Bough, Bough];
  /** Upper boughs that carry the canopy. */
  high: Bough[];
  update(f: { time: number; motion: number; warmth: number; remembered: number }): void;
}

/** One leaf cloud: centre (lens space), half-width and half-height, and the bough whose tip feeds it. */
export interface LeafCloud { at: Vec3Tuple; wide: number; tall: number; bough: number }
type Limb = { pts: Vec3Tuple[]; from: number; to: number };

/** Boughs in lens space. 0–1 stay low and carry what was learned first; 2–3 are the two leaders of the crown. */
const LIMBS: Limb[] = [
  { pts: [[-0.15, 2.55, -0.15], [1.3, 3.75, 0.3], [2.5, 4.5, 0.55], [3.7, 4.55, 0.35], [4.7, 4.75, 0.1], [5.6, 5.45, 0]], from: 0.36, to: 0.07 },
  { pts: [[0.6, 2.95, -0.15], [-1.05, 4.25, 0.3], [-2.5, 5, 0.6], [-3.7, 5, 0.45], [-4.7, 5.2, 0.2], [-5.6, 5.9, 0.1]], from: 0.36, to: 0.07 },
  { pts: [[0, 6, 0], [-0.5, 7.6, 0.1], [-1.05, 9.1, 0.15], [-1.5, 10.6, 0.1], [-2.6, 12.1, 0.3]], from: 0.72, to: 0.14 },
  { pts: [[0.1, 5.9, -0.05], [0.4, 7.5, -0.1], [1.15, 8.9, 0], [1.55, 10.5, -0.2], [2.7, 12, -0.2]], from: 0.68, to: 0.14 },
  { pts: [[-0.95, 8.8, 0.1], [-0.35, 10.2, -0.3], [0.2, 11.8, 0.1], [0, 13.8, -0.1]], from: 0.4, to: 0.1 },
  { pts: [[0, 5.6, 0.05], [-1.2, 6.9, 0.3], [-2.7, 7.6, 0.5], [-4.2, 8.1, 0.4], [-5.7, 9.2, 0.6]], from: 0.54, to: 0.12 },
  { pts: [[0.1, 5.3, 0], [1.3, 6.5, -0.1], [2.7, 7.4, 0.3], [4.2, 7.8, 0.2], [5.7, 8.9, 0.3]], from: 0.54, to: 0.12 },
  { pts: [[0.95, 8.5, 0], [1, 9.8, 1], [0.4, 11.2, 1.9], [0.2, 12.2, 2.5]], from: 0.3, to: 0.1 },
  { pts: [[-1, 9.2, 0], [-0.9, 10.5, -1.2], [-0.3, 11.5, -2.2], [-0.2, 12.2, -2.8]], from: 0.3, to: 0.1 },
  { pts: [[0, 6.4, -0.2], [-1.4, 7.9, -1.5], [-2.6, 9.2, -2.7], [-3.6, 10.3, -3.6]], from: 0.46, to: 0.12 },
  { pts: [[0.1, 6.3, -0.2], [1.5, 7.8, -1.3], [2.9, 9, -2.6], [3.8, 10.1, -3.5]], from: 0.46, to: 0.12 },
  { pts: [[-1.3, 9.7, 0.1], [-1.9, 9.9, 1.3], [-2.6, 10, 2.4], [-3.3, 10.5, 3.5]], from: 0.27, to: 0.09 },
  { pts: [[1.3, 9.4, 0], [2, 9.5, 1.2], [2.8, 9.4, 2.4], [3.6, 10, 3.6]], from: 0.27, to: 0.09 },
  { pts: [[0, 5.7, -0.2], [0.5, 6.9, -1.9], [-0.1, 7.8, -3.6], [0.3, 8.8, -5.4]], from: 0.48, to: 0.12 },
  { pts: [[-3.9, 8, 0.45], [-5.4, 7.6, -0.5], [-7.2, 7.5, -1.4]], from: 0.2, to: 0.07 },
  { pts: [[3.9, 7.75, 0.25], [5.5, 7.3, 0.9], [7.3, 7.1, 1.4]], from: 0.2, to: 0.07 },
];

/** The canopy: separate, flat-bellied clouds with sky between them, so the boughs stay readable from below. */
export const LEAF_CLOUDS: LeafCloud[] = [
  { at: [0.1, 14.7, -0.2], wide: 3.3, tall: 1.5, bough: 4 }, { at: [-3, 13, 0.3], wide: 3, tall: 1.3, bough: 2 }, { at: [3.1, 12.8, -0.2], wide: 3, tall: 1.3, bough: 3 },
  { at: [0.1, 12.9, 2.7], wide: 2.6, tall: 1.1, bough: 7 }, { at: [-0.2, 12.9, -3], wide: 2.8, tall: 1.2, bough: 8 }, { at: [-6.2, 10, 0.6], wide: 3.1, tall: 1.25, bough: 5 },
  { at: [6.2, 9.7, 0.3], wide: 3.1, tall: 1.25, bough: 6 }, { at: [-3.8, 11, -3.8], wide: 2.8, tall: 1.2, bough: 9 }, { at: [4, 10.8, -3.7], wide: 2.8, tall: 1.2, bough: 10 },
  { at: [-3.5, 11.1, 3.8], wide: 2.3, tall: 1, bough: 11 }, { at: [3.8, 10.6, 3.9], wide: 2.3, tall: 1, bough: 12 }, { at: [0.3, 9.5, -5.8], wide: 2.7, tall: 1.1, bough: 13 },
  { at: [5.8, 6, 0], wide: 1.7, tall: 0.72, bough: 0 }, { at: [-5.8, 6.4, 0.1], wide: 1.7, tall: 0.72, bough: 1 },
  { at: [-7.7, 7.9, -1.6], wide: 1.5, tall: 0.66, bough: 14 }, { at: [7.8, 7.5, 1.5], wide: 1.5, tall: 0.66, bough: 15 },
];

/** Root bearings and reach; the first and last fold round the cottage's flanks and leave its door, windows and lane clear. */
const ROOTS: Array<[bearing: number, reach: number, wander: number]> = [[1.08, 4.2, 0.5], [1.86, 4.5, -0.6], [2.75, 4.2, 0.5], [3.62, 4.4, -0.5], [4.45, 4.5, 0.6], [5.2, 4.2, -0.5]];

// ── Trunk: bundled, slowly twisting strands around a leaning S ──
const CROTCH = 7.2, TOP = 8.3;
const leanX = (y: number) => 0.34 * Math.sin((Math.PI * Math.max(y, 0)) / 6.2), leanZ = (y: number) => 0.12 * Math.sin(y * 0.7 + 0.5) - 0.06;
const girth = (y: number) => (0.9 + 0.78 * Math.exp(-(y + 0.2) * 0.62)) * Math.sqrt(1 - clamp((y - CROTCH) / (TOP - CROTCH), 0, 0.999) ** 2);
/** 0 in the folds between strands, 1 along their backs. */
const strand = (y: number, b: number) => Math.abs(Math.sin(2.5 * b + 0.95 * y + 0.35 * Math.sin(y * 0.9))) ** 0.62;
const TWIST = 0.38;

export function barkAt(y: number, bearing: number, out = 0): Vec3Tuple {
  const fine = Math.abs(Math.sin(5.5 * bearing + 1.5 * y + 0.8)), r = girth(y) * (0.84 + 0.2 * strand(y, bearing) + 0.045 * fine) + out, c = fromLens(leanX(y), y, leanZ(y));
  return [c[0] + Math.sin(bearing) * r, y, c[2] + Math.cos(bearing) * r];
}

type Tone = (c: THREE.Color, i: number, y: number, ny: number) => void;
function paint(geo: THREE.BufferGeometry, tone: Tone): THREE.BufferGeometry {
  const p = geo.attributes.position, n = geo.attributes.normal, out = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i += 1) { tone(c, i, p.getY(i), n.getY(i)); c.toArray(out, i * 3); }
  geo.setAttribute("color", new THREE.BufferAttribute(out, 3));
  return geo;
}
const WARM = new THREE.Color(1.16, 1.04, 0.94), FOLD = new THREE.Color(0.4, 0.36, 0.42), UNDER = new THREE.Color(0.58, 0.54, 0.62), MOSS = new THREE.Color(0.78, 1.12, 0.56);

function trunkGeometry(): THREE.BufferGeometry {
  const RINGS = 84, SIDES = 80, pos: number[] = [], uv: number[] = [], idx: number[] = [], ridge: number[] = [];
  for (let i = 0; i <= RINGS; i += 1) for (let j = 0; j <= SIDES; j += 1) {
    const y = -0.7 + (TOP + 0.7) * (i / RINGS), b = (j / SIDES) * TAU;
    pos.push(...barkAt(y, b)); uv.push((j / SIDES) * 4 + y * TWIST * 0.64, y * 0.4); ridge.push(strand(y, b));
    if (i < RINGS && j < SIDES) { const q = i * (SIDES + 1) + j; idx.push(q, q + 1, q + SIDES + 1, q + 1, q + SIDES + 2, q + SIDES + 1); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3)); geo.setIndex(idx);
  return paint(soften(geo), (c, i, y) => { c.copy(FOLD).lerp(WARM, smoothstep(ridge[i], 0.08, 0.8)).lerp(MOSS, (1 - smoothstep(y, 0.2, 1.7)) * 0.45); });
}

/** A living limb: lightly bundled like the trunk, mossed along its back and cool underneath. */
/** `bury` is how far along it takes to reach full girth, so its sawn start never shows through the wood it grows from. */
function wood(points: Vec3Tuple[], radius: (u: number) => number, segs: number, sides: number, moss: number, bury = 0.12): THREE.BufferGeometry {
  const geo = soften(limb(points, (u, a) => radius(u) * (bury ? lerp(0.25, 1, smoothstep(u, 0, bury)) : 1) * (0.92 + 0.16 * Math.abs(Math.sin(1.5 * a + u * 5))), segs, sides, [1.6, Math.max(1, segs / 9)]));
  return paint(geo, (c, _i, _y, ny) => { c.copy(UNDER).lerp(WARM, smoothstep(ny, -0.7, 0.35)).lerp(MOSS, smoothstep(ny, 0.55, 0.95) * moss); });
}
const boughFrom = (points: Vec3Tuple[], from: number, to: number): Bough => ({ curve: new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), radius: (u) => lerp(from, to, u ** 0.72) });

/** Merges parts and frees the pieces. */
function fuse(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const geo = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return geo;
}

/** Upper wood pressed against the lens dissolves in fine grain, so a camera drifting through the crown always sees out. The trunk never does. */
const NEAR_LENS = `void clearLens(vec3 p) {
  if (p.y > 5.4 && smoothstep(2.2, 4.6, distance(p, cameraPosition)) < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) + 0.001) discard;
}`;

// ── Sap-light: the height it has climbed is the only thing the shader needs to know ──
const SAP_VERTEX = `
varying float vRise; varying float vSeed; varying float vFacing; varying vec3 vWood;
void main() {
  vWood = (modelMatrix * vec4(position, 1.0)).xyz;
  vRise = (max(position.y, 0.0) + 0.3 * length(position.xz)) / 15.5; vSeed = atan(position.x, position.z);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vFacing = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
  gl_Position = projectionMatrix * mv;
}`;
const SAP_FRAGMENT = `
uniform float uReach; uniform float uTime; uniform float uWarmth; uniform float uHalo; varying float vRise; varying float vSeed; varying float vFacing; varying vec3 vWood;
${NEAR_LENS}
void main() {
  clearLens(vWood);
  float lit = 1.0 - smoothstep(uReach - 0.1, uReach + 0.02, vRise);
  float beat = pow(0.5 + 0.5 * sin(vRise * 24.0 - uTime * 0.8 + vSeed * 1.3), 8.0);
  float live = mix(0.16, 1.0, lit);
  if (uHalo > 0.5) { gl_FragColor = vec4(vec3(1.0, 0.33, 0.05) * pow(vFacing, 3.5) * live * (0.015 + uWarmth * uWarmth * 0.17) * (0.6 + beat * 0.8), 1.0); }
  else {
    vec3 sap = mix(vec3(0.1, 0.05, 0.018), vec3(0.86, 0.38, 0.05) * (0.88 + uWarmth * 0.22), lit);
    gl_FragColor = vec4(sap + vec3(0.16, 0.2, 0.08) * beat * (0.1 + 0.9 * lit), 1.0);
  }
  #include <colorspace_fragment>
}`;

export function createGreatTree(parent: THREE.Object3D, bark: THREE.Material): GreatTree {
  const root = pivot(parent);
  root.name = "great-tree";
  bark.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying vec3 vWood;\n${shader.vertexShader}`.replace("#include <project_vertex>", "#include <project_vertex>\n  vWood = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = `varying vec3 vWood;\n${NEAR_LENS}\n${shader.fragmentShader}`.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\n  clearLens(vWood);");
  };
  const world = LIMBS.map((l) => l.pts.map((p) => fromLens(...p))), boughs = LIMBS.map((l, k) => boughFrom(world[k], l.from, l.to));

  const parts = [trunkGeometry(), ...boughs.map((b, k) => wood(world[k], b.radius, k < 2 ? 40 : 26, k < 7 ? 14 : 10, k < 2 ? 0.5 : 0.3))];
  // Each bough frays into twigs that reach up into its own cloud of leaves.
  LEAF_CLOUDS.forEach((cloud, k) => {
    const from = boughs[cloud.bough].curve, twigs = cloud.wide > 2 ? 6 : 4;
    for (let t = 0; t < twigs; t += 1) {
      const u = 0.6 + 0.36 * ((t + 0.5) / twigs), start = from.getPointAt(u), a = (t / twigs) * TAU + k, reach = cloud.wide * (0.5 + rnd(k * 9 + t) * 0.25), c = fromLens(...cloud.at);
      const end = new THREE.Vector3(c[0] + Math.sin(a) * reach, c[1] - cloud.tall * 0.35 + rnd(k + t) * 0.2, c[2] + Math.cos(a) * reach), mid = start.clone().lerp(end, 0.5).addScaledVector(UP, -0.16 * cloud.wide * rnd(k * 3 + t));
      parts.push(wood([start.toArray(), mid.toArray(), end.toArray()], (v) => lerp(boughs[cloud.bough].radius(u) * 0.62, 0.025, v), 9, 6, 0, 0));
    }
  });
  const trunk = mesh(root, fuse(parts), bark);
  trunk.name = "remembering-tree";

  const rootWays = ROOTS.flatMap(([b, reach, wander], k) => {
    const at = (r: number, lift: number, turn = 0): Vec3Tuple => { const x = Math.sin(b) * r + Math.cos(b) * turn, z = Math.cos(b) * r - Math.sin(b) * turn; return [x, terrainY(x, z) + lift, z]; };
    const w = wander, main = boughFrom([at(0.3, 2.9), at(0.98, 1.6), at(1.75, 0.66, w * 0.35), at(2.6, 0.4, w * 0.9), at(3.3, 0.14, w * 0.55), at(reach, -0.35, w * 0.1)], 0.62, 0.07);
    const fork = boughFrom([at(2.15, 0.36, w * 0.6), at(2.8, 0.26, w * 1.7), at(3.35, -0.28, w * 2.5 + rnd(k) * 0.2)], 0.22, 0.05);
    const spur = boughFrom([at(1.75, 0.5, w * 0.2), at(2.3, 0.34, -w * 0.9), at(2.85, 0.02, -w * 1.7), at(3.2, -0.3, -w * 2)], 0.24, 0.05);
    return k % 5 ? [main, fork, spur] : [main, fork]; // the two that flank the cottage keep clear of its walls
  });
  mesh(root, fuse(rootWays.map((r) => wood(r.curve.points.map((p) => p.toArray()), r.radius, 28, 12, 0.75, 0.3))), bark);

  // ── Sap threads: they follow the twist of the trunk, fork as they climb, and run on along roots and boughs ──
  const threads: THREE.BufferGeometry[] = [], halos: THREE.BufferGeometry[] = [];
  const thread = (pts: Vec3Tuple[], thick: number) => {
    const taper = (u: number) => thick * (0.3 + 0.7 * Math.sin(Math.PI * clamp(0.1 + u * 0.88, 0, 1)) ** 0.8) * (0.86 + 0.24 * Math.sin(u * 19 + pts.length)), segs = pts.length * 4;
    threads.push(limb(pts, taper, segs, 5)); halos.push(limb(pts, (u) => taper(u) * 6, segs, 8));
  };
  const climb = (b0: number, y0: number, y1: number, thick: number, spread = 0) => {
    const steps = Math.max(5, Math.round((y1 - y0) * 2.4));
    thread(Array.from({ length: steps + 1 }, (_, i) => {
      const u = i / steps, y = lerp(y0, y1, u);
      return barkAt(y, b0 - TWIST * y + 0.3 * Math.sin(y * 1.25 + b0 * 3) + (rnd(i + b0 * 7) - 0.5) * 0.2 + spread * u ** 0.8, 0.012);
    }), thick);
  };
  ([[0.95, 0.5, 7.4], [0.1, 1.2, 7.2], [1.75, 0.3, 6.6], [2.7, 0.4, 6.8], [3.7, 0.3, 6.4], [4.7, 0.4, 7], [5.6, 0.3, 6.8]] as Vec3Tuple[]).forEach(([b, y0, y1], k) => {
    climb(LENS + b, y0, y1, 0.027);
    climb(LENS + b - 0.02, y0 + 1.1 + rnd(k) * 0.8, y0 + 3 + rnd(k), 0.016, 0.36);
    climb(LENS + b + 0.02, y0 + 3.2, Math.min(6.9, y0 + 5 + rnd(k + 2)), 0.015, 0.4);
  });
  const tangent = new THREE.Vector3(), side = new THREE.Vector3(), toward = new THREE.Vector3(...fromLens(0, 0.62, 0.8)), p = new THREE.Vector3();
  const along = ({ curve, radius }: Bough, from: number, to: number, phase: number, thick: number, sway: number, refs = toward) => {
    const steps = Math.max(5, Math.round(curve.getLength() * (to - from) * 1.9));
    thread(Array.from({ length: steps + 1 }, (_, i) => {
      const u = lerp(from, to, i / steps), turn = phase + sway * Math.sin(u * 8 + phase * 4) + (rnd(i + phase * 5) - 0.5) * 0.3;
      curve.getTangentAt(u, tangent); side.crossVectors(tangent, refs).normalize(); const face = side.clone().cross(tangent);
      return curve.getPointAt(u, p).addScaledVector(face, Math.cos(turn) * radius(u) * 1.04).addScaledVector(side, Math.sin(turn) * radius(u) * 1.04).toArray();
    }), thick);
  };
  boughs.forEach((b, k) => { along(b, k < 2 ? 0.22 : 0.1, 0.86, 0.1, k < 7 ? 0.026 : 0.02, 0.75); if (k < 7) along(b, 0.2, 0.62, k % 2 ? 1 : -1, 0.016, 0.6); });
  rootWays.forEach((r) => { const main = r.radius(0) > 0.5; along(r, main ? 0.2 : 0.1, 0.84, 0, main ? 0.024 : 0.014, 0.7, UP); });

  const sap = { uReach: { value: 0 }, uTime: { value: 0 }, uWarmth: { value: 0 } };
  const sapMat = (halo: number) => new THREE.ShaderMaterial({ vertexShader: SAP_VERTEX, fragmentShader: SAP_FRAGMENT, uniforms: { ...sap, uHalo: { value: halo } }, ...(halo ? { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } : {}) });
  const veins = pivot(root);
  veins.name = "great-tree-sap";
  mesh(veins, fuse(threads), sapMat(0), [0, 0, 0], false);
  mesh(veins, fuse(halos), sapMat(1), [0, 0, 0], false);

  let reach = -1;
  return {
    root, barkAt, low: [boughs[0], boughs[1]], high: boughs.slice(2),
    update: ({ time, motion, warmth, remembered }) => {
      // Nothing learned: only the quiet thread. Every memory lifts the light a little; a well-taught tree is lit to its crown.
      const goal = remembered > 0 ? 0.16 + 0.98 * (1 - Math.exp(-remembered / 42)) : 0;
      reach = reach < 0 || motion < 0.5 ? goal : reach + (goal - reach) * 0.02;
      sap.uReach.value = reach; sap.uTime.value = motion < 0.5 ? 0 : time; sap.uWarmth.value = warmth;
    },
  };
}
