import * as THREE from "three";
import { BALL, glowSprite, limb, mesh, pivot, rnd, terrainY, toon, type Vec3Tuple } from "./sanctuary-kit";
import { TAU, clamp01, curvedBlade, daisySprayGeo, flatTorus, fuse, lathe, paintGeo, spireSprayGeo, stonePillowGeo, tinted } from "./sanctuary-geom";
import { STARTING_COURT } from "./island-growth-profile";

// ───────────────────────── Starting Place Geometry Builders ─────────────────────────

/** Walkable, flush Hearthstone Arrival Court framing the Wayfarer's spawn and cottage threshold. */
export function buildHearthstoneCourtGeo(): { stone: THREE.BufferGeometry; brass: THREE.BufferGeometry } {
  const stoneParts: THREE.BufferGeometry[] = [];
  const brassParts: THREE.BufferGeometry[] = [];
  const cx = STARTING_COURT.x;
  const cz = STARTING_COURT.z;
  const cy = terrainY(cx, cz);

  // Central carved hearthstone apron (flat mossy pillow, flush with cobble)
  const centerSlab = stonePillowGeo().scale(0.84, 0.042, 0.84);
  tinted(centerSlab, (x, _y, z, c) => {
    const r = Math.hypot(x, z);
    c.set("#CFC3AC").lerp(new THREE.Color("#B4A88F"), clamp01(r / 0.86) * 0.5);
  });
  centerSlab.translate(cx, cy + 0.036, cz);
  stoneParts.push(centerSlab);

  // Outer ring of 8 hand-laid weathered flagstones around the arrival court
  const FLAG_TONES = ["#CEC1AA", "#C2B59D", "#D6CBB4", "#B7AB95"];
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU + 0.22;
    const r = 1.06 + (i % 2) * 0.1;
    const fx = cx + Math.cos(a) * r;
    const fz = cz + Math.sin(a) * r;
    const fy = terrainY(fx, fz);
    const slab = stonePillowGeo()
      .scale(0.32 + rnd(i + 11) * 0.08, 0.036, 0.24 + rnd(i + 17) * 0.06)
      .rotateY(-a + (rnd(i + 23) - 0.5) * 0.24)
      .translate(fx, fy + 0.032, fz);
    paintGeo(slab, FLAG_TONES[i % FLAG_TONES.length]);
    stoneParts.push(slab);
  }

  // Gentle inviting stepping stones toward the cottage steps and the two nearest garden plots (0 and 11)
  const spurs: Array<[number, number, number, number]> = [
    [-0.12, 4.48, 0.34, 0.24],
    [0.08, 4.92, 0.3, 0.22],
    [-1.48, 5.34, 0.27, 0.21],
    [-2.02, 5.18, 0.23, 0.18],
    [1.48, 5.34, 0.27, 0.21],
    [2.02, 5.18, 0.23, 0.18],
  ];
  spurs.forEach(([sx, sz, rx, rz], k) => {
    const sy = terrainY(sx, sz);
    const step = stonePillowGeo()
      .scale(rx, 0.034, rz)
      .rotateY(k * 0.7 + 0.2)
      .translate(sx, sy + 0.032, sz);
    paintGeo(step, FLAG_TONES[(k + 1) % FLAG_TONES.length]);
    stoneParts.push(step);
  });

  // Inlaid antique-brass threshold ring and four cardinal wayfinding ticks flush in the hearthstone
  const ringOuter = flatTorus(0.68, 0.018, 40).translate(cx, cy + 0.056, cz);
  const ringInner = flatTorus(0.46, 0.011, 32).translate(cx, cy + 0.056, cz);
  brassParts.push(ringOuter, ringInner);
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * TAU;
    const tick = new THREE.SphereGeometry(0.032, 8, 6)
      .scale(1.8, 0.25, 0.55)
      .rotateY(-a)
      .translate(cx + Math.cos(a) * 0.57, cy + 0.058, cz + Math.sin(a) * 0.57);
    brassParts.push(tick);
  }

  return {
    stone: fuse(stoneParts, false),
    brass: fuse(brassParts, false),
  };
}

/**
 * Handcrafted Cottage-Threshold Starting Nooks tucked inside the cottage's existing footprint rim
 * (`dist ≈ 1.72` from `(0, 2.15)`), framing the arrival court without obstructing any path.
 */
export function buildThresholdNooks(parent: THREE.Object3D): {
  starterSeedlings: THREE.Group;
  thresholdLampGlow: THREE.Sprite;
  thresholdLampMat: THREE.MeshBasicMaterial;
} {
  const nooks = pivot(parent);
  nooks.name = "threshold-nooks";

  const woodMat = toon("#FFFFFF", { vertexColors: true });
  const detailMat = toon("#FFFFFF", { vertexColors: true });
  const brassMat = toon("#DFA946", { emissive: "#784D0C", emissiveIntensity: 0.35 });
  const lampMat = new THREE.MeshBasicMaterial({ color: "#FFD584", fog: false });

  // ── West Flank: Gardener's Potting Stool with terracotta starter pots & brass watering tin ──
  const wx = -1.34;
  const wz = 3.56;
  const wy = terrainY(wx, wz);
  const woodParts: THREE.BufferGeometry[] = [];
  const detailParts: THREE.BufferGeometry[] = [];
  const brassParts: THREE.BufferGeometry[] = [];

  const stoolYaw = 0.42;
  const placeWest = (g: THREE.BufferGeometry) => g.rotateY(stoolYaw).translate(wx, wy, wz);

  const tabletop = stonePillowGeo().scale(0.36, 0.055, 0.22).translate(0, 0.44, 0);
  paintGeo(tabletop, "#8C5D3B");
  woodParts.push(placeWest(tabletop));

  for (const [lx, lz] of [
    [-0.24, -0.11],
    [0.24, -0.11],
    [-0.24, 0.11],
    [0.24, 0.11],
  ]) {
    const leg = limb(
      [
        [lx * 1.12, -0.02, lz * 1.12],
        [lx * 1.04, 0.22, lz * 1.04],
        [lx, 0.43, lz],
      ],
      (u) => 0.026 * (1 - u * 0.2),
      8,
      6,
    );
    paintGeo(leg, "#6D462B");
    woodParts.push(placeWest(leg));
  }

  // Three terracotta starter pots resting on the potting stool
  const potOffsets: Array<[number, number, number]> = [
    [-0.17, 0.47, -0.02],
    [-0.01, 0.47, 0.04],
    [0.14, 0.47, -0.04],
  ];
  for (const [px, py, pz] of potOffsets) {
    const pot = lathe(
      [
        [0, 0],
        [0.044, 0],
        [0.06, 0.085],
        [0.068, 0.095],
        [0.068, 0.115],
        [0.056, 0.115],
        [0.048, 0.085],
        [0, 0.085],
      ],
      14,
    ).translate(px, py, pz);
    paintGeo(pot, "#C8704A");
    detailParts.push(placeWest(pot));

    const loam = new THREE.SphereGeometry(0.052, 10, 6, 0, TAU, 0, Math.PI / 2)
      .scale(1, 0.3, 1)
      .translate(px, py + 0.086, pz);
    paintGeo(loam, "#5A3A24");
    detailParts.push(placeWest(loam));
  }

  // Small heirloom brass watering can perched at the corner of the potting stool
  const canBody = lathe(
    [
      [0, 0],
      [0.068, 0],
      [0.072, 0.06],
      [0.058, 0.13],
      [0.044, 0.145],
      [0, 0.145],
    ],
    16,
  ).translate(0.24, 0.47, 0.05);
  const canSpout = limb(
    [
      [0.29, 0.51, 0.05],
      [0.36, 0.58, 0.07],
      [0.41, 0.62, 0.08],
    ],
    (u) => 0.013 * (1 - u * 0.4),
    8,
    6,
  );
  const canHandle = limb(
    [
      [0.19, 0.58, 0.05],
      [0.15, 0.63, 0.05],
      [0.18, 0.51, 0.05],
    ],
    () => 0.009,
    10,
    5,
  );
  brassParts.push(placeWest(canBody), placeWest(canSpout), placeWest(canHandle));

  // Linen seed satchel tucked under the stool
  const satchel = stonePillowGeo().scale(0.14, 0.11, 0.11).translate(-0.08, 0.08, 0.02);
  paintGeo(satchel, "#D7C29B");
  detailParts.push(placeWest(satchel));

  // ── East Flank: Carved Cedar Threshold Lantern Post & Mossy Garden Seat ──
  const ex = 1.38;
  const ez = 3.58;
  const ey = terrainY(ex, ez);
  const postCurve: Vec3Tuple[] = [
    [ex, ey - 0.04, ez],
    [ex + 0.02, ey + 0.55, ez + 0.03],
    [ex - 0.02, ey + 1.12, ez + 0.06],
    [ex - 0.16, ey + 1.32, ez + 0.12],
    [ex - 0.28, ey + 1.24, ez + 0.15],
  ];
  const post = limb(postCurve, (u) => 0.048 * (1 - u * 0.52), 20, 8);
  paintGeo(post, "#6E492D");
  woodParts.push(post);

  // Mossy stone garden seat beside the post
  const seatTop = stonePillowGeo()
    .scale(0.32, 0.07, 0.19)
    .rotateY(-0.46)
    .translate(ex + 0.16, ey + 0.29, ez - 0.14);
  paintGeo(seatTop, "#C4B8A2");
  detailParts.push(seatTop);
  for (const offset of [-0.14, 0.14]) {
    const legStone = stonePillowGeo()
      .scale(0.095, 0.16, 0.12)
      .rotateY(-0.46)
      .translate(ex + 0.16 + Math.cos(0.46) * offset, ey + 0.13, ez - 0.14 + Math.sin(0.46) * offset);
    paintGeo(legStone, "#9F9684");
    detailParts.push(legStone);
  }

  // Hanging lantern brass cap + base
  const lx = ex - 0.28;
  const ly = ey + 1.11;
  const lz = ez + 0.15;
  const cap = lathe(
    [
      [0.095, 0],
      [0.06, 0.055],
      [0.022, 0.095],
      [0, 0.11],
    ],
    14,
  ).translate(lx, ly + 0.07, lz);
  const base = lathe(
    [
      [0, -0.09],
      [0.065, -0.07],
      [0.078, -0.05],
      [0, -0.05],
    ],
    14,
  ).translate(lx, ly, lz);
  brassParts.push(cap, base);

  mesh(nooks, fuse(woodParts, false), woodMat, [0, 0, 0], true);
  mesh(nooks, fuse(detailParts, false), detailMat, [0, 0, 0], true);
  mesh(nooks, fuse(brassParts, false), brassMat, [0, 0, 0], true);

  const glassGlobe = mesh(nooks, BALL, lampMat, [lx, ly + 0.01, lz], false);
  glassGlobe.scale.set(0.062, 0.078, 0.062);
  const thresholdLampGlow = glowSprite(nooks, "#FFC468", 0.72, [lx, ly + 0.01, lz], 0.42);

  // Starter seedlings inside the terracotta pots — grow visibly as your garden flourishes!
  const starterSeedlings = pivot(nooks, [wx, wy, wz]);
  starterSeedlings.rotation.y = stoolYaw;
  const seedlingParts: THREE.BufferGeometry[] = [];
  potOffsets.forEach(([px, py, pz], idx) => {
    for (let k = 0; k < 3; k += 1) {
      const blade = curvedBlade(0.028, 0.11 + idx * 0.015, 0.03, 0.25, 3);
      paintGeo(blade, k % 2 === 0 ? "#5DB862" : "#80CF6A");
      blade.rotateX(0.42 + k * 0.12);
      blade.rotateY((k / 3) * TAU + idx * 0.9);
      blade.translate(px, py + 0.095, pz);
      seedlingParts.push(blade);
    }
    const bud = new THREE.SphereGeometry(0.022, 8, 6).translate(px, py + 0.17 + idx * 0.015, pz);
    paintGeo(bud, ["#FFE07A", "#FFB8D0", "#9BE6D8"][idx % 3]);
    seedlingParts.push(bud);
  });
  mesh(starterSeedlings, fuse(seedlingParts, false), toon("#FFFFFF", { vertexColors: true, side: THREE.DoubleSide }), [0, 0, 0], false);
  starterSeedlings.visible = false;

  return { starterSeedlings, thresholdLampGlow, thresholdLampMat: lampMat };
}

// ───────────────────────── Spatial Growth Geometry Builders ─────────────────────────

/** Organic curved vine segment with two small arching side leaves (oriented along +Z, unit length ~0.46). */
export function buildVineSegmentGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stem = limb(
    [
      [0, 0.012, -0.24],
      [0.016, 0.028, -0.08],
      [-0.012, 0.026, 0.09],
      [0, 0.012, 0.24],
    ],
    (u) => 0.022 * (0.85 + 0.3 * Math.sin(u * Math.PI)),
    8,
    6,
  );
  paintGeo(stem, "#4D8A4E");
  parts.push(stem);

  for (const side of [-1, 1]) {
    const leaf = curvedBlade(0.036, 0.13, 0.035, 0.2, 3);
    tinted(leaf, (_x, y, _z, c) => {
      c.set("#449354").lerp(new THREE.Color("#8AD46E"), clamp01(y / 0.13));
    });
    leaf.rotateX(1.05);
    leaf.rotateY(side * 0.95);
    leaf.translate(side * 0.016, 0.022, side * 0.06);
    parts.push(leaf);
  }
  return fuse(parts, false);
}

/** 5-petal star blossom floret perched along living connection vines (white petals take instance color tint). */
export function buildVineBlossomGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 5; k += 1) {
    const petal = curvedBlade(0.028, 0.075, -0.012, 0.25, 3);
    paintGeo(petal, "#FFF9EE");
    petal.rotateX(1.24);
    petal.rotateY((k / 5) * TAU);
    petal.translate(0, 0.045, 0);
    parts.push(petal);
  }
  const core = new THREE.SphereGeometry(0.022, 8, 6).scale(1, 0.65, 1).translate(0, 0.052, 0);
  paintGeo(core, "#FFD966");
  parts.push(core);
  return fuse(parts, false);
}

/** Compact mossy stone garden lantern bollard tucked at the edge of thriving watered plots. */
export function buildPathLanternBodyGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const plinth = lathe(
    [
      [0.125, 0],
      [0.118, 0.06],
      [0.095, 0.13],
      [0.076, 0.22],
      [0.092, 0.25],
      [0, 0.25],
    ],
    14,
  );
  paintGeo(plinth, "#AFA490");
  parts.push(plinth);

  const roof = lathe(
    [
      [0.125, 0.36],
      [0.088, 0.42],
      [0.032, 0.47],
      [0, 0.49],
    ],
    14,
  );
  paintGeo(roof, "#7C7466");
  parts.push(roof);

  const moss = new THREE.SphereGeometry(0.065, 8, 6).scale(1.1, 0.35, 0.95).translate(0.02, 0.44, 0.01);
  paintGeo(moss, "#629A52");
  parts.push(moss);

  return fuse(parts, false);
}

/** Meadow wildflower drift combining chamomile daisies and lavender spires in 1 geometry. */
export function buildMeadowBloomClusterGeo(): THREE.BufferGeometry {
  const daisy = daisySprayGeo().scale(0.92, 0.92, 0.92);
  const spire = spireSprayGeo().scale(0.84, 0.84, 0.84).translate(0.09, 0, -0.06);
  return fuse([daisy, spire], false);
}
