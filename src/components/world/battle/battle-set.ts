/** Moonwell at the ruined observatory. The stars and mountains are distant,
 * the open arcades and hanging gardens are modelled, and a shallow pool
 * reflects them over an engraved, luminous brass and blue-glass floor. */
import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { glowSprite, limb, mesh, pivot, rnd, scatter, type Vec3Tuple } from "../sanctuary-kit";
import { TAU, WATER_Y, paint, sparkMaterial } from "./battle-fx";
import { NEUTRAL_ATMOSPHERE, type ArcAtmosphere } from "./battle-signatures";

/** Where the lens rests; the sky is painted around this point. */
export const CAMERA_HOME = new THREE.Vector3(0, 3.16, 8.93);
const POOL_RADIUS = 6.4, SKY_RADIUS = 300, STAR_RADIUS = 230;
const lathe = (pts: Array<[number, number]>, seg = 32) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(pts.length * 4), seg);
/** Sky bearing: `az` swings right from straight ahead (-Z), `el` lifts above the horizon. */
const bearing = (az: number, el: number) => new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));

const SKY_VERTEX = `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FRAGMENT = `uniform float uTime; uniform float uAurora; uniform float uGold; uniform float uDim; uniform float uPulse;
uniform float uHorizon; uniform vec3 uMoon; uniform vec3 uZenith; uniform vec3 uMid; uniform vec3 uLow; uniform vec3 uHaze; uniform vec3 uFog;
uniform vec3 uAuroraLow; uniform vec3 uAuroraHigh;
varying vec3 vDir;
float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
float stars(vec2 uv, float scale, float density) {
  vec2 g = uv * scale, id = floor(g), f = fract(g) - 0.5;
  float n = hash(id), size = mix(0.06, 0.2, pow(hash(id + 5.1), 3.0));
  vec2 off = (vec2(hash(id + 17.3), hash(id + 41.7)) - 0.5) * 0.6;
  float twinkle = 0.62 + 0.38 * sin(uTime * (0.8 + 2.6 * hash(id + 2.2)) + n * 80.0);
  return step(n, density) * smoothstep(size, 0.0, length(f - off)) * twinkle;
}
void main() {
  vec3 d = normalize(vDir);
  float el = asin(clamp(d.y, -1.0, 1.0)) + uHorizon, az = atan(d.x, -d.z);
  vec3 col = mix(uLow, uMid, smoothstep(0.02, 0.24, el));
  col = mix(col, uZenith, smoothstep(0.2, 0.9, el));
  col = mix(col, uHaze, exp(-max(el, 0.0) * 15.0) * 0.72);
  float cloud = fbm(vec2(az * 2.4 + el * 3.0, el * 7.0 - az * 1.2));
  col += vec3(0.18, 0.07, 0.56) * smoothstep(0.46, 0.85, cloud) * 0.34 * smoothstep(0.03, 0.2, el);
  vec2 suv = vec2(az, el);
  col += vec3(0.86, 0.93, 1.0) * (stars(suv, 46.0, 0.33) + 0.7 * stars(suv + 3.7, 95.0, 0.42)) * smoothstep(0.02, 0.1, el) * (1.0 - 0.5 * uDim);
  float hem = 0.07 + 0.1 * fbm(vec2(az * 1.6 + uTime * 0.018, 3.0));
  float veil = smoothstep(hem, hem + 0.035, el) * (1.0 - smoothstep(hem + 0.05, hem + 0.3, el));
  float rays = 0.4 + 0.6 * pow(0.5 + 0.5 * sin(az * 44.0 + fbm(vec2(az * 5.0, uTime * 0.06)) * 7.0), 2.0);
  col += mix(uAuroraLow, uAuroraHigh, smoothstep(hem, hem + 0.2, el)) * veil * rays * (0.016 + 0.16 * uAurora);
  // A dark satellite crossing the sun. Irregular corona and two fine orbital paths.
  float md = distance(d, uMoon);
  vec2 mp = (d.xy - uMoon.xy) * 15.5;
  float angle = atan(mp.y, mp.x);
  float corona = fbm(normalize(mp + 0.0001) * 4.0 + uTime * 0.04);
  float limb = abs(md - 0.062);
  col += vec3(0.36, 0.42, 1.0) * exp(-md * 10.0) * 0.48;
  col += vec3(1.0, 0.62, 0.3) * exp(-limb * (98.0 - corona * 82.0)) * 0.63;
  col = mix(col, vec3(0.014, 0.014, 0.09) + vec3(0.13, 0.19, 0.35) *
      fbm(mp * 2.0 + 12.0) * smoothstep(-0.8, 1.4, mp.y - mp.x), 1.0 - smoothstep(0.060, 0.062, md));
  col += vec3(1.0, 0.78, 0.45) * exp(-limb * 620.0) * (1.8 + sin(angle + 1.1));
  col += vec3(0.26, 0.49, 0.78) * (exp(-abs(md - 0.085) * 880.0) * 0.22 + exp(-abs(md - 0.09) * 1100.0) * 0.16);
  float farEdge = fbm(vec2(az * 14.0, 1.0)) * 0.088 + 0.009 * sin(az * 32.0);
  float edge = fbm(vec2(az * 27.0, 9.0)) * 0.075 + noise(vec2(az * 850.0, 1.3)) * 0.013;
  col = mix(col, vec3(0.046, 0.081, 0.21), 1.0 - smoothstep(farEdge, farEdge + 0.003, el));
  col = mix(col, uFog, 1.0 - smoothstep(edge, edge + 0.002, el));
  col += vec3(0.028, 0.12, 0.2) * exp(-abs(el - 0.015) * 24.0);
  // Thin moonlit vapour hangs between the ridges and down in the valley.
  float mist = fbm(vec2(az * 12.0 + uTime * 0.034, el * 58.0));
  col += vec3(0.14, 0.22, 0.42) * smoothstep(0.29, 0.82, mist) * exp(-abs(el - 0.049) * 15.0);
  col *= 1.0 - smoothstep(0.05, 0.55, abs(az)) * 0.58;
  col += vec3(1.0, 0.7, 0.34) * uGold * exp(-max(el, 0.0) * 9.0) * 0.3;
  col = mix(col, vec3(dot(col, vec3(0.3, 0.5, 0.2))) * vec3(0.8, 0.9, 1.1), uDim * 0.4) * (1.0 - 0.3 * uDim);
  col += vec3(0.5, 0.6, 1.0) * uPulse * 0.16;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const WATER_SHADER = {
  name: "TidegroveMirrorPool",
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWorld;
void main() { vUv = textureMatrix * vec4(position, 1.0); vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }`,
  fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; uniform sampler2D tInlay; uniform float uTime; uniform float uInlay; uniform float uRadius; uniform float uDim;
uniform vec4 uRipples[6]; uniform vec4 uFeet; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uGlow; uniform vec3 uGlowHot;
varying vec4 vUv; varying vec3 vWorld;
float swellAt(vec2 p, float t) { return sin(p.x * 2.1 + t * 0.9 + sin(p.y * 1.7 - t * 0.6) * 1.3) * 0.5 + sin(p.y * 3.3 - t * 1.1 + sin(p.x * 2.6 + t * 0.4) * 1.1) * 0.35 + sin((p.x + p.y) * 5.7 + t * 1.7) * 0.15; }
void main() {
  vec2 p = vWorld.xz;
  float e = 0.06, h = swellAt(p, uTime);
  vec2 n = vec2(swellAt(p + vec2(e, 0.0), uTime) - h, swellAt(p + vec2(0.0, e), uTime) - h) / e * 0.007;
  float crest = 0.0;
  for (int i = 0; i < 6; i++) {
    vec4 r = uRipples[i];
    float age = uTime - r.z;
    if (r.w > 0.0 && age > 0.0 && age < 4.5) {
      vec2 dv = p - r.xy;
      float dist = length(dv), front = age * 1.9;
      float env = r.w * exp(-age * 1.05) * exp(-abs(dist - front) * 1.5) * smoothstep(0.0, 0.25, dist);
      float ph = (dist - front) * 9.0;
      crest += sin(ph) * env;
      n += normalize(dv + 1e-4) * cos(ph) * env * 0.03;
    }
  }
  vec3 view = normalize(cameraPosition - vWorld);
  float fres = 0.11 + 0.48 * pow(1.0 - clamp(view.y, 0.0, 1.0), 2.4);
  vec4 uv = vUv;
  uv.xy += n * uv.w * 0.31;
  vec3 refl = texture2DProj(tDiffuse, uv).rgb * color;
  vec4 inlay = texture2D(tInlay, (p + n * 0.32) / (uRadius * 2.0) + 0.5);
  float sweep = pow(0.5 + 0.5 * cos(atan(p.x,p.y) * 3.0 + uTime * 0.84), 4.0);
  vec3 lines = (uGlow * inlay.g + uGlowHot * inlay.b) * (0.16 + sweep * 0.16 + uInlay * 0.55);
  vec3 bed = mix(uDeep, uShallow, inlay.r * 0.6) * (1.0 - 0.3 * uDim);
  vec3 col = mix(bed, refl, fres) + lines * (1.0 - 0.76 * smoothstep(2.5, 5.3, length(p)));
  col += vec3(0.075, 0.17, 0.29) * exp(-abs(p.x + n.x * 7.0) * 1.65) * (0.24 + 0.21 * h);
  col += vec3(0.7, 0.9, 1.0) * smoothstep(0.72, 1.0, h * 0.5 + 0.5 + crest) * 0.08 + vec3(0.75, 0.95, 1.0) * max(crest, 0.0) * 0.4;
  vec2 hero = p - uFeet.xy, enemy = p - uFeet.zw;
  float shadow = exp(-dot(hero, hero) * 4.6) + exp(-dot(enemy, enemy) * 2.3);
  col *= 1.0 - 0.73 * shadow;
  col += vec3(0.11, 0.32, 0.55) * exp(-abs(length(hero) - 0.76) * 52.0);
  col += vec3(0.25, 0.18, 0.55) * exp(-abs(length(enemy) - 0.94) * 48.0);
  col = mix(col, uDeep * 1.4, smoothstep(uRadius - 0.5, uRadius, length(p)) * 0.5);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
};

/** Astrolabe floor, channel-coded: red is the paving tone, green is luminous glass, blue is brass. */
const inlayTexture = (size: number) => {
  const tex = paint(size, size, (c) => {
    const s = size / 2;
    c.translate(s, s);
    c.fillStyle = "#000"; c.fillRect(-s, -s, size, size);
    for (let k = 10; k >= 1; k -= 1) {
      const r = (k / 10) * s * 0.985, n = 5 + k * 5;
      for (let i = 0; i < n; i += 1) {
        c.fillStyle = `rgb(${60 + Math.floor(rnd(k * 31 + i) * 130)},0,0)`;
        c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, (i / n) * TAU + k * 0.37, ((i + 1) / n) * TAU + k * 0.37 + 0.01); c.closePath(); c.fill();
      }
    }
    c.globalCompositeOperation = "lighter";
    c.scale(s, s);
    c.lineJoin = c.lineCap = "round";
    const ink = (gold: boolean) => { c.strokeStyle = c.fillStyle = c.shadowColor = gold ? "#0000ff" : "#00ff00"; };
    const ring = (r: number, w: number, x = 0, y = 0) => { c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); };
    const path = (w: number, ...points: number[]) => {
      c.lineWidth = w; c.beginPath();
      for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
      c.stroke();
    };
    // An eight-pointed wind rose and sweeping, interlocked petals.
    c.save();
    ink(false);
    for (const r of [0.125, 0.3, 0.342, 0.493, 0.6, 0.78, 0.93]) ring(r, r === 0.493 ? 0.005 : 0.002);
    for (let k = 0; k < 8; k++) {
      c.rotate(TAU / 8);
      c.lineWidth = 0.0026; c.beginPath();
      c.moveTo(0, 0.147); c.bezierCurveTo(0.18, 0.21, 0.075, 0.32, 0, 0.46);
      c.bezierCurveTo(-0.075, 0.32, -0.18, 0.21, 0, 0.147); c.stroke();
      path(0.003, -0.108, 0.26, 0, 0.487, 0.108, 0.26);
      path(0.002, 0, 0.6, 0.213, 0.514, 0.424, 0.424);
    }
    ink(true);
    for (const r of [0.067, 0.141, 0.32, 0.48, 0.52, 0.586, 0.609, 0.735, 0.77, 0.9]) ring(r, r === 0.52 ? 0.0045 : 0.002);
    for (let i = 0; i < 16; i++) {
      c.rotate(TAU / 16);
      path(0.003, -0.03, 0.071, 0, i % 2 ? 0.203 : 0.322, 0.03, 0.071);
      ring(0.045, 0.003, 0, 0.675);
      path(0.003, 0, 0.615, 0.034, 0.675, 0, 0.735, -0.034, 0.675, 0, 0.615);
      ring(0.01, 0.009, 0, 0.675);
      c.beginPath(); c.arc(0, 0.86, 0.115, 0.2, Math.PI - 0.2); c.lineWidth = 0.002; c.stroke();
    }
    // Tiny strokes are unblurred. The glyph band stays crisp even at grazing angles.
    c.restore();
    // Blur one copy of all inlaid lines together, leaving the dial ticks sharp.
    c.save();
    c.resetTransform();
    c.globalAlpha = 0.6;
    c.filter = `blur(${s * 0.005}px)`;
    c.drawImage(c.canvas, 0, 0);
    c.restore();
    ink(true);
    for (let i = 0; i < 128; i++) {
      c.rotate(TAU / 128);
      path(0.002, 0, 0.492, 0, i % 4 ? 0.501 : 0.519);
      path(0.002, 0, 0.78, 0, i % 8 ? 0.803 : 0.89);
      if (i % 2) continue;
      path(0.0036, -0.011, 0.57, 0, 0.537, 0.011, 0.57);
      if (i % 6) path(0.0026, -0.013, 0.552, 0.013, 0.552);
      if (i % 4) path(0.0026, 0, 0.537, 0, 0.575);
    }
  }, true);
  tex.anisotropy = 8;
  return tex;
};

/** Carved lancet arcades open towards the eclipse. Each bay spans two bundled
 * shafts. Fine brass mouldings trace the inner ribs, with star lamps at the cusps. */
function arcade(group: THREE.Group) {
  const stoneMap = paint(256, 512, (c) => {
    c.fillStyle = "#33416B"; c.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 7500; i++) {
      c.fillStyle = i % 2 ? "#060C2980" : "#99BFE32A";
      c.fillRect(rnd(i) * 256, rnd(i + 2) * 512, 1 + rnd(i + 3) * 3, 1 + rnd(i + 4) ** 5 * 32);
    }
    for (let y = 8; y < 512; y += 57) {
      c.fillStyle = "#0F1836"; c.fillRect(0, y, 256, 3);
      c.fillStyle = "#596698"; c.fillRect(0, y + 3, 256, 1);
    }
  });
  const stone = new THREE.MeshLambertMaterial({ map: stoneMap, emissive: "#14183A" });
  const gold = new THREE.MeshStandardMaterial({ color: "#AA7947", metalness: 0.48, roughness: 0.38, emissive: "#482917" });
  const glass = new THREE.MeshBasicMaterial({ color: "#FFDF9E" });
  const sites: Vec3Tuple[] = [];
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
    const az = 0.51 + i * 0.39;
    sites.push([side * Math.sin(az) * 6.83, 0, -Math.cos(az) * 6.83]);
  }
  const shaft = lathe([[0.4, -0.1], [0.4, 0.08], [0.34, 0.13], [0.3, 0.26], [0.31, 0.31], [0.22, 0.37], [0.2, 1.3], [0.2, 2.05], [0.31, 2.19], [0.32, 2.28], [0.43, 2.35], [0.4, 2.44]], 24);
  scatter(group, shaft, stone, sites.length, (i, o) => o.position.set(...sites[i]));
  scatter(group, new THREE.CylinderGeometry(0.067, 0.078, 1.95, 9), stone, sites.length * 8, (i, o) => {
    const [x, , z] = sites[i >> 3], a = i * TAU / 8;
    o.position.set(x + Math.sin(a) * 0.202, 1.29, z + Math.cos(a) * 0.202);
  });
  scatter(group, new THREE.TorusGeometry(0.31, 0.016, 6, 32).rotateX(Math.PI / 2), gold, sites.length * 3, (i, o) => {
    const [x, , z] = sites[Math.floor(i / 3)];
    o.position.set(x, [0.32, 2.17, 2.27][i % 3], z);
  });
  // A broken parapet grounds the pillars in the pool.
  scatter(group, new THREE.BoxGeometry(0.55, 0.19, 0.48), stone, 74, (i, o) => {
    const a = i * TAU / 74;
    o.position.set(Math.sin(a) * 6.58, -0.011 + rnd(i) * 0.041, Math.cos(a) * 6.58);
    o.rotation.set(0, a, (rnd(i + 3) - 0.5) * 0.055);
  });
  const lamps: Array<{ swing: THREE.Group; halo: THREE.Sprite; seed: number }> = [];
  const bays = sites.flatMap(([x, , z], i) => {
    if (i % 6 === 5) return [];
    const [x2, , z2] = sites[i + 1];
    return [{ x: (x + x2) / 2, z: (z + z2) / 2, angle: Math.atan2(z - z2, x2 - x) }];
  });
  for (const side of [-1, 1]) {
    const curve: Vec3Tuple[] = [[side * 1.32, 2.35, 0], [side * 1.2, 2.87, 0], [side * 0.86, 3.38, 0], [0, 3.97, 0]];
    for (const [r, dy] of [[0.215, 0], [0.041, -0.22], [0.063, 0.225]]) {
      scatter(group, limb(curve, () => r, 24, 12), dy < 0 ? gold : stone, bays.length, (i, o) => {
        const b = bays[i]; o.position.set(b.x, dy, b.z); o.rotation.y = b.angle;
      });
    }
  }
  const lamp = lathe([[0, -0.26], [0.05, -0.12], [0.1, -0.035], [0.085, 0.06], [0.028, 0.21], [0, 0.24]], 12);
  for (const b of bays) {
    const swing = pivot(group, [b.x, 3.72, b.z]);
    mesh(swing, new THREE.CylinderGeometry(0.009, 0.009, 1.77, 5), gold, [0, -0.885, 0]);
    mesh(swing, lamp, glass, [0, -1.95, 0]);
    mesh(swing, new THREE.TorusGeometry(0.22, 0.012, 6, 32), gold, [0, -1.95, 0]);
    lamps.push({ swing, halo: glowSprite(swing, "#FF9448", 1.65, [0, -1.95, 0], 0.62), seed: b.x });
  }
  // Drooping clusters of wisteria over the capitals, leaves at the flooded bases.
  const leaf = new THREE.SphereGeometry(1, 6, 4);
  const foliage = new THREE.MeshLambertMaterial();
  scatter(group, leaf, foliage, sites.length * 230, (i, o, color) => {
    const [x, , z] = sites[Math.floor(i / 230)], k = i % 230, seed = Math.floor(i / 14);
    const a = rnd(seed) * TAU, r = 0.34 + rnd(seed + 3) * 0.27, d = rnd(i + 0.4);
    if (k < 140) {
      const drop = (i % 14) / 14;
      o.position.set(x + Math.sin(a) * r + d * 0.09, 2.55 - drop * (0.45 + rnd(seed + 5) * 1.3), z + Math.cos(a) * r);
      o.scale.set(0.058, 0.11, 0.052).multiplyScalar(1.12 - drop * 0.62);
      color.setHSL(0.68 + d * 0.081, 0.47, 0.23 + rnd(i) * 0.32);
    } else {
      const phi = i * 2.4;
      o.position.set(x + Math.sin(phi) * r, k < 195 ? 0.12 : 2.46, z + Math.cos(phi) * r);
      o.scale.set(0.055, 0.13 + d * 0.26, 0.033);
      color.setHSL(0.46 + d * 0.12, 0.68, 0.11 + rnd(i) * 0.18);
    }
    o.rotation.set(d * 1.8 - 0.9, i * 0.6, rnd(i) * 2.2 - 1.1);
  });
  return lamps;
}
export interface SetMood { aurora: number; gold: number; dim: number; pulse: number; inlay: number; /** Constellation flare while starlight is being gathered. */ gather: number }
export interface BattleSet {
  /** World point of the empty place in the Lantern-Bearer constellation, where a freed star settles. */
  starSlot: THREE.Vector3;
  /** 0..1: the freed star has joined the constellation. */
  setFreedStar(amount: number): void;
  /** Smoothly harmonize the nocturnal observatory lighting and sky with an arc palette (or neutral baseline). */
  setAtmosphere(atmosphere: ArcAtmosphere, immediate?: boolean): void;
  ripple(x: number, z: number, strength: number): void;
  update(dt: number, time: number, motion: number, mood: SetMood, px: number, hero: THREE.Vector3, foe: THREE.Vector3 | null): void;
  /** Reflection buffer size in device pixels. */
  resize(width: number, height: number): void;
  frameSky(pitch: number, portrait: number): void;
  dispose(): void;
}

export function createBattleSet(scene: THREE.Scene, lowPower: boolean): BattleSet {
  const group = pivot(scene);
  const fogColor = new THREE.Color("#152454"), moon = bearing(0, -0.072);
  scene.fog = new THREE.Fog(fogColor, 10, 36);

  // ── Sky ──
  const skyUniforms = {
    uTime: { value: 0 }, uAurora: { value: 0.35 }, uGold: { value: 0 }, uDim: { value: 0 }, uPulse: { value: 0 }, uMoon: { value: moon }, uHorizon: { value: 0.24 },
    uZenith: { value: new THREE.Color(NEUTRAL_ATMOSPHERE.zenith) }, uMid: { value: new THREE.Color(NEUTRAL_ATMOSPHERE.mid) }, uLow: { value: new THREE.Color(NEUTRAL_ATMOSPHERE.low) }, uHaze: { value: new THREE.Color(NEUTRAL_ATMOSPHERE.haze) }, uFog: { value: fogColor },
    uAuroraLow: { value: new THREE.Color(NEUTRAL_ATMOSPHERE.auroraLow) }, uAuroraHigh: { value: new THREE.Color(NEUTRAL_ATMOSPHERE.auroraHigh) },
  };
  const sky = mesh(group, new THREE.SphereGeometry(SKY_RADIUS, 48, 24), new THREE.ShaderMaterial({ uniforms: skyUniforms, vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, side: THREE.BackSide, depthWrite: false }), [CAMERA_HOME.x, CAMERA_HOME.y, CAMERA_HOME.z], false);
  sky.renderOrder = -2; sky.frustumCulled = false;

  // ── Light: cool moon rim from behind, a soft warm key from the lens side, and a cool bounce from the pool ──
  const hemi = new THREE.HemisphereLight("#93AAFF", "#3479B2", 0.85), moonLight = new THREE.DirectionalLight("#A4DFFF", 2.1), key = new THREE.DirectionalLight("#FFDEDD", 0.82);
  moonLight.position.copy(moon).multiplyScalar(30).add(new THREE.Vector3(2, 7, 0));
  key.position.set(-5, 6, 9);
  group.add(hemi, moonLight, key);

  // ── Mirror pool over the astrolabe floor ──
  const inlay = inlayTexture(lowPower ? 1024 : 2048);
  const ripples = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0));
  const water = new Reflector(new THREE.CircleGeometry(POOL_RADIUS, 72), { textureWidth: 512, textureHeight: 256, clipBias: 0.003, multisample: lowPower ? 0 : 4, shader: WATER_SHADER, color: "#D2E8FF" });
  const waterUniforms = {
    tInlay: { value: inlay }, uTime: { value: 0 }, uInlay: { value: 0.3 }, uRadius: { value: POOL_RADIUS }, uDim: { value: 0 }, uRipples: { value: ripples }, uFeet: { value: new THREE.Vector4() },
    uDeep: { value: new THREE.Color("#070E29") }, uShallow: { value: new THREE.Color("#19316A") }, uGlow: { value: new THREE.Color("#53C6F6") }, uGlowHot: { value: new THREE.Color("#FFC577") },
  };
  Object.assign((water.material as THREE.ShaderMaterial).uniforms, waterUniforms);
  water.rotation.x = -Math.PI / 2; water.position.y = WATER_Y;
  group.add(water);
  const lamps = arcade(group);
  // Fade the periphery, especially the near lip of the water under the hand.
  const vignette = mesh(group, new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true,
    vertexShader: `varying vec2 p; void main() { p = position.xy; gl_Position = vec4(p,0.,1.); }`,
    fragmentShader: `varying vec2 p;
      void main() {
        float shade = smoothstep(0.46, 1.5, length(p)) * 0.55 + smoothstep(0.23, 1.0, -p.y) * 0.36;
        gl_FragColor = vec4(0.012, 0.02, 0.094, shade);
      }`,
  }), [0, 0, 0], false);
  vignette.frustumCulled = false;
  vignette.renderOrder = 100;

  // Glints between the colonnades and along the waterline.
  const LIGHTS = lowPower ? 145 : 235, lp = new Float32Array(LIGHTS * 3), lc = new Float32Array(LIGHTS * 4), ls = new Float32Array(LIGHTS), ld = new Float32Array(LIGHTS * 2);
  const tint = new THREE.Color();
  for (let i = 0; i < LIGHTS; i += 1) {
    const far = i % 3 !== 0;
    lp.set([(rnd(i + 8) - 0.5) * (far ? 21 : 11), 0.1 + rnd(i + 9) ** 2 * 3.1, far ? -5.5 - rnd(i + 10) * 8 : -4.6 + rnd(i + 10) * 8], i * 3);
    ls[i] = (far ? 0.065 : 0.038) + rnd(i + 4) ** 3 * 0.105;
    tint.set(i % 3 ? "#FFC979" : "#94DDFF");
    lc.set([tint.r, tint.g, tint.b, 0.82], i * 4);
    ld.set([rnd(i + 13), far ? 0.14 : 0.28], i * 2);
  }
  const lightGeo = new THREE.BufferGeometry(), lightMat = sparkMaterial(true);
  lightGeo.setAttribute("position", new THREE.BufferAttribute(lp, 3)); lightGeo.setAttribute("aColor", new THREE.BufferAttribute(lc, 4));
  lightGeo.setAttribute("aSize", new THREE.BufferAttribute(ls, 1)); lightGeo.setAttribute("aSeed", new THREE.BufferAttribute(ld, 2));
  const lights = new THREE.Points(lightGeo, lightMat);
  lights.frustumCulled = false;
  group.add(lights);

  // ── The Lantern-Bearer constellation, with one place left empty ──
  const skyPoint = (az: number, el: number) => bearing(az, el).multiplyScalar(STAR_RADIUS).add(CAMERA_HOME);
  const STARS: Array<[number, number, number]> = [[-0.28, 0.148, 1], [-0.242, 0.17, 0.8], [-0.208, 0.155, 0.9], [-0.18, 0.176, 1.1], [-0.148, 0.158, 0.8], [-0.12, 0.18, 1], [-0.094, 0.151, 0.75]];
  const starSlot = skyPoint(-0.158, -0.04), starPoints = STARS.map(([az, el]) => skyPoint(az, el));
  const starSprites = STARS.map(([, , s], i) => glowSprite(group, "#EAF2FF", 4.2 * s, [starPoints[i].x, starPoints[i].y, starPoints[i].z], 0.95));
  const lineMat = (opacity: number) => new THREE.LineBasicMaterial({ color: "#BFD4FF", transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const figure = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(starPoints.slice(0, -1).flatMap((p, i) => [p, starPoints[i + 1]])), lineMat(0.28));
  const bridge = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([starPoints[3], starSlot, starSlot, starPoints[5]]), lineMat(0));
  const freed = glowSprite(group, "#FFE9A6", 6.5, [starSlot.x, starSlot.y, starSlot.z], 0);
  figure.frustumCulled = bridge.frustumCulled = false;
  group.add(figure, bridge);


  // ── A wishing star now and then ──
  const wish = glowSprite(group, "#EAF6FF", 1, [0, 0, 0], 0), wishFrom = new THREE.Vector3(), wishTo = new THREE.Vector3();
  let wishAge = 9, wishIn = 5, slot = 0, freedAmount = 0, now = 0;

  const targetAtm = {
    zenith: new THREE.Color(NEUTRAL_ATMOSPHERE.zenith),
    mid: new THREE.Color(NEUTRAL_ATMOSPHERE.mid),
    low: new THREE.Color(NEUTRAL_ATMOSPHERE.low),
    haze: new THREE.Color(NEUTRAL_ATMOSPHERE.haze),
    fog: new THREE.Color(NEUTRAL_ATMOSPHERE.fog),
    auroraLow: new THREE.Color(NEUTRAL_ATMOSPHERE.auroraLow),
    auroraHigh: new THREE.Color(NEUTRAL_ATMOSPHERE.auroraHigh),
    hemiSky: new THREE.Color(NEUTRAL_ATMOSPHERE.hemiSky),
    hemiGround: new THREE.Color(NEUTRAL_ATMOSPHERE.hemiGround),
    moon: new THREE.Color(NEUTRAL_ATMOSPHERE.moon),
    keyLight: new THREE.Color(NEUTRAL_ATMOSPHERE.keyLight),
    waterDeep: new THREE.Color(NEUTRAL_ATMOSPHERE.waterDeep),
    waterShallow: new THREE.Color(NEUTRAL_ATMOSPHERE.waterShallow),
    inlayGlass: new THREE.Color(NEUTRAL_ATMOSPHERE.inlayGlass),
    inlayBrass: new THREE.Color(NEUTRAL_ATMOSPHERE.inlayBrass),
    lampHalo: new THREE.Color(NEUTRAL_ATMOSPHERE.lampHalo),
  };
  const liveLampHalo = new THREE.Color(NEUTRAL_ATMOSPHERE.lampHalo);
  let atmLerp = 0;
  const applyAtm = (alpha: number) => {
    const step = (live: THREE.Color, goal: THREE.Color) => { if (alpha >= 1) live.copy(goal); else live.lerp(goal, alpha); };
    step(skyUniforms.uZenith.value, targetAtm.zenith);
    step(skyUniforms.uMid.value, targetAtm.mid);
    step(skyUniforms.uLow.value, targetAtm.low);
    step(skyUniforms.uHaze.value, targetAtm.haze);
    step(fogColor, targetAtm.fog);
    step(skyUniforms.uAuroraLow.value, targetAtm.auroraLow);
    step(skyUniforms.uAuroraHigh.value, targetAtm.auroraHigh);
    step(hemi.color, targetAtm.hemiSky);
    step(hemi.groundColor, targetAtm.hemiGround);
    step(moonLight.color, targetAtm.moon);
    step(key.color, targetAtm.keyLight);
    step(waterUniforms.uDeep.value, targetAtm.waterDeep);
    step(waterUniforms.uShallow.value, targetAtm.waterShallow);
    step(waterUniforms.uGlow.value, targetAtm.inlayGlass);
    step(waterUniforms.uGlowHot.value, targetAtm.inlayBrass);
    step(liveLampHalo, targetAtm.lampHalo);
    for (const lamp of lamps) lamp.halo.material.color.copy(liveLampHalo);
  };

  return {
    starSlot,
    setFreedStar(amount) { freedAmount = amount; },
    setAtmosphere(atmosphere, immediate = false) {
      targetAtm.zenith.set(atmosphere.zenith);
      targetAtm.mid.set(atmosphere.mid);
      targetAtm.low.set(atmosphere.low);
      targetAtm.haze.set(atmosphere.haze);
      targetAtm.fog.set(atmosphere.fog);
      targetAtm.auroraLow.set(atmosphere.auroraLow);
      targetAtm.auroraHigh.set(atmosphere.auroraHigh);
      targetAtm.hemiSky.set(atmosphere.hemiSky);
      targetAtm.hemiGround.set(atmosphere.hemiGround);
      targetAtm.moon.set(atmosphere.moon);
      targetAtm.keyLight.set(atmosphere.keyLight);
      targetAtm.waterDeep.set(atmosphere.waterDeep);
      targetAtm.waterShallow.set(atmosphere.waterShallow);
      targetAtm.inlayGlass.set(atmosphere.inlayGlass);
      targetAtm.inlayBrass.set(atmosphere.inlayBrass);
      targetAtm.lampHalo.set(atmosphere.lampHalo);
      if (immediate) { applyAtm(1); atmLerp = 0; }
      else atmLerp = 1;
    },
    ripple(x, z, strength) { ripples[slot].set(x, z, now, strength); slot = (slot + 1) % ripples.length; },
    update(dt, time, motion, mood, px, hero, foe) {
      if (atmLerp > 0) {
        applyAtm(1 - Math.exp(-2.6 * dt));
        atmLerp = Math.max(0, atmLerp - dt * 0.5);
        if (atmLerp === 0) applyAtm(1);
      }
      waterUniforms.uFeet.value.set(hero.x, hero.z, foe?.x ?? 100, foe?.z ?? 100);
      now = time;
      skyUniforms.uTime.value = waterUniforms.uTime.value = lightMat.uniforms.uTime.value = time;
      lightMat.uniforms.uPx.value = px;
      skyUniforms.uAurora.value = mood.aurora; skyUniforms.uGold.value = mood.gold; skyUniforms.uDim.value = waterUniforms.uDim.value = mood.dim; skyUniforms.uPulse.value = mood.pulse;
      waterUniforms.uInlay.value = mood.inlay + Math.sin(time * 0.8) * 0.06;
      hemi.intensity = 0.85 * (1 - mood.dim * 0.3) + mood.pulse * 0.34;
      key.intensity = 0.82 * (1 - mood.dim * 0.45) + mood.gold * 0.45;
      moonLight.intensity = 2.1 + mood.pulse * 0.72;
      for (const lamp of lamps) { lamp.swing.rotation.set(Math.sin(time * 0.9 + lamp.seed) * 0.07 * motion, 0, Math.sin(time * 0.7 + lamp.seed * 2) * 0.09 * motion); lamp.halo.material.opacity = (0.56 + Math.sin(time * 2.3 + lamp.seed) * 0.08 * motion) * (1 - mood.dim * 0.45) + mood.gold * 0.15; }
      starSprites.forEach((s, i) => { s.material.opacity = Math.min(1, 0.72 + Math.sin(time * 1.3 + i * 1.9) * 0.2 * motion + mood.gather * 0.5); s.scale.setScalar(4.2 * STARS[i][2] * (1 + mood.gather * 0.7 + mood.gold * 0.2)); });
      figure.material.opacity = 0.26 + mood.gather * 0.55 + mood.gold * 0.2;
      bridge.material.opacity = freedAmount * 0.45;
      freed.material.opacity = freedAmount; freed.scale.setScalar(6.5 * (0.7 + freedAmount * 0.3) * (1 + Math.sin(time * 2.1) * 0.08 * motion));
      wishIn -= dt * (motion > 0.6 ? 1 : 0);
      if (wishIn < 0) { wishIn = 8 + Math.random() * 9; wishAge = 0; const az = -0.5 + Math.random() * 0.9, el = -0.05 + Math.random() * 0.03; wishFrom.copy(skyPoint(az, el)); wishTo.copy(skyPoint(az + 0.16, el - 0.05)); }
      wishAge += dt;
      wish.visible = wishAge < 0.7;
      if (wish.visible) { const u = wishAge / 0.7; wish.position.lerpVectors(wishFrom, wishTo, u); wish.scale.setScalar(5 * Math.sin(Math.PI * u) + 0.5); wish.material.opacity = Math.sin(Math.PI * u) * 0.9; }
    },
    resize(width, height) { water.getRenderTarget().setSize(Math.max(64, Math.round(width)), Math.max(64, Math.round(height))); },
    frameSky(pitch, portrait) {
      skyUniforms.uHorizon.value = pitch - 0.063;
      moon.copy(bearing(-0.018 - portrait * 0.043, 0.208 - pitch));
      starSlot.copy(skyPoint(-0.128, 0.274 - pitch));
      STARS.forEach(([az, el], i) => {
        starPoints[i].copy(skyPoint(az * 0.8, el + 0.084 - pitch));
        starSprites[i].position.copy(starPoints[i]);
      });
      freed.position.copy(starSlot);
      figure.geometry.setFromPoints(starPoints.slice(0, -1).flatMap((p, i) => [p, starPoints[i + 1]]));
      bridge.geometry.setFromPoints([starPoints[3], starSlot, starSlot, starPoints[5]]);
    },
    dispose() { water.dispose(); },
  };
}
