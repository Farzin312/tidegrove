/**
 * Tidegrove Sanctuary — western Garden Realms builders:
 * 1) Sunlit Spring & Orchard (terraced aqueduct grotto, unbroken waterfall, lotus pond, reeds,
 *    Tidemark Hearth brazier, gnarled orchard trees, rustic ladder & harvest baskets)
 * 2) Pip's Wildrose Pavilion & Seed Stall (timber pergola with curved knee braces, scalloped striped
 *    canopy, wicker counter, conservatory pots & mini bell-cloche, sculpted 5-petal wild-rose hedge)
 */
import * as THREE from "three";
import { LEAF_CLUSTER } from "./sanctuary-leaf-cluster";
import {
  ball,
  glowMat,
  glowSprite,
  limb,
  mesh,
  pivot,
  rnd,
  scatter,
  tile,
  toon,
  waterMat,
  type Atmosphere,
  type Vec3Tuple,
} from "./sanctuary-kit";
import {
  TAU,
  bellClocheBrassGeo,
  bellClocheGlassGeo,
  flatTorus,
  fuse,
  lathe,
  paintGeo,
  runeRingTexture,
  stripeTexture,
  timberPlankGeo,
  wickerTexture,
} from "./sanctuary-geom";
import {
  addOilLantern,
  lotusBloomGeo,
  reedClusterGeo,
  wildRoseGeo,
  type StationMats,
} from "./sanctuary-station-craft";
import { addOrchardTree, harvestBasketGeo, terracottaPotGeo, orchardLadderGeo } from "./sanctuary-orchard";

export interface StationBuildHelpers {
  mats: StationMats;
  stonePillow: THREE.BufferGeometry;
  ringPlane: THREE.BufferGeometry;
  lampGlows: THREE.Sprite[];
  rise: (g: THREE.Group, x: number, z: number) => number;
  tuft: (p: THREE.Object3D, mat: THREE.Material, pos: Vec3Tuple, scale: Vec3Tuple) => THREE.Mesh;
  companion: (g: THREE.Group, path: string, h: number, pos: Vec3Tuple) => void;
}

type GlowMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

export function buildSpringStation(
  hearth: THREE.Group,
  { mats, stonePillow, ringPlane, rise, tuft }: StationBuildHelpers,
): (t: number, aura: number, atmos: Atmosphere, flick: number) => void {
  // Terraced mossy grotto crags (instanced-friendly clustered strata + lush moss caps)
  for (const [x, y, z, sx, sy, sz] of [
    [0, 1.38, -2.32, 1.44, 2.15, 0.98],
    [-1.42, 0.78, -1.96, 0.98, 1.36, 0.86],
    [1.38, 0.88, -2.02, 1.06, 1.54, 0.88],
    [-2.18, 0.28, -1.16, 0.62, 0.66, 0.58],
    [1.96, 0.34, -1.28, 0.64, 0.7, 0.56],
  ]) {
    tuft(hearth, mats.rock, [x, y, z], [sx, sy, sz]);
    tuft(hearth, mats.leaf, [x, y + sy * 0.76, z - 0.04], [sx * 0.84, sy * 0.22, sz * 0.8]);
  }

  // Carved stone aqueduct sluice spout projecting cleanly out from the crag (`orchard.webp`)
  const sluice = fuse(
    [
      paintGeo(timberPlankGeo(0.76, 0.14, 1.05).translate(0, 2.1, -1.48), "#D2C4AD"),
      paintGeo(timberPlankGeo(0.13, 0.24, 1.05).translate(-0.35, 2.24, -1.48), "#BFB29B"),
      paintGeo(timberPlankGeo(0.13, 0.24, 1.05).translate(0.35, 2.24, -1.48), "#BFB29B"),
      paintGeo(timberPlankGeo(0.92, 0.12, 0.22).translate(0, 2.0, -1.1), "#A89C89"),
    ],
    false,
  );
  mesh(hearth, sluice, mats.stoneMix);

  // Shimmering spring basin & unbroken arching waterfall spilling directly from the sluice mouth
  mesh(
    hearth,
    new THREE.CircleGeometry(1.48, 48).rotateX(-Math.PI / 2),
    waterMat("#1FA3B0", "#B8F5E6", 0.1, 1),
    [0, 0.15, -0.5],
    false,
  ).renderOrder = 2;

  const fallGeo = new THREE.PlaneGeometry(0.56, 2.04, 1, 14);
  const fp = fallGeo.attributes.position;
  for (let i = 0; i < fp.count; i += 1) {
    const u = (1.02 - fp.getY(i)) / 2.04; // 0 at spout lip, 1 at pool surface
    fp.setZ(i, 0.34 * Math.sin(u * Math.PI * 0.65));
  }
  mesh(hearth, fallGeo, waterMat("#52C6CE", "#F2FFFB", -1.25), [0, 1.15, -1.04], false).renderOrder = 3;
  const foam = [-0.2, 0.02, 0.22].map((x) => glowSprite(hearth, "#FFFFFF", 0.64, [x, 0.23, -0.78], 0.56, false));

  // Organic pillow curb stones & lakeside reeds (2 instanced draw calls)
  scatter(
    hearth,
    stonePillow,
    mats.white,
    18,
    (i, o, c) => {
      const a = (i / 18) * TAU;
      if (i === 7 || i === 8 || (i > 11 && i < 16)) {
        o.scale.setScalar(0);
        return;
      }
      o.position.set(Math.cos(a) * 1.54, 0.22, -0.5 + Math.sin(a) * 1.54);
      o.scale.set(0.22 + rnd(i) * 0.1, 0.13, 0.18);
      o.rotation.y = -a + 1.57;
      c.set(i % 3 ? "#D0C2AC" : "#AEB9A2");
    },
    true,
  );
  const reedSpots: Array<[number, number]> = [
    [-1.52, -0.95],
    [-1.46, 0.1],
    [1.48, -0.82],
    [1.36, 0.24],
    [-0.95, 0.84],
  ];
  scatter(hearth, reedClusterGeo(), mats.woodMix, reedSpots.length, (i, o) => {
    const [rx, rz] = reedSpots[i];
    o.position.set(rx, rise(hearth, rx, rz) + 0.02, rz);
    o.rotation.y = i * 1.9;
    o.scale.setScalar(0.85 + rnd(i + 3) * 0.35);
  });

  // Lily pads & multi-petal sculpted lotus flowers (2 instanced draw calls)
  const padGeo = new THREE.CircleGeometry(0.2, 20, 0.35, TAU - 0.7).rotateX(-Math.PI / 2);
  const padAt = (i: number): [number, number] => [
    Math.cos(i * 1.33 + 0.4) * (0.48 + (i % 3) * 0.28),
    -0.25 + Math.sin(i * 1.33 + 0.4) * (0.36 + (i % 3) * 0.22),
  ];
  scatter(hearth, padGeo, toon("#5FB569", { side: THREE.DoubleSide }), 6, (i, o) => {
    const [x, z] = padAt(i);
    o.position.set(x, 0.18, z);
    o.rotation.y = i * 2.1;
    o.scale.setScalar(0.82 + rnd(i) * 0.45);
  });
  scatter(hearth, lotusBloomGeo(), toon("#FFFFFF", { vertexColors: true, side: THREE.DoubleSide }), 3, (i, o) => {
    const [x, z] = padAt(i * 2);
    o.position.set(x, 0.2, z);
    o.rotation.y = i * 2.4;
    o.scale.setScalar(0.95 + i * 0.1);
  });

  // Carved Tide Marks curving cleanly across the left & right shoulders of the grotto cliff
  const tideMats = ["#B7A6FF", "#FFB27A", "#FFE08A", "#8CF0D2"].map((hue, k) => {
    const mat = glowMat(hue, 0.62);
    const y = 0.76 + k * 0.34;
    const f = Math.sqrt(Math.max(0.12, 1 - ((y - 1.38) / 2.15) ** 2)) * 1.03;
    const mark = mesh(
      hearth,
      new THREE.TorusGeometry(1, 0.016, 6, 32, 1.35).rotateZ(Math.PI / 2 - 0.675).rotateX(Math.PI / 2),
      mat,
      [0, y, -2.32],
      false,
    );
    mark.scale.set(1.44 * f, 1, 0.98 * f);
    return mat;
  });

  // Tidemark Hearth stone brazier inside solid (-7.43, -6.69, r=0.62) -> local (1.85, 0.95)
  const basin = pivot(hearth, [1.85, rise(hearth, 1.85, 0.95), 0.95]);
  const ember = new THREE.MeshBasicMaterial({ color: "#FF9A3D", fog: false });
  const brazierGeo = fuse(
    [
      paintGeo(
        lathe(
          [
            [0.39, 0],
            [0.44, 0.08],
            [0.3, 0.24],
            [0.32, 0.39],
            [0.5, 0.54],
            [0.48, 0.62],
            [0.36, 0.56],
            [0, 0.5],
          ],
          28,
        ),
        "#D2C4AD",
      ),
      paintGeo(flatTorus(0.49, 0.024, 28).translate(0, 0.58, 0), "#414858"),
    ],
    false,
  );
  mesh(basin, brazierGeo, mats.stoneMix);
  ball(basin, ember, [0, 0.56, 0], [0.3, 0.075, 0.3], false);
  const flames = ["#FF7A1F", "#FFB02E", "#FFF1B8"].map((hue) => glowSprite(basin, hue, 0.95, [0, 0.86, 0], 0.85));
  const aura = mesh(basin, ringPlane, glowMat("#FFC04D", 0.46, runeRingTexture()), [0, 0.045, 0], false) as GlowMesh;
  const hearthLight = new THREE.PointLight("#FFB347", 5.5, 11, 1.8);
  hearthLight.position.set(0, 1.3, 0.2);
  basin.add(hearthLight);

  // Sculpted gnarled orchard trees, leaning wooden ladder & dry-meadow harvest baskets (`orchard.webp`)
  for (const [x, z, s, fruit] of [
    [-2.75, 0.78, 1.04, "#E2563F"],
    [2.95, -0.65, 1.14, "#F0B23A"],
    [2.75, 2.05, 0.92, "#E2563F"],
  ] as Array<[number, number, number, string]>) {
    addOrchardTree(hearth, mats, [x, rise(hearth, x, z), z], s, fruit);
  }
  const ladder = mesh(hearth, orchardLadderGeo(), mats.wood, [2.62, rise(hearth, 2.62, -0.35), -0.35]);
  ladder.rotation.set(-0.22, -0.85, 0.14);
  mesh(hearth, harvestBasketGeo("#F0B23A"), mats.woodMix, [-2.52, rise(hearth, -2.52, 1.18), 1.18]);
  mesh(hearth, harvestBasketGeo("#E2563F"), mats.woodMix, [2.35, rise(hearth, 2.35, -0.45), -0.45]);

  return (t, v, atmos, flick) => {
    flames.forEach((s, k) => {
      const h = (0.72 + v * 0.85) * (1 - k * 0.24) * (0.92 + Math.sin(t * (7 + k * 3) + k) * 0.08);
      s.scale.set(0.58 - k * 0.13 + v * 0.18, h, 1);
      s.position.y = 0.58 + h * 0.4;
      s.material.opacity = 0.5 + v * 0.35 + atmos.warmth * 0.15;
    });
    aura.scale.setScalar(2.4 + v * 2.1 + Math.sin(t * 2.4) * 0.12 * (0.5 + v));
    aura.rotation.y = t * 0.38;
    aura.material.opacity = 0.18 + v * 0.55;
    hearthLight.intensity = (2 + v * 6.5) * (0.6 + atmos.warmth * 0.8) * flick;
    ember.color.setRGB(1, 0.5 + v * 0.25, 0.2).multiplyScalar(0.8 + v * 0.5);
    tideMats.forEach((mat, k) => {
      mat.opacity = 0.26 + v * 0.44 + 0.14 * Math.sin(t * 1.4 + k * 1.3);
    });
    foam.forEach((s, k) => {
      s.scale.setScalar(0.52 + 0.18 * Math.sin(t * 5 + k * 2));
      s.material.opacity = 0.42 + 0.18 * Math.sin(t * 6.3 + k);
    });
  };
}

export function buildStallStation(
  stall: THREE.Group,
  { mats, lampGlows, rise, tuft, companion }: StationBuildHelpers,
): void {
  const roseSpots: Array<{ pos: Vec3Tuple; norm: Vec3Tuple }> = [];
  const hedgeLeafSpots: Array<{ pos: Vec3Tuple; scale: Vec3Tuple; deep: boolean }> = [];

  const bush = (x: number, z: number, s: Vec3Tuple, n: number) => {
    const y = rise(stall, x, z) + s[1] * 0.5;
    hedgeLeafSpots.push({ pos: [x, y, z], scale: s, deep: (x + z) % 2 <= 1 });
    for (let k = 0; k < n; k += 1) {
      const a = rnd(x * 7 + k) * TAU;
      const e = 0.3 + rnd(z * 5 + k) * 0.95;
      const nx = Math.cos(a) * Math.cos(e);
      const ny = Math.sin(e);
      const nz = Math.sin(a) * Math.cos(e);
      roseSpots.push({
        pos: [x + nx * s[0] * 0.98, y + ny * s[1] * 0.98, z + nz * s[2] * 0.98],
        norm: [nx, ny, nz],
      });
    }
  };
  for (let k = 0; k < 9; k += 1) {
    const a = Math.PI + (k - 4) * 0.35;
    bush(Math.sin(a) * 2.48, Math.cos(a) * 2.48 - 0.25, [0.7, 0.58 + (k % 3) * 0.12, 0.58], 4);
  }
  bush(2.1, 0.72, [0.54, 0.44, 0.48], 4);
  bush(-2.15, 0.58, [0.58, 0.48, 0.52], 4);

  // Batch the wildrose hedge puffs into 2 instanced draw calls (light & deep foliage)
  for (const isDeep of [false, true]) {
    const subset = hedgeLeafSpots.filter((h) => h.deep === isDeep);
    scatter(
      stall,
      LEAF_CLUSTER,
      isDeep ? mats.leafDeep : mats.leaf,
      subset.length,
      (i, o) => {
        const h = subset[i];
        o.position.set(...h.pos);
        o.scale.set(...h.scale);
        o.rotation.y = h.pos[0] * 2.3 + h.pos[2];
      },
      true,
    );
  }

  // Intertwined timber wildrose garden trellis arch with climbing vines (clearance ~2.05u)
  const trellisParts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    trellisParts.push(
      limb(
        [
          [sx * 1.02, -0.05, 0.65],
          [sx * 1.0, 0.62, 0.62],
          [sx * 1.02, 1.24, 0.65],
        ],
        (u) => 0.055 * (1 - u * 0.14),
        10,
        8,
      ),
      limb(
        Array.from({ length: 10 }, (_, k): Vec3Tuple => {
          const u = k / 9;
          const ang = u * TAU * 1.5;
          return [sx * 1.02 + Math.cos(ang) * 0.075, 0.1 + u * 1.15, 0.65 + Math.sin(ang) * 0.075];
        }),
        () => 0.018,
        20,
        5,
      ),
    );
  }
  for (const tilt of [-0.14, 0.14]) {
    trellisParts.push(new THREE.TorusGeometry(1.02, 0.042, 8, 34, Math.PI).rotateY(tilt).translate(0, 1.22, 0.65));
  }
  mesh(stall, fuse(trellisParts, false), mats.woodDeep);
  for (let k = 0; k < 7; k += 1) {
    const a = 0.34 + k * 0.41;
    const at: Vec3Tuple = [Math.cos(a) * 1.03, 1.22 + Math.sin(a) * 1.02, 0.65 + (k % 2 ? 0.06 : -0.06)];
    tuft(stall, k % 2 ? mats.leaf : mats.leafDeep, at, [0.16, 0.11, 0.14]);
    roseSpots.push({ pos: [at[0], at[1] + 0.06, at[2] + 0.09], norm: [Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.8] });
  }

  // Timber pergola frame with curved knee-braces (strictly inside solid r=1.15 at (0, -1))
  const pergolaParts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx * 0.9;
      const pz = -1 + sz * 0.6;
      pergolaParts.push(
        new THREE.CylinderGeometry(0.046, 0.058, 1.82, 10).translate(px, 0.91, pz),
        limb(
          [
            [px, 1.38, pz],
            [px - sx * 0.14, 1.62, pz - sz * 0.1],
            [px - sx * 0.3, 1.76, pz - sz * 0.18],
          ],
          () => 0.026,
          8,
          6,
        ),
      );
    }
  }
  mesh(stall, fuse(pergolaParts, false), mats.woodDeep);

  // Scalloped linen-and-terracotta striped awning roof + brass finial
  mesh(
    stall,
    lathe(
      [
        [1.46, 0],
        [1.4, 0.07],
        [1.02, 0.28],
        [0.56, 0.6],
        [0.2, 0.9],
        [0.06, 1.06],
        [0, 1.1],
      ],
      44,
    ),
    toon("#FFFFFF", { map: stripeTexture(), side: THREE.DoubleSide }),
    [0, 1.78, -1],
  );
  mesh(stall, flatTorus(1.43, 0.042, 44), mats.parchment, [0, 1.8, -1]);
  ball(stall, mats.gold, [0, 2.92, -1], 0.075);

  // Curved wicker-paneled oak seed counter (height 0.64u — natural waist height for 1.15u Wayfarer)
  mesh(
    stall,
    tile(new THREE.CylinderGeometry(0.74, 0.68, 0.64, 28), 5, 1.2),
    toon("#FFFFFF", { map: wickerTexture() }),
    [0, 0.32, -1],
  );
  mesh(
    stall,
    fuse(
      [
        paintGeo(new THREE.CylinderGeometry(0.82, 0.8, 0.065, 28).translate(0, 0.65, -1), "#A47240"),
        paintGeo(flatTorus(0.81, 0.026, 28).translate(0, 0.66, -1), "#6B462E"),
      ],
      false,
    ),
    mats.woodMix,
  );

  // Conservatory market wares: terracotta seedling pots, woven seed baskets & mini bell-cloche
  const potGeo = terracottaPotGeo(0.85);
  mesh(stall, potGeo, mats.woodMix, [-0.52, 0.68, -0.78]);
  mesh(stall, potGeo, mats.woodMix, [0.54, 0.68, -0.82]).rotation.y = 1.4;
  mesh(stall, harvestBasketGeo("#D89E56"), mats.woodMix, [-0.46, 0, -0.25]).scale.setScalar(0.86);
  mesh(stall, harvestBasketGeo("#76BC6B"), mats.woodMix, [0.5, 0, -0.28]).scale.setScalar(0.8);

  const miniCloche = pivot(stall, [0.18, 0.68, -0.68]);
  miniCloche.scale.setScalar(0.24);
  mesh(miniCloche, bellClocheBrassGeo(), mats.gold, [0, 0, 0], false);
  const miniGlass = mesh(
    miniCloche,
    bellClocheGlassGeo(),
    new THREE.MeshStandardMaterial({
      color: "#E4F6F8",
      transparent: true,
      opacity: 0.32,
      roughness: 0.1,
      depthWrite: false,
    }),
    [0, 0.02, 0],
    false,
  );
  miniGlass.renderOrder = 2;
  ball(miniCloche, mats.amber, [0, 0.42, 0], [0.18, 0.24, 0.18], false);

  // Pip calibrated to 0.68u framed cleanly between the pergola posts
  companion(stall, "/art/companion-pip.webp", 0.68, [0, 0.72, -0.98]);

  // Sculpted 5-petal multi-petal wild roses oriented outward across hedge & vine arch (1 draw call!)
  const up = new THREE.Vector3(0, 1, 0);
  const nv = new THREE.Vector3();
  const roseMat = toon("#FFFFFF", { vertexColors: true, side: THREE.DoubleSide });
  scatter(stall, wildRoseGeo(), roseMat, roseSpots.length, (i, o, c) => {
    const r = roseSpots[i];
    o.position.set(...r.pos);
    nv.set(...r.norm).normalize();
    o.quaternion.setFromUnitVectors(up, nv);
    o.rotateY(rnd(i + 5) * TAU);
    o.scale.setScalar(0.82 + rnd(i) * 0.45);
    c.set(["#FF9BB8", "#FFD5E3", "#EB6384", "#FFF3F6"][i % 4]);
  });

  addOilLantern(stall, mats, lampGlows, [0, 1.98, 0.65], 0.92);
  addOilLantern(stall, mats, lampGlows, [-1.24, 1.56, -0.42], 0.82);
  addOilLantern(stall, mats, lampGlows, [1.24, 1.56, -0.42], 0.82);
}
