/** Shared stonework, lanterns, instruments and furniture for the island stations. */
import * as THREE from "three";
import { ball, glowSprite, limb, mesh, pivot, rnd, toon, type Vec3Tuple } from "./sanctuary-kit";
import { TAU, curvedBlade, flatTorus, fuse, lathe, paintGeo, timberPlankGeo, tinted } from "./sanctuary-geom";

export interface StationMats {
  stone: THREE.MeshToonMaterial;
  stoneDeep: THREE.MeshToonMaterial;
  stoneMix: THREE.MeshToonMaterial;
  wood: THREE.MeshToonMaterial;
  woodDeep: THREE.MeshToonMaterial;
  woodMix: THREE.MeshToonMaterial;
  leaf: THREE.MeshToonMaterial;
  leafDeep: THREE.MeshToonMaterial;
  gold: THREE.MeshToonMaterial;
  verdigris: THREE.MeshToonMaterial;
  iron: THREE.MeshToonMaterial;
  terracotta: THREE.MeshToonMaterial;
  parchment: THREE.MeshToonMaterial;
  rope: THREE.MeshToonMaterial;
  rock: THREE.MeshToonMaterial;
  white: THREE.MeshToonMaterial;
  amber: THREE.MeshBasicMaterial;
  amberTone: THREE.Color;
}

export function createStationMaterials(): StationMats {
  return {
    stone: toon("#D2C4AD"),
    stoneDeep: toon("#A79C8A"),
    stoneMix: toon("#FFFFFF", { vertexColors: true }),
    wood: toon("#A3703E"),
    woodDeep: toon("#66442C"),
    woodMix: toon("#FFFFFF", { vertexColors: true }),
    leaf: toon("#64A958", { vertexColors: true, side: THREE.DoubleSide }),
    leafDeep: toon("#498857", { vertexColors: true, side: THREE.DoubleSide }),
    gold: toon("#E5B44D", { emissive: "#744908", emissiveIntensity: 0.42 }),
    verdigris: toon("#5D8E7D"),
    iron: toon("#3C4352"),
    terracotta: toon("#C46D46"),
    parchment: toon("#F4E7C8"),
    rope: toon("#CBB286"),
    rock: toon("#BFAEA0", { vertexColors: true }),
    white: toon("#FFFFFF"),
    amber: new THREE.MeshBasicMaterial({ color: "#FFC76B", fog: false }),
    amberTone: new THREE.Color("#FFC76B"),
  };
}

/** Heirloom turned sandstone pedestal with stepped plinth, fluted shaft, and carved brass collar (1 draw call). */
export function flutedPedestalGeo(height = 1.0): THREE.BufferGeometry {
  const s = height;
  const col = lathe(
    [
      [0.6, 0],
      [0.58, 0.09 * s],
      [0.48, 0.14 * s],
      [0.42, 0.22 * s],
      [0.27, 0.3 * s],
      [0.24, 0.66 * s],
      [0.32, 0.8 * s],
      [0.46, 0.89 * s],
      [0.48, 0.96 * s],
      [0.43, s],
      [0, s],
    ],
    28,
  );
  paintGeo(col, "#D3C5AE");
  const parts: THREE.BufferGeometry[] = [col];
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * TAU;
    const flute = new THREE.CapsuleGeometry(0.032, 0.34 * s, 3, 6).translate(
      Math.cos(a) * 0.255,
      0.48 * s,
      Math.sin(a) * 0.255,
    );
    paintGeo(flute, "#C0B29B");
    parts.push(flute);
  }
  const brassCollar = flatTorus(0.45, 0.022, 36).translate(0, 0.93 * s, 0);
  paintGeo(brassCollar, "#DFAC4B");
  parts.push(brassCollar);
  return fuse(parts, false);
}

/** Sculpted Gothic-storybook stone arch (`stag.webp` / `engine.webp`): stepped piers, capitals, moulded arch & keystone (1 draw call). */
export function gothicStoneArchGeo(halfSpan = 1.2, pierH = 1.85): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const x = sx * halfSpan;
    const base = lathe(
      [
        [0.44, -0.28],
        [0.43, 0.04],
        [0.4, 0.16],
        [0.33, 0.25],
        [0.29, 0.34],
        [0, 0.34],
      ],
      18,
    ).translate(x, 0, 0);
    paintGeo(base, "#ADA08D");
    parts.push(base);

    const shaft = new THREE.CylinderGeometry(0.22, 0.27, pierH - 0.3, 18).translate(x, 0.3 + (pierH - 0.3) * 0.5, 0);
    paintGeo(shaft, "#CFC2AC");
    parts.push(shaft);

    const cap = lathe(
      [
        [0.23, 0],
        [0.31, 0.1],
        [0.36, 0.22],
        [0.33, 0.28],
        [0, 0.28],
      ],
      18,
    ).translate(x, pierH - 0.06, 0);
    paintGeo(cap, "#B8AB96");
    parts.push(cap);
  }

  const mainArch = new THREE.TorusGeometry(halfSpan, 0.21, 14, 34, Math.PI).translate(0, pierH + 0.1, 0);
  paintGeo(mainArch, "#D0C2AC");
  parts.push(mainArch);

  const innerMould = new THREE.TorusGeometry(halfSpan - 0.17, 0.055, 8, 30, Math.PI).translate(0, pierH + 0.1, 0.09);
  paintGeo(innerMould, "#B3A692");
  parts.push(innerMould);

  const keystone = new THREE.SphereGeometry(0.24, 14, 10)
    .scale(0.82, 1.35, 1.15)
    .translate(0, pierH + halfSpan + 0.14, 0.04);
  paintGeo(keystone, "#B6A891");
  parts.push(keystone);

  return fuse(parts, false);
}

/** Sculpted hanging brass oil lantern cage (glass + glowing core + glow sprite + wrought-iron hood & rings). */
export function addOilLantern(
  parent: THREE.Object3D,
  mats: StationMats,
  lampGlows: THREE.Sprite[],
  pos: Vec3Tuple,
  scale = 1,
): THREE.Group {
  const g = pivot(parent, pos);
  g.scale.setScalar(scale);
  const cage = fuse(
    [
      lathe(
        [
          [0.095, 0.09],
          [0.085, 0.13],
          [0.045, 0.17],
          [0.025, 0.2],
          [0, 0.21],
        ],
        12,
      ),
      lathe(
        [
          [0.055, -0.14],
          [0.085, -0.11],
          [0.075, -0.085],
          [0, -0.085],
        ],
        12,
      ),
      new THREE.TorusGeometry(0.032, 0.008, 6, 12).translate(0, 0.23, 0),
    ],
    false,
  );
  mesh(g, cage, mats.iron, [0, 0, 0], true);
  ball(g, mats.amber, [0, 0, 0], [0.072, 0.1, 0.072], false);
  lampGlows.push(glowSprite(g, "#FFB54A", 1.05 * scale, [0, 0, 0], 0.56));
  return g;
}

/** Sculpted cast-bronze Tide Bell (`pier.webp` / `answer.webp` silhouette: flared lip, ribs, crown loop & clapper). */
export function tideBellGeo(): THREE.BufferGeometry {
  const bell = lathe(
    [
      [0.24, -0.34],
      [0.22, -0.3],
      [0.16, -0.22],
      [0.135, -0.1],
      [0.115, -0.02],
      [0.075, 0.04],
      [0, 0.06],
    ],
    22,
  );
  paintGeo(bell, "#B6934B");
  const patinaBand = flatTorus(0.155, 0.016, 22).translate(0, -0.21, 0);
  paintGeo(patinaBand, "#6F9480");
  const crown = new THREE.TorusGeometry(0.042, 0.012, 6, 14).translate(0, 0.08, 0);
  paintGeo(crown, "#A07D3A");
  const clapper = new THREE.SphereGeometry(0.042, 10, 8).translate(0, -0.34, 0);
  paintGeo(clapper, "#6C5226");
  const cord = new THREE.CylinderGeometry(0.012, 0.014, 0.26, 6).translate(0, -0.47, 0);
  paintGeo(cord, "#C9AE7E");
  return fuse([bell, patinaBand, crown, clapper, cord], false);
}

/** Scholar's curved timber reading lectern / harbor ledger desk with open parchment book (`ledger.webp`, 1 draw call). */
export function ledgerDeskGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const post = lathe(
    [
      [0.24, 0],
      [0.22, 0.05],
      [0.11, 0.11],
      [0.075, 0.5],
      [0.13, 0.58],
      [0, 0.58],
    ],
    14,
  );
  paintGeo(post, "#704B30");
  parts.push(post);

  const top = timberPlankGeo(0.54, 0.042, 0.38).rotateX(0.24).translate(0, 0.62, 0.02);
  paintGeo(top, "#9C6B3D");
  parts.push(top);

  const cover = timberPlankGeo(0.34, 0.018, 0.24).rotateX(0.24).translate(0, 0.655, 0.025);
  paintGeo(cover, "#5B3824");
  parts.push(cover);

  for (const sx of [-1, 1]) {
    const page = timberPlankGeo(0.145, 0.016, 0.21)
      .rotateZ(-sx * 0.09)
      .rotateX(0.24)
      .translate(sx * 0.076, 0.672, 0.024);
    paintGeo(page, "#F5E9CE");
    parts.push(page);
  }
  return fuse(parts, false);
}

/** Brass astronomer's spyglass on a slender timber-and-brass tripod (`engine.webp`, 1 draw call). */
export function spyglassTripodGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k += 1) {
    const a = (k / 3) * TAU + 0.5;
    const leg = limb(
      [
        [Math.cos(a) * 0.26, 0, Math.sin(a) * 0.26],
        [Math.cos(a) * 0.13, 0.34, Math.sin(a) * 0.13],
        [0, 0.68, 0],
      ],
      (u) => 0.018 * (1 - u * 0.25),
      8,
      6,
    );
    paintGeo(leg, "#6F4B30");
    parts.push(leg);
  }
  const hub = new THREE.SphereGeometry(0.045, 10, 8).translate(0, 0.7, 0);
  paintGeo(hub, "#D9A84A");
  parts.push(hub);

  const tube = lathe(
    [
      [0, -0.28],
      [0.032, -0.27],
      [0.044, -0.04],
      [0.058, 0.18],
      [0.068, 0.32],
      [0.062, 0.34],
      [0, 0.33],
    ],
    14,
  )
    .rotateX(Math.PI / 2 - 0.52)
    .translate(0, 0.78, 0);
  paintGeo(tube, "#E0B14F");
  parts.push(tube);

  const lens = new THREE.SphereGeometry(0.056, 10, 8)
    .scale(1, 1, 0.32)
    .rotateX(-0.52)
    .translate(0, 0.78 + Math.sin(0.52) * 0.33, Math.cos(0.52) * 0.33);
  paintGeo(lens, "#BDE8F5");
  parts.push(lens);
  return fuse(parts, false);
}

/** Graceful curved clinker-built timber lantern skiff hull (`underpier.webp` / `dawn.webp`, 1 draw call). */
export function lanternSkiffGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const hull = new THREE.SphereGeometry(1, 20, 10, 0, TAU, Math.PI * 0.48, Math.PI * 0.52);
  const p = hull.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const taper = Math.max(0.08, 1 - x * x * 0.72);
    const sheer = x * x * 0.14;
    p.setXYZ(i, x * 0.46, y * 0.19 + sheer, z * 0.21 * taper);
  }
  hull.computeVertexNormals();
  tinted(hull, (_x, y, _z, c) => {
    c.setRGB(0.45, 0.3, 0.2).lerp(new THREE.Color(0.76, 0.58, 0.38), THREE.MathUtils.clamp((y + 0.18) / 0.28, 0, 1));
  });
  parts.push(hull);
  const inside = new THREE.SphereGeometry(1, 22, 8).scale(0.38, 0.07, 0.16).translate(0, -0.066, 0);
  parts.push(paintGeo(inside, "#49302A"));
  for (const side of [-1, 1]) {
    const rail = Array.from({ length: 15 }, (_, i): Vec3Tuple => {
      const u = i / 7 - 1;
      return [u * 0.46, u * u * 0.14 + 0.015, side * 0.21 * Math.sqrt(Math.max(0, 1 - u * u)) * (1 - u * u * 0.72)];
    });
    parts.push(paintGeo(limb(rail, () => 0.016, 16, 5), "#EDBB72"));
    parts.push(paintGeo(timberPlankGeo(0.075, 0.018, 0.21).translate(side * 0.19, 0.03, 0), "#BB935D"));
  }

  const thwart = timberPlankGeo(0.11, 0.02, 0.28).translate(0, 0.02, 0);
  paintGeo(thwart, "#9F7042");
  parts.push(thwart);

  const bowHook = limb(
    [
      [0.34, 0.08, 0],
      [0.42, 0.26, 0],
      [0.34, 0.33, 0],
    ],
    () => 0.012,
    10,
    6,
  );
  paintGeo(bowHook, "#523724");
  parts.push(bowHook);

  return fuse(parts, false);
}

/** Water-lily flower with layered cupped petals (multi-petal sculpted lotus instead of 2 spheres). */
export function lotusBloomGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let ring = 0; ring < 2; ring += 1) {
    const count = ring === 0 ? 6 : 5;
    for (let k = 0; k < count; k += 1) {
      const a = (k / count) * TAU + ring * 0.52;
      const petal = curvedBlade(ring === 0 ? 0.04 : 0.03, ring === 0 ? 0.11 : 0.085, -0.025, 0.35, 3);
      paintGeo(petal, ring === 0 ? "#FFA4C4" : "#FFE0EB");
      petal.rotateX(ring === 0 ? 1.05 : 0.65);
      petal.rotateY(a);
      parts.push(petal);
    }
  }
  const heart = new THREE.SphereGeometry(0.028, 8, 6).translate(0, 0.028, 0);
  paintGeo(heart, "#FFD25A");
  parts.push(heart);
  return fuse(parts, false);
}

/** Compact brass-framed clockwork gearwheel accent (`engine.webp` / `dawn.webp`) in 1 draw call. */
export function gearWheelGeo(radius = 0.22): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    new THREE.TorusGeometry(radius, radius * 0.12, 8, 24),
    new THREE.CylinderGeometry(radius * 0.24, radius * 0.24, radius * 0.22, 12).rotateX(Math.PI / 2),
  ];
  for (let k = 0; k < 4; k += 1) {
    const spoke = new THREE.CapsuleGeometry(radius * 0.06, radius * 1.7, 3, 6).rotateZ((k / 4) * Math.PI);
    parts.push(spoke);
  }
  for (let k = 0; k < 10; k += 1) {
    const a = (k / 10) * TAU;
    const tooth = new THREE.SphereGeometry(radius * 0.14, 6, 6)
      .scale(1.1, 0.85, 0.7)
      .translate(Math.cos(a) * (radius * 1.13), Math.sin(a) * (radius * 1.13), 0);
    parts.push(tooth);
  }
  return fuse(parts, false);
}

/** Graceful cluster of tall lakeside reeds & cattails for the Sunlit Spring bank. */
export function reedClusterGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * TAU + rnd(k * 7) * 0.5;
    const h = 0.45 + (k % 3) * 0.14;
    const r = 0.03 + (k % 2) * 0.04;
    const blade = curvedBlade(0.026, h, 0.07, 0.2, 4);
    paintGeo(blade, k % 2 ? "#4C8D52" : "#67A85C");
    blade.rotateX(0.12 + (k % 2) * 0.08);
    blade.rotateY(a);
    blade.translate(Math.cos(a) * r, 0, Math.sin(a) * r);
    parts.push(blade);
  }
  const stalk = new THREE.CylinderGeometry(0.01, 0.014, 0.62, 6).translate(0.02, 0.31, -0.01);
  paintGeo(stalk, "#528A4C");
  const head = new THREE.CapsuleGeometry(0.024, 0.11, 4, 8).translate(0.02, 0.56, -0.01);
  paintGeo(head, "#6B432A");
  parts.push(stalk, head);
  return fuse(parts, false);
}

/** Sculpted 5-petal wild-rose blossom rosette for Pip's hedge & vine trellis (instanced in 1 draw call). */
export function wildRoseGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * TAU;
    const petal = curvedBlade(0.055, 0.11, -0.02, 0.32, 3);
    paintGeo(petal, "#FFFFFF");
    petal.rotateX(1.08);
    petal.rotateY(a);
    parts.push(petal);
  }
  const core = new THREE.SphereGeometry(0.028, 8, 6).translate(0, 0.024, 0);
  paintGeo(core, "#F7C84A");
  parts.push(core);
  return fuse(parts, false);
}
