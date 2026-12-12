import * as THREE from "three";
import { limb, soften, type Vec3Tuple } from "./sanctuary-kit";
import { TAU, clamp01, fuse, lathe, tinted } from "./sanctuary-geom";
import {
  GOLDEN_ANGLE,
  blossomHeadGeo,
  curledLeafGeo,
  foliageCushionGeo,
  hangingFruitGeo,
  heightFlex,
  sculptedBudGeo,
  shadeBark,
  tagBotanical,
} from "./sanctuary-plant-geom-primitives";

const { smoothstep } = THREE.MathUtils;

/** Stage 3 (`sapling`): root-flared young woody trunk, 3 arching branches, leafy whorls & swelling branch buds. */
export function buildSaplingPlantGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 4 gripping surface root buttresses
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * TAU + 0.25;
    const root = limb(
      [
        [Math.cos(a) * 0.05, 0.14, Math.sin(a) * 0.05],
        [Math.cos(a) * 0.17, 0.045, Math.sin(a) * 0.17],
        [Math.cos(a + 0.14) * 0.28, -0.04, Math.sin(a + 0.14) * 0.28],
      ],
      (u) => 0.042 * (1 - u * 0.68),
      7,
      6,
    );
    shadeBark(root, -0.04, 0.16);
    tagBotanical(root, 0.0, 0);
    parts.push(root);
  }

  // Sinuous tapering main sapling trunk
  const trunk = limb(
    [
      [0, -0.02, 0],
      [-0.04, 0.34, 0.03],
      [0.05, 0.72, -0.02],
      [0.02, 1.12, 0.01],
    ],
    (u) => 0.088 * (1 - u * 0.62),
    18,
    8,
  );
  shadeBark(trunk, 0, 1.12);
  tagBotanical(trunk, 0.0, heightFlex(0.06, 1.32, 0, 0.88));
  parts.push(trunk);

  // 3 graceful arching side branches with radial leaf sprays + branch buds
  const branches: Array<{ start: Vec3Tuple; mid: Vec3Tuple; tip: Vec3Tuple; puffR: number }> = [
    { start: [0.01, 0.56, 0.0], mid: [0.22, 0.74, 0.14], tip: [0.38, 0.88, 0.23], puffR: 0.21 },
    { start: [0.02, 0.72, -0.01], mid: [-0.21, 0.9, 0.13], tip: [-0.36, 1.04, 0.21], puffR: 0.22 },
    { start: [0.03, 0.84, -0.01], mid: [-0.04, 1.02, -0.22], tip: [-0.07, 1.16, -0.35], puffR: 0.2 },
  ];

  branches.forEach((b, idx) => {
    const arm = limb([b.start, b.mid, b.tip], (u) => 0.04 * (1 - u * 0.62), 10, 6);
    shadeBark(arm, 0.5, 1.2);
    tagBotanical(arm, (_x, y) => 0.18 * smoothstep(y, 0.75, 1.18), heightFlex(0.12, 1.34, 0.2, 0.92));
    parts.push(arm);

    // Compact sculpted inner leaf cushion + 6 radial curling leaves at branch end
    parts.push(...foliageCushionGeo(b.tip[0], b.tip[1] + 0.04, b.tip[2], b.puffR, b.puffR * 0.76, b.puffR, 6, idx + 3, 1.34));

    // Swelling colored bud nestled near each branch tip
    const bud = sculptedBudGeo(0.052, 0.13, 5);
    const outYaw = Math.atan2(b.tip[0], b.tip[2]);
    bud.rotateX(0.32).rotateY(outYaw).translate(b.tip[0] * 1.04, b.tip[1] + 0.08, b.tip[2] * 1.04);
    tagBotanical(bud, 1.0, 0.94);
    parts.push(bud);
  });

  // Energetic rising crown cushion + top shoot leaves
  parts.push(...foliageCushionGeo(0.02, 1.15, 0.01, 0.26, 0.2, 0.25, 8, 11, 1.34));

  // Basal sprout leaves hugging lower trunk
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * TAU + 0.6;
    const blade = curledLeafGeo(0.085, 0.26, 0.08, 0.02, 0.34, 4);
    blade.rotateX(0.95).rotateY(a).translate(Math.cos(a) * 0.06, 0.24 + (k % 2) * 0.09, Math.sin(a) * 0.06);
    tagBotanical(blade, 0.5, heightFlex(0.1, 1.34, 0.16, 0.5));
    parts.push(blade);
  }

  return fuse(parts, true);
}

/** Stage 4 (`tree`): gnarled miniature heirloom orchard tree with buttress roots, spreading boughs, layered canopy & hanging fruits. */
export function buildTreePlantGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 5 gnarled root buttresses anchoring the tree
  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * TAU + 0.18;
    const root = limb(
      [
        [Math.cos(a) * 0.08, 0.22, Math.sin(a) * 0.08],
        [Math.cos(a) * 0.24, 0.07, Math.sin(a) * 0.24],
        [Math.cos(a + 0.16) * 0.38, -0.04, Math.sin(a + 0.16) * 0.38],
      ],
      (u) => 0.064 * (1 - u * 0.66),
      8,
      6,
    );
    shadeBark(root, -0.04, 0.25);
    tagBotanical(root, 0.0, 0);
    parts.push(root);
  }

  // Expressive sculpted winding trunk
  const trunk = limb(
    [
      [0, -0.03, 0],
      [0.06, 0.36, 0.03],
      [-0.05, 0.78, -0.02],
      [0.02, 1.18, 0.01],
    ],
    (u, a) => 0.135 * (1 - u * 0.52) * (1 + 0.05 * Math.sin(a * 3 + u * 6)),
    18,
    9,
  );
  shadeBark(trunk, 0, 1.2);
  tagBotanical(trunk, 0.0, heightFlex(0.15, 1.76, 0, 0.64));
  parts.push(trunk);

  // 4 sweeping forked boughs supporting the tiered canopy lobes
  const boughs: Array<{ pts: Vec3Tuple[]; r0: number; canopy: [number, number, number, number, number, number] }> = [
    {
      pts: [[-0.01, 0.8, 0.0], [0.24, 1.02, 0.16], [0.46, 1.18, 0.28]],
      r0: 0.066,
      canopy: [0.42, 1.3, 0.25, 0.36, 0.26, 0.34],
    },
    {
      pts: [[-0.03, 0.88, -0.01], [-0.28, 1.08, 0.14], [-0.46, 1.22, 0.24]],
      r0: 0.062,
      canopy: [-0.42, 1.34, 0.21, 0.35, 0.25, 0.33],
    },
    {
      pts: [[0.0, 0.94, -0.02], [0.16, 1.14, -0.26], [0.28, 1.26, -0.44]],
      r0: 0.058,
      canopy: [0.24, 1.38, -0.38, 0.34, 0.25, 0.33],
    },
    {
      pts: [[-0.01, 0.98, -0.02], [-0.22, 1.18, -0.24], [-0.34, 1.32, -0.38]],
      r0: 0.054,
      canopy: [-0.28, 1.44, -0.32, 0.32, 0.24, 0.31],
    },
  ];

  boughs.forEach((b, idx) => {
    const limbGeo = limb(b.pts, (u) => b.r0 * (1 - u * 0.62), 10, 6);
    shadeBark(limbGeo, 0.7, 1.4);
    tagBotanical(limbGeo, 0.0, heightFlex(0.2, 1.76, 0.26, 0.8));
    parts.push(limbGeo);

    const [cx, cy, cz, rx, ry, rz] = b.canopy;
    parts.push(...foliageCushionGeo(cx, cy, cz, rx, ry, rz, 7, idx * 5 + 2, 1.76));
  });

  // High central crown lobe
  parts.push(...foliageCushionGeo(0.01, 1.54, 0.0, 0.44, 0.3, 0.42, 10, 29, 1.76));

  // 6 sculpted hanging heirloom fruits / seed pods nestled beneath the boughs
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * TAU + 0.35;
    const rad = 0.44 + (k % 2) * 0.1;
    const fy = 1.14 + (k % 3) * 0.1;
    const fruit = hangingFruitGeo(0.95 + (k % 2) * 0.14);
    fruit.rotateY(a);
    fruit.translate(Math.cos(a) * rad, fy, Math.sin(a) * rad);
    parts.push(fruit);
  }

  return fuse(parts, true);
}

/** Stage 5 (`bloom`): sculptural flowering centerpiece with arching stems, lush leaves, hero multi-tier blossom & bouquet. */
export function buildBloomPlantGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Rooted woody-green crown base
  const crownBase = lathe(
    [
      [0.16, -0.04],
      [0.14, 0.02],
      [0.1, 0.08],
      [0.075, 0.14],
    ],
    14,
  );
  soften(crownBase);
  shadeBark(crownBase, -0.04, 0.14);
  tagBotanical(crownBase, 0.0, 0);
  parts.push(crownBase);

  // Graceful main flowering stem rising to the hero blossom
  const mainStem = limb(
    [
      [0, 0.04, 0],
      [-0.06, 0.46, 0.04],
      [0.08, 1.02, -0.03],
      [0.03, 1.52, 0.02],
    ],
    (u) => 0.066 * (1 - u * 0.54),
    20,
    8,
  );
  tinted(mainStem, (_x, y, _z, c) => {
    c.setRGB(0.66, 0.72, 0.56).lerp(new THREE.Color(1.06, 1.12, 0.86), clamp01(y / 1.52));
  });
  tagBotanical(mainStem, (_x, y) => 0.08 + 0.42 * smoothstep(y, 0.1, 0.55), heightFlex(0.05, 1.68, 0, 0.96));
  parts.push(mainStem);

  // Lush basal & mid-stem rosette of volumetric curling leaves
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * TAU + (k % 2) * 0.18;
    const len = 0.42 + (k % 3) * 0.06;
    const leaf = curledLeafGeo(0.125, len, len * 0.34, len * 0.08, 0.34, 6);
    leaf.rotateX(1.02 + (k % 2) * 0.12);
    leaf.rotateY(a);
    leaf.translate(Math.cos(a) * 0.06, 0.1 + (k % 2) * 0.08, Math.sin(a) * 0.06);
    tagBotanical(leaf, 0.5, heightFlex(0.05, 1.68, 0.14, 0.55));
    parts.push(leaf);
  }
  for (let k = 0; k < 5; k += 1) {
    const a = k * GOLDEN_ANGLE + 0.9;
    const y = 0.52 + k * 0.14;
    const leaf = curledLeafGeo(0.105, 0.34, 0.11, 0.03, 0.32, 5);
    leaf.rotateX(0.84 - k * 0.05);
    leaf.rotateY(a);
    leaf.translate(0.02, y, 0.0);
    tagBotanical(leaf, 0.5, heightFlex(0.08, 1.68, 0.36, 0.86));
    parts.push(leaf);
  }

  // Hero two-tiered 11-petal blossom crowning the apex
  const hero = blossomHeadGeo(6, 0.38, 0.155, true, 0.96);
  hero.rotateX(0.24).rotateY(0.35).translate(0.03, 1.52, 0.02);
  parts.push(hero);

  // 3 graceful sweeping companion stems with secondary cupped blossoms + buds
  const companions: Array<{ angle: number; height: number; spread: number; budAngle: number }> = [
    { angle: 0.4, height: 1.24, spread: 0.38, budAngle: 1.2 },
    { angle: 2.5, height: 1.14, spread: 0.41, budAngle: 3.3 },
    { angle: 4.55, height: 1.32, spread: 0.36, budAngle: 5.35 },
  ];
  for (const c of companions) {
    const dx = Math.cos(c.angle);
    const dz = Math.sin(c.angle);
    const tip: Vec3Tuple = [dx * c.spread, c.height, dz * c.spread];
    const stalk = limb(
      [
        [dx * 0.04, 0.22, dz * 0.04],
        [dx * c.spread * 0.65, c.height * 0.62, dz * c.spread * 0.65],
        tip,
      ],
      (u) => 0.036 * (1 - u * 0.52),
      12,
      6,
    );
    tinted(stalk, (_x, y, _z, col) => {
      col.setRGB(0.68, 0.78, 0.58).lerp(new THREE.Color(1.08, 1.14, 0.86), clamp01(y / c.height));
    });
    tagBotanical(stalk, 0.5, heightFlex(0.1, 1.68, 0.18, 0.9));
    parts.push(stalk);

    const sideBloom = blossomHeadGeo(5, 0.23, 0.1, false, 0.9);
    sideBloom.rotateX(0.54).rotateY(Math.atan2(dx, dz)).translate(tip[0], tip[1], tip[2]);
    parts.push(sideBloom);

    // Companion swelling side bud curving off the stalk
    const bdx = Math.cos(c.budAngle);
    const bdz = Math.sin(c.budAngle);
    const bud = sculptedBudGeo(0.056, 0.145, 5);
    bud
      .rotateX(0.48)
      .rotateY(Math.atan2(bdx, bdz))
      .translate(dx * c.spread * 0.72 + bdx * 0.09, c.height * 0.78, dz * c.spread * 0.72 + bdz * 0.09);
    tagBotanical(bud, 1.0, 0.84);
    parts.push(bud);
  }

  return fuse(parts, true);
}

/** Stage 6 (`bulb`): peaceful dormant layered papery winter bulb with rootlets, curling scales & tucked sleeping tip. */
export function buildBulbPlantGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Plump teardrop layered bulb body nestled warmly in the loam
  const bulb = lathe(
    [
      [0, -0.04],
      [0.18, 0.01],
      [0.26, 0.13],
      [0.245, 0.27],
      [0.165, 0.41],
      [0.09, 0.51],
      [0.055, 0.56],
      [0, 0.57],
    ],
    22,
  );
  const bp = bulb.attributes.position;
  for (let i = 0; i < bp.count; i += 1) {
    const x = bp.getX(i);
    const y = bp.getY(i);
    const z = bp.getZ(i);
    const u = clamp01(y / 0.56);
    const ridge = 1 + 0.05 * Math.cos(9 * Math.atan2(z, x)) * Math.sin(u * Math.PI);
    bp.setXYZ(i, x * ridge, y, z * ridge);
  }
  soften(bulb);
  tinted(bulb, (_x, y, _z, c) => {
    const u = clamp01(y / 0.56);
    c.setRGB(0.68, 0.58, 0.54)
      .lerp(new THREE.Color(1.06, 0.96, 0.84), smoothstep(u, 0.08, 0.72))
      .lerp(new THREE.Color(0.84, 0.78, 0.88), smoothstep(u, 0.65, 1.0) * 0.5);
  });
  tagBotanical(bulb, 0.0, heightFlex(0, 0.74, 0, 0.35));
  parts.push(bulb);

  // 5 overlapping gently peeling papery tunic scales hugging the shoulders
  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * TAU + 0.22;
    const scale = curledLeafGeo(0.11, 0.32, 0.065, 0.03, 0.4, 5);
    scale.rotateX(0.32 + (k % 2) * 0.08);
    scale.rotateY(a);
    scale.translate(Math.cos(a) * 0.15, 0.12, Math.sin(a) * 0.15);
    tinted(scale, (_x, y, _z, c) => {
      c.setRGB(0.76, 0.68, 0.62).lerp(new THREE.Color(1.1, 1.02, 0.92), clamp01((y - 0.12) / 0.3));
    });
    tagBotanical(scale, 0.05, heightFlex(0.08, 0.74, 0.08, 0.45));
    parts.push(scale);
  }

  // 6 fine pale sleeping rootlets resting into the soil
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * TAU + 0.5;
    const root = limb(
      [
        [Math.cos(a) * 0.14, 0.02, Math.sin(a) * 0.14],
        [Math.cos(a) * 0.25, -0.005, Math.sin(a) * 0.25],
        [Math.cos(a + 0.18) * 0.33, -0.04, Math.sin(a + 0.18) * 0.33],
      ],
      (u) => 0.015 * (1 - u * 0.65),
      6,
      5,
    );
    tinted(root, (_x, _y, _z, c) => c.setRGB(0.9, 0.84, 0.76));
    tagBotanical(root, 0.0, 0);
    parts.push(root);
  }

  // 2 tightly furled protective winter leaf sheaths hugging a quiet tucked bud
  for (let k = 0; k < 2; k += 1) {
    const a = k * Math.PI + 0.45;
    const sheath = curledLeafGeo(0.055, 0.21, -0.018, 0.012, 0.48, 4);
    sheath.rotateX(0.16).rotateY(a).translate(Math.cos(a) * 0.022, 0.5, Math.sin(a) * 0.022);
    tagBotanical(sheath, 0.5, heightFlex(0.45, 0.74, 0.4, 0.9));
    parts.push(sheath);
  }
  const sleeper = sculptedBudGeo(0.044, 0.15, 4);
  sleeper.translate(0, 0.55, 0);
  tagBotanical(sleeper, 1.0, 0.92);
  parts.push(sleeper);

  return fuse(parts, true);
}
