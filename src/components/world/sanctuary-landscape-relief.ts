/**
 * Tidegrove Sanctuary — sculpted distance: three ranges raised from ridged noise (wooded headlands, domed sea-karst, a snow massif), the
 * spired castle on its pinnacle, the lighthouse on its point, and the drifting horizon isles. Everything shares one unlit painter's shader
 * that rakes the weather's dawn across real slopes and then sinks each range into the same air as the sky.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { OCEAN_Y, rnd, soften, type Vec3Tuple } from "./sanctuary-kit";
import { SKY_LIB } from "./sanctuary-sky";

const TAU = Math.PI * 2;
const { clamp, smoothstep: smooth } = THREE.MathUtils;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Gaussian bump centred on angle `c` with angular width `w`. */
const bump = (a: number, c: number, w: number) => Math.exp(-((wrap(a - c) / w) ** 2));

/** The open sea-gap the pier looks out across (south, +z), framed by headlands. */
const SEA_GAP = Math.PI / 2;
export const CASTLE_A = -2.02, LIGHTHOUSE_A = SEA_GAP + 0.66;
const CASTLE_R = 190, LIGHTHOUSE_R = 147;

// ───────────────────────── Noise ─────────────────────────
const lattice = (x: number, y: number) => rnd(x * 1.31 + y * 57.17 + 3.7);
function noise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = lattice(ix, iy), b = lattice(ix + 1, iy), c = lattice(ix, iy + 1), d = lattice(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Ridged fractal in 0..1: sharp arêtes with gullies running off them. */
function ridged(x: number, y: number, octaves: number): number {
  let sum = 0, amp = 0.56, weight = 1;
  for (let o = 0; o < octaves; o += 1) {
    const n = (1 - Math.abs(2 * noise(x, y) - 1)) ** 2 * weight;
    sum += n * amp; weight = clamp(n * 1.6, 0, 1); amp *= 0.5; x = x * 2.03 + 11.3; y = y * 2.03 - 7.1;
  }
  return sum;
}

// ───────────────────────── Ranges ─────────────────────────
interface Range { r0: number; r1: number; rows: number; height: (x: number, z: number, a: number, s: number) => number }
/** Domed limestone stacks rising straight from the sea: bearing, ring, radius, height. The first carries the castle. */
const KARST: Array<[number, number, number, number]> = [
  [CASTLE_A, CASTLE_R, 11.5, 14], [-2.11, 196, 5, 8], [-1.893, 190.5, 5, 14.6], [-2.34, 195, 5, 20], [-2.4, 207, 5, 30], [-2.5, 198, 6, 17], [-1.37, 197, 4.6, 16], [-1.3, 208, 5, 28], [-1.23, 195, 3.8, 19], [-1.12, 206, 4.8, 24], [-1.075, 198, 3.6, 14],
  [-0.9, 197, 4.8, 23], [-0.84, 208, 5.4, 35], [-0.76, 196, 4, 16], [-0.66, 200, 6, 24], [-0.24, 203, 7, 22], [-0.08, 196, 5, 13], [0.3, 206, 6, 26], [0.42, 197, 8, 15], [2.62, 198, 6, 19], [2.72, 207, 6, 29], [2.94, 197, 8, 15], [-2.98, 204, 6, 22], [-2.86, 196, 5, 12],
];

const RANGES: Range[] = [
  { // Wooded headlands: low, broken into islands, with a knuckled treeline along every crest.
    r0: 136, r1: 164, rows: 8, height: (x, z, a, s) => {
      const land = noise(x * 0.021 + 4, z * 0.021) * 1.5 - 0.42 - 0.9 * bump(a, SEA_GAP, 0.42) - 0.55 * bump(a, -1.95, 0.2) + 1.1 * bump(a, LIGHTHOUSE_A, 0.09);
      const h = land * 12 * Math.sin(Math.PI * clamp(s * 0.92 + 0.04, 0, 1)) ** 0.8;
      return h + smooth(h, 0.4, 2.4) * (1.5 * noise(x * 0.34, z * 0.34) ** 2 + 0.9 * noise(x * 0.8, z * 0.8) ** 2);
    },
  },
  { // The broken shelf the sea-karst stands on.
    r0: 180, r1: 214, rows: 8, height: (x, z, a, s) => (2 + 9 * ridged(x * 0.024, z * 0.024, 3)) * Math.sin(Math.PI * s) * (1 - 1.15 * bump(a, SEA_GAP, 0.36)) - 2,
  },
  { // The snow massif: two great shoulders either side of the Great Tree, falling to a low saddle where the sun comes up.
    r0: 232, r1: 278, rows: 12, height: (x, z, a, s) => {
      const reach = 13 + 40 * bump(a, -0.98, 0.34) + 34 * bump(a, -2.72, 0.3) + 25 * bump(a, 0.25, 0.46) + 25 * bump(a, 2.7, 0.4) - 8 * bump(a, -2.08, 0.18) - 12 * bump(a, SEA_GAP, 0.5);
      const rise = s < 0.64 ? smooth(s, 0, 0.64) ** 0.85 : 1 - 0.75 * smooth(s, 0.64, 1);
      return Math.max(0, reach) * rise * (0.36 + 0.92 * ridged(x * 0.0175 + 2.4, z * 0.0175 + 8.1, 5)) - 1.5;
    },
  },
];
const heightAt = (k: number, a: number, r: number) => RANGES[k].height(Math.cos(a) * r, Math.sin(a) * r, a, (r - RANGES[k].r0) / (RANGES[k].r1 - RANGES[k].r0));

/** What a vertex is made of: the range it belongs to, its height within it, and a surface (0 land, 1 pale stone, 2 slate roof). */
const tag = (geo: THREE.BufferGeometry, range: number, top: (y: number, i: number) => number, surface: number): THREE.BufferGeometry => {
  const p = geo.attributes.position, kind = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 1) kind.set([range, top(p.getY(i), i), surface], i * 3);
  geo.setAttribute("aKind", new THREE.BufferAttribute(kind, 3));
  geo.deleteAttribute("uv");
  if (!geo.index) geo.setIndex(Array.from({ length: p.count }, (_, i) => i));
  return geo;
};

function rangeGeometry(k: number, segs: number): THREE.BufferGeometry {
  const { r0, r1, rows, height } = RANGES[k], pos: number[] = [], idx: number[] = [], tops: number[] = [];
  for (let j = 0; j < segs; j += 1) {
    const a = (j / segs) * TAU;
    let peak = 0.01;
    for (let i = 0; i <= rows; i += 1) {
      const s = i / rows, r = r0 + (r1 - r0) * s, x = Math.cos(a) * r, z = Math.sin(a) * r, h = i === 0 || i === rows ? -3 : Math.max(-3, height(x, z, a, s));
      pos.push(x, OCEAN_Y + h, z); tops.push(h); peak = Math.max(peak, h);
      if (i < rows) { const q = j * (rows + 1) + i, q1 = ((j + 1) % segs) * (rows + 1) + i; idx.push(q, q1, q + 1, q1, q1 + 1, q + 1); }
    }
    for (let i = 0; i <= rows; i += 1) { const q = j * (rows + 1) + i; tops[q] = clamp(tops[q] / peak, 0, 1); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  return tag(geo, k, (_, i) => tops[i], 0);
}

/** One stack: near-sheer fluted walls, a rounded crown knuckled with scrub, and a lean of its own. */
function stack([a, r, w, h]: (typeof KARST)[number], k: number, sides: number): THREE.BufferGeometry {
  const ROWS = 15, pos: number[] = [], idx: number[] = [], cx = Math.cos(a) * r, cz = Math.sin(a) * r, lean = k ? (rnd(k + 0.2) - 0.5) * 0.16 * h : 0;
  for (let i = 0; i <= ROWS; i += 1) for (let j = 0; j < sides; j += 1) {
    const t = 1 - (1 - i / ROWS) ** 1.5, b = (j / sides) * TAU, c = Math.cos(b), s = Math.sin(b);
    const flute = 1 + 0.5 * (noise(c * 1.6 + k * 5.3, s * 1.6 + t * 1.4) - 0.5) + (k ? 0.34 * (noise(c * 4.2 + k * 3.1, s * 4.2 + t * 1.3) - 0.5) : 0.62 * ridged(c * 2.1 + 3 + t * 0.12, s * 2.1, 3) - 0.28), ledge = 1 + 0.09 * Math.sin(t * 15 + k * 2.1 + noise(c + 4, s + k) * 6);
    const R = i === ROWS ? 0 : w * (1 - t ** (k ? 5 : 9)) ** 0.6 * (0.94 - 0.16 * t + 0.34 * (1 - t) ** 4) * flute * ledge;
    pos.push(cx + c * R + lean * t * t, OCEAN_Y - 3 + (h + 3) * t + (i < ROWS && t > 0.5 ? (k ? 0.07 : 0.16) * h * (noise(c * 2.2 + k, s * 2.2 + t * 4) - 0.5) + 0.9 * noise(c * 5 * t + k, s * 5 + t * 9) : 0), cz + s * R);
    if (i < ROWS) { const q = i * sides + j, q1 = i * sides + ((j + 1) % sides); idx.push(q, q + sides, q1, q1, q + sides, q1 + sides); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  return tag(soften(geo), 1, (y) => clamp((y - OCEAN_Y) / h, 0, 1), 0);
}

// ───────────────────────── Castle and lighthouse ─────────────────────────
const turn = (profile: Array<[number, number]>, sides: number) => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides);
/** A witch-hat roof: flared eaves, a waisted slope and a drawn-out finial. */
const hat = (r: number, h: number) => turn([[r * 1.24, 0], [r * 1.02, h * 0.08], [r * 0.7, h * 0.26], [r * 0.4, h * 0.5], [r * 0.16, h * 0.76], [r * 0.035, h * 0.93], [0, h * 1.06]], 14);
/** A tower with a battered foot and a corbelled gallery under its eaves. */
const tower = (r: number, h: number) => turn([[r * 1.18, -2.5], [r * 1.02, h * 0.1], [r * 0.9, h * 0.5], [r * 0.88, h * 0.84], [r * 1.12, h * 0.91], [r * 1.12, h], [r * 0.7, h]], 14);
/** Towers of the keep: x, z, radius, height, roof height. */
const TOWERS: Array<[number, number, number, number, number]> = [
  [0.2, -0.8, 1.25, 9.4, 5.2], [-2.5, 0.1, 0.74, 10.6, 4.4], [2.5, 0.2, 0.82, 7, 4], [1.25, -2, 0.46, 13.4, 4.6], [-1.15, -1.6, 0.52, 12, 4], [-4.3, 0.5, 0.66, 5.4, 3.1], [4.5, 0.6, 0.6, 4.4, 2.9], [-0.95, 1.3, 0.5, 5, 2.7], [1.15, 1.3, 0.5, 5, 2.7], [3.45, -1.3, 0.36, 9.2, 3.2],
];
const CASTLE_LIGHTS: Vec3Tuple[] = [[0.2, 7.4, 0.5], [-0.3, 5.2, 0.6], [0.75, 5.6, 0.6], [-2.5, 8.6, 0.95], [2.5, 5.3, 1.1], [1.25, 11.6, -1.5], [-1.15, 10.2, -1], [-4.3, 3.7, 1.3], [4.5, 2.9, 1.3], [0.1, 1.1, 1.7], [3.45, 7.6, -0.9]];

function castleGeometry(): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [], fraction = (y: number) => clamp(y / 16, 0, 1);
  const stone = (geo: THREE.BufferGeometry) => parts.push(tag(geo, 1, fraction, 1)), slate = (geo: THREE.BufferGeometry) => parts.push(tag(geo, 1, fraction, 2));
  for (const [x, z, r, h, roof] of TOWERS) { stone(tower(r, h).translate(x, 0, z)); slate(hat(r * 1.12, roof).translate(x, h - 0.05, z)); }
  // The great hall between the towers, its wings, and gabled roofs swept up to a ridge.
  for (const [x, z, w, h, d, gable] of [[0, 0.1, 5, 4, 2, 2.1], [-3.4, 0.2, 2.4, 2.7, 1.5, 1.3], [3.5, 0.3, 2.6, 2.3, 1.5, 1.2]] as const) {
    stone(new THREE.BoxGeometry(w, h + 2.5, d).translate(x, h / 2 - 1.25, z));
    const pitch = new THREE.Shape().moveTo(-d * 0.64, 0).quadraticCurveTo(-d * 0.2, gable * 0.36, 0, gable).quadraticCurveTo(d * 0.2, gable * 0.36, d * 0.64, 0).closePath();
    slate(new THREE.ExtrudeGeometry(pitch, { depth: w, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -w / 2).rotateY(Math.PI / 2).translate(x, h, z));
  }
  // An arched causeway striding off the crag to the neighbouring stack.
  const span = new THREE.Shape().moveTo(0, 0).lineTo(16, -1.6).lineTo(16, -2.3);
  for (let i = 4; i >= 0; i -= 1) { const x0 = i * 3.2, y = -0.7 - x0 * 0.1; span.lineTo(x0 + 2.75, y - 4.6).lineTo(x0 + 2.75, y - 1.5).quadraticCurveTo(x0 + 1.6, y + 0.25, x0 + 0.45, y - 1.5).lineTo(x0 + 0.45, y - 4.6).lineTo(x0, y - 4.6); }
  stone(new THREE.ExtrudeGeometry(span.closePath(), { depth: 0.7, bevelEnabled: false, curveSegments: 6 }).translate(4.6, 1.2, -0.2));
  return parts;
}

const perch = (a: number, r: number, y: number, scale: number): THREE.Matrix4 => {
  const o = new THREE.Object3D();
  o.position.set(Math.cos(a) * r, y, Math.sin(a) * r); o.lookAt(0, y, 0); o.scale.setScalar(scale); o.updateMatrix();
  return o.matrix;
};

export interface Relief { geometry: THREE.BufferGeometry; windows: THREE.BufferGeometry; lighthouse: THREE.Matrix4; lampHeight: number }

/** One geometry for the whole distance (a single draw), the castle's lit windows as points, and where the lighthouse stands. */
export function createRelief(lowPower: boolean): Relief {
  const keep = perch(CASTLE_A, CASTLE_R, OCEAN_Y + KARST[0][3] - 0.7, 1.12), point = perch(LIGHTHOUSE_A, LIGHTHOUSE_R, OCEAN_Y + heightAt(0, LIGHTHOUSE_A, LIGHTHOUSE_R) - 0.8, 1.3);
  const light = [
    tag(turn([[1.15, -2], [0.98, 0], [0.74, 2.4], [0.62, 5.6], [0.92, 5.95], [0.92, 6.2], [0.5, 6.2], [0.46, 7]], 16), 0, (y) => clamp(y / 8, 0, 1), 1), tag(hat(0.62, 1.5).translate(0, 6.95, 0), 0, () => 1, 2),
    tag(new THREE.BoxGeometry(2.2, 2.6, 1.5).translate(1.5, 0.3, 0), 0, () => 0.4, 1), tag(hat(1.3, 1.5).scale(1, 1, 0.8).translate(1.5, 1.6, 0), 0, () => 0.6, 2),
  ];
  const parts = [...[760, 360, 760].map((segs, k) => rangeGeometry(k, lowPower ? Math.round(segs * 0.6) : segs)), ...KARST.map((spec, k) => stack(spec, k, k ? (lowPower ? 18 : 26) : 60)), ...castleGeometry().map((g) => g.applyMatrix4(keep)), ...light.map((g) => g.applyMatrix4(point))];
  const geometry = mergeGeometries(parts) ?? parts[0].clone();
  parts.forEach((g) => g.dispose());
  const windows = new THREE.BufferGeometry(), v = new THREE.Vector3();
  windows.setAttribute("position", new THREE.Float32BufferAttribute(CASTLE_LIGHTS.flatMap((p) => v.set(...p).applyMatrix4(keep).toArray()), 3));
  return { geometry, windows, lighthouse: point, lampHeight: 6.6 };
}

// ───────────────────────── Painter's shader ─────────────────────────
const RELIEF_VERTEX = `
attribute vec3 aKind; varying vec3 vKind; varying vec3 vAt; varying vec3 vNormal;
void main() { vKind = aKind; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vNormal = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`;
const RELIEF_FRAGMENT = `
uniform vec3 uNear, uMid, uFar, uCloudLit; uniform float uMurk, uRelief, uSea; varying vec3 vKind; varying vec3 vAt; varying vec3 vNormal;
${SKY_LIB}
void main() {
  float nearK = 1.0 - smoothstep(0.0, 1.0, vKind.x), farK = smoothstep(1.0, 2.0, vKind.x), above = vAt.y - uSea, built = step(0.5, vKind.z), roof = step(1.5, vKind.z);
  vec3 d = normalize(vAt - cameraPosition), air = airAt(normalize(vec3(d.x, 0.03, d.z)));
  // Two brush scales drag the light along the slopes, so faces break into strokes instead of smooth shading.
  vec2 face = vec2(atan(vAt.z, vAt.x) * 15.91549, vAt.y * mix(0.075, 0.22, nearK));
  vec2 wide = brush(face * 0.42 + vAt.xz * 0.004).rg - 0.5, fine = brush(face * vec2(1.6, 1.1) + wide * 0.2).rg - 0.5;
  vec3 n = normalize(vNormal + (1.0 - built) * vec3(wide.x + fine.x * 0.7, fine.y * 0.5, wide.y + fine.y * 0.7) * 0.75);
  vec3 sunward = normalize(vec3(uDawn.x, 0.0, uDawn.z)), key = normalize(sunward + vec3(0.62, 0.75, 0.34));
  float light = dot(n, key), lit = smoothstep(-0.06, 0.2, light) * 0.6 + smoothstep(0.36, 0.6, light) * 0.4, ahead = max(dot(normalize(vec3(d.x, 0.0, d.z)), sunward), 0.0);
  // Scrub thatches the crowns of the sea-karst and frays down its ledges.
  float thatch = (1.0 - farK) * (1.0 - nearK) * (1.0 - built) * smoothstep(0.56, 0.74, vKind.y + wide.y * 0.7 + fine.x * 0.35 + 0.12 * vNormal.y);
  vec3 body = mix(mix(mix(uMid, uNear, nearK), uFar, farK), uNear * 0.84, thatch * 0.85);
  vec3 shade = mix(body * 0.66, uUpper, 0.26), sun = mix(body * 1.16, mix(uCloudLit, uGlow, 0.5), 0.36);
  vec3 col = mix(shade, sun, lit * uRelief);
  // Moss on the ledges of the nearer ranges; snow lying on the massif's shoulders and cut away by its gullies.
  col = mix(col, body * vec3(0.8, 1.14, 0.86), (1.0 - farK) * (1.0 - built) * smoothstep(0.35, 0.8, n.y + wide.x) * 0.6);
  float snow = farK * smoothstep(15.0, 25.0, above + fine.x * 10.0 + wide.y * 10.0) * smoothstep(0.12, 0.42, vNormal.y + wide.x * 0.5);
  col = mix(col, mix(mix(uUpper, uCloudLit, 0.3), uCloudLit, lit), snow * 0.92);
  col = mix(col, mix(mix(body, uCloudLit, 0.3), mix(uCloudLit, uGlow, 0.35), lit), (built - roof) * 0.62);
  col = mix(col, mix(mix(body, uZenith, 0.5) * 0.86, uUpper, lit * 0.55), roof);
  // The sunrise spills over every crest that stands in front of it, then the air takes its share.
  col = mix(col, uGlow, pow(ahead, 14.0) * 0.26 * smoothstep(0.45, 1.0, vKind.y) * uBloom);
  float haze = mix(mix(0.27, 0.1, nearK), 0.34, farK) * (0.62 + 0.5 * uMurk) - built * 0.06;
  float foot = exp(-max(above - 0.4 + (brush(vec2(face.x * 0.0628319, above * 0.06)).r - 0.5) * 2.4, 0.0) / mix(mix(5.0, 2.4, nearK), 12.0, farK)) * (0.36 + 0.6 * uMurk);
  col = mix(col, air, clamp(haze + foot * (1.0 - haze), 0.0, 0.97));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`.replace("", "");

export const reliefMaterial = (shared: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({
  fog: false, side: THREE.DoubleSide, vertexShader: RELIEF_VERTEX, fragmentShader: RELIEF_FRAGMENT, uniforms: { ...shared, uSea: { value: OCEAN_Y } },
});
