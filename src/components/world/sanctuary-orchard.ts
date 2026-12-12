import * as THREE from "three";
import { LEAF_CLUSTER } from "./sanctuary-leaf-cluster";
import { limb, mesh, pivot, toon, type Vec3Tuple } from "./sanctuary-kit";
import { TAU, curvedBlade, flatTorus, fuse, lathe, paintGeo } from "./sanctuary-geom";
import type { StationMats } from "./sanctuary-station-craft";

/** Gnarled storybook orchard tree: curving branched trunk via `limb()`, layered painterly canopy & hanging fruit. */
export function addOrchardTree(
  parent: THREE.Object3D,
  mats: StationMats,
  pos: Vec3Tuple,
  scale: number,
  fruitHex: string,
): THREE.Group {
  const t = pivot(parent, pos);
  t.scale.setScalar(scale);
  t.rotation.y = pos[0] * 2.7 + pos[2];

  const trunkParts: THREE.BufferGeometry[] = [
    limb(
      [
        [0, -0.12, 0],
        [0.09, 0.42, 0.04],
        [-0.04, 0.92, -0.02],
        [0.05, 1.38, 0.03],
      ],
      (u) => 0.16 * (1 - u * 0.52),
      14,
      8,
    ),
    limb(
      [
        [0.02, 0.85, 0],
        [0.34, 1.15, 0.18],
        [0.54, 1.35, 0.28],
      ],
      (u) => 0.072 * (1 - u * 0.6),
      10,
      6,
    ),
    limb(
      [
        [-0.03, 0.98, -0.01],
        [-0.32, 1.24, -0.14],
        [-0.5, 1.4, -0.22],
      ],
      (u) => 0.068 * (1 - u * 0.6),
      10,
      6,
    ),
    limb(
      [
        [0.03, 0.35, 0.03],
        [0.2, 0.08, 0.18],
        [0.32, -0.06, 0.26],
      ],
      (u) => 0.065 * (1 - u * 0.65),
      8,
      6,
    ),
  ];
  mesh(t, fuse(trunkParts, false), mats.wood);

  const canopyOffsets: Array<[Vec3Tuple, Vec3Tuple, boolean]> = [
    [[0.02, 1.62, 0], [0.76, 0.56, 0.74], true],
    [[0.48, 1.42, 0.24], [0.54, 0.42, 0.52], false],
    [[-0.46, 1.48, -0.2], [0.52, 0.4, 0.5], true],
    [[-0.12, 1.88, 0.16], [0.46, 0.36, 0.44], true],
  ];
  for (const [p, s, light] of canopyOffsets) {
    const m = mesh(t, LEAF_CLUSTER, light ? mats.leaf : mats.leafDeep, p);
    m.scale.set(s[0], s[1], s[2]);
    m.rotation.y = p[0] * 4 + p[2] * 3;
  }

  const fruits: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k += 1) {
    const a = k * 1.12 + 0.3;
    const r = 0.52 + (k % 2) * 0.14;
    const f = new THREE.SphereGeometry(0.064, 8, 6)
      .scale(0.95, 1.15, 0.95)
      .translate(Math.cos(a) * r, 1.28 + (k % 3) * 0.18, Math.sin(a) * r);
    fruits.push(f);
  }
  mesh(t, fuse(fruits, false), toon(fruitHex));
  return t;
}

/** Woven orchard harvest basket filled with warm fruit (`orchard.webp`) fused into 1 draw call. */
export function harvestBasketGeo(fruitHex = "#E8B044"): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const body = lathe(
    [
      [0, 0],
      [0.16, 0.01],
      [0.2, 0.1],
      [0.23, 0.22],
      [0.21, 0.24],
      [0.18, 0.22],
      [0.14, 0.05],
      [0, 0.04],
    ],
    18,
  );
  paintGeo(body, "#C59862");
  parts.push(body);
  const rim = flatTorus(0.22, 0.022, 18).translate(0, 0.23, 0);
  paintGeo(rim, "#9E7342");
  parts.push(rim);
  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * TAU;
    const r = k === 4 ? 0 : 0.095;
    const fruit = new THREE.SphereGeometry(0.058, 8, 6).translate(
      Math.cos(a) * r,
      0.21 + (k === 4 ? 0.04 : 0),
      Math.sin(a) * r,
    );
    paintGeo(fruit, fruitHex);
    parts.push(fruit);
  }
  return fuse(parts, false);
}

/** Terracotta conservatory seedling pot with curved sprouting leaves (`moths.webp`) in 1 draw call. */
export function terracottaPotGeo(scale = 1): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const pot = lathe(
    [
      [0, 0],
      [0.085, 0],
      [0.115, 0.14],
      [0.128, 0.16],
      [0.128, 0.195],
      [0.112, 0.195],
      [0.1, 0.16],
      [0, 0.16],
    ],
    16,
  );
  paintGeo(pot, "#C86F48");
  parts.push(pot);
  const soil = new THREE.SphereGeometry(0.105, 10, 6, 0, TAU, 0, Math.PI / 2)
    .scale(1, 0.28, 1)
    .translate(0, 0.155, 0);
  paintGeo(soil, "#5F3E28");
  parts.push(soil);
  for (let k = 0; k < 3; k += 1) {
    const leaf = curvedBlade(0.036, 0.13, 0.04, 0.25, 3);
    paintGeo(leaf, k % 2 ? "#59AE5A" : "#76C468");
    leaf.rotateX(0.45 + k * 0.12);
    leaf.rotateY((k / 3) * TAU + 0.4);
    leaf.translate(0, 0.17, 0);
    parts.push(leaf);
  }
  const merged = fuse(parts, false);
  merged.scale(scale, scale, scale);
  return merged;
}

/** Rustic wooden orchard ladder (`orchard.webp`) leaning against a fruit tree, fused into 1 draw call. */
export function orchardLadderGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    parts.push(new THREE.CapsuleGeometry(0.024, 1.38, 4, 8).translate(sx * 0.17, 0.72, 0));
  }
  for (let k = 0; k < 5; k += 1) {
    parts.push(new THREE.CapsuleGeometry(0.016, 0.34, 3, 6).rotateZ(Math.PI / 2).translate(0, 0.22 + k * 0.26, 0));
  }
  return fuse(parts, false);
}
