import * as THREE from "three";
import { limb, soften, type Vec3Tuple } from "./sanctuary-kit";
import { TAU, clamp01, fuse, lathe, tinted } from "./sanctuary-geom";
import {
  blossomHeadGeo,
  cuppedPetalGeo,
  curledLeafGeo,
  heightFlex,
  sculptedBudGeo,
  tagBotanical,
} from "./sanctuary-plant-geom-primitives";
import { crystalPrismGeo } from "./sanctuary-plant-geom-crystal";

const { smoothstep } = THREE.MathUtils;

/** `spark_acorn`: pair of glossy acorns in textured cupules nestled between scalloped oak leaves. */
export function buildAcornCrownGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 2; k += 1) {
    const side = k === 0 ? -1 : 1;
    const nut = lathe(
      [
        [0, 0],
        [0.068, 0.03],
        [0.082, 0.095],
        [0.065, 0.165],
        [0.025, 0.205],
        [0, 0.225],
      ],
      14,
    );
    soften(nut);
    tinted(nut, (_x, y, _z, c) => c.setRGB(0.84, 0.64, 0.42).lerp(new THREE.Color(1.25, 1.12, 0.78), clamp01(y / 0.22)));
    tagBotanical(nut, 1.0, 0.75);

    const cap = lathe(
      [
        [0, -0.005],
        [0.08, 0.015],
        [0.094, 0.068],
        [0.082, 0.092],
      ],
      14,
    );
    soften(cap);
    tinted(cap, (_x, y, _z, c) => c.setRGB(0.56, 0.44, 0.34).lerp(new THREE.Color(0.86, 0.72, 0.56), clamp01(y / 0.09)));
    tagBotanical(cap, 0.0, 0.65);

    const pair = fuse([nut, cap], true);
    pair.rotateZ(side * 0.34).rotateY(k * 1.1).translate(side * 0.065, -0.02, side * 0.02);
    parts.push(pair);
  }

  for (let k = 0; k < 3; k += 1) {
    const a = (k / 3) * TAU + 0.5;
    const oakLeaf = curledLeafGeo(0.085, 0.24, 0.075, 0.02, 0.36, 4);
    oakLeaf.rotateX(0.95).rotateY(a).translate(0, -0.02, 0);
    tagBotanical(oakLeaf, 0.5, 0.9);
    parts.push(oakLeaf);
  }
  return fuse(parts, true);
}

/** `venture_sunflower`: bold layered ray-petal sunburst corona around a domed golden-dark seed disc. */
export function buildSunflowerCrownGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const disc = new THREE.SphereGeometry(0.115, 14, 10).scale(1, 0.46, 1).translate(0, 0.055, 0);
  tinted(disc, (x, y, z, c) => {
    const r = Math.hypot(x, z) / 0.115;
    c.setRGB(0.42, 0.28, 0.18).lerp(new THREE.Color(0.76, 0.54, 0.28), smoothstep(r, 0.35, 1.0) + y * 2.0);
  });
  tagBotanical(disc, 0.0, 0.72);
  parts.push(disc);

  const rays = 10;
  for (let k = 0; k < rays; k += 1) {
    const a = (k / rays) * TAU;
    const ray = cuppedPetalGeo(0.052, 0.22 + (k % 2) * 0.025, 0.022, 0.04, 4);
    ray.rotateX(1.22 + (k % 2) * 0.1).rotateY(a).translate(0, 0.04, 0);
    tagBotanical(ray, 1.0, 0.95);
    parts.push(ray);
  }

  const head = fuse(parts, true);
  head.rotateX(0.28);
  return head;
}

/** `story_moonpetal`: sweeping crescent-curled silver-lavender petals with 2 hanging bell-buds. */
export function buildMoonpetalCrownGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k += 1) {
    const a = (k / 3) * TAU;
    const crescent = cuppedPetalGeo(0.088, 0.3, 0.065, -0.05, 5);
    crescent.rotateZ(0.22).rotateX(0.54).rotateY(a);
    tagBotanical(crescent, 1.0, 0.92);
    parts.push(crescent);
  }
  // 2 delicate pendant lantern-bells arcing outward
  for (let k = 0; k < 2; k += 1) {
    const side = k === 0 ? -1 : 1;
    const arch = limb(
      [
        [0, 0.04, 0],
        [side * 0.11, 0.12, side * 0.05],
        [side * 0.19, 0.04, side * 0.09],
      ],
      () => 0.011,
      7,
      5,
    );
    tinted(arch, (_x, _y, _z, c) => c.setRGB(0.84, 0.92, 0.88));
    tagBotanical(arch, 0.5, 0.9);
    parts.push(arch);

    const bell = lathe(
      [
        [0, 0.01],
        [0.028, -0.01],
        [0.044, -0.055],
        [0.062, -0.1],
        [0.042, -0.09],
      ],
      10,
    );
    soften(bell);
    tinted(bell, (_x, y, _z, c) => c.setRGB(1.18, 1.12, 1.28).lerp(new THREE.Color(0.86, 0.78, 1.05), clamp01(-y / 0.1)));
    bell.translate(side * 0.19, 0.04, side * 0.09);
    tagBotanical(bell, 1.0, 0.98);
    parts.push(bell);
  }
  return fuse(parts, true);
}

/** `philosophy_sage`: vertical whorled herb inquiry spire with 3 tiers of cupped bracts & twin curling tendrils. */
export function buildSageCrownGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const spire = limb(
    [
      [0, -0.02, 0],
      [0.018, 0.14, 0.01],
      [-0.012, 0.3, -0.008],
      [0, 0.42, 0],
    ],
    (u) => 0.022 * (1 - u * 0.65),
    10,
    6,
  );
  tinted(spire, (_x, y, _z, c) => c.setRGB(0.76, 0.88, 0.84).lerp(new THREE.Color(1.08, 1.18, 1.12), clamp01(y / 0.42)));
  tagBotanical(spire, 0.5, heightFlex(0, 0.42, 0.6, 1.0));
  parts.push(spire);

  for (let tier = 0; tier < 3; tier += 1) {
    const y = 0.06 + tier * 0.11;
    const s = 1 - tier * 0.22;
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * TAU + tier * 0.78;
      const bract = cuppedPetalGeo(0.046 * s, 0.125 * s, 0.026 * s, 0.018 * s, 3);
      bract.rotateX(0.68).rotateY(a).translate(0, y, 0);
      tagBotanical(bract, 1.0, 0.78 + tier * 0.08);
      parts.push(bract);
    }
  }
  const tip = sculptedBudGeo(0.036, 0.1, 4);
  tip.translate(0, 0.38, 0);
  tagBotanical(tip, 1.0, 1.0);
  parts.push(tip);

  return fuse(parts, true);
}

/** `private_crystal` (readable): faceted frost-petal calyx cradling a slender luminous dewdrop crystal. */
export function buildCrystalCrownGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const center = crystalPrismGeo(0.048, 0.3, 0.32);
  center.translate(0, -0.02, 0);
  parts.push(center);

  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * TAU;
    const shard = crystalPrismGeo(0.032, 0.2, 0.36);
    shard.rotateX(0.58).rotateY(a).translate(0, -0.01, 0);
    parts.push(shard);
  }
  return fuse(parts, true);
}

/** `hybrid_graft`: intertwined twin-spiral bicolour graft shoots bearing paired crossed blossoms & berries. */
export function buildHybridCrownGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 2; k += 1) {
    const offset = k * Math.PI;
    const spiral = limb(
      Array.from({ length: 7 }, (_, j): Vec3Tuple => {
        const u = j / 6;
        const a = offset + u * Math.PI * 1.35;
        const r = 0.075 * (1 - u * 0.35);
        return [Math.cos(a) * r, -0.04 + u * 0.28, Math.sin(a) * r];
      }),
      (u) => 0.016 * (1 - u * 0.45),
      12,
      5,
    );
    tinted(spiral, (_x, y, _z, c) =>
      c.setRGB(k === 0 ? 0.95 : 0.72, k === 0 ? 0.8 : 0.92, k === 0 ? 0.72 : 0.8).multiplyScalar(0.85 + clamp01(y / 0.26) * 0.3),
    );
    tagBotanical(spiral, k === 0 ? 0.25 : 0.5, 0.82);
    parts.push(spiral);

    const tipA = offset + Math.PI * 1.35;
    const tipR = 0.05;
    const miniBloom = blossomHeadGeo(5, 0.135, 0.058, false, 0.96);
    miniBloom
      .rotateX(0.38)
      .rotateY(tipA)
      .translate(Math.cos(tipA) * tipR, 0.24, Math.sin(tipA) * tipR);
    parts.push(miniBloom);
  }
  return fuse(parts, true);
}
