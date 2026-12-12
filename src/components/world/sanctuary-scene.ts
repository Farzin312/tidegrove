/**
 * Tidegrove Sanctuary — storybook environment: painterly weather sky (drifting cloud-banks, crescent moon), sculpted rolling island with
 * drifting cloud shadows, the Great Tree and its Root Cottage, cobble paths, brook and moss-stone footbridge, gust-rippled meadow,
 * weather effects, living ocean, horizon sky-islands and far mountain ranges (sanctuary-landscape.ts), and Sky-Skiff.
 */
import * as THREE from "three";
import {
  FIREFLY_VERTEX,
  SPARK_FRAGMENT,
  STAR_VERTEX,
  RAIN_VERTEX,
  AURORA_VERTEX,
  AURORA_FRAGMENT,
} from "./sanctuary-weather-shaders";
import { daisySprayGeo } from "./sanctuary-geom";
import { LEAF_CLUSTER } from "./sanctuary-leaf-cluster";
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
  ball,
  beamTexture,
  brookDistance,
  glowMat,
  glowSprite,
  limb,
  loadArt,
  mesh,
  pivot,
  rimAt,
  rnd,
  scatter,
  soften,
  swagPoint,
  terrainY,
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
import { createGreatTree } from "./great-tree";
import { leafFall, butterflyFlight } from "./island-wildlife";
import { createTreeCanopy } from "./great-tree-canopy";
import { createRememberingTree } from "./remembering-tree";
import { createRootCottage } from "./root-cottage";
import { createLandscape } from "./sanctuary-landscape";
import { createHorizonIsles } from "./sanctuary-landscape-isles";
import { createSea } from "./sanctuary-landscape-sea";
import { createPaintedSky } from "./sanctuary-sky";

export * from "./sanctuary-kit";
export { SKIFF_MOORING, createSkyVessels, type VoyageFrame } from "./sanctuary-voyage";

const TAU = Math.PI * 2, smooth = THREE.MathUtils.smoothstep, { clamp } = THREE.MathUtils;
type Tick = (f: EnvFrame) => void;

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

const CLOUD_SHADE = "float cloudShade(vec2 p, float t) { vec2 q = p * 0.075 + vec2(t * 0.02, t * 0.012); return smoothstep(0.42, 0.88, 0.5 + 0.5 * sin(q.x * 3.1 + sin(q.y * 2.3) * 1.7) * sin(q.y * 2.7 - sin(q.x * 1.9) * 1.4)); }";
const TINTS = ["fogColor", "sunColor", "ambientColor"] as const;
const LEVELS = ["fogNear", "fogFar", "sunIntensity", "ambientIntensity", "rainIntensity", "fireflyDensity", "auroraIntensity", "mistIntensity", "windStrength", "lanternWarmth"] as const;
export function createSanctuaryEnvironment(scene: THREE.Scene, layout: SanctuaryLayout): SanctuaryEnvironment {
  const root = pivot(scene), ticks: Tick[] = [], look = WEATHER_CATALOG.sunlit_breeze, color = new THREE.Color();
  const atmos: Atmosphere = { warmth: look.lanternWarmth, rain: 0, wind: 1, aurora: 0, mist: look.mistIntensity, sunbeam: 0 };
  const white = toon("#FFFFFF"), stone = toon("#CDBFA8"), darkWood = toon("#5B3D29"), timber = toon("#7C5437"), plaster = toon("#F7E8CB"), leafy = toon("#5DAE58"), brass = toon("#E9B44C", { emissive: "#7A4E00", emissiveIntensity: 0.45 });
  const bark = toon("#FFFFFF", { map: loadArt("/art/tex-storybook-bark.webp", undefined, true), vertexColors: true }), cobbleArt = loadArt("/art/tex-cobble-stone.webp", undefined, true);
  const lanternGlass = new THREE.MeshBasicMaterial({ color: "#FFD27A", fog: false });

  // ── Living sky, sun and bounce light: every tint and level eases toward the current weather ──
  const sunDir = new THREE.Vector3(-9, 22, 8).normalize(), fog = new THREE.Fog(look.fogColor, look.fogNear, look.fogFar);
  const tint = Object.fromEntries(TINTS.map((k) => [k, new THREE.Color(look[k])])) as Record<(typeof TINTS)[number], THREE.Color>;
  const goal = Object.fromEntries(TINTS.map((k) => [k, new THREE.Color(look[k])])) as typeof tint;
  const level = Object.fromEntries(LEVELS.map((k) => [k, look[k]])) as Record<(typeof LEVELS)[number], number>;
  scene.fog = fog;
  const sky = createPaintedSky(root, OCEAN_Y, layout.lowPower);
  const sun = new THREE.DirectionalLight("#FFE8B8", 2.3), hemi = new THREE.HemisphereLight("#F6F0DF", "#C9D6A0", 1.5), bounce = new THREE.Color("#B9CF86"), coolShade = new THREE.Color("#5C6A9C");
  sun.position.copy(sunDir).multiplyScalar(44);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(layout.lowPower ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 8, far: 84 });
  sun.shadow.camera.updateProjectionMatrix();
  root.add(sun, sun.target, hemi);

  // ── Rolling meadow: 64-ring radial disc (128 spokes keep the rim silhouette round), painterly grass texture under emerald / clover / moss vertex tints ──
  const RINGS = 64, SEGS = 128, tp: number[] = [], tuv: number[] = [], tc: number[] = [], ti: number[] = [];
  for (let i = 0; i <= RINGS; i += 1) for (let j = 0; j < SEGS; j += 1) {
    const a = (j / SEGS) * TAU, r = rimAt(a) * (i / RINGS) ** 0.9, x = Math.cos(a) * r, z = Math.sin(a) * r, sunny = 0.5 + 0.5 * Math.sin(x * 0.6 + Math.sin(z * 0.45) * 1.7) * Math.cos(z * 0.52 - 0.4);
    const clover = (0.5 + 0.5 * Math.sin(x * 0.23 + 1.3 + Math.sin(z * 0.31) * 1.4) * Math.sin(z * 0.29 - 0.7)) ** 2, heath = smooth(terrainY(x, z), 0.35, 1.1);
    tp.push(x, terrainY(x, z), z); tuv.push(x / 5.4, z / 5.4);
    // Painterly meadow: deeper emerald base, golden sun-drifts, cool clover hollows, damp brook banks, a sun-warmed heath on the hillocks and a blue-green rim.
    color.setRGB(0.76, 0.93, 0.72).lerp(bounce.setRGB(1.1, 1.02, 0.66), sunny * 0.8).lerp(bounce.setRGB(0.52, 0.8, 0.7), clover * 0.5).lerp(bounce.setRGB(1.06, 0.92, 0.66), heath * 0.45)
      .lerp(bounce.setRGB(0.6, 0.84, 0.72), 1 - smooth(brookDistance(x, z), 0.3, 1.5)).lerp(bounce.setRGB(0.5, 0.74, 0.62), smooth(i / RINGS, 0.88, 1));
    tc.push(color.r, color.g, color.b);
    if (i < RINGS) { const q = i * SEGS + j, q1 = i * SEGS + ((j + 1) % SEGS); ti.push(q, q1, q + SEGS, q1, q1 + SEGS, q + SEGS); }
  }
  bounce.set("#B9CF86");
  const meadowGeo = new THREE.BufferGeometry();
  meadowGeo.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3)); meadowGeo.setAttribute("uv", new THREE.Float32BufferAttribute(tuv, 2)); meadowGeo.setAttribute("color", new THREE.Float32BufferAttribute(tc, 3));
  meadowGeo.setIndex(ti); meadowGeo.computeVertexNormals();
  const meadowMat = toon("#FFFFFF", { map: loadArt("/art/tex-meadow-grass.webp", undefined, true), vertexColors: true });
  // Cloud shadows drift across the meadow and the grass together (same field in both shaders), strongest on bright days.
  const cloudShadow = { value: 0 }, grassTime = { value: 0 };
  meadowMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassTime; shader.uniforms.uShade = cloudShadow;
    shader.vertexShader = `varying vec2 vMeadowXZ;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vMeadowXZ = position.xz;");
    shader.fragmentShader = `uniform float uTime; uniform float uShade; varying vec2 vMeadowXZ;\n${CLOUD_SHADE}\n${shader.fragmentShader}`
      .replace("#include <color_fragment>", "#include <color_fragment>\n  diffuseColor.rgb *= 1.0 - uShade * cloudShade(vMeadowXZ, uTime);");
  };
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
  const isles = createHorizonIsles(root, sky.shared);
  const landscape = createLandscape(root, sky, layout.lowPower), sea = createSea(root, sky);
  // ── Biome palette: meadow, cliff and water ease toward the visited island's tints (Hearth Isle is the untinted home look) ──
  const homeTone = { meadow: new THREE.Color(HOME.meadowTint), cliff: new THREE.Color(HOME.cliffTint) };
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

  // ── The Great Tree and the Root Cottage folded into its roots (great-tree.ts, great-tree-canopy.ts, root-cottage.ts) ──
  const greatTree = createGreatTree(root, bark), canopy = createTreeCanopy(greatTree.root, greatTree.high, darkWood, lanternGlass, layout.lowPower), foliage = canopy.foliage;
  const cottage = createRootCottage(root, { stone, timber, darkWood, leafy, brass, glass: lanternGlass });
  const memories = createRememberingTree(greatTree, canopy, bark, brass); // lessons, reviews and routes grow on the low boughs, the trunk vine, the eave and then the crown
  const tuftMat = toon("#FFFFFF", { vertexColors: true, side: THREE.DoubleSide });

  // ── Cobble lanes, the turquoise brook, and the curved moss-stone footbridge ──
  const cobble = toon("#FFFFFF", { map: cobbleArt, vertexColors: true, transparent: true, depthWrite: false }), laneDots: Array<{ x: number; z: number; w: number }> = [];
  for (const lane of LANES) {
    const curve = new THREE.CatmullRomCurve3(lane.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), lane.closed), pts = curve.getSpacedPoints(Math.ceil(curve.getLength() * 2.4));
    const strip = mesh(root, ribbon(pts, lane.width, 0.035, 2.3), cobble, [0, 0, 0], false);
    strip.receiveShadow = true; strip.renderOrder = 1;
    for (const p of pts) laneDots.push({ x: p.x, z: p.z, w: lane.width });
  }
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
  const grassWind = { value: 1 }, grassMat = new THREE.MeshLambertMaterial({ color: "#FFFFFF", vertexColors: true });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassTime; shader.uniforms.uWind = grassWind; shader.uniforms.uShade = cloudShadow;
    // Sway, plus broad gust waves rolling across the meadow that bow the blades and catch the light on their golden tips.
    shader.vertexShader = `uniform float uTime; uniform float uWind; uniform float uShade;\n${CLOUD_SHADE}\n${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 gp = instanceMatrix[3].xz;
        float sway = sin(uTime * 1.7 + gp.x * 0.9 + gp.y * 0.6) + 0.5 * sin(uTime * 2.9 + gp.y * 1.7);
        float gust = smoothstep(0.55, 1.0, 0.5 + 0.5 * sin(dot(gp, vec2(0.34, 0.2)) - uTime * 1.2) + 0.12 * sin(gp.y * 0.7 + uTime * 0.5));
        float bend = uWind * uv.y * uv.y;
        transformed.x += (sway * 0.085 + gust * 0.17) * bend; transformed.z += gust * 0.08 * bend;
        #ifdef USE_COLOR
          vColor.rgb = mix(vColor.rgb, vColor.rgb * vec3(1.2, 1.1, 0.74), uv.y * uv.y * 0.55) * (1.0 + gust * 0.3 * uv.y) * (1.0 - uShade * cloudShade(gp, uTime));
        #endif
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
  const daisies = toon("#FFFFFF", { vertexColors: true, side: THREE.DoubleSide });
  scatter(root, daisySprayGeo(), daisies, layout.lowPower ? 56 : 104, (i, o, c) => {
    if (!meadowSpot(i + 5000, o, ISLAND_RADIUS - 1.2)) return;
    o.rotation.y = rnd(i + 9) * TAU;
    o.scale.setScalar(0.64 + 0.35 * rnd(i));
    c.set(i % 4 === 0 ? "#FFC8B2" : "#FFF9EB");
  });
  const toadAt = (i: number, o: THREE.Object3D) => { const a = 0.4 + i * 1.9, r = i < 6 ? 2.7 + rnd(i) * 1.2 : 9.6 + rnd(i) * 2; o.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); o.position.y = terrainY(o.position.x, o.position.z); return 0.6 + rnd(i + 1) * 0.7; };
  scatter(root, BALL, plaster, 11, (i, o) => { const s = toadAt(i, o); o.position.y += 0.1 * s; o.scale.set(0.06 * s, 0.14 * s, 0.06 * s); }, true);
  scatter(root, BALL, toon("#E2604B"), 11, (i, o) => { const s = toadAt(i, o); o.position.y += 0.24 * s; o.scale.set(0.17 * s, 0.09 * s, 0.17 * s); }, true);
  scatter(root, LEAF_CLUSTER, tuftMat, 44, (i, o, c) => { // rim shrubs: a big puff with a smaller one nestled beside it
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
  const stars = Object.assign(new THREE.Points(seeded(420, (i) => { const a = rnd(i + 0.5) * TAU, e = 0.1 + rnd(i + 0.9) * 1.35; return [Math.cos(a) * Math.cos(e) * 290, Math.sin(e) * 290, Math.sin(a) * Math.cos(e) * 290]; }), starMat), { frustumCulled: false, renderOrder: -4 });
  const rainMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: RAIN_VERTEX, fragmentShader: "uniform float uAlpha; varying float vAlpha; void main() { gl_FragColor = vec4(0.86, 0.93, 0.98, vAlpha * uAlpha); }", uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uWind: { value: 1 }, uFocus: { value: new THREE.Vector3() } } });
  const rain = Object.assign(new THREE.LineSegments(seeded(280, (i) => { const s = Math.floor(i / 2); return [(rnd(s) - 0.5) * 20, 0, (rnd(s + 0.5) - 0.5) * 20]; }, { aEnd: (i) => i % 2 }), rainMat), { frustumCulled: false });
  const auroraMats = [0, 1].map((k) => {
    const mat = new THREE.ShaderMaterial({ ...additive, fog: false, side: THREE.DoubleSide, vertexShader: AURORA_VERTEX, fragmentShader: AURORA_FRAGMENT, uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uTeal: { value: new THREE.Color(k ? "#7FE8D0" : "#58E6C4") }, uViolet: { value: new THREE.Color(k ? "#B48CF2" : "#8F7BEA") } } });
    const veil = mesh(root, new THREE.CylinderGeometry(280 + k * 10, 280 + k * 10, 120 + k * 40, 96, 1, true, 2.2 + k * 1.7, 2.1), mat, [0, 92 + k * 26, 0], false);
    veil.frustumCulled = false; veil.renderOrder = -3; // the curtains hang behind the ranges and the cumulus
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
    const len = 1.2 + rnd(i + 3) * 0.9, hang = pivot(lanterns, greatTree.high[[3, 4, 7, 8, 11, 3, 4][i]].curve.getPointAt(i < 5 ? 0.66 : 0.42).toArray());
    mesh(hang, cord, darkWood, [0, 0, 0], false).scale.y = len;
    ball(hang, lanternGlass, [0, -len - 0.2, 0], [0.19, 0.25, 0.19], false);
    for (const y of [-len + 0.03, -len - 0.43]) ball(hang, darkWood, [0, y, 0], [0.1, 0.035, 0.1]);
    glowSprite(hang, "#FFB84D", 1.6, [0, -len - 0.2, 0], 0.75);
  }
  const flying = butterflyFlight(butterflies), falling = leafFall(greatTree.root, canopy, layout.lowPower);
  const stillness = window.matchMedia("(prefers-reduced-motion: reduce)");
  let lanternsOn = false, seen: WeatherLook | null = null, drift = 0;
  const warmGlass = new THREE.Color("#FFD27A");

  ticks.push((f) => {
    // Weather: snap on the first frame, then ease every tint and level so changes feel dreamy.
    const k = seen ? 1 - Math.exp(-2.5 * f.dt) : 1, w = f.weather, t = f.time;
    if (w !== seen) { for (const key of TINTS) goal[key].set(w[key]); seen = w; }
    for (const key of TINTS) tint[key].lerp(goal[key], k);
    for (const key of LEVELS) level[key] += (w[key] - level[key]) * k;
    sky.update(w.kind, k, t, level.mistIntensity);
    // Haze begins behind the island however far the lens pulls back, so the garden stays crisp and only the distance dissolves.
    const beyond = Math.max(0, f.camera.position.length() - 10);
    fog.color.copy(tint.fogColor).lerp(sky.tone.air, 0.7); fog.near = level.fogNear + beyond; fog.far = level.fogFar + beyond;
    // Cinematic grade over the governed levels: a little less flat fill and a cool violet shade side, so light reads warm against cool and colour stops washing out under the tone curve.
    sun.color.copy(tint.sunColor); sun.intensity = level.sunIntensity * 1.6;
    hemi.color.copy(tint.ambientColor).lerp(sky.tone.band, 0.2); hemi.groundColor.copy(tint.ambientColor).lerp(bounce, 0.35).lerp(coolShade, 0.3); hemi.intensity = level.ambientIntensity * 1.55;
    atmos.warmth = level.lanternWarmth; atmos.rain = level.rainIntensity; atmos.wind = level.windStrength; atmos.aurora = level.auroraIntensity; atmos.mist = level.mistIntensity;
    atmos.sunbeam += ((w.kind === "golden_sunbreak" ? 1 : w.kind === "sunlit_breeze" ? 0.08 : 0) - atmos.sunbeam) * k;
    drift += f.dt * f.motion * level.windStrength;
    const day = clamp((level.sunIntensity - 0.7) / 0.75, 0, 1) * (1 - atmos.aurora * 0.7);
    cloudShadow.value = 0.2 * day * (1 - atmos.mist) * (1 - atmos.rain * 0.5);
    landscape.update({ time: t, px: f.px, day, warmth: atmos.warmth, aurora: atmos.aurora, mist: atmos.mist, rain: atmos.rain, wind: atmos.wind, storyLights: f.storyLights, beacon: f.beacon });

    // Biome: snap on the first frame, then ease so a voyage visibly repaints the island on the way in.
    const bk = biomeSnap ? 1 : 1 - Math.exp(-1.5 * f.dt);
    biomeSnap = false;
    biome.meadow.lerp(biomeGoal.meadow, bk); biome.cliff.lerp(biomeGoal.cliff, bk); biome.water.lerp(biomeGoal.water, bk);
    meadowMat.color.copy(biome.meadow); grassMat.color.copy(biome.meadow); cliffMat.color.copy(biome.cliff);
    tuftMat.color.setScalar(1).lerp(biome.meadow, 0.7); foliage.color.setScalar(1).lerp(biome.meadow, 0.35);
    brookMat.uniforms.uDeep.value.copy(brookDeep).lerp(biome.water, 0.55); brookMat.uniforms.uLight.value.copy(brookLight).lerp(biome.water, 0.25);
    sea({ day, rain: atmos.rain, warmth: atmos.warmth, biomeWater: biome.water, meadow: biome.meadow, skiffLights: f.skiffLights, signals: landscape.signals });
    isles.forEach((isle, i) => {
      const a = isle.a + drift * isle.w;
      isle.g.position.set(Math.cos(a) * isle.r, isle.y + Math.sin(t * 0.22 + i * 2.1) * 0.9, Math.sin(a) * isle.r); isle.g.rotation.y = -a - Math.PI / 2;
      isle.rock.copy(isle.cliff).multiplyScalar(0.5 + 0.34 * day); isle.green.copy(isle.meadow).multiplyScalar(0.42 + 0.3 * day);
      isle.spark.material.opacity = i === 0 ? 0.4 + 0.1 * Math.sin(t * 2.3) : (0.45 + 0.3 * Math.sin(t * 1.7 + i)) * (0.5 + 0.5 * Math.max(atmos.warmth, atmos.aurora));
    });

    const flicker = 0.9 + Math.sin(t * 7.3) * 0.05 + Math.sin(t * 12.1) * 0.05, glow = 0.5 + atmos.warmth * 0.85;
    waterClock.value = t; waterRain.value = atmos.rain; grassTime.value = t; grassWind.value = 0.5 + atmos.wind * 0.6;
    const grown = f.beacon?.tree, remembered = grown ? grown.leaves + grown.blooms + grown.fruit * 4 : 0;
    const calm = stillness.matches ? 0 : f.motion; // the system's reduced-motion setting rests the sap, leaves and motes
    greatTree.update({ time: t, motion: calm, warmth: atmos.warmth, remembered });
    canopy.update({ time: t, motion: calm, warmth: atmos.warmth, wind: atmos.wind, flicker, px: f.px, focus: f.focus, remembered });
    cottage.update({ time: t, warmth: atmos.warmth, wind: atmos.wind, flicker, lanterns: lanternsOn });
    memories.update({ dt: f.dt, time: t, motion: f.motion, warmth: atmos.warmth, wind: atmos.wind, tree: f.beacon?.tree, crown: f.beacon?.crown });
    lanternGlass.color.copy(warmGlass).multiplyScalar(glow * flicker);
    flyMat.uniforms.uTime.value = t; flyMat.uniforms.uPx.value = f.px; flyMat.uniforms.uDensity.value = 0.25 + level.fireflyDensity * 0.75;
    flyMat.uniforms.uGlow.value = (0.3 + level.fireflyDensity * 1.25) * (0.75 + f.aura * 0.6) * (0.4 + 0.6 * f.motion);
    starMat.uniforms.uTime.value = t; starMat.uniforms.uGlow.value = Math.min(1, atmos.aurora * 1.6); starMat.uniforms.uPx.value = f.px / 700; stars.visible = atmos.aurora > 0.02;
    rainMat.uniforms.uTime.value = t; rainMat.uniforms.uAlpha.value = atmos.rain * 0.75; rainMat.uniforms.uWind.value = atmos.wind; rainMat.uniforms.uFocus.value.copy(f.focus); rain.visible = atmos.rain > 0.02;
    for (const mat of auroraMats) { mat.uniforms.uTime.value = t; mat.uniforms.uAlpha.value = atmos.aurora * 0.85; }
    beamMat.opacity = atmos.sunbeam * (0.2 + 0.04 * Math.sin(t * 0.7));
    lanterns.children.forEach((h, i) => { h.rotation.z = Math.sin(t * 1.1 + i * 1.7) * 0.07; h.rotation.x = Math.cos(t * 0.9 + i) * 0.05; });
    falling(t, calm, atmos.wind, biome.meadow, f.camera.position);
    flying(t, calm, f.camera.position);
  });

  return {
    atmos,
    update: (f) => { for (const tick of ticks) tick(f); },
    setUpgrades: (unlocked) => { lanternsOn = lanterns.visible = unlocked.includes("lanterns"); butterflies.visible = unlocked.includes("butterflies"); },
    setIsland,
  };
}
