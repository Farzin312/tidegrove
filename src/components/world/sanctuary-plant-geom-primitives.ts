import * as THREE from "three";
import { limb, rnd, soften, swell } from "./sanctuary-kit";
import { TAU, clamp01, fuse, lathe, tinted } from "./sanctuary-geom";

const { smoothstep } = THREE.MathUtils;

export const GOLDEN_ANGLE = 2.399963229728653;

/** Encodes botanical material channel (`uv.x`) and bend flexibility (`uv.y`) across every vertex. */
export function tagBotanical<G extends THREE.BufferGeometry>(
  geo: G,
  channel: number | ((x: number, y: number, z: number) => number),
  flex: number | ((x: number, y: number, z: number) => number),
): G {
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    uv[i * 2] = clamp01(typeof channel === "function" ? channel(x, y, z) : channel);
    uv[i * 2 + 1] = clamp01(typeof flex === "function" ? flex(x, y, z) : flex);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** Smooth height-based flexibility mapping from soil anchor `y0` to tip `y1`. */
export const heightFlex = (y0: number, y1: number, floor = 0, ceil = 1) => {
  const span = Math.max(0.001, y1 - y0);
  return (_x: number, y: number) => floor + (ceil - floor) * clamp01((y - y0) / span);
};

/**
 * Volumetric folded and curling botanical leaf blade growing along +Y from origin.
 * Features a cupped central keel, natural outward arch, subtle tip twist, and sunlit midrib shading.
 */
export function curledLeafGeo(
  halfWidth: number,
  length: number,
  arch: number,
  curl = 0.04,
  cup = 0.34,
  rows = 6,
  cols = rows <= 3 ? 2 : 4,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(2, 1, cols, rows).translate(0, 0.5, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const s = p.getX(i); // -1..1 across width
    const t = p.getY(i); // 0..1 base to tip
    const profile = Math.sin(Math.PI * t ** 0.76) ** 0.84;
    const w = halfWidth * profile;
    const keel = Math.abs(s) * w * cup;
    const bend = arch * t * t + curl * t * t * t;
    const twist = s * w * 0.14 * t * t;
    p.setXYZ(i, s * w, t * length - Math.abs(arch) * 0.14 * t * t * t, keel + bend + twist);
  }
  geo.computeVertexNormals();
  tinted(geo, (x, y, _z, c) => {
    const u = clamp01(y / Math.max(0.01, length));
    const rib = 1 - smoothstep(Math.abs(x), 0.005, halfWidth * 0.36);
    c.setRGB(0.58, 0.68, 0.62)
      .lerp(new THREE.Color(1.06, 1.08, 0.92), smoothstep(u, 0.08, 0.9))
      .lerp(new THREE.Color(1.26, 1.24, 1.0), rib * 0.32);
  });
  return geo;
}

/**
 * Sculpted spoon-cupped blossom petal with outward tip recurve and luminous throat-to-edge shading.
 */
export function cuppedPetalGeo(
  halfWidth: number,
  length: number,
  cupDepth: number,
  recurve: number,
  rows = 5,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(2, 1, 4, rows).translate(0, 0.5, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const s = p.getX(i);
    const t = p.getY(i);
    const profile = Math.sin(Math.PI * t ** 0.64) ** 0.72;
    const w = halfWidth * profile;
    const bowl = (1 - s * s) * cupDepth * Math.sin(Math.PI * t);
    const curlOut = recurve * t * t * (0.55 + 0.45 * t);
    p.setXYZ(i, s * w, t * length, -bowl + curlOut);
  }
  geo.computeVertexNormals();
  tinted(geo, (x, y, _z, c) => {
    const u = clamp01(y / Math.max(0.01, length));
    const edge = smoothstep(Math.abs(x), halfWidth * 0.35, halfWidth * 0.95);
    c.setRGB(0.84, 0.64, 0.62)
      .lerp(new THREE.Color(1.16, 1.12, 1.06), smoothstep(u, 0.05, 0.78))
      .lerp(new THREE.Color(1.26, 1.18, 1.08), edge * 0.22);
  });
  return geo;
}

/** Sculpted pleated teardrop flower/spark bud growing along +Y from origin. */
export function sculptedBudGeo(radius: number, height: number, pleats = 5): THREE.BufferGeometry {
  const geo = lathe(
    [
      [0, 0],
      [radius * 0.68, height * 0.14],
      [radius * 1.02, height * 0.38],
      [radius * 0.84, height * 0.68],
      [radius * 0.34, height * 0.9],
      [0, height],
    ],
    14,
  );
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const u = clamp01(y / Math.max(0.01, height));
    const rib = 1 + 0.08 * Math.cos(pleats * Math.atan2(z, x)) * Math.sin(Math.PI * u);
    p.setXYZ(i, x * rib, y, z * rib);
  }
  soften(geo);
  tinted(geo, (_x, y, _z, c) => {
    const u = clamp01(y / Math.max(0.01, height));
    c.setRGB(0.76, 0.72, 0.74).lerp(new THREE.Color(1.22, 1.18, 1.06), smoothstep(u, 0.15, 0.95));
  });
  return geo;
}

/** Miniature heirloom hanging fruit/pod (lathed body + slender curved stalk) hanging down from origin. */
export function hangingFruitGeo(scale: number): THREE.BufferGeometry {
  const body = lathe(
    [
      [0, -0.15 * scale],
      [0.048 * scale, -0.135 * scale],
      [0.068 * scale, -0.095 * scale],
      [0.036 * scale, -0.05 * scale],
      [0, -0.036 * scale],
    ],
    9,
  );
  soften(body);
  tinted(body, (x, y, z, c) => {
    const u = clamp01((y + 0.15 * scale) / (0.12 * scale));
    const cheek = smoothstep(x + 0.35 * z, -0.02 * scale, 0.06 * scale);
    c.setRGB(0.84, 0.68, 0.56)
      .lerp(new THREE.Color(1.22, 1.12, 0.88), u * 0.7)
      .lerp(new THREE.Color(1.28, 0.98, 0.8), cheek * 0.35);
  });
  tagBotanical(body, 1.0, 0.9);

  const stalk = limb(
    [
      [0, 0.008 * scale, 0],
      [0.01 * scale, -0.022 * scale, 0.006 * scale],
      [0, -0.045 * scale, 0],
    ],
    () => 0.007 * scale,
    5,
    5,
  );
  tinted(stalk, (_x, _y, _z, c) => c.setRGB(0.74, 0.66, 0.58));
  tagBotanical(stalk, 0.0, 0.85);
  return fuse([body, stalk], true);
}

/** Sunlit wooden bark shading helper for `limb` trunks and branches. */
export function shadeBark<G extends THREE.BufferGeometry>(geo: G, yMin: number, yMax: number): G {
  const span = Math.max(0.01, yMax - yMin);
  return tinted(geo, (x, y, z, c) => {
    const u = clamp01((y - yMin) / span);
    const sun = smoothstep(x * 0.6 + z * 0.4, -0.18, 0.18);
    c.setRGB(0.62, 0.54, 0.48)
      .lerp(new THREE.Color(0.98, 0.9, 0.8), u * 0.55 + sun * 0.35);
  });
}

/** Builds a sculpted miniature tree foliage cushion ringed with crisp outward-curling silhouette leaves. */
export function foliageCushionGeo(
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  leafCount: number,
  seed: number,
  yMax: number,
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const bulk = swell(new THREE.SphereGeometry(1, 12, 8), 0.16, 3.2, seed)
    .scale(rx, ry, rz)
    .translate(cx, cy, cz);
  tinted(bulk, (x, y, z, c) => {
    const t = clamp01((y - (cy - ry)) / Math.max(0.02, ry * 2));
    const grain = 0.06 * Math.sin(x * 11 + z * 9);
    c.setRGB(0.48, 0.62, 0.66)
      .lerp(new THREE.Color(0.94, 1.0, 0.86), smoothstep(t, 0.08, 0.58))
      .lerp(new THREE.Color(1.24, 1.22, 0.88), smoothstep(t, 0.54, 1.0) * 0.85);
    c.offsetHSL(0, 0, grain * 0.25);
  });
  tagBotanical(bulk, 0.5, heightFlex(0.25, yMax, 0.45, 0.98));
  parts.push(bulk);

  for (let i = 0; i < leafCount; i += 1) {
    const h = THREE.MathUtils.lerp(-0.42, 0.86, (i + 0.5) / leafCount);
    const a = i * GOLDEN_ANGLE + seed * 1.7;
    const ringR = Math.sqrt(Math.max(0.05, 1 - h * h));
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const len = (0.14 + rnd(seed * 17 + i) * 0.07) * Math.max(rx, rz) * 2.2;
    const leaf = curledLeafGeo(len * 0.34, len, len * 0.26, len * 0.08, 0.32, 3);
    leaf.rotateX(0.92 - h * 0.55);
    leaf.rotateY(Math.atan2(dx, dz));
    leaf.translate(cx + dx * ringR * rx * 0.84, cy + h * ry * 0.86, cz + dz * ringR * rz * 0.84);
    tagBotanical(leaf, 0.5, heightFlex(0.25, yMax, 0.5, 1.0));
    parts.push(leaf);
  }
  return parts;
}

/** Builds a multi-petal volumetric cupped flower head centered at origin and aimed along +Y. */
export function blossomHeadGeo(
  petalCount: number,
  outerLen: number,
  outerHalfW: number,
  hasInnerRing: boolean,
  flexBase: number,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Cupped green calyx sepals underneath
  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * TAU + 0.3;
    const sepal = curledLeafGeo(outerHalfW * 0.45, outerLen * 0.56, outerLen * 0.16, 0.01, 0.28, 3);
    sepal.rotateX(1.18);
    sepal.rotateY(a);
    sepal.translate(0, -0.015, 0);
    tagBotanical(sepal, 0.5, flexBase);
    parts.push(sepal);
  }

  // Outer petal whorl
  for (let k = 0; k < petalCount; k += 1) {
    const a = (k / petalCount) * TAU;
    const petal = cuppedPetalGeo(outerHalfW, outerLen, outerLen * 0.16, outerLen * 0.22, 5);
    petal.rotateX(1.06 + (k % 2) * 0.08);
    petal.rotateY(a);
    tagBotanical(petal, 1.0, Math.min(1, flexBase + 0.04));
    parts.push(petal);
  }

  // Optional inner spiral petal whorl for the hero bloom
  if (hasInnerRing) {
    const innerCount = Math.max(4, petalCount - 1);
    for (let k = 0; k < innerCount; k += 1) {
      const a = (k / innerCount) * TAU + Math.PI / petalCount;
      const petal = cuppedPetalGeo(outerHalfW * 0.78, outerLen * 0.72, outerLen * 0.18, outerLen * 0.12, 4);
      petal.rotateX(0.58 + (k % 2) * 0.06);
      petal.rotateY(a);
      petal.translate(0, 0.015, 0);
      tagBotanical(petal, 1.0, Math.min(1, flexBase + 0.06));
      parts.push(petal);
    }
  }

  // Warm domed stamen heart
  const heartR = outerLen * 0.26;
  const heart = new THREE.SphereGeometry(heartR, 12, 8).scale(1, 0.68, 1).translate(0, heartR * 0.35, 0);
  tinted(heart, (_x, y, _z, c) => {
    const t = clamp01(y / Math.max(0.01, heartR));
    c.setRGB(1.15, 0.84, 0.38).lerp(new THREE.Color(1.42, 1.24, 0.68), t);
  });
  tagBotanical(heart, 1.0, flexBase);
  parts.push(heart);

  return fuse(parts, true);
}
