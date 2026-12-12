/**
 * Tidegrove Sanctuary — the painted sky. One eased palette per weather drives the dome, the cumulus banks, the far ranges and the sea,
 * so every distant thing dissolves into the same air. Also owns the hand-brushed cloud atlas, the drifting banks and the low mist wisps.
 */
import * as THREE from "three";
import type { ActiveWeatherKind } from "@/contracts/weather";
import { mesh, rnd, textureCache } from "./sanctuary-kit";

const TAU = Math.PI * 2;
const { clamp } = THREE.MathUtils;

/** Where the low sun rises and sets: just left of the castle, so its glow opens behind the spires from the meadow and the vista alike. */
export const DAWN = new THREE.Vector3(-0.485, 0.098, -0.875).normalize();
const MOON = new THREE.Vector3(-0.487, 0.326, -0.81).normalize();

// ───────────────────────── Weather moods ─────────────────────────
const TONES = ["zenith", "upper", "band", "glow", "veil", "air", "cloudLit", "cloudShade", "cloudRim", "deep", "shoal", "near", "mid", "far"] as const;
const DIALS = ["disc", "bloom", "moon", "cover", "murk", "relief"] as const;
type Tone = (typeof TONES)[number];
type Dial = (typeof DIALS)[number];
/**
 * Sky from zenith to band, then the horizon toward the dawn (`glow`) and away from it (`veil`); `air` is the haze the island's fog takes.
 * `near / mid / far` are the local colours of the three ranges. Dials: sun disc, dawn bloom, moon, cirrus cover, mist at the mountains' feet, relief contrast.
 */
type Mood = Record<Tone, string> & Record<Dial, number>;
const MOODS: Record<ActiveWeatherKind, Mood> = {
  morning_mist: {
    zenith: "#3D5B97", upper: "#7C93C6", band: "#C6BCDD", glow: "#FFD7A6", veil: "#E8C6D2", air: "#C9C8DF",
    cloudLit: "#FFEFE0", cloudShade: "#8C98C8", cloudRim: "#FFD9A8", deep: "#2B5F92", shoal: "#74C6CB", near: "#47788A", mid: "#6A7FB4", far: "#939DCC",
    disc: 0.9, bloom: 1, moon: 0.24, cover: 0.42, murk: 0.9, relief: 0.85,
  },
  sunlit_breeze: {
    zenith: "#3A84CC", upper: "#76B9E6", band: "#C6E5EE", glow: "#FFEFC6", veil: "#E6F0E8", air: "#DFE8E2",
    cloudLit: "#FFFDF4", cloudShade: "#A3BEDF", cloudRim: "#FFF0C8", deep: "#1E78AC", shoal: "#68D2D2", near: "#4C9070", mid: "#6390BC", far: "#94B2DA",
    disc: 0, bloom: 0.45, moon: 0, cover: 0.3, murk: 0.42, relief: 1,
  },
  golden_sunbreak: {
    zenith: "#2C77C2", upper: "#68B2E0", band: "#C9E4E2", glow: "#FFE2A0", veil: "#F8E8C2", air: "#EDE3C6",
    cloudLit: "#FFF9E6", cloudShade: "#A6B8D6", cloudRim: "#FFE09A", deep: "#1A70A4", shoal: "#62D0CC", near: "#4F8C62", mid: "#6A8AB2", far: "#9DAFD2",
    disc: 0, bloom: 0.8, moon: 0, cover: 0.24, murk: 0.4, relief: 1,
  },
  silver_sunshower: {
    zenith: "#46658C", upper: "#7B99B5", band: "#B4C8D2", glow: "#F4E5C2", veil: "#CDDADD", air: "#C3D1D6",
    cloudLit: "#F0F1EC", cloudShade: "#7389A5", cloudRim: "#FFF0CC", deep: "#2A5F80", shoal: "#74B9BE", near: "#4A7672", mid: "#667F9C", far: "#8DA1B9",
    disc: 0, bloom: 0.6, moon: 0, cover: 0.78, murk: 0.72, relief: 0.8,
  },
  amber_twilight: {
    zenith: "#272E66", upper: "#62498C", band: "#C56E90", glow: "#FFB468", veil: "#D491A2", air: "#B884A0",
    cloudLit: "#FFC29A", cloudShade: "#5B4786", cloudRim: "#FFD58C", deep: "#263C70", shoal: "#5D86A8", near: "#3A4A6C", mid: "#594E86", far: "#8A6598",
    disc: 0.75, bloom: 1, moon: 0, cover: 0.36, murk: 0.5, relief: 0.95,
  },
  starlit_aurora: {
    zenith: "#0C1636", upper: "#1A3058", band: "#2F5C7C", glow: "#6DB0AE", veil: "#3F6C8C", air: "#38546F",
    cloudLit: "#7FA9C2", cloudShade: "#203A60", cloudRim: "#C6F2E4", deep: "#0D2848", shoal: "#2C7A8A", near: "#1C3A4C", mid: "#294566", far: "#44668A",
    disc: 0, bloom: 0.35, moon: 1, cover: 0.2, murk: 0.55, relief: 0.9,
  },
};

const uniformName = (tone: string) => `u${tone[0].toUpperCase()}${tone.slice(1)}`;
export type SkyUniforms = Record<string, THREE.IUniform>;
/** GLSL shared by the dome, the ranges, the banks and the sea: the cloudless air in direction `d`, and a tileable brush-noise lookup. */
export const SKY_LIB = `
uniform vec3 uZenith, uUpper, uBand, uGlow, uVeil, uAir, uCloudRim, uDawn; uniform float uBloom, uTime; uniform sampler2D uNoise;
vec3 airAt(vec3 d) {
  float facing = 0.5 + 0.5 * dot(normalize(d.xz + vec2(1e-5)), normalize(uDawn.xz)), h = max(d.y, 0.0);
  vec3 col = mix(mix(uVeil, uGlow, facing * facing * facing), uBand, smoothstep(0.015, 0.19, h + 0.05 * (1.0 - facing)));
  col = mix(mix(col, uUpper, smoothstep(0.11, 0.36, h)), uZenith, smoothstep(0.28, 0.68, h));
  float s = max(dot(d, uDawn), 0.0);
  return col + uGlow * uBloom * (pow(s, 7.0) * 0.1 + pow(s, 42.0) * 0.2);
}
vec4 brush(vec2 p) { return texture2D(uNoise, p); }`;

const N = 256;
/** Two independent, tileable five-octave value-noise fields in 0..1. */
function noiseFields(): Float32Array[] {
  return [0, 1].map((f) => {
    const field = new Float32Array(N * N);
    for (let o = 0, cells = 4, amp = 0.5; o < 5; o += 1, cells *= 2, amp *= 0.5) {
      const grid = Float32Array.from({ length: cells * cells }, (_, i) => rnd(i * 1.37 + o * 91.7 + f * 517.3)), step = cells / N;
      for (let y = 0; y < N; y += 1) {
        const gy = Math.floor(y * step), ty = y * step - gy, v = ty * ty * (3 - 2 * ty), r0 = gy * cells, r1 = ((gy + 1) % cells) * cells;
        for (let x = 0; x < N; x += 1) {
          const gx = Math.floor(x * step), tx = x * step - gx, u = tx * tx * (3 - 2 * tx), gx1 = (gx + 1) % cells;
          const a = grid[r0 + gx], b = grid[r0 + gx1], c = grid[r1 + gx], d = grid[r1 + gx1];
          field[y * N + x] += amp * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
        }
      }
    }
    for (let i = 0; i < field.length; i += 1) field[i] = clamp((field[i] - 0.16) / 0.65, 0, 1);
    return field;
  });
}

/** Both painted textures are raw slopes and fields, never colour, so they skip colour management and live in the shared cache. */
function dataTexture(key: string, w: number, h: number, data: Uint8Array): THREE.Texture {
  const tex = new THREE.DataTexture(data, w, h);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

// ───────────────────────── Dome ─────────────────────────
const DOME_FRAGMENT = `
uniform vec3 uCloudLit, uCloudShade, uMoonAt; uniform float uDisc, uMoon, uCover; varying vec3 vDir;
${SKY_LIB}
void main() {
  vec3 d = normalize(vDir), col = airAt(d);
  // A pearl sun behind thin vapour, with a few broad rays fanning out of it.
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), uDawn)), rise = cross(uDawn, side);
  vec2 fan = vec2(dot(d, side), dot(d, rise)); float s = dot(d, uDawn), off = length(fan);
  if (s > 0.0) {
    float ray = brush(vec2(atan(fan.x, fan.y) * 0.64, uTime * 0.0022)).r;
    col += uGlow * uBloom * smoothstep(0.42, 0.8, ray) * smoothstep(0.75, 0.05, off) * smoothstep(0.02, 0.1, off) * smoothstep(-0.02, 0.16, fan.y) * 0.15;
    float edge = off + (brush(fan * 3.0).g - 0.5) * 0.002;
    col = mix(col, mix(uGlow, vec3(1.0, 0.985, 0.94), 0.72), uDisc * (smoothstep(0.037, 0.0335, edge) * 0.92 + exp(-off * 17.0) * 0.5));
  }
  // High cirrus combed by the wind: one wide brush field, dragged thin and lit from the dawn side.
  if (d.y > 0.02) {
    vec2 uv = d.xz / (d.y + 0.34); uv = vec2(uv.x * 0.86 + uv.y * 0.5, uv.y * 0.86 - uv.x * 0.5);
    float warp = brush(uv * 0.19 + uTime * 0.0006).g, n = brush(vec2(uv.x * 0.17 + uTime * 0.0011, uv.y * 0.46 + warp * 0.34)).r, strand = brush(vec2(uv.x * 0.6 + warp * 0.3, uv.y * 2.6)).g;
    float mask = smoothstep(0.74 - uCover * 0.46, 1.05 - uCover * 0.2, n * 0.8 + strand * 0.3) * smoothstep(0.05, 0.24, d.y);
    col = mix(col, mix(mix(uCloudShade, uCloudLit, 0.62 + 0.38 * strand), uCloudRim, 0.35 * pow(max(s, 0.0), 4.0)), mask * 0.62);
  }
  float m = dot(d, uMoonAt), crescent = smoothstep(0.99955, 0.99968, m) - smoothstep(0.99955, 0.99968, dot(d, normalize(uMoonAt + vec3(0.011, 0.007, 0.0))));
  col += (vec3(1.0, 0.95, 0.84) * max(crescent, 0.0) * 1.2 + vec3(0.5, 0.64, 0.95) * (pow(max(m, 0.0), 260.0) * 0.26 + pow(max(m, 0.0), 24.0) * 0.1)) * uMoon;
  gl_FragColor = vec4(col + (brush(gl_FragCoord.xy / 256.0).g - 0.5) * 0.008, 1.0); // a breath of grain keeps the long gradients from banding
  #include <colorspace_fragment>
}`;

// ───────────────────────── Cloud banks ─────────────────────────
const ATLAS = 4;
/**
 * Four cumulus banks modelled puff by puff, the way a background painter stacks them: each puff keeps a crisp, slightly torn crown and melts
 * downward into its neighbours. Painted front to back, so anything already hidden costs nothing. Stored premultiplied as surface slope (red: left to right, green: bottom to top), height
 * within the bank (blue) and cover (alpha), so the shader can relight the same brushwork for every weather.
 */
function paintClouds(size: number, field: Float32Array): Uint8Array {
  const w = size / 2, h = size / 4, tear = 1536 / h, px = new Float32Array(size * (size / 2) * 4), out = new Uint8Array(px.length);
  for (let k = 0; k < ATLAS; k += 1) {
    const ox = (k % 2) * w, oy = Math.floor(k / 2) * h, seed = k * 173.1, tall = k < 2, count = tall ? 5 : 7;
    // The crown line: rounded towers over a long shelf. The tall pair climb high, the others stay low and wide.
    const towers = Array.from({ length: count }, (_, i) => {
      const at = (i + 0.5) / count, mid = 1 - Math.abs(2 * at - 1);
      return { x: 0.12 + at * 0.76 + (rnd(seed + i) - 0.5) * 0.08, h: (tall ? 0.22 + 0.62 * mid : 0.22 + 0.24 * mid) * (0.6 + rnd(seed + i + 9) * 0.44), w: 0.07 + rnd(seed + i + 19) * 0.06 };
    });
    const crown = (x: number) => towers.reduce((top, p) => Math.max(top, p.h * Math.sqrt(Math.max(0, 1 - ((x - p.x) / (p.w * 1.7)) ** 2))), 0.13 * Math.sqrt(Math.max(0, 1 - ((x - 0.5) / 0.46) ** 2)));
    const puffs: Array<[number, number, number]> = [];
    for (let i = 0; i < 760; i += 1) {
      const edge = i > 460, x = 0.06 + rnd(seed + i * 1.7 + 40) * 0.88, top = crown(x), v = edge ? 1 : Math.sqrt(rnd(seed + i * 2.3 + 80)), grain = rnd(seed + i * 3.1 + 120);
      if (top < (edge ? 0.07 : 0.03)) continue;
      const r = edge ? 0.014 + 0.03 * grain * grain : (0.024 + 0.06 * grain ** 1.7) * (0.55 + top) * (1.2 - 0.4 * v);
      puffs.push([x, Math.max(0, top * v - r * (edge ? 0.2 + 1.5 * rnd(seed + i + 480) : 0.6)), r]);
    }
    puffs.sort((a, b) => a[1] + a[2] * 0.4 - (b[1] + b[2] * 0.4));
    for (const [cx, cy, cr] of puffs) {
      const x0 = cx * w, y0 = h * (0.1 + cy * 0.9), r = cr * h * 2, level = clamp(cy + cr, 0, 1);
      const bottom = Math.max(1, Math.ceil(y0 - r * 1.1)), top = Math.min(h - 2, y0 + r * 1.2), reach = r * r * 1.4;
      for (let y = bottom; y <= top; y += 1) {
        const dy = y - y0, half = Math.sqrt(Math.max(0, reach - dy * dy)), row = (oy + y) * size + ox, grain = (((y * tear + seed) & 255) * N) | 0, right = Math.min(w - 2, x0 + half);
        for (let x = Math.max(1, Math.ceil(x0 - half)); x <= right; x += 1) {
          const q = (row + x) * 4, open = 1 - px[q + 3];
          if (open < 0.02) continue;
          const nx = (x - x0) / r, ny = dy / r, torn = field[grain + ((x * tear) & 255)] - 0.5, d = Math.sqrt(nx * nx + ny * ny) + torn * 0.34;
          if (d >= 1) continue;
          const lip = clamp((ny + 1) * 1.15 - torn * 0.8, 0, 1), cover = Math.min(1, (1 - d) * r * 0.5) * lip * Math.sqrt(lip) * open;
          px[q] += (clamp(nx + torn * 0.5, -1, 1) * 0.5 + 0.5) * cover; px[q + 1] += (clamp(ny - torn * 0.4, -1, 1) * 0.5 + 0.5) * cover; px[q + 2] += level * cover; px[q + 3] += cover;
        }
      }
    }
    // The shelf melts away into haze, torn by the same noise, and the ends never meet the edge of the cell.
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const q = ((oy + y) * size + ox + x) * 4;
      if (px[q + 3] === 0) continue;
      const u = x / w, fade = 255 * clamp((y / h - 0.07 + (field[((y * 2) & 255) * N + (x & 255)] - 0.5) * 0.14) / 0.3, 0, 1) * clamp(Math.min(u, 1 - u) / 0.12, 0, 1);
      for (let c = 0; c < 4; c += 1) out[q + c] = px[q + c] * fade + 0.5;
    }
  }
  return out;
}

/** The brush-noise tile and the cloud atlas, painted once and shared until the sanctuary closes. */
function skyTextures(atlas: number): [THREE.Texture, THREE.Texture] {
  const brush = textureCache.get("fx:sky-noise"), clouds = textureCache.get("fx:cumulus");
  if (brush && clouds) return [brush, clouds];
  const [a, b] = noiseFields(), data = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i += 1) { data[i * 4] = a[i] * 255; data[i * 4 + 1] = b[i] * 255; data[i * 4 + 3] = 255; }
  const tile = dataTexture("fx:sky-noise", N, N, data);
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  return [tile, dataTexture("fx:cumulus", atlas, atlas / 2, paintClouds(atlas, b))];
}

/** A bank hung on the horizon: bearing, foot height and reach in world units on its own ring, atlas cell, mirror, opacity, haze and drift. */
interface Bank { a: number; y: number; r: number; w: number; h: number; cell: number; flip: boolean; alpha: number; haze: number; drift: number }
const BANKS: Bank[] = [
  // Cumulus towers behind the peaks, heaped either side of the Great Tree and thin across the sunrise.
  ...([[-1.0, 176, 88, 0], [-1.42, 150, 46, 2], [-2.44, 168, 82, 1], [-1.9, 130, 26, 3], [-0.36, 170, 60, 2], [0.34, 190, 78, 1], [1.02, 170, 42, 3], [1.72, 190, 40, 2], [2.4, 180, 70, 0], [3.1, 190, 56, 2]] as const)
    .map(([a, w, h, cell], i): Bank => ({ a, y: -10, r: 284, w, h, cell, flip: i % 2 > 0, alpha: 0.97, haze: 0.16, drift: 0.00012 })),
  // A cloud sea lapping between the ranges.
  ...Array.from({ length: 9 }, (_, i): Bank => ({ a: i * 0.7 + rnd(i + 3) * 0.3, y: -8, r: 222, w: 128 + rnd(i + 5) * 50, h: 21 + rnd(i + 7) * 11, cell: 2 + (i % 2), flip: i % 3 > 0, alpha: 0.82, haze: 0.42, drift: 0.0004 })),
  ...Array.from({ length: 9 }, (_, i): Bank => ({ a: i * 0.7 + 0.34 + rnd(i + 13) * 0.3, y: -6.6, r: 170, w: 84 + rnd(i + 15) * 40, h: 9 + rnd(i + 17) * 6, cell: 3 - (i % 2), flip: i % 2 > 0, alpha: 0.7, haze: 0.5, drift: 0.0007 })),
];

const BANK_VERTEX = `
attribute vec4 aBank; attribute float aRise; uniform float uTime; varying vec2 vUv; varying vec3 vAt; varying vec4 vBank; varying float vRise;
void main() {
  vUv = uv; vBank = aBank; vRise = aRise;
  float a = uTime * aBank.z, s = sin(a), c = cos(a);
  vAt = vec3(position.x * c - position.z * s, position.y, position.x * s + position.z * c);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vAt, 1.0);
}`;
const BANK_FRAGMENT = `
uniform vec3 uCloudLit, uCloudShade; uniform sampler2D uAtlas; uniform float uMurk; varying vec2 vUv; varying vec3 vAt; varying vec4 vBank; varying float vRise;
${SKY_LIB}
void main() {
  vec2 wobble = (brush(vAt.xz * 0.011 + vAt.y * 0.013).rg - 0.5) * 0.007; // a trembling hand on every outline
  vec4 dab = texture2D(uAtlas, vUv + wobble);
  float alpha = dab.a * vBank.x * mix(1.0, uMurk * 0.6 + 0.45, step(0.3, vBank.y));
  if (alpha < 0.012) discard;
  vec3 n = vec3((dab.rg / dab.a) * 2.0 - 1.0, 0.0); n.x *= vBank.w; n.z = sqrt(max(0.0, 1.0 - dot(n.xy, n.xy)));
  vec3 d = normalize(vAt - cameraPosition), dawn = normalize(vec3(uDawn.x, 0.0, uDawn.z));
  // Light rakes in from the sunrise: across the bank when it stands beside us, straight through the fringe when it is ahead.
  float across = dot(cross(vec3(0.0, 1.0, 0.0), normalize(vec3(d.x, 0.0, d.z))), dawn), ahead = dot(d, dawn);
  float light = dot(n, normalize(vec3(-across * 1.15, 0.8, 0.42 - 0.3 * ahead))) * 0.5 + 0.5 + (brush(vUv * vec2(3.1, 1.7)).g - 0.5) * 0.16;
  float tall = dab.b / dab.a, lit = smoothstep(0.34, 0.5, light) * 0.5 + smoothstep(0.62, 0.8, light) * 0.5;
  vec3 col = mix(mix(uCloudShade, uBand, 0.34 + 0.26 * (1.0 - tall)), uCloudLit, lit * (0.5 + 0.5 * smoothstep(0.05, 0.5, tall)));
  col = mix(col, uCloudRim, smoothstep(0.35, 1.0, ahead) * smoothstep(0.62, 0.05, n.z) * 0.75 + 0.22 * lit * max(ahead, 0.0));
  col = mix(col, airAt(normalize(vec3(d.x, max(d.y, 0.02), d.z))), clamp(vBank.y + (1.0 - smoothstep(0.0, 0.42, vRise)) * 0.42, 0.0, 0.94));
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}`;

/** All banks in one mesh: each is a short arc of its ring, ordered far to near. */
function bankGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], bank: number[] = [], rise: number[] = [], idx: number[] = [], SEG = 8;
  for (const b of BANKS) {
    const u0 = (b.cell % 2) / 2, v0 = Math.floor(b.cell / 2) / 2, base = pos.length / 3;
    for (let i = 0; i <= SEG; i += 1) {
      const t = i / SEG, a = b.a + ((t - 0.5) * b.w) / b.r, x = Math.cos(a) * b.r, z = Math.sin(a) * b.r, u = u0 + (b.flip ? 1 - t : t) * 0.5;
      pos.push(x, b.y, z, x, b.y + b.h, z); uv.push(u, v0 + 0.002, u, v0 + 0.498); rise.push(0, 1);
      for (let k = 0; k < 2; k += 1) bank.push(b.alpha, b.haze, b.drift, b.flip ? -1 : 1);
      if (i < SEG) { const q = base + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("aBank", new THREE.Float32BufferAttribute(bank, 4)); geo.setAttribute("aRise", new THREE.Float32BufferAttribute(rise, 1));
  geo.setIndex(idx);
  return geo;
}

// ───────────────────────── Low mist ─────────────────────────
/** Camera-facing wisps in one draw: round the cliff foot, off the pier and over the meadow. `aKind` picks which weather dial shows them. */
const WISP_VERTEX = `
attribute vec3 aAt; attribute vec4 aWisp; uniform float uTime; uniform vec3 uShow; varying vec2 vUv; varying float vAlpha; varying float vSeed;
void main() {
  float kind = aWisp.z, spin = uTime * (kind > 1.5 ? 0.006 : kind > 0.5 ? 0.0 : -0.002), s = sin(spin), c = cos(spin);
  vec3 at = vec3(aAt.x * c - aAt.z * s, aAt.y + sin(uTime * 0.5 + aWisp.w * 9.0) * 0.07, aAt.x * s + aAt.z * c);
  vec4 mv = modelViewMatrix * vec4(at, 1.0);
  vAlpha = (kind > 1.5 ? uShow.z : kind > 0.5 ? uShow.y : uShow.x) * smoothstep(2.5, 8.0, -mv.z); // never a veil across the lens
  vUv = position.xy + 0.5; vSeed = aWisp.w;
  mv.xy += position.xy * aWisp.xy;
  gl_Position = projectionMatrix * mv;
}`;
const WISP_FRAGMENT = `
varying vec2 vUv; varying float vAlpha; varying float vSeed;
${SKY_LIB}
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float body = smoothstep(1.0, 0.0, length(p)), thread = brush(vec2(vUv.x * 0.36 + vSeed * 5.0 + uTime * 0.004, vUv.y * 0.2 + vSeed)).r;
  float a = body * smoothstep(0.2, 0.75, thread + body * 0.3) * vAlpha;
  if (a < 0.006) discard;
  gl_FragColor = vec4(mix(uAir, uGlow, 0.3 + 0.3 * vUv.y) * 1.06, a);
  #include <colorspace_fragment>
}`;

function wispMesh(root: THREE.Object3D, mat: THREE.ShaderMaterial, seaLevel: number): THREE.Mesh {
  const at: number[] = [], wisp: number[] = [];
  for (let i = 0; i < 26; i += 1) {
    const kind = i < 12 ? 0 : i < 19 ? 1 : 2, a = kind === 0 ? (i / 12) * TAU + rnd(i + 40) * 0.4 : kind === 1 ? 1.57 + (i - 15) * 0.2 : i * 0.9;
    const r = kind === 0 ? 13.4 + rnd(i + 41) * 4.4 : kind === 1 ? 15 + rnd(i) * 5 : 3 + rnd(i) * 9;
    at.push(Math.cos(a) * r, kind === 0 ? seaLevel + 0.5 + rnd(i + 42) * 0.4 : kind === 1 ? seaLevel + 1 + rnd(i + 1) * 0.8 : 0.6 + rnd(i + 1) * 0.5, Math.sin(a) * r);
    wisp.push(kind === 2 ? 7.5 : 7 + rnd(i + 43) * 4, kind === 2 ? 1.7 : 1.5 + rnd(i + 44) * 0.8, kind, rnd(i + 45));
  }
  const geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1) as unknown as THREE.InstancedBufferGeometry);
  geo.instanceCount = at.length / 3;
  geo.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(at), 3)); geo.setAttribute("aWisp", new THREE.InstancedBufferAttribute(new Float32Array(wisp), 4));
  const m = mesh(root, geo, mat, [0, 0, 0], false);
  m.frustumCulled = false;
  return m;
}

// ───────────────────────── Assembly ─────────────────────────
export interface PaintedSky {
  /** Live uniforms for `SKY_LIB`; spread them into any material that should sit in the same air. */
  shared: SkyUniforms;
  tone: Record<Tone, THREE.Color>;
  dial: Record<Dial, number>;
  /** Eases toward a weather (`k` = 1 snaps). Call before anything that reads `tone` or `dial` this frame. */
  update(kind: ActiveWeatherKind, k: number, time: number, mist: number): void;
}

export function createPaintedSky(root: THREE.Object3D, seaLevel: number, lowPower: boolean): PaintedSky {
  const first = MOODS.sunlit_breeze, tone = Object.fromEntries(TONES.map((t) => [t, new THREE.Color(first[t])])) as Record<Tone, THREE.Color>;
  const goal = Object.fromEntries(TONES.map((t) => [t, new THREE.Color(first[t])])) as Record<Tone, THREE.Color>;
  const dial = Object.fromEntries(DIALS.map((d) => [d, first[d]])) as Record<Dial, number>;
  const [noiseTile, atlas] = skyTextures(lowPower ? 1024 : 1536);
  const shared: SkyUniforms = { uDawn: { value: DAWN }, uTime: { value: 0 }, uNoise: { value: noiseTile }, uMoonAt: { value: MOON } };
  for (const t of TONES) shared[uniformName(t)] = { value: tone[t] };
  for (const d of DIALS) shared[uniformName(d)] = { value: dial[d] };

  const dome = mesh(root, new THREE.SphereGeometry(300, 32, 18), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, fragmentShader: DOME_FRAGMENT, uniforms: shared,
    vertexShader: "varying vec3 vDir; void main() { vDir = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  }), [0, 0, 0], false);
  dome.renderOrder = 9; // last of the opaque pass, so the island has already masked most of its pixels
  dome.frustumCulled = false;

  const banks = mesh(root, bankGeometry(), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, vertexShader: BANK_VERTEX, fragmentShader: BANK_FRAGMENT, uniforms: { ...shared, uAtlas: { value: atlas } },
  }), [0, 0, 0], false);
  banks.renderOrder = -2; banks.frustumCulled = false;

  const show = new THREE.Vector3();
  wispMesh(root, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, vertexShader: WISP_VERTEX, fragmentShader: WISP_FRAGMENT, uniforms: { ...shared, uShow: { value: show } } }), seaLevel);

  let seen: ActiveWeatherKind | null = null;
  return {
    shared, tone, dial,
    update(kind, k, time, mist) {
      const mood = MOODS[kind] ?? first;
      if (kind !== seen) { for (const t of TONES) goal[t].set(mood[t]); seen = kind; }
      for (const t of TONES) tone[t].lerp(goal[t], k);
      for (const d of DIALS) { dial[d] += (mood[d] - dial[d]) * k; shared[uniformName(d)].value = dial[d]; }
      shared.uTime.value = time;
      show.set(0.26 + mist * 0.34, 0.22 + mist * 0.3, mist > 0.2 ? mist * 0.4 : 0);
    },
  };
}
