/**
 * Tidegrove Sanctuary — terrain heightfield, soft-toon Three.js toolkit, procedural textures,
 * water shader clock, and resource disposal shared across the 3D island modules.
 */
import * as THREE from "three";
import { BRIDGE, PIER, rimAt, rnd, type Vec3Tuple } from "./world-types";

export { BRIDGE, COTTAGE, ISLAND_RADIUS, LANES, OAK_RADIUS, PIER, WALK_RADIUS, rimAt, rnd } from "./world-types";
export type { Atmosphere, BiomePalette, EnvFrame, SanctuaryEnvironment, SanctuaryLayout, Vec3Tuple, WeatherLook } from "./world-types";

const TAU = Math.PI * 2;
const smooth = THREE.MathUtils.smoothstep;

/** Height of the living ocean under the floating island. */
export const OCEAN_Y = -3.8;

// ───────────────────────── Terrain: organic rim, rolling hills, brook bed ─────────────────────────
/** The brook: spills from the Sunlit Spring, winds round the south-west meadow, slips under the footbridge and off the rim. */
export const BROOK: THREE.Vector3[] = new THREE.CatmullRomCurve3(
  ([[-9.75, -4.35], [-9.7, -2.4], [-8.75, -0.5], [-8.6, 1.5], [-8, 3.5], [-6.7, 5.5], [-4.5, 7.3], [-2.1, 8.55], [0, 9], [2.2, 9.5], [4.2, 10.9], [5.25, 12.5], [5.8, 13.9]] as Array<[number, number]>).map(([x, z]) => new THREE.Vector3(x, 0, z)),
).getSpacedPoints(110);

export function brookDistance(x: number, z: number): number {
  if (x * x + z * z < 62) return 9;
  let best = 81;
  for (const p of BROOK) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/** Meadow height: root mound, western spring terrace, eastern observatory hillock, gentle outer rolls, brook bed, rounded rim. */
export function terrainY(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const brook = brookDistance(x, z);
  let y = smooth(r, 7.9, 10.4) * (0.16 * Math.sin(x * 0.42 + 1.1) * Math.cos(z * 0.37 - 0.4) + 0.08 * Math.sin(x * 0.9 - z * 0.7));
  y += 0.3 * (1 - smooth(r, 1, 3.7)) + 0.62 * (1 - smooth(Math.hypot(x + 9.6, z + 5.9), 2.6, 4.7)) + 1.2 * (1 - smooth(Math.hypot(x - 10.2, z + 4.8), 2, 4.5));
  if (brook < 0.85) y -= 0.2 * (1 - smooth(brook, 0.2, 0.85));
  y -= 0.24 * (1 - smooth(Math.hypot(x + 9.63, z + 5.86), 0.9, 1.55));
  return y - 1.25 * smooth(r / rimAt(Math.atan2(z, x)), 0.925, 1) ** 1.5;
}

/** Walkable surface height: the meadow, plus the footbridge arch and the pier deck. */
export function groundY(x: number, z: number): number {
  const y = terrainY(x, z);
  const dz = (z - BRIDGE.z) / BRIDGE.half;
  if (Math.abs(x) < PIER.half + 0.12 && z > PIER.z0 - 0.4 && z < PIER.z1 + 0.2) return Math.max(y, PIER.y);
  return Math.abs(x) < BRIDGE.width + 0.12 && Math.abs(dz) < 1 ? Math.max(y, BRIDGE.rise * (1 - dz * dz)) : y;
}

// ───────────────────────── Soft-toon toolkit ─────────────────────────
export const textureCache = new Map<string, THREE.Texture>();
const textureLoader = new THREE.TextureLoader();

/** Cached storybook art; `tiled` makes it a seamless repeating surface. `onLoad` only fires for the load that created the entry. */
export function loadArt(path: string, onLoad?: (tex: THREE.Texture) => void, tiled = false): THREE.Texture {
  const hit = textureCache.get(path);
  if (hit) return hit;
  const tex = textureLoader.load(path, (t) => { if (textureCache.get(path) === t) onLoad?.(t); });
  tex.colorSpace = THREE.SRGBColorSpace;
  if (tiled) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4; }
  return textureCache.set(path, tex), tex;
}

export function canvasTexture(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.Texture {
  const hit = textureCache.get(key);
  if (hit) return hit;
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const ctx = canvas.getContext("2d");
  if (ctx) { ctx.strokeStyle = "#fff"; ctx.shadowColor = "#fff"; ctx.lineCap = "round"; draw(ctx); }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return textureCache.set(key, tex), tex;
}

/** Four feathered light steps (deep shade -> shade -> light -> sunlit): forms stay round and painterly, never faceted. */
function toonRamp(): THREE.Texture {
  const tex = canvasTexture("fx:ramp", 256, 1, (c) => {
    const g = c.createLinearGradient(0, 0, 256, 0);
    const tone = (v: number) => `rgb(${v},${v},${v})`;
    ([[0, 84], [0.33, 84], [0.38, 138], [0.5, 138], [0.55, 208], [0.7, 208], [0.76, 255], [1, 255]] as Array<[number, number]>).forEach(([at, v]) => g.addColorStop(at, tone(v)));
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 1);
  });
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

export const toon = (color: THREE.ColorRepresentation, o: THREE.MeshToonMaterialParameters = {}) => new THREE.MeshToonMaterial({ color, gradientMap: toonRamp(), ...o });

/** Additive, fog-free glow material for runes, auras and spell light. */
export const glowMat = (color: string, opacity = 1, map: THREE.Texture | null = null) =>
  new THREE.MeshBasicMaterial({ color, map, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });

export function mesh(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, pos: Vec3Tuple = [0, 0, 0], cast = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.castShadow = m.receiveShadow = cast;
  return parent.add(m), m;
}

/** Positioned pivot group, already parented. */
export function pivot(parent: THREE.Object3D, pos: Vec3Tuple = [0, 0, 0]): THREE.Group {
  const g = new THREE.Group();
  g.position.set(pos[0], pos[1], pos[2]);
  return parent.add(g), g;
}

const shared = <G extends THREE.BufferGeometry>(geo: G): G => { geo.userData.shared = true; return geo; };
/** Shared smooth unit sphere: scale it into stones, buds, cheeks, lantern glass... */
export const BALL = shared(new THREE.SphereGeometry(1, 24, 16));

export function ball(parent: THREE.Object3D, mat: THREE.Material, pos: Vec3Tuple, scale: number | Vec3Tuple, cast = true): THREE.Mesh {
  const m = mesh(parent, BALL, mat, pos, cast);
  if (typeof scale === "number") m.scale.setScalar(scale);
  else m.scale.set(scale[0], scale[1], scale[2]);
  return m;
}

/** One draw call for many props: `place` positions each instance (scale 0 hides it) and may tint it. */
export function scatter(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, count: number, place: (i: number, o: THREE.Object3D, c: THREE.Color) => void, cast = false): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(geo, mat, count);
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    o.position.set(0, 0, 0);
    o.rotation.set(0, 0, 0);
    o.scale.set(1, 1, 1);
    c.set(0xffffff);
    place(i, o, c);
    o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, c);
  }
  im.castShadow = cast;
  im.receiveShadow = true;
  return parent.add(im), im;
}

/** Soft billboard: additive glow by default (lantern halos, orbs), or a fogged normal-blend puff (smoke, mist). */
export function glowSprite(parent: THREE.Object3D, color: string, size: number, pos: Vec3Tuple = [0, 0, 0], opacity = 0.7, additive = true): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDotTexture(), color, opacity, transparent: true, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, fog: !additive }));
  s.position.set(pos[0], pos[1], pos[2]);
  s.scale.setScalar(size);
  return parent.add(s), s;
}

/** Recomputes normals and welds them across UV seams and poles, so sculpted spheres and lathes shade without a crease. */
export function soften<G extends THREE.BufferGeometry>(geo: G): G {
  geo.computeVertexNormals();
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const sums = new Map<string, [number, number, number]>();
  const keys: string[] = [];
  for (let i = 0; i < p.count; i += 1) {
    const key = `${Math.round(p.getX(i) * 400)},${Math.round(p.getY(i) * 400)},${Math.round(p.getZ(i) * 400)}`;
    const s = sums.get(key) ?? [0, 0, 0];
    s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i);
    sums.set(key, s);
    keys.push(key);
  }
  keys.forEach((key, i) => {
    const s = sums.get(key) ?? [0, 1, 0];
    const l = Math.hypot(s[0], s[1], s[2]) || 1;
    n.setXYZ(i, s[0] / l, s[1] / l, s[2] / l);
  });
  return geo;
}

/** Gentle organic swell — smooth sine noise along the radius (never hash jitter), for foliage, boulders and hedges. */
export function swell<G extends THREE.BufferGeometry>(geo: G, amount: number, freq = 2.2, seed = 0): G {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + amount * (Math.sin(x * freq + seed + Math.sin(y * freq * 1.3) * 1.2) * 0.5 + Math.sin(z * freq * 1.4 - seed * 2 + Math.sin(x * freq * 0.8)) * 0.3 + Math.sin(y * freq * 1.9 + seed * 3) * 0.2);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  return soften(geo);
}

/** Shared sculpted foliage puff for bushes, hedges, moss caps and little tree crowns. */
export const TUFT = shared(swell(new THREE.SphereGeometry(1, 22, 16), 0.13, 2.7));

/** Bakes a sunlit top-to-bottom gradient into a puff's vertex colours (use with `vertexColors: true`). */
export function sunlit<G extends THREE.BufferGeometry>(geo: G, deep: THREE.Color, mid: THREE.Color, sun: THREE.Color): G {
  const p = geo.attributes.position;
  const tones: number[] = [];
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i += 1) {
    const t = p.getY(i) * 0.5 + 0.5;
    c.copy(deep).lerp(mid, smooth(t, 0.05, 0.55)).lerp(sun, smooth(t, 0.5, 1) * 0.85);
    tones.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(tones, 3));
  return geo;
}
sunlit(TUFT, new THREE.Color(0.5, 0.66, 0.7), new THREE.Color(0.88, 0.95, 0.85), new THREE.Color(1.34, 1.22, 0.8));

/** Smooth tapered limb along a spline: `radius(u, angle)` sculpts trunks, roots, crooks, rails and vines. */
export function limb(points: Vec3Tuple[], radius: (u: number, a: number) => number, segs = 24, sides = 10, uvTile: [number, number] = [1, 1]): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const geo = new THREE.TubeGeometry(curve, segs, 1, sides, false);
  const p = geo.attributes.position;
  const t = geo.attributes.uv;
  const c = new THREE.Vector3();
  for (let i = 0; i <= segs; i += 1) {
    curve.getPointAt(i / segs, c);
    for (let j = 0; j <= sides; j += 1) {
      const k = i * (sides + 1) + j;
      const r = radius(i / segs, (j / sides) * TAU);
      p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r);
      t.setXY(k, (j / sides) * uvTile[0], (i / segs) * uvTile[1]);
    }
  }
  return geo;
}

/** Repeats a geometry's UVs so one seamless painterly texture can wrap anything at the right scale. */
export function tile<G extends THREE.BufferGeometry>(geo: G, u: number, v: number): G {
  const t = geo.attributes.uv;
  for (let i = 0; i < t.count; i += 1) t.setXY(i, t.getX(i) * u, t.getY(i) * v);
  return geo;
}

/** Hanging garland curve (chord 3.2): ivy swags under the rim and lantern strings beneath the canopy share it. */
export const swagPoint = (t: number, sag: number): Vec3Tuple => [(t - 0.5) * 3.2, -sag * (1 - (2 * t - 1) ** 2), 0];

export const softDotTexture = () => canvasTexture("fx:dot", 64, 64, (c) => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.3, "rgba(255,255,255,0.55)"); g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
});

/** Leaded-glass pane: a warm glow behind a dark diamond lattice. */
export const latticeTexture = () => canvasTexture("fx:lattice", 128, 128, (c) => {
  const g = c.createRadialGradient(64, 70, 6, 64, 64, 92);
  g.addColorStop(0, "#FFF3C4"); g.addColorStop(1, "#F0A94A");
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  c.strokeStyle = "#5A3A22"; c.shadowBlur = 0; c.lineWidth = 3.5; c.beginPath();
  for (let i = -128; i <= 256; i += 32) { c.moveTo(i, 0); c.lineTo(i + 128, 128); c.moveTo(i, 0); c.lineTo(i - 128, 128); }
  c.stroke();
});

/** Vertical falloff with soft streaks for volumetric sunbeams. */
export const beamTexture = () => canvasTexture("fx:beam", 64, 128, (c) => {
  const g = c.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.3, "rgba(255,255,255,0.8)"); g.addColorStop(0.78, "rgba(255,255,255,0.5)"); g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g; c.fillRect(0, 0, 64, 128);
  c.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 9; i += 1) { c.fillStyle = `rgba(0,0,0,${0.16 + rnd(i) * 0.3})`; c.fillRect(rnd(i + 9) * 64, 0, 2 + rnd(i + 3) * 5, 128); }
});

/** Frees every geometry, material and light shadow map under `root` (shared geometry and textures are freed separately). */
export function disposeTree(root: THREE.Object3D, spare?: ReadonlySet<THREE.Material>): void {
  root.traverse((o) => {
    const m = o as Partial<Pick<THREE.Mesh, "geometry" | "material">>;
    if (!(o instanceof THREE.Sprite) && m.geometry && !m.geometry.userData.shared) m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) if (!spare?.has(mat)) mat.dispose();
    if (o instanceof THREE.InstancedMesh || o instanceof THREE.Light) o.dispose();
  });
}

export const disposeSharedTextures = (): void => { textureCache.forEach((t) => t.dispose()); textureCache.clear(); BALL.dispose(); TUFT.dispose(); };

// ───────────────────────── Water shader ─────────────────────────
export const waterClock = { value: 0 };
export const waterRain = { value: 0 };

const WATER_VERTEX = `varying vec2 vUv;
#include <fog_pars_vertex>
void main() { vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`;

const WATER_FRAGMENT = `
uniform float uTime; uniform float uRain; uniform float uFlow; uniform float uPond; uniform float uFade; uniform vec3 uDeep; uniform vec3 uLight; varying vec2 vUv;
#include <fog_pars_fragment>
void main() {
  vec2 p = vec2(vUv.x, vUv.y - uTime * uFlow);
  float streak = (0.5 + 0.5 * sin(p.y * 13.0 + sin(p.x * 8.0 + uTime * 0.9) * 1.7)) * (0.5 + 0.5 * sin(p.x * 21.0 + p.y * 4.0 - uTime * 0.6));
  float d = length(vUv - 0.5) * 2.0, rings = uPond * (0.5 + 0.5 * sin(d * 24.0 - uTime * 2.4)) * (1.0 - d);
  for (int k = 0; k < 4; k++) {
    float fk = float(k), beat = uTime * 0.55 + fk * 0.27, ph = fract(beat), cell = floor(beat);
    vec2 c = 0.5 + 0.3 * vec2(sin(cell * 12.9 + fk * 4.1), cos(cell * 7.3 + fk * 2.7));
    rings += uPond * uRain * (1.0 - ph) * (1.0 - smoothstep(0.0, 0.022, abs(length(vUv - c) - ph * 0.26))) * 1.6;
  }
  vec3 col = mix(uDeep, uLight, clamp(streak * 0.5 + rings * 0.55, 0.0, 1.0)) + vec3(smoothstep(0.84, 1.0, streak + rings * 0.6)) * 0.3;
  float bank = smoothstep(0.0, 0.2, vUv.x) * (1.0 - smoothstep(0.8, 1.0, vUv.x));
  float alpha = mix(bank, 1.0 - smoothstep(0.82, 1.0, d), uPond) * mix(1.0, smoothstep(0.0, 0.35, vUv.y), uFade);
  gl_FragColor = vec4(col + (1.0 - bank) * 0.18 * (1.0 - uPond), alpha * 0.9);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export const waterMat = (deep: string, light: string, flow: number, pond = 0, fade = 0) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, vertexShader: WATER_VERTEX, fragmentShader: WATER_FRAGMENT,
  uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: waterClock, uRain: waterRain, uFlow: { value: flow }, uPond: { value: pond }, uFade: { value: fade }, uDeep: { value: new THREE.Color(deep) }, uLight: { value: new THREE.Color(light) } },
});
