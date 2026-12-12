/**
 * Tidegrove Sanctuary — the drifting horizon isles, re-sculpted: a rooted crag hung with stone spurs, a hummocked meadow spilling over its
 * lip, and one landmark each (a ruined arch and falls, a ring of needle spires, an old orchard). Each isle is a single draw.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { glowSprite, limb, pivot, rnd, soften, swell } from "./sanctuary-kit";
import { SKY_LIB } from "./sanctuary-sky";

const TAU = Math.PI * 2;
const { clamp, smoothstep: smooth } = THREE.MathUtils;

/** aKind: pale dressed stone (0/1), greenery (0..1). */
const tag = (geo: THREE.BufferGeometry, pale: number, green: (y: number, i: number) => number): THREE.BufferGeometry => {
  const p = geo.attributes.position, kind = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 1) kind.set([pale, green(p.getY(i), i)], i * 2);
  geo.setAttribute("aKind", new THREE.BufferAttribute(kind, 2));
  geo.deleteAttribute("uv");
  return geo;
};

/** The crag: one closed skin from the hilltop, over the lip and down to hanging spurs. `lift` shapes the meadow. */
function crag(seed: number, depth: number, lift: (x: number, z: number) => number): THREE.BufferGeometry {
  const SIDES = 56, TOP = 10, UNDER = 16, pos: number[] = [], idx: number[] = [], green: number[] = [];
  const wave = (a: number, f: number, p: number) => Math.sin(a * f + p + seed), rim = (a: number) => 1 + 0.1 * wave(a, 2, 0.4) + 0.06 * wave(a, 5, 2.1) + 0.03 * wave(a, 11, 1);
  for (let i = 0; i <= TOP + UNDER; i += 1) for (let j = 0; j < SIDES; j += 1) {
    const a = (j / SIDES) * TAU, R = rim(a);
    if (i <= TOP) {
      const r = (i / TOP) * R, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.82, edge = 1 - (i / TOP) ** 5;
      pos.push(x, 0.02 + lift(x, z) * edge - 0.05 * (1 - edge), z); green.push(1);
    } else {
      // Spurs: angular ribs of different lengths, each narrowing to its own hanging point.
      const t = (i - TOP) / UNDER, rib = 0.5 + 0.34 * wave(a, 3, 1.7) + 0.3 * wave(a, 7, 0.6) + 0.14 * wave(a, 13, 2.8), strata = 1 + 0.045 * Math.sin(t * 24 + wave(a, 2, 0) * 1.6);
      const r = R * (1 - t ** (0.8 + rib * 1.3)) * strata * (1 - 0.2 * smooth(t, 0, 0.12)), sway = t * t * 0.14 * Math.sin(seed * 2.3);
      pos.push(Math.cos(a) * r + sway, -0.05 - depth * t * (0.46 + 0.72 * clamp(rib, 0, 1)), Math.sin(a) * r * 0.82); green.push(smooth(1 - t, 0.78 + 0.1 * wave(a, 9, 0.2), 1));
    }
    if (i < TOP + UNDER) { const q = i * SIDES + j, q1 = i * SIDES + ((j + 1) % SIDES); idx.push(q, q1, q + SIDES, q1, q1 + SIDES, q + SIDES); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  return tag(soften(geo), 0, (_, i) => green[i]);
}

/** A wind-bent tree: a leaning bole and a crown of overlapping, flattened puffs. */
function tree(x: number, y: number, z: number, s: number, seed: number): THREE.BufferGeometry[] {
  const lean = (rnd(seed) - 0.5) * 0.5, parts = [tag(limb([[x, y - 0.04, z], [x + lean * 0.3 * s, y + 0.5 * s, z], [x + lean * s, y + s, z]], (u) => 0.085 * s * (1 - 0.6 * u), 6, 6), 0, () => 0)];
  for (let i = 0; i < 7; i += 1) {
    const a = i * 2.4 + seed, r = i ? 0.4 * s : 0, k = s * (i ? 0.36 + rnd(seed + i) * 0.16 : 0.58);
    parts.push(tag(swell(new THREE.SphereGeometry(1, 12, 9), 0.16, 2.6, seed + i).scale(k * 1.12, k * 0.88, k).translate(x + lean * s + Math.cos(a) * r, y + s * (1.1 + (i ? rnd(seed + i + 4) * 0.44 - 0.12 : 0.2)), z + Math.sin(a) * r), 0, () => 1));
  }
  return parts;
}

const needle = (h: number, r: number) => new THREE.LatheGeometry(new THREE.SplineCurve([[r, -0.1], [r * 0.72, h * 0.22], [r * 0.5, h * 0.55], [r * 0.58, h * 0.72], [r * 0.2, h * 0.88], [0, h]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(18), 10);

const BUILDS: Array<() => THREE.BufferGeometry[]> = [
  () => { // Ruined arch over the falls.
    const hill = (x: number, z: number) => 0.2 * Math.exp(-((x - 0.34) ** 2 + z * z) / 0.14) + 0.05 * Math.sin(x * 5 + z * 3);
    const arch = limb([[-0.72, -0.1, 0.02], [-0.72, 0.22, 0], [-0.62, 0.46, 0], [-0.42, 0.56, 0], [-0.22, 0.46, 0], [-0.12, 0.22, 0], [-0.12, -0.1, 0]], (u, a) => 0.062 * (1 + 0.5 * Math.abs(2 * u - 1) ** 3) * (1 + 0.14 * Math.sin(u * 46) + 0.1 * Math.sin(a * 3 + u * 9)), 40, 8);
    return [crag(1.3, 1.02, hill), tag(arch, 1, (y) => smooth(y, 0.54, 0.64) * 0.8), tag(needle(0.36, 0.07).translate(0.03, 0.02, -0.12), 1, () => 0), ...tree(0.36, 0.2, 0, 0.34, 3), ...tree(0.66, 0.05, 0.16, 0.22, 8), ...tree(0.1, 0.06, 0.3, 0.17, 12)];
  },
  () => { // Needle spires ringed by low trees.
    const hill = (x: number, z: number) => 0.24 * Math.exp(-(x * x + z * z) / 0.2);
    return [crag(4.1, 1.3, hill), ...([[0, 0, 1.7, 0.16], [-0.3, 0.12, 1.06, 0.12], [0.28, -0.08, 0.92, 0.11], [-0.52, -0.1, 0.56, 0.09], [0.5, 0.14, 0.46, 0.08]] as const).map(([x, z, h, r]) => tag(needle(h, r).translate(x, 0.08, z), 1, () => 0)), ...tree(-0.72, 0, 0.2, 0.2, 5), ...tree(0.72, 0, 0.1, 0.24, 9), ...tree(0.16, 0.12, 0.42, 0.18, 15)];
  },
  () => { // The old orchard, five crowns deep.
    const hill = (x: number, z: number) => 0.13 * Math.exp(-((x + 0.2) ** 2 + z * z) / 0.3) + 0.04 * Math.sin(x * 6);
    return [crag(7.7, 0.92, hill), ...([[-0.62, 0.1, 0.3], [-0.28, -0.16, 0.42], [0.08, 0.14, 0.36], [0.42, -0.06, 0.3], [0.7, 0.12, 0.22]] as const).flatMap(([x, z, s], i) => tree(x, hill(x, z), z, s, 20 + i * 5))];
  },
];

const ISLE_VERTEX = `
attribute vec2 aKind; varying vec2 vKind; varying vec3 vAt; varying vec3 vLocal; varying vec3 vNormal;
void main() { vKind = aKind; vLocal = position; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vNormal = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`;
const ISLE_FRAGMENT = `
uniform vec3 uRock, uGreen, uCloudLit, uNear; uniform float uMurk; varying vec2 vKind; varying vec3 vAt; varying vec3 vLocal; varying vec3 vNormal;
${SKY_LIB}
void main() {
  vec3 d = normalize(vAt - cameraPosition), air = airAt(normalize(vec3(d.x, max(d.y, 0.04), d.z))), sunward = normalize(vec3(uDawn.x, 0.0, uDawn.z));
  vec2 stroke = brush(vec2(atan(vLocal.z, vLocal.x) * 0.4774648, vLocal.y * 0.16)).rg - 0.5, dapple = brush(vLocal.xz * 0.7 + vLocal.y * 0.5).rg - 0.5;
  vec3 n = normalize(vNormal + vec3(stroke.x, dapple.y * 0.6, stroke.y) * 0.7);
  float light = dot(n, normalize(sunward + vec3(0.62, 0.85, 0.34))), lit = smoothstep(-0.05, 0.2, light) * 0.55 + smoothstep(0.35, 0.62, light) * 0.45;
  float green = smoothstep(0.35, 0.6, vKind.y + dapple.x * 0.5 * step(0.02, vKind.y)), band = brush(vec2(vLocal.y * 0.9, stroke.x * 0.1)).g;
  vec3 body = mix(mix(uRock * (0.8 + 0.36 * band), mix(uRock, uCloudLit, 0.5), vKind.x), mix(uGreen, uNear, 0.3), green);
  vec3 col = mix(mix(body * 0.62, uUpper, 0.22), mix(body * 1.16, mix(uCloudLit, uGlow, 0.5), 0.3), lit);
  float rim = pow(1.0 - abs(dot(normalize(vNormal), d)), 3.0) * max(dot(normalize(vec3(d.x, 0.0, d.z)), sunward), 0.0);
  col = mix(col, uGlow, rim * 0.55 * uBloom);
  // Roots trail off into the air beneath the isle.
  col = mix(col, air, clamp(0.16 + 0.22 * uMurk + smoothstep(-0.25, -1.15, vLocal.y) * (0.34 + 0.3 * uMurk), 0.0, 0.95));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

/** All three islands share the sky palette and carry their own biome colours. */
export function createHorizonIsles(root: THREE.Object3D, shared: Record<string, THREE.IUniform>) {
  return [
    { a: 3.92, r: 104, y: 9, s: 9.5, w: 0.0026 },
    { a: 4.86, r: 132, y: 15, s: 9, w: 0.0019 },
    { a: 5.62, r: 98, y: 7, s: 10.5, w: 0.0031 },
  ].map((spec, k) => {
    const g = pivot(root);
    const rock = new THREE.Color(), green = new THREE.Color();
    g.scale.setScalar(spec.s);
    let spark: THREE.Sprite;
    if (k === 0) {
      spark = glowSprite(g, "#EAFBFF", 0.3, [-0.36, -0.2, 0.1], 0.55);
      spark.scale.set(0.07, 1.1, 1);
    } else if (k === 1) {
      spark = glowSprite(g, "#FFF3C9", 0.5, [0, 1.76, 0], 0.9);
    } else {
      spark = glowSprite(g, "#FFC76B", 0.34, [0.1, 0.3, 0.3], 0.8);
    }
    const parts = BUILDS[k % BUILDS.length](), geo = mergeGeometries(parts) ?? parts[0].clone();
    parts.forEach((g) => g.dispose());
    g.add(new THREE.Mesh(geo, new THREE.ShaderMaterial({
      fog: false, vertexShader: ISLE_VERTEX, fragmentShader: ISLE_FRAGMENT, uniforms: { ...shared, uRock: { value: rock }, uGreen: { value: green } },
    })));
    return { g, rock, green, spark, cliff: new THREE.Color(), meadow: new THREE.Color(), ...spec };
  });
}
