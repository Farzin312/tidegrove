/**
 * Tidegrove Sanctuary — storybook environment: living weather sky, sculpted rolling island, the Great Tree and its Root Cottage,
 * cobble paths, brook and moss-stone footbridge, swaying meadow, weather effects, living ocean & horizon sky-islands, and Sky-Skiff.
 */
import * as THREE from "three";
import { CORE_ARCHIPELAGO_ISLANDS } from "@/contracts/archipelago";
import { WEATHER_CATALOG } from "@/contracts/weather";
import {
  BALL,
  BROOK,
  BRIDGE,
  COTTAGE,
  ISLAND_RADIUS,
  LANES,
  OCEAN_Y,
  TUFT,
  ball,
  beamTexture,
  brookDistance,
  glowMat,
  glowSprite,
  latticeTexture,
  limb,
  loadArt,
  mesh,
  pivot,
  rimAt,
  rnd,
  scatter,
  softDotTexture,
  soften,
  sunlit,
  swagPoint,
  swell,
  terrainY,
  textureCache,
  tile,
  toon,
  waterClock,
  waterMat,
  waterRain,
  type Atmosphere,
  type BiomePalette,
  type EnvFrame,
  type SanctuaryEnvironment,
  type SanctuaryLayout,
  type Vec3Tuple,
  type WeatherLook,
} from "./sanctuary-kit";
import { createOceanAndHorizon } from "./sanctuary-voyage";

export * from "./sanctuary-kit";
export { SKIFF_MOORING, createSkyVessels, type VoyageFrame } from "./sanctuary-voyage";

const TAU = Math.PI * 2, smooth = THREE.MathUtils.smoothstep, { clamp } = THREE.MathUtils;
type Tick = (f: EnvFrame) => void;

const SKY_FRAGMENT = `
uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 haze; uniform vec3 sunTint; uniform vec3 sunDir; varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  vec3 col = mix(mix(horizon, mid, smoothstep(0.0, 0.3, d.y)), top, smoothstep(0.22, 0.9, d.y));
  col = mix(mix(haze, mix(mid, top, 0.45), 0.62), col, smoothstep(-0.6, 0.04, d.y));
  float s = max(dot(d, sunDir), 0.0);
  col += sunTint * (pow(s, 10.0) * 0.15 + pow(s, 600.0) * 0.9);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;
const FIREFLY_VERTEX = `
attribute float aSeed; uniform float uTime; uniform float uPx; uniform float uDensity; varying float vAlpha;
void main() {
  float t = uTime * (0.22 + aSeed * 0.3) + aSeed * 40.0;
  vec3 p = position;
  p.y = 0.35 + mod(position.y + t * 0.8, 5.6);
  p.x += sin(t * 1.3 + aSeed * 6.0) * 0.5; p.z += cos(t * 1.1 + aSeed * 9.0) * 0.5;
  vAlpha = smoothstep(0.35, 1.2, p.y) * (1.0 - smoothstep(4.4, 5.9, p.y)) * (0.55 + 0.45 * sin(t * 5.0 + aSeed * 30.0)) * (1.0 - smoothstep(uDensity, uDensity + 0.12, fract(aSeed * 7.31)));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = (0.14 + aSeed * 0.2) * uPx / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const SPARK_FRAGMENT = `
uniform float uGlow; uniform vec3 uTint; varying float vAlpha;
void main() {
  float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
  gl_FragColor = vec4(uTint * a * a * vAlpha * uGlow, 1.0);
}`;
const STAR_VERTEX = `
attribute float aSeed; uniform float uTime; uniform float uPx; varying float vAlpha;
void main() {
  vAlpha = 0.5 + 0.5 * sin(uTime * (0.8 + aSeed * 2.6) + aSeed * 50.0);
  gl_PointSize = (1.6 + aSeed * 2.8) * uPx;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const RAIN_VERTEX = `
attribute float aSeed; attribute float aEnd; uniform float uTime; uniform float uWind; uniform vec3 uFocus; varying float vAlpha;
void main() {
  float t = fract(uTime * (0.95 + aSeed * 0.5) + aSeed * 17.0);
  vec3 slant = normalize(vec3(0.24 * uWind, -1.0, 0.09));
  vec3 p = vec3(position.x + uFocus.x, 11.5, position.z + uFocus.z) + slant * (t * 12.5 + aEnd * 0.6);
  vAlpha = (0.3 + 0.7 * aSeed) * smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.86, 1.0, t)) * (1.0 - aEnd * 0.7);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const AURORA_VERTEX = `
uniform float uTime; varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  float wave = sin(uv.x * 9.0 + uTime * 0.35) * 2.4 + sin(uv.x * 23.0 - uTime * 0.22) * 0.9;
  p.xz *= 1.0 + wave * uv.y / 60.0; p.y += sin(uv.x * 6.0 + uTime * 0.3) * 1.1;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const AURORA_FRAGMENT = `
uniform float uTime; uniform float uAlpha; uniform vec3 uTeal; uniform vec3 uViolet; varying vec2 vUv;
void main() {
  float ray = 0.5 + 0.5 * sin(vUv.x * 120.0 + sin(vUv.x * 17.0 + uTime * 0.4) * 3.0);
  float body = smoothstep(0.0, 0.14, vUv.y) * pow(1.0 - vUv.y, 1.5) * smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
  vec3 col = mix(uTeal, uViolet, clamp(vUv.y * 1.25 + 0.25 * sin(vUv.x * 7.0 + uTime * 0.2), 0.0, 1.0));
  gl_FragColor = vec4(col * body * (0.55 + 0.45 * ray) * uAlpha, 1.0);
}`;

/** Feather-edged ribbon along `pts`: draped over the terrain (cobble paths) or laid level across its width (`level`, for water). */
function ribbon(pts: THREE.Vector3[], width: number, lift: number, span: number, level = false): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], last = pts.length - 1;
  let run = 0;
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(last, i + 1)], len = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / len, nz = (b.x - a.x) / len;
    if (i) run += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    [-1, -0.6, 0.6, 1].forEach((s, k) => {
      const x = p.x + nx * s * width * 0.5, z = p.z + nz * s * width * 0.5;
      pos.push(x, (level ? terrainY(p.x, p.z) : terrainY(x, z)) + lift, z);
      uv.push((s * 0.5 + 0.5) * (level ? 1 : width / span), run / span); col.push(1, 1, 1, k % 3 ? 1 : 0);
    });
    if (i < last) for (let k = 0; k < 3; k += 1) { const q = i * 4 + k; idx.push(q, q + 1, q + 4, q + 1, q + 5, q + 4); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}

const TINTS = ["skyTop", "skyMid", "skyHorizon", "fogColor", "sunColor", "ambientColor"] as const;
const LEVELS = ["fogNear", "fogFar", "sunIntensity", "ambientIntensity", "rainIntensity", "fireflyDensity", "auroraIntensity", "mistIntensity", "windStrength", "lanternWarmth"] as const;
export function createSanctuaryEnvironment(scene: THREE.Scene, layout: SanctuaryLayout): SanctuaryEnvironment {
  const root = pivot(scene), ticks: Tick[] = [], look = WEATHER_CATALOG.sunlit_breeze, color = new THREE.Color();
  const atmos: Atmosphere = { warmth: look.lanternWarmth, rain: 0, wind: 1, aurora: 0, mist: look.mistIntensity, sunbeam: 0 };
  const white = toon("#FFFFFF"), stone = toon("#CDBFA8"), darkWood = toon("#5B3D29"), timber = toon("#7C5437"), plaster = toon("#F7E8CB"), leafy = toon("#5DAE58"), brass = toon("#E9B44C", { emissive: "#7A4E00", emissiveIntensity: 0.45 });
  const bark = toon("#FFFFFF", { map: loadArt("/art/tex-storybook-bark.webp", undefined, true) }), cobbleArt = loadArt("/art/tex-cobble-stone.webp", undefined, true);
  const lanternGlass = new THREE.MeshBasicMaterial({ color: "#FFD27A", fog: false }), pane = new THREE.MeshBasicMaterial({ color: "#FFFFFF", map: latticeTexture(), fog: false });

  // ── Living sky, sun and bounce light: every tint and level eases toward the current weather ──
  const sunDir = new THREE.Vector3(-9, 22, 8).normalize(), fog = new THREE.Fog(look.fogColor, look.fogNear, look.fogFar);
  const tint = Object.fromEntries(TINTS.map((k) => [k, new THREE.Color(look[k])])) as Record<(typeof TINTS)[number], THREE.Color>;
  const goal = Object.fromEntries(TINTS.map((k) => [k, new THREE.Color(look[k])])) as typeof tint;
  const level = Object.fromEntries(LEVELS.map((k) => [k, look[k]])) as Record<(typeof LEVELS)[number], number>;
  scene.fog = fog;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 18), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, fragmentShader: SKY_FRAGMENT,
    uniforms: { top: { value: tint.skyTop }, mid: { value: tint.skyMid }, horizon: { value: tint.skyHorizon }, haze: { value: tint.fogColor }, sunTint: { value: tint.sunColor }, sunDir: { value: sunDir } },
    vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  }));
  const sun = new THREE.DirectionalLight("#FFE8B8", 2.3), hemi = new THREE.HemisphereLight("#F6F0DF", "#C9D6A0", 1.5), bounce = new THREE.Color("#B9CF86");
  sun.position.copy(sunDir).multiplyScalar(44);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(layout.lowPower ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 8, far: 84 });
  sun.shadow.camera.updateProjectionMatrix();
  root.add(sky, sun, sun.target, hemi);

  // ── Rolling meadow: 64-ring radial disc (128 spokes keep the rim silhouette round), painterly grass texture under emerald / clover / moss vertex tints ──
  const RINGS = 64, SEGS = 128, tp: number[] = [], tuv: number[] = [], tc: number[] = [], ti: number[] = [];
  for (let i = 0; i <= RINGS; i += 1) for (let j = 0; j < SEGS; j += 1) {
    const a = (j / SEGS) * TAU, r = rimAt(a) * (i / RINGS) ** 0.9, x = Math.cos(a) * r, z = Math.sin(a) * r, sunny = 0.5 + 0.5 * Math.sin(x * 0.6 + Math.sin(z * 0.45) * 1.7) * Math.cos(z * 0.52 - 0.4);
    tp.push(x, terrainY(x, z), z); tuv.push(x / 5.4, z / 5.4);
    color.setRGB(0.88, 1, 0.84).lerp(bounce.setRGB(1.1, 1.05, 0.78), sunny).lerp(bounce.setRGB(0.7, 0.88, 0.7), 1 - smooth(brookDistance(x, z), 0.3, 1.5)).lerp(bounce.setRGB(0.62, 0.84, 0.56), smooth(i / RINGS, 0.9, 1));
    tc.push(color.r, color.g, color.b);
    if (i < RINGS) { const q = i * SEGS + j, q1 = i * SEGS + ((j + 1) % SEGS); ti.push(q, q1, q + SEGS, q1, q1 + SEGS, q + SEGS); }
  }
  bounce.set("#B9CF86");
  const meadowGeo = new THREE.BufferGeometry();
  meadowGeo.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3)); meadowGeo.setAttribute("uv", new THREE.Float32BufferAttribute(tuv, 2)); meadowGeo.setAttribute("color", new THREE.Float32BufferAttribute(tc, 3));
  meadowGeo.setIndex(ti); meadowGeo.computeVertexNormals();
  const meadowMat = toon("#FFFFFF", { map: loadArt("/art/tex-meadow-grass.webp", undefined, true), vertexColors: true });
  mesh(root, meadowGeo, meadowMat).castShadow = false;

  // ── Curved cliff underside: one smooth lathe with layered sandstone strata, ivy garlands and mossy river-stones adrift below ──
  const cliffGeo = new THREE.LatheGeometry(new THREE.SplineCurve(([[0, -10.6], [0.5, -10.5], [1.7, -10], [3.6, -9], [5.8, -7.6], [8.1, -6.1], [10.2, -4.6], [11.9, -3.3], [13.05, -2.1], [13.25, -1.05], [12.6, -0.4]] as Array<[number, number]>).map(([r, y]) => new THREE.Vector2(r, y))).getPoints(36), 128);
  const cp = cliffGeo.attributes.position, cc: number[] = [], strata = ["#9C7654", "#D7B98C", "#B98C62", "#8E9A82"].map((h) => new THREE.Color(h)), mossTone = new THREE.Color("#6FA657");
  for (let i = 0; i < cp.count; i += 1) {
    const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), a = Math.atan2(z, x);
    const k = (rimAt(a) / ISLAND_RADIUS) * (1 + 0.04 * Math.sin(y * 2.9 + Math.sin(a * 3) * 0.9) + 0.04 * Math.sin(a * 6 + y * 0.8) + 0.022 * Math.sin(a * 11 - y * 1.7));
    const band = 0.5 + 0.5 * Math.sin(y * 2.3 + Math.sin(a * 4 + y) * 0.7), vein = 0.5 + 0.5 * Math.sin(y * 5.1 - a * 2);
    cp.setXYZ(i, x * k, y, z * k);
    color.copy(strata[0]).lerp(strata[1], band).lerp(strata[2], vein * 0.45).lerp(strata[3], smooth(-y, 6.5, 10) * 0.6).lerp(mossTone, smooth(y, -2.7, -0.9)).multiplyScalar(0.78 + 0.22 * smooth(y, -10, -3));
    cc.push(color.r, color.g, color.b);
  }
  cliffGeo.setAttribute("color", new THREE.Float32BufferAttribute(cc, 3));
  const cliffMat = toon("#FFFFFF", { vertexColors: true });
  mesh(root, soften(cliffGeo), cliffMat);
  const swagGeo = limb(Array.from({ length: 7 }, (_, i) => swagPoint(i / 6, 1)), () => 0.032, 20, 6), SWAGS = 13;
  const rimPoint = (i: number, o: THREE.Object3D) => { const a = (i / SWAGS) * TAU + 0.3, r = rimAt(a) * 0.975; o.position.set(Math.cos(a) * r, -0.95, Math.sin(a) * r); return a; };
  scatter(root, swagGeo, leafy, SWAGS, (i, o) => { const a = rimPoint(i, o); o.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); o.scale.set(1, 0.8 + rnd(i) * 0.9, 1); });
  scatter(root, BALL, white, SWAGS * 9, (i, o, c) => {
    const s = Math.floor(i / 9), t = ((i % 9) + 0.5) / 9, a = rimPoint(s, o), [lx, ly] = swagPoint(t, 0.8 + rnd(s) * 0.9);
    o.position.x += -Math.sin(a) * lx; o.position.z += Math.cos(a) * lx; o.position.y += ly - 0.05 - rnd(i) * 0.12;
    o.scale.set(0.17, 0.07, 0.13); o.rotation.set(rnd(i + 1) * 2, rnd(i + 2) * TAU, rnd(i + 3) - 0.5);
    c.setHSL(0.3 + rnd(i + 4) * 0.06, 0.5, 0.3 + rnd(i + 5) * 0.14);
  });
  const driftAt = (i: number, o: THREE.Object3D) => { const y = -4.6 - i * 0.62, a = i * 2.39, r = Math.max(1.5, 13.1 + (y + 2) * 1.33) + 1.5 + rnd(i) * 2.6; o.position.set(Math.cos(a) * r, y, Math.sin(a) * r); return 0.55 + rnd(i + 2) * 0.9; };
  scatter(root, BALL, white, 12, (i, o, c) => { const s = driftAt(i, o); o.scale.set(s, s * 0.6, s * 0.82); o.rotation.y = rnd(i + 3) * TAU; c.set(i % 3 ? "#B5A48C" : "#C99772"); });
  scatter(root, BALL, leafy, 12, (i, o) => { const s = driftAt(i, o); o.position.y += s * 0.3; o.scale.set(s * 0.86, s * 0.36, s * 0.7); o.rotation.y = rnd(i + 3) * TAU; });

  // ── Living ocean & horizon sky-islands (delegated to sanctuary-voyage.ts) ──
  const HOME = CORE_ARCHIPELAGO_ISLANDS[0].biomePalette;
  const { oceanMat, seaMist, isles } = createOceanAndHorizon(root, tint.sunColor);

  // ── Biome palette: meadow, cliff and water ease toward the visited island's tints (Hearth Isle is the untinted home look) ──
  const homeTone = { meadow: new THREE.Color(HOME.meadowTint), cliff: new THREE.Color(HOME.cliffTint) }, haze = new THREE.Color();
  const biome = { meadow: new THREE.Color(1, 1, 1), cliff: new THREE.Color(1, 1, 1), water: new THREE.Color(HOME.waterTint) };
  const biomeGoal = { meadow: new THREE.Color(1, 1, 1), cliff: new THREE.Color(1, 1, 1), water: new THREE.Color(HOME.waterTint) };
  /** Per-channel ratio to the home palette, so painterly textures and vertex tints keep their detail under the new hue. */
  const tintRatio = (out: THREE.Color, hex: string, base: THREE.Color) => { out.set(hex); out.setRGB(clamp(out.r / base.r, 0.5, 1.65), clamp(out.g / base.g, 0.5, 1.65), clamp(out.b / base.b, 0.5, 1.65)); };
  let biomeSnap = true;
  const setIsland = (palette: BiomePalette | null): void => {
    const p = palette ?? HOME;
    tintRatio(biomeGoal.meadow, p.meadowTint, homeTone.meadow); tintRatio(biomeGoal.cliff, p.cliffTint, homeTone.cliff); biomeGoal.water.set(p.waterTint);
    const away = CORE_ARCHIPELAGO_ISLANDS.map((island) => island.biomePalette).filter((other) => other.meadowTint !== p.meadowTint || other.cliffTint !== p.cliffTint);
    isles.forEach((isle, k) => { const seen = away[k % away.length] ?? HOME; isle.cliff.set(seen.cliffTint); isle.meadow.set(seen.meadowTint); }); // the horizon shows the isles you are not standing on
  };
  setIsland(null);

  // ── Painterly cloud puffs: a low sea-mist ring resting on the water and two drifting sky rings, plus mist under the pier and across the meadow ──
  const cloudMat = new THREE.MeshLambertMaterial({ color: "#FFFFFF", emissive: "#F3D3A6", emissiveIntensity: 0.3 });
  const cloudRings = [{ n: 10, r: 27, spread: 30, y: OCEAN_Y - 0.2, rise: 1.1, w: 0.008, flat: 0.42 }, { n: 7, r: 40, spread: 30, y: -1, rise: 8, w: -0.005, flat: 0.66 }, { n: 6, r: 32, spread: 30, y: 15, rise: 11, w: 0.011, flat: 0.66 }].map((ring, k) => {
    const g = pivot(root);
    scatter(g, BALL, cloudMat, ring.n * 6, (i, o) => {
      const cl = Math.floor(i / 6), p = (i % 6) - 2.5, seed = k * 50 + cl, a = (cl / ring.n) * TAU + rnd(seed) * 0.6, r = ring.r + rnd(seed + 1) * ring.spread, big = 1.3 + rnd(seed + 2) * 1.8;
      o.position.set(Math.cos(a) * r - Math.sin(a) * p * 1.25 * big, ring.y + rnd(seed + 3) * ring.rise + rnd(i + 9) * 0.5 * big, Math.sin(a) * r + Math.cos(a) * p * 1.25 * big);
      o.scale.setScalar(big * Math.max(0.65, 1.75 - Math.abs(p) * 0.42 + rnd(i + 5) * 0.3)); o.scale.y *= ring.flat;
    });
    return { g, w: ring.w };
  });
  const pierMist = pivot(root), meadowMist = pivot(root);
  for (let i = 0; i < 14; i += 1) {
    const low = i < 7, a = low ? 1.57 + (i - 3) * 0.2 : i * 0.9, r = low ? 13.5 + rnd(i) * 4.5 : 3 + rnd(i) * 9;
    glowSprite(low ? pierMist : meadowMist, "#FFF6E4", 1, [Math.cos(a) * r, low ? -1 + rnd(i + 1) * 0.6 : 0.7 + rnd(i + 1) * 0.6, Math.sin(a) * r], 0.4, false).scale.set(low ? 7.5 : 8.5, low ? 2.8 : 3, 1);
  }

  // ── The Great Tree: sculpted spline trunk, six sprawling roots, boughs, layered painterly canopy, fairy blossoms and lantern garlands ──
  const oak = pivot(root), canopy = pivot(oak);
  mesh(oak, limb([[0, -0.6, 0], [0.12, 1.6, -0.08], [-0.18, 3.6, 0.1], [0.1, 5.6, -0.12], [0, 7.5, 0]], (u, a) => (0.66 + (1 - u) ** 2.4) * (1 + 0.07 * Math.sin(a * 3 + u * 8) + 0.045 * Math.sin(a * 5 - u * 13)), 40, 22, [3, 3.2]), bark);
  [0.72, 1.75, 2.75, 3.6, 4.55, 5.56].forEach((b, k) => {
    const s = Math.sin(b), c = Math.cos(b), w = (k % 2 ? 0.55 : -0.55), len = 3.3 + rnd(k) * 0.9;
    mesh(oak, limb([[s * 0.4, 1.7, c * 0.4], [s * 1.25, 0.95, c * 1.25], [s * 2.1 + c * w, 0.5, c * 2.1 - s * w], [s * len * 0.85 - c * w * 0.4, 0.22, c * len * 0.85 + s * w * 0.4], [s * len, -0.3, c * len]], (u, a) => (0.52 * (1 - u) ** 1.25 + 0.07) * (1 + 0.08 * Math.sin(a * 2 + u * 9)), 20, 10, [1, 2.4]), bark);
  });
  const boughAt = (k: number, r: number): [number, number] => [Math.sin(k * 1.2566 + 0.5) * r, Math.cos(k * 1.2566 + 0.5) * r];
  for (let k = 0; k < 5; k += 1) {
    const at = (r: number, y: number, turn = 0): Vec3Tuple => { const [x, z] = boughAt(k + turn, r); return [x, y, z]; };
    mesh(oak, limb([[0, 5.3, 0], at(0.9, 6.7, -0.2), at(2, 7.6, -0.04), at(2.9, 8.2, 0.05), at(3.5, 8.9, 0.24), at(3.6, 9.6, 0.5)], (u) => 0.42 * (1 - u) ** 1.1 + 0.09, 20, 8, [1, 2]), bark);
    mesh(oak, limb([at(1.9, 7.5, -0.04), at(2.5, 8.4, -0.34), at(2.8, 9.4, -0.62)], (u) => 0.2 * (1 - u) + 0.08, 10, 7, [1, 1]), bark); // each bough forks as it winds into the leaves
  }
  const domeGeo = sunlit(swell(new THREE.SphereGeometry(1, 30, 22), 0.1, 2.4, 1), new THREE.Color("#2A7650"), new THREE.Color("#4FAE5A"), new THREE.Color("#B2DC72"));
  const foliage = toon("#FFFFFF", { vertexColors: true }), tuftMat = toon("#FFFFFF", { vertexColors: true });
  const domes = scatter(canopy, domeGeo, foliage, 27, (i, o, c) => {
    const tier = i < 5 ? 0 : i < 10 ? 1 : i < 11 ? 2 : i < 21 ? 3 : 4, a = tier === 3 ? (i - 11) * 0.628 + 0.2 : i * 1.2566 + 0.5 + tier * 0.6;
    const r = [4.3, 2.4, 0, 5.5, 3][tier] + rnd(i) * 0.5, s = [2.7, 2.7, 3, 1.7, 2.2][tier] + rnd(i + 2) * 0.35;
    o.position.set(Math.sin(a) * r, [9.1, 10.5, 11.7, 8.3, 8.6][tier] + rnd(i + 1) * 0.5, Math.cos(a) * r);
    o.scale.set(s, s * 0.78, s); o.rotation.y = rnd(i + 3) * TAU;
    c.setRGB(0.82 + rnd(i + 4) * 0.24, 0.9 + rnd(i + 5) * 0.12, 0.8 + rnd(i + 6) * 0.3);
  }, true);
  // Depth-only twin: while the canopy is veiled it lays down depth first, so the fade is one clean translucent silhouette instead of overlapping blobs.
  const veilDepth = new THREE.InstancedMesh(domeGeo, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }), 27);
  veilDepth.instanceMatrix = domes.instanceMatrix; veilDepth.renderOrder = 40; veilDepth.visible = false; domes.renderOrder = 41; canopy.add(veilDepth);
  const blossomAt = (i: number, o: THREE.Object3D) => { const a = i * 2.4, r = 2 + rnd(i) * 3.9; o.position.set(Math.cos(a) * r, 6.35 + rnd(i + 1) * 0.9, Math.sin(a) * r); };
  scatter(canopy, new THREE.CylinderGeometry(0.008, 0.008, 1, 4).translate(0, 0.5, 0), darkWood, 30, (i, o) => { blossomAt(i, o); o.scale.y = 0.3 + rnd(i + 2) * 0.5; });
  scatter(canopy, BALL, new THREE.MeshBasicMaterial({ color: "#FFFFFF", fog: false }), 30, (i, o, c) => { blossomAt(i, o); o.scale.set(0.085, 0.11, 0.085); c.set(["#FFC2DA", "#FFF1C9", "#E3C8FF"][i % 3]); });
  const blossomGlow = glowMat("#FFD3E4", 0.5, softDotTexture()), glowQuad = new THREE.PlaneGeometry(0.62, 0.62);
  scatter(canopy, glowQuad, blossomGlow, 30, (i, o) => { blossomAt(i, o); o.rotation.y = i; }).castShadow = false;
  const garland = pivot(canopy), garlandAt = (s: number, o: THREE.Object3D) => { const [x0, z0] = boughAt(s, 2.9), [x1, z1] = boughAt(s + 1, 2.9); o.position.set((x0 + x1) / 2, 7.75, (z0 + z1) / 2); return Math.atan2(-(z1 - z0), x1 - x0); };
  scatter(garland, swagGeo, darkWood, 5, (i, o) => { o.rotation.y = garlandAt(i, o); o.scale.set(1.07, 1.35, 1); });
  const bulbAt = (i: number, o: THREE.Object3D) => { const yaw = garlandAt(Math.floor(i / 4), o), [lx, ly] = swagPoint(((i % 4) + 0.5) / 4, 1.35); o.position.x += Math.cos(yaw) * lx * 1.07; o.position.z -= Math.sin(yaw) * lx * 1.07; o.position.y += ly - 0.16; };
  scatter(garland, BALL, lanternGlass, 20, (i, o) => { bulbAt(i, o); o.scale.set(0.11, 0.15, 0.11); });
  const bulbGlow = glowMat("#FFB84D", 0.6, softDotTexture());
  scatter(garland, new THREE.PlaneGeometry(0.9, 0.9), bulbGlow, 20, (i, o) => { bulbAt(i, o); o.rotation.y = i * 1.3; }).castShadow = false;

  // ── Root Cottage: round plaster walls, curved timber, sweeping thatch roof, arched oak door, leaded bay window, smoking chimney ──
  const cot = pivot(oak, [COTTAGE.x, 0.1, COTTAGE.z]), thatch = toon("#FFFFFF", { map: loadArt("/art/tex-cottage-thatch.webp", undefined, true) }), oakWood = toon("#A8743F");
  mesh(cot, new THREE.CylinderGeometry(1.26, 1.4, 1.6, 44), plaster, [0, 0.8, 0]);
  for (const [y, r] of [[1.52, 1.29], [0.08, 1.42]]) mesh(cot, new THREE.TorusGeometry(r, 0.075, 10, 56).rotateX(Math.PI / 2), timber, [0, y, 0]);
  scatter(cot, new THREE.CapsuleGeometry(0.06, 1.3, 4, 10), timber, 7, (i, o) => { const a = 0.9 + i * 0.75; o.position.set(Math.sin(a) * 1.33, 0.8, Math.cos(a) * 1.33); o.rotation.z = (i % 2 ? 0.05 : -0.05); }, true);
  scatter(cot, BALL, white, 15, (i, o, c) => { const a = (i / 15) * TAU + 0.2; o.position.set(Math.sin(a) * 1.47, 0.02, Math.cos(a) * 1.47); o.scale.set(0.27 + rnd(i) * 0.1, 0.19, 0.22); o.rotation.y = a; c.set(i % 2 ? "#CDBFA8" : "#B7A68E"); }, true);
  const roofGeo = tile(new THREE.LatheGeometry(new THREE.SplineCurve(([[1.98, -0.04], [1.9, 0.06], [1.56, 0.3], [1.2, 0.63], [0.88, 1.03], [0.6, 1.5], [0.38, 1.98], [0.2, 2.36], [0.09, 2.58], [0, 2.63]] as Array<[number, number]>).map(([r, y]) => new THREE.Vector2(r, y))).getPoints(30), 56), 6, 2.6), rp = roofGeo.attributes.position;
  for (let i = 0; i < rp.count; i += 1) { const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), r = Math.hypot(x, z), up = Math.max(0, y / 2.63); rp.setXYZ(i, x + 0.4 * up ** 2.2, y + 0.06 * Math.sin(Math.atan2(z, x) * 7) * (r / 1.98) ** 3, z - 0.12 * up ** 2); }
  mesh(cot, soften(roofGeo), thatch, [0, 1.56, 0]);
  ball(cot, brass, [0.4, 4.22, -0.12], 0.09);
  const facade = (a: number, r: number, y: number) => { const g = pivot(cot, [Math.sin(a) * r, y, Math.cos(a) * r]); g.rotation.y = a; return g; };
  const door = facade(0, 1.33, 0.06), doorShape = new THREE.Shape().moveTo(-0.33, 0).lineTo(-0.33, 0.74).absarc(0, 0.74, 0.33, Math.PI, 0, true).lineTo(0.33, 0).closePath();
  mesh(door, new THREE.ExtrudeGeometry(doorShape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 20 }), oakWood);
  mesh(door, new THREE.TorusGeometry(0.4, 0.075, 10, 26, Math.PI), timber, [0, 0.74, 0.05]);
  for (const sx of [-1, 1]) mesh(door, new THREE.CapsuleGeometry(0.075, 0.72, 4, 10), timber, [sx * 0.4, 0.38, 0.05]);
  for (const sx of [-0.11, 0.11]) mesh(door, new THREE.CapsuleGeometry(0.012, 0.74, 3, 6), darkWood, [sx, 0.48, 0.105], false);
  mesh(door, new THREE.CircleGeometry(0.11, 20), pane, [0, 0.82, 0.108], false);
  mesh(door, new THREE.TorusGeometry(0.115, 0.022, 8, 22), timber, [0, 0.82, 0.11]);
  ball(door, brass, [0.22, 0.5, 0.13], 0.045);
  ball(door, stone, [0, -0.1, 0.42], [0.55, 0.1, 0.36]);
  mesh(door, new THREE.CapsuleGeometry(0.02, 0.3, 3, 6).rotateX(Math.PI / 2), darkWood, [0.66, 1.42, 0.14]);
  ball(door, lanternGlass, [0.66, 1.24, 0.28], [0.085, 0.12, 0.085], false);
  const doorGlow = glowSprite(door, "#FFB84D", 1.3, [0.66, 1.24, 0.3], 0.6);
  const bay = facade(-0.95, 1.2, 0.92), arcGeo = (r: number, tube: number) => new THREE.TorusGeometry(r, tube, 10, 24, Math.PI).rotateX(Math.PI / 2);
  mesh(bay, new THREE.CylinderGeometry(0.42, 0.42, 0.66, 24, 1, true, -Math.PI / 2, Math.PI), pane, [0, 0, 0], false);
  for (const y of [-0.34, 0.34]) mesh(bay, arcGeo(0.43, 0.05), timber, [0, y, 0]);
  for (let k = 0; k < 4; k += 1) { const a = -1.2 + k * 0.8; mesh(bay, new THREE.CapsuleGeometry(0.028, 0.62, 3, 8), timber, [Math.sin(a) * 0.43, 0, Math.cos(a) * 0.43]); }
  ball(bay, toon("#C9683F"), [0, 0.36, 0.02], [0.5, 0.24, 0.5]);
  mesh(bay, arcGeo(0.47, 0.1), oakWood, [0, -0.46, 0]);
  for (let k = 0; k < 7; k += 1) { const a = -1.15 + k * 0.383; ball(bay, toon(["#FF9EBB", "#FFD95E", "#FFF6E0", "#C9A6F0"][k % 4]), [Math.sin(a) * 0.49, -0.33 + rnd(k) * 0.05, Math.cos(a) * 0.49], 0.075); ball(bay, leafy, [Math.sin(a + 0.2) * 0.5, -0.4, Math.cos(a + 0.2) * 0.5], [0.09, 0.05, 0.07]); }
  const chimney = pivot(cot, [-0.82, 2.55, -0.25]);
  mesh(chimney, new THREE.CylinderGeometry(0.2, 0.25, 1, 18), stone, [0, 0.35, 0]);
  mesh(chimney, new THREE.TorusGeometry(0.21, 0.06, 8, 20).rotateX(Math.PI / 2), stone, [0, 0.85, 0]);
  for (let k = 0; k < 7; k += 1) ball(chimney, stone, [Math.sin(k * 2.1) * 0.2, 0.1 + (k % 4) * 0.2, Math.cos(k * 2.1) * 0.2], [0.11, 0.08, 0.11]);
  const puffs = Array.from({ length: 6 }, () => glowSprite(chimney, "#FFF4DE", 0.4, [0, 1, 0], 0, false));
  const hearthLight = new THREE.PointLight("#FFC56B", 6, 14, 1.7);
  hearthLight.position.set(0.5, 1.5, COTTAGE.z + 2);
  oak.add(hearthLight);

  // ── Cobble lanes, the turquoise brook, and the curved moss-stone footbridge ──
  const cobble = toon("#FFFFFF", { map: cobbleArt, vertexColors: true, transparent: true, depthWrite: false }), laneDots: Array<{ x: number; z: number; w: number }> = [];
  for (const lane of LANES) {
    const curve = new THREE.CatmullRomCurve3(lane.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), lane.closed), pts = curve.getSpacedPoints(Math.ceil(curve.getLength() * 2.4));
    const strip = mesh(root, ribbon(pts, lane.width, 0.035, 2.3), cobble, [0, 0, 0], false);
    strip.receiveShadow = true; strip.renderOrder = 1;
    for (const p of pts) laneDots.push({ x: p.x, z: p.z, w: lane.width });
  }
  scatter(root, BALL, white, laneDots.length, (i, o, c) => {
    const d = laneDots[i], off = (rnd(i) - 0.5) * d.w * 1.05;
    if (i % 3 === 0) { o.scale.setScalar(0); return; }
    o.position.set(d.x + off * Math.cos(i * 1.7), 0, d.z + off * Math.sin(i * 1.7)); o.position.y = terrainY(o.position.x, o.position.z) + 0.03;
    o.scale.set(0.17 + rnd(i + 1) * 0.1, 0.05, 0.14 + rnd(i + 2) * 0.08); o.rotation.y = rnd(i + 3) * TAU;
    c.setHSL(0.09, 0.2 + rnd(i + 4) * 0.2, 0.7 + rnd(i + 5) * 0.14);
  });
  const brookMat = waterMat("#2B97A8", "#8FE0D6", 0.5), brookDeep = new THREE.Color("#2B97A8"), brookLight = new THREE.Color("#8FE0D6");
  mesh(root, ribbon(BROOK, 1.05, 0.1, 2.2, true), brookMat, [0, 0, 0], false).renderOrder = 2;
  const fallGeo = new THREE.PlaneGeometry(0.85, 8, 1, 12).translate(0, -4, 0), fp = fallGeo.attributes.position;
  for (let i = 0; i < fp.count; i += 1) fp.setZ(i, 0.75 * Math.sqrt(-fp.getY(i) / 8)); // the brook arcs off the rim before it falls
  mesh(root, fallGeo, waterMat("#58C7CE", "#E4FFF8", -1.1, 0, 1), [5.82, -1.3, 13.95], false).rotation.y = 0.4;
  scatter(root, BALL, white, 26, (i, o, c) => { // smooth river-stones along the banks, and stepping stones where the Hedge lane fords the brook
    const ford = i < 3, k = ford ? 44 : 6 + ((i * 4) % 96), p = BROOK[k], q = BROOK[k + 1], side = (i % 2 ? 0.66 : -0.66) / (Math.hypot(q.x - p.x, q.z - p.z) || 1), s = ford ? 0.3 : 0.14 + rnd(i) * 0.16;
    o.position.set(ford ? -7.9 + i * 0.36 : p.x - (q.z - p.z) * side, 0, ford ? 4.05 + i * 0.1 : p.z + (q.x - p.x) * side);
    o.position.y = terrainY(o.position.x, o.position.z) + (ford ? 0.14 : 0.04); o.scale.set(s, ford ? 0.09 : s * 0.55, s * 0.8); o.rotation.y = rnd(i + 3) * TAU;
    c.set(i % 3 ? "#C9BBA3" : "#A9B29C");
  }, true);
  const span = pivot(root, [0, 0, BRIDGE.z]), deckY = (s: number) => BRIDGE.rise * (1 - (s / BRIDGE.half) ** 2), arch = new THREE.Shape(), reach = BRIDGE.half + 0.2, bridgeStone = toon("#FFFFFF", { map: cobbleArt });
  for (let i = 0; i <= 18; i += 1) { const s = -reach + (i / 18) * reach * 2; if (i) arch.lineTo(s, deckY(s)); else arch.moveTo(s, deckY(s)); }
  arch.lineTo(reach, -0.45).lineTo(1.05, -0.45);
  for (let i = 1; i < 18; i += 1) { const s = 1.05 - (i / 18) * 2.1; arch.lineTo(s, (BRIDGE.rise - 0.22) * (1 - (s / 1.05) ** 2) - 0.05); }
  arch.lineTo(-1.05, -0.45).lineTo(-reach, -0.45).closePath();
  const deck = mesh(span, tile(new THREE.ExtrudeGeometry(arch, { depth: 1.8, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -0.9), 0.55, 0.55), bridgeStone);
  deck.rotation.y = Math.PI / 2;
  for (const sx of [-1, 1]) {
    mesh(span, limb([-1.45, -0.75, 0, 0.75, 1.45].map((s): Vec3Tuple => [sx * 0.86, deckY(s) + 0.4, s]), () => 0.1, 18, 10, [1, 5]), bridgeStone);
    for (let k = 0; k < 7; k += 1) { const s = -1.38 + k * 0.46, post = k % 6 === 0; ball(span, post ? stone : bridgeStone, [sx * 0.86, deckY(s) + (post ? 0.28 : 0.2), s], post ? [0.17, 0.34, 0.17] : [0.09, 0.22, 0.09]); }
    for (let k = 0; k < 4; k += 1) { const s = -1.1 + k * 0.72 + sx * 0.1; ball(span, leafy, [sx * 0.88, deckY(s) + 0.47, s], [0.13, 0.085, 0.19]); }
    ball(span, lanternGlass, [sx * 0.86, deckY(1.38) + 0.74, sx * 1.38], [0.09, 0.12, 0.09], false);
  }

  // ── Meadow dressing: swaying grass, wildflowers, toadstools, rounded rim shrubs ──
  const isClear = (x: number, z: number): boolean => {
    const r = Math.hypot(x, z);
    if (r < 2.3 || Math.hypot(x - COTTAGE.x, z - COTTAGE.z) < COTTAGE.r + 0.35 || brookDistance(x, z) < 0.75 || (Math.abs(x) < 1.1 && Math.abs(z - BRIDGE.z) < 1.6)) return false;
    return !laneDots.some((d) => Math.hypot(d.x - x, d.z - z) < d.w * 0.5 + 0.12) && !layout.plots.some((p) => Math.hypot(p.x - x, p.z - z) < 1.05) && !layout.stations.some((s) => Math.hypot(s[0] - x, s[2] - z) < 2.3);
  };
  const blade = new THREE.PlaneGeometry(0.11, 0.5, 1, 3).translate(0, 0.25, 0), bp = blade.attributes.position, shade = new Float32Array(bp.count * 3);
  for (let i = 0; i < bp.count; i += 1) {
    const h = bp.getY(i) / 0.5;
    bp.setX(i, bp.getX(i) * (1 - h * 0.88));
    blade.attributes.normal.setXYZ(i, 0, 1, 0);
    shade.fill(0.55 + h * 0.45, i * 3, i * 3 + 3);
  }
  blade.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  const bladeIndex = Array.from(blade.index?.array ?? []);
  blade.setIndex([...bladeIndex, ...bladeIndex.slice().reverse()]); // both windings so every blade faces the camera
  const grassTime = { value: 0 }, grassWind = { value: 1 }, grassMat = new THREE.MeshLambertMaterial({ color: "#FFFFFF", vertexColors: true });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassTime; shader.uniforms.uWind = grassWind;
    shader.vertexShader = `uniform float uTime; uniform float uWind;\n${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float sway = sin(uTime * 1.7 + instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.6) + 0.5 * sin(uTime * 2.9 + instanceMatrix[3].z * 1.7);
        transformed.x += sway * 0.085 * uWind * uv.y * uv.y;
      #endif`);
  };
  const meadowSpot = (i: number, o: THREE.Object3D, reach: number): boolean => {
    const a = rnd(i + 0.31) * TAU, r = Math.sqrt(rnd(i + 0.77)) * reach;
    o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    if (isClear(o.position.x, o.position.z)) o.position.y = terrainY(o.position.x, o.position.z); else o.scale.setScalar(0);
    return o.scale.x > 0;
  };
  scatter(root, blade, grassMat, layout.lowPower ? 1900 : 3400, (i, o, c) => {
    if (!meadowSpot(i, o, ISLAND_RADIUS - 0.9)) return;
    o.rotation.y = rnd(i + 1) * TAU; o.scale.set(1, 0.45 + rnd(i + 2) * 0.75, 1);
    c.setHSL(0.25 + rnd(i + 3) * 0.07, 0.52, 0.38 + rnd(i + 4) * 0.14);
  });
  const petals = ["#FF9EBB", "#FFF6E0", "#FFD95E", "#C9A6F0"];
  scatter(root, BALL, white, 190, (i, o, c) => {
    if (!meadowSpot(i + 5000, o, ISLAND_RADIUS - 1.2)) return;
    o.position.y += 0.2 + rnd(i) * 0.14; o.scale.set(0.075, 0.05, 0.075);
    c.set(petals[i % 4]);
  });
  const toadAt = (i: number, o: THREE.Object3D) => { const a = 0.4 + i * 1.9, r = i < 6 ? 2.7 + rnd(i) * 1.2 : 9.6 + rnd(i) * 2; o.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); o.position.y = terrainY(o.position.x, o.position.z); return 0.6 + rnd(i + 1) * 0.7; };
  scatter(root, BALL, plaster, 11, (i, o) => { const s = toadAt(i, o); o.position.y += 0.1 * s; o.scale.set(0.06 * s, 0.14 * s, 0.06 * s); }, true);
  scatter(root, BALL, toon("#E2604B"), 11, (i, o) => { const s = toadAt(i, o); o.position.y += 0.24 * s; o.scale.set(0.17 * s, 0.09 * s, 0.17 * s); }, true);
  scatter(root, TUFT, tuftMat, 44, (i, o, c) => { // rim shrubs: a big puff with a smaller one nestled beside it
    const pair = i % 2, a = (Math.floor(i / 2) / 22) * TAU + rnd(i >> 1) * 0.2 + 0.14 + pair * 0.065, r = rimAt(a) - 0.75 - rnd((i >> 1) + 1) * 0.5 - pair * 0.3;
    o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    if (Math.abs(o.position.x) < 2.3 && o.position.z > 9 || brookDistance(o.position.x, o.position.z) < 1.1) { o.scale.setScalar(0); return; }
    o.position.y = terrainY(o.position.x, o.position.z) + 0.2; o.scale.set(0.5 + rnd(i + 2) * 0.45, 0.42 + rnd(i + 3) * 0.34, 0.5 + rnd(i + 4) * 0.45).multiplyScalar(pair ? 0.62 : 1); o.rotation.y = rnd(i + 6) * TAU;
    c.setHSL(0.3 + rnd(i + 5) * 0.07, 0.52, 0.3 + rnd(i + 7) * 0.1);
  }, true);

  // ── Fireflies, golden sunbeams, silver rain, aurora ribbons and stars — each driven by the smoothed weather ──
  const seeded = (count: number, place: (i: number) => Vec3Tuple, extra: Record<string, (i: number) => number> = {}): THREE.BufferGeometry => {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) pos.set(place(i), i * 3);
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    for (const [name, fn] of Object.entries({ aSeed: (i: number) => rnd(Math.floor(i / (extra.aEnd ? 2 : 1)) + 2.2), ...extra })) geo.setAttribute(name, new THREE.BufferAttribute(Float32Array.from({ length: count }, (_, i) => fn(i)), 1));
    return geo;
  };
  const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;
  const flyMat = new THREE.ShaderMaterial({ ...additive, vertexShader: FIREFLY_VERTEX, fragmentShader: SPARK_FRAGMENT, uniforms: { uTime: { value: 0 }, uGlow: { value: 0.6 }, uPx: { value: 800 }, uDensity: { value: 0.4 }, uTint: { value: new THREE.Color(1, 0.8, 0.36) } } });
  root.add(Object.assign(new THREE.Points(seeded(170, (i) => { const a = rnd(i + 0.3) * TAU, r = 1.6 + Math.sqrt(rnd(i + 0.7)) * 11.2; return [Math.cos(a) * r, rnd(i + 1.1) * 5.6, Math.sin(a) * r]; }), flyMat), { frustumCulled: false }));
  const starMat = new THREE.ShaderMaterial({ ...additive, fog: false, vertexShader: STAR_VERTEX, fragmentShader: SPARK_FRAGMENT, uniforms: { uTime: { value: 0 }, uGlow: { value: 0 }, uPx: { value: 1 }, uTint: { value: new THREE.Color(0.9, 0.96, 1) } } });
  const stars = Object.assign(new THREE.Points(seeded(260, (i) => { const a = rnd(i + 0.5) * TAU, e = 0.1 + rnd(i + 0.9) * 1.35; return [Math.cos(a) * Math.cos(e) * 250, Math.sin(e) * 250, Math.sin(a) * Math.cos(e) * 250]; }), starMat), { frustumCulled: false });
  const rainMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: RAIN_VERTEX, fragmentShader: "uniform float uAlpha; varying float vAlpha; void main() { gl_FragColor = vec4(0.86, 0.93, 0.98, vAlpha * uAlpha); }", uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uWind: { value: 1 }, uFocus: { value: new THREE.Vector3() } } });
  const rain = Object.assign(new THREE.LineSegments(seeded(280, (i) => { const s = Math.floor(i / 2); return [(rnd(s) - 0.5) * 20, 0, (rnd(s + 0.5) - 0.5) * 20]; }, { aEnd: (i) => i % 2 }), rainMat), { frustumCulled: false });
  const auroraMats = [0, 1].map((k) => {
    const mat = new THREE.ShaderMaterial({ ...additive, fog: false, side: THREE.DoubleSide, vertexShader: AURORA_VERTEX, fragmentShader: AURORA_FRAGMENT, uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uTeal: { value: new THREE.Color(k ? "#7FE8D0" : "#58E6C4") }, uViolet: { value: new THREE.Color(k ? "#B48CF2" : "#8F7BEA") } } });
    const veil = mesh(root, new THREE.CylinderGeometry(58 + k * 14, 58 + k * 14, 15 + k * 4, 96, 1, true, 2.2 + k * 1.7, 2.1), mat, [0, 17 + k * 5, 0], false);
    veil.frustumCulled = false;
    return mat;
  });
  root.add(stars, rain);
  const beamMat = glowMat("#FFE2A0", 0, beamTexture()), beamGeo = new THREE.CylinderGeometry(0.4, 1.7, 14, 24, 1, true), up = new THREE.Vector3(0, 1, 0);
  for (const [x, z] of [[-2.8, 4.6], [3.3, 5.9], [-5.4, -1]]) { const beam = mesh(root, beamGeo, beamMat, [x + sunDir.x * 6.6, sunDir.y * 6.6, z + sunDir.z * 6.6], false); beam.quaternion.setFromUnitVectors(up, sunDir); }

  // ── Seed Stall upgrades: big bough lanterns + butterflies ──
  const lanterns = pivot(root), butterflies = pivot(root);
  lanterns.visible = butterflies.visible = false;
  const cord = new THREE.CylinderGeometry(0.012, 0.012, 1, 4).translate(0, -0.5, 0);
  for (let i = 0; i < 7; i += 1) {
    const a = i * 0.9 + 0.35, r = 3.2 + rnd(i) * 1.6, len = 1.3 + rnd(i + 3) * 0.9, hang = pivot(lanterns, [Math.cos(a) * r, 7.2, Math.sin(a) * r]);
    mesh(hang, cord, darkWood, [0, 0, 0], false).scale.y = len;
    ball(hang, lanternGlass, [0, -len - 0.2, 0], [0.19, 0.25, 0.19], false);
    for (const y of [-len + 0.03, -len - 0.43]) ball(hang, darkWood, [0, y, 0], [0.1, 0.035, 0.1]);
    glowSprite(hang, "#FFB84D", 1.6, [0, -len - 0.2, 0], 0.75);
  }
  const wings: THREE.Sprite[] = [];
  for (let i = 0; i < 8; i += 1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.2 }));
    s.visible = false; wings.push(s); butterflies.add(s);
  }
  loadArt("/art/upgrade-butterflies.webp", (sheet) => {
    const halves = [0, 1].map((k) => { const t = sheet.clone(); t.repeat.set(0.5, 0.75); t.offset.set(k * 0.5, k ? 0 : 0.25); t.needsUpdate = true; textureCache.set(`fx:wing${k}`, t); return t; });
    wings.forEach((s, i) => { s.material.map = halves[i % 2]; s.material.needsUpdate = true; s.visible = true; });
  });
  let lanternsOn = false, seen: WeatherLook | null = null, drift = 0;
  const sightline = new THREE.Line3(), canopyHeart = new THREE.Vector3(0, 9.6, 0), nearest = new THREE.Vector3(), warmGlass = new THREE.Color("#FFD27A");

  ticks.push((f) => {
    // Weather: snap on the first frame, then ease every tint and level so changes feel dreamy.
    const k = seen ? 1 - Math.exp(-2.5 * f.dt) : 1, w = f.weather, t = f.time;
    if (w !== seen) { for (const key of TINTS) goal[key].set(w[key]); seen = w; }
    for (const key of TINTS) tint[key].lerp(goal[key], k);
    for (const key of LEVELS) level[key] += (w[key] - level[key]) * k;
    fog.color.copy(tint.fogColor); fog.near = level.fogNear; fog.far = level.fogFar;
    sun.color.copy(tint.sunColor); sun.intensity = level.sunIntensity * 1.8;
    hemi.color.copy(tint.ambientColor); hemi.groundColor.copy(tint.ambientColor).lerp(bounce, 0.5); hemi.intensity = level.ambientIntensity * 2.2;
    atmos.warmth = level.lanternWarmth; atmos.rain = level.rainIntensity; atmos.wind = level.windStrength; atmos.aurora = level.auroraIntensity; atmos.mist = level.mistIntensity;
    atmos.sunbeam += ((w.kind === "golden_sunbreak" ? 1 : w.kind === "sunlit_breeze" ? 0.08 : 0) - atmos.sunbeam) * k;
    drift += f.dt * f.motion * level.windStrength;
    cloudMat.color.copy(tint.fogColor).lerp(color.set(0xffffff), 0.62); cloudMat.emissive.copy(tint.skyHorizon);
    cloudRings.forEach((ring) => { ring.g.rotation.y = drift * ring.w; });
    pierMist.children.forEach((s, i) => { s.position.y += Math.sin(t * 0.5 + i) * 0.0015; });
    for (const group of [pierMist, meadowMist, seaMist]) for (const s of group.children as THREE.Sprite[]) { s.material.color.copy(tint.fogColor).lerp(color.set(0xffffff), 0.5); s.material.opacity = group === pierMist ? 0.3 + atmos.mist * 0.3 : group === seaMist ? 0.2 + atmos.mist * 0.3 : atmos.mist * 0.42; }
    meadowMist.rotation.y = drift * 0.02; meadowMist.visible = atmos.mist > 0.2; seaMist.rotation.y = -drift * 0.006;

    // Biome: snap on the first frame, then ease so a voyage visibly repaints the island on the way in.
    const bk = biomeSnap ? 1 : 1 - Math.exp(-1.5 * f.dt);
    biomeSnap = false;
    biome.meadow.lerp(biomeGoal.meadow, bk); biome.cliff.lerp(biomeGoal.cliff, bk); biome.water.lerp(biomeGoal.water, bk);
    meadowMat.color.copy(biome.meadow); grassMat.color.copy(biome.meadow); cliffMat.color.copy(biome.cliff);
    tuftMat.color.setScalar(1).lerp(biome.meadow, 0.7); foliage.color.setScalar(1).lerp(biome.meadow, 0.35);
    brookMat.uniforms.uDeep.value.copy(brookDeep).lerp(biome.water, 0.55); brookMat.uniforms.uLight.value.copy(brookLight).lerp(biome.water, 0.25);
    oceanMat.uniforms.uTint.value.copy(biome.water).lerp(tint.skyMid, 0.22); oceanMat.uniforms.uDeep.value.copy(biome.water).multiplyScalar(0.5).lerp(tint.skyTop, 0.3);
    oceanMat.uniforms.uFoam.value.copy(tint.fogColor).lerp(color.set(0xffffff), 0.55);
    haze.copy(tint.fogColor).lerp(tint.skyMid, 0.35);
    isles.forEach((isle, i) => {
      const a = isle.a + drift * isle.w;
      isle.g.position.set(Math.cos(a) * isle.r, isle.y + Math.sin(t * 0.22 + i * 2.1) * 0.9, Math.sin(a) * isle.r); isle.g.rotation.y = -a - Math.PI / 2;
      isle.rock.color.copy(isle.cliff).multiplyScalar(0.62).lerp(haze, 0.46); isle.green.color.copy(isle.meadow).multiplyScalar(0.68).lerp(haze, 0.42);
      isle.spark.material.opacity = i === 0 ? 0.4 + 0.1 * Math.sin(t * 2.3) : (0.45 + 0.3 * Math.sin(t * 1.7 + i)) * (0.5 + 0.5 * Math.max(atmos.warmth, atmos.aurora));
    });

    const flicker = 0.9 + Math.sin(t * 7.3) * 0.05 + Math.sin(t * 12.1) * 0.05, glow = 0.5 + atmos.warmth * 0.85;
    waterClock.value = t; waterRain.value = atmos.rain; grassTime.value = t; grassWind.value = 0.5 + atmos.wind * 0.6;
    canopy.rotation.z = Math.sin(t * 0.5) * 0.008 * (0.5 + atmos.wind); canopy.rotation.x = Math.cos(t * 0.37) * 0.007 * (0.5 + atmos.wind);
    garland.rotation.z = Math.sin(t * 0.9) * 0.01;
    lanternGlass.color.copy(warmGlass).multiplyScalar(glow * flicker); pane.color.setScalar(0.62 + atmos.warmth * 0.6);
    hearthLight.intensity = (lanternsOn ? 9 : 4) * flicker * (0.5 + atmos.warmth * 1.6);
    doorGlow.material.opacity = (0.25 + atmos.warmth * 0.55) * flicker; bulbGlow.opacity = (0.16 + atmos.warmth * 0.62) * flicker; blossomGlow.opacity = 0.3 + 0.16 * Math.sin(t * 1.3) + atmos.warmth * 0.25;
    puffs.forEach((s, i) => { const u = (t * 0.16 + i / 6) % 1; s.position.set(u * u * 1.3 * atmos.wind, 1 + u * 2.7, Math.sin(u * 5 + i) * 0.16); s.scale.setScalar(0.35 + u * 1.25); s.material.opacity = Math.sin(Math.PI * u) ** 0.7 * 0.5; });
    flyMat.uniforms.uTime.value = t; flyMat.uniforms.uPx.value = f.px; flyMat.uniforms.uDensity.value = 0.25 + level.fireflyDensity * 0.75;
    flyMat.uniforms.uGlow.value = (0.3 + level.fireflyDensity * 1.25) * (0.75 + f.aura * 0.6) * (0.4 + 0.6 * f.motion);
    starMat.uniforms.uTime.value = t; starMat.uniforms.uGlow.value = Math.min(1, atmos.aurora * 1.6); starMat.uniforms.uPx.value = f.px / 900; stars.visible = atmos.aurora > 0.02;
    rainMat.uniforms.uTime.value = t; rainMat.uniforms.uAlpha.value = atmos.rain * 0.75; rainMat.uniforms.uWind.value = atmos.wind; rainMat.uniforms.uFocus.value.copy(f.focus); rain.visible = atmos.rain > 0.02;
    for (const mat of auroraMats) { mat.uniforms.uTime.value = t; mat.uniforms.uAlpha.value = atmos.aurora * 0.85; }
    beamMat.opacity = atmos.sunbeam * (0.2 + 0.04 * Math.sin(t * 0.7));
    lanterns.children.forEach((h, i) => { h.rotation.z = Math.sin(t * 1.1 + i * 1.7) * 0.07; h.rotation.x = Math.cos(t * 0.9 + i) * 0.05; });
    wings.forEach((s, i) => {
      const a = i * 0.785 + t * (0.16 + rnd(i) * 0.14) * (i % 2 ? 1 : -1), r = 3.4 + rnd(i + 1) * 6.4;
      s.position.set(Math.cos(a) * r + Math.sin(t * 0.7 + i) * 0.6, 1.3 + rnd(i + 2) * 1.5 + Math.sin(t * 1.9 + i * 2) * 0.3, Math.sin(a) * r + Math.cos(t * 0.6 + i) * 0.6);
      s.scale.set(0.38 * (0.3 + 0.7 * Math.abs(Math.sin(t * 9 + i * 1.3))), 0.42, 1);
    });
    // Fade the canopy whenever the lens is inside it or it sits between the lens and the Wayfarer (it keeps casting its shade).
    const cam = f.camera.position;
    const within = 1 - smooth(Math.hypot(cam.x / 7.6, (cam.y - canopyHeart.y) / 3.9, cam.z / 7.6), 1, 1.2);
    const veil = Math.max(within, 1 - smooth(sightline.set(cam, f.focus).closestPointToPoint(canopyHeart, true, nearest).distanceTo(canopyHeart), 4.6, 6.6));
    foliage.opacity = 1 - veil * (1 - 0.2 * (1 - within)); // a soft green ghost from outside, fully clear from within
    if (veilDepth.visible !== veil > 0.01) { veilDepth.visible = foliage.transparent = veil > 0.01; foliage.needsUpdate = true; }
  });

  return {
    atmos,
    update: (f) => { for (const tick of ticks) tick(f); },
    setUpgrades: (unlocked) => { lanternsOn = lanterns.visible = unlocked.includes("lanterns"); butterflies.visible = unlocked.includes("butterflies"); },
    setIsland,
  };
}
