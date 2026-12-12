import * as THREE from "three";
import { limb, soften } from "./sanctuary-kit";
import { TAU, clamp01, fuse, lathe, tinted } from "./sanctuary-geom";
import {
  GOLDEN_ANGLE,
  curledLeafGeo,
  heightFlex,
  sculptedBudGeo,
  shadeBark,
  tagBotanical,
} from "./sanctuary-plant-geom-primitives";

const { smoothstep } = THREE.MathUtils;

/** Stage 1 (`seed`): nestled heirloom seed with split husk cup, soil rootlets, curling plumule & baby leaves. */
export function buildSeedPlantGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Plump sculpted heirloom seed nestled slightly tilted in the loam
  const seedBody = lathe(
    [
      [0, -0.03],
      [0.145, 0.01],
      [0.195, 0.11],
      [0.17, 0.22],
      [0.095, 0.31],
      [0, 0.35],
    ],
    18,
  );
  const sp = seedBody.attributes.position;
  for (let i = 0; i < sp.count; i += 1) {
    const x = sp.getX(i);
    const y = sp.getY(i);
    const z = sp.getZ(i);
    const flute = 1 + 0.055 * Math.cos(6 * Math.atan2(z, x)) * Math.sin(clamp01(y / 0.35) * Math.PI);
    sp.setXYZ(i, x * flute, y, z * flute * 0.94);
  }
  soften(seedBody);
  seedBody.rotateZ(-0.18).rotateY(0.35);
  tinted(seedBody, (x, y, _z, c) => {
    const u = clamp01(y / 0.34);
    c.setRGB(0.62, 0.48, 0.4).lerp(new THREE.Color(1.14, 0.98, 0.78), smoothstep(u, 0.05, 0.88) + Math.max(0, x) * 0.6);
  });
  tagBotanical(seedBody, 0.0, heightFlex(0, 0.35, 0, 0.12));
  parts.push(seedBody);

  // Scalloped outer husk cupule cradling the seed base
  const cup = lathe(
    [
      [0, -0.04],
      [0.165, 0.0],
      [0.215, 0.095],
      [0.205, 0.16],
      [0.168, 0.155],
    ],
    16,
  );
  soften(cup);
  cup.rotateZ(-0.18).rotateY(0.35);
  tinted(cup, (_x, y, _z, c) => {
    c.setRGB(0.48, 0.38, 0.32).lerp(new THREE.Color(0.8, 0.68, 0.56), clamp01(y / 0.16));
  });
  tagBotanical(cup, 0.0, 0.04);
  parts.push(cup);

  // 4 tender anchoring rootlets gripping the loam cushion
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * TAU + 0.42;
    const root = limb(
      [
        [Math.cos(a) * 0.1, 0.03, Math.sin(a) * 0.1],
        [Math.cos(a) * 0.21, 0.005, Math.sin(a) * 0.21],
        [Math.cos(a + 0.22) * 0.29, -0.04, Math.sin(a + 0.22) * 0.29],
      ],
      (u) => 0.022 * (1 - u * 0.72),
      6,
      5,
    );
    shadeBark(root, -0.04, 0.04);
    tagBotanical(root, 0.0, 0);
    parts.push(root);
  }

  // Graceful curling plumule shoot rising out of the seed cleft
  const shoot = limb(
    [
      [0.02, 0.24, 0.01],
      [0.065, 0.36, 0.03],
      [0.04, 0.47, 0.02],
      [0.015, 0.55, 0.005],
    ],
    (u) => 0.026 * (1 - u * 0.45),
    12,
    7,
  );
  tinted(shoot, (_x, y, _z, c) => {
    c.setRGB(0.68, 0.82, 0.58).lerp(new THREE.Color(1.12, 1.18, 0.84), clamp01((y - 0.24) / 0.32));
  });
  tagBotanical(shoot, 0.5, heightFlex(0.22, 0.56, 0.12, 0.92));
  parts.push(shoot);

  // 3 unfolding baby cotyledon leaves fanning from the plumule
  const leafSpecs: Array<[number, number, number, number]> = [
    [0.45, 0.34, 0.22, 0.82],
    [2.55, 0.37, 0.2, 0.76],
    [4.65, 0.41, 0.16, 0.68],
  ];
  for (const [yaw, y, len, tilt] of leafSpecs) {
    const leaf = curledLeafGeo(len * 0.4, len, len * 0.28, len * 0.06, 0.36, 5);
    leaf.rotateX(tilt);
    leaf.rotateY(yaw);
    leaf.translate(0.04, y, 0.015);
    tagBotanical(leaf, 0.5, heightFlex(0.24, 0.62, 0.28, 0.96));
    parts.push(leaf);
  }

  // Dew-kissed emerging apical spark bud
  const bud = sculptedBudGeo(0.058, 0.145, 5);
  bud.rotateZ(0.14).translate(0.02, 0.51, 0.01);
  tagBotanical(bud, 1.0, 0.98);
  parts.push(bud);

  return fuse(parts, true);
}

/** Stage 2 (`sprout`): buoyant S-curving stem, spiral side tendril, 6 phyllotactic curled leaves & swelling bud. */
export function buildSproutPlantGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Flared root collar gripping the soil
  const collar = lathe(
    [
      [0.12, -0.04],
      [0.095, 0.01],
      [0.064, 0.06],
      [0.05, 0.12],
    ],
    12,
  );
  soften(collar);
  shadeBark(collar, -0.04, 0.12);
  tagBotanical(collar, 0.0, 0.02);
  parts.push(collar);

  // Graceful S-curving main stem
  const stem = limb(
    [
      [0, 0.02, 0],
      [-0.045, 0.28, 0.02],
      [0.055, 0.58, -0.015],
      [0.04, 0.87, 0.02],
    ],
    (u) => 0.052 * (1 - u * 0.58),
    18,
    8,
  );
  tinted(stem, (_x, y, _z, c) => {
    const u = clamp01(y / 0.88);
    c.setRGB(0.68, 0.72, 0.56).lerp(new THREE.Color(1.08, 1.14, 0.86), u);
  });
  tagBotanical(stem, (_x, y) => 0.12 + 0.38 * smoothstep(y, 0.04, 0.32), heightFlex(0, 0.92, 0, 0.96));
  parts.push(stem);

  // Curling fiddlehead side tendril
  const tendril = limb(
    [
      [-0.02, 0.36, 0.01],
      [-0.14, 0.48, 0.08],
      [-0.22, 0.58, 0.11],
      [-0.19, 0.65, 0.07],
      [-0.14, 0.62, 0.05],
    ],
    (u) => 0.018 * (1 - u * 0.65),
    14,
    5,
  );
  tinted(tendril, (_x, y, _z, c) => {
    c.setRGB(0.72, 0.88, 0.62).lerp(new THREE.Color(1.16, 1.2, 0.86), clamp01((y - 0.35) / 0.3));
  });
  tagBotanical(tendril, 0.5, heightFlex(0.3, 0.75, 0.38, 0.95));
  parts.push(tendril);

  // 6 volumetric curled leaves spiraling up the stem in phyllotaxis
  const leaves: Array<{ y: number; ox: number; oz: number; len: number; halfW: number; tilt: number }> = [
    { y: 0.12, ox: -0.01, oz: 0.01, len: 0.36, halfW: 0.125, tilt: 1.02 },
    { y: 0.24, ox: -0.03, oz: 0.015, len: 0.34, halfW: 0.115, tilt: 0.94 },
    { y: 0.4, ox: 0.01, oz: 0.0, len: 0.31, halfW: 0.105, tilt: 0.84 },
    { y: 0.54, ox: 0.04, oz: -0.01, len: 0.27, halfW: 0.095, tilt: 0.74 },
    { y: 0.7, ox: 0.045, oz: 0.005, len: 0.23, halfW: 0.082, tilt: 0.56 },
    { y: 0.8, ox: 0.04, oz: 0.015, len: 0.18, halfW: 0.068, tilt: 0.44 },
  ];
  leaves.forEach((lf, idx) => {
    const yaw = idx * GOLDEN_ANGLE + 0.4;
    const blade = curledLeafGeo(lf.halfW, lf.len, lf.len * 0.28, lf.len * 0.08, 0.34, 6);
    blade.rotateX(lf.tilt);
    blade.rotateY(yaw);
    blade.translate(lf.ox, lf.y, lf.oz);
    tagBotanical(blade, 0.5, heightFlex(0.05, 0.96, 0.16, 1.0));
    parts.push(blade);
  });

  // Cupped calyx sepals + swelling terminal bud at the apex
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * TAU + 0.35;
    const sepal = curledLeafGeo(0.042, 0.135, 0.035, 0.012, 0.32, 3);
    sepal.rotateX(0.42);
    sepal.rotateY(a);
    sepal.translate(0.04, 0.84, 0.02);
    tagBotanical(sepal, 0.5, 0.94);
    parts.push(sepal);
  }
  const bud = sculptedBudGeo(0.072, 0.185, 5);
  bud.rotateZ(-0.1).translate(0.04, 0.84, 0.02);
  tagBotanical(bud, 1.0, 0.98);
  parts.push(bud);

  return fuse(parts, true);
}
