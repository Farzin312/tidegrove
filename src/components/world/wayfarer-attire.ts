/**
 * Tidegrove Wayfarer — the adult figure and its travelling clothes: a tailored, belted long coat with split tails,
 * a layered open-V linen shirt collar beneath a sculpted embroidered standing cloak collar, an ornate horizontal bar
 * clasp, a naturally draped pleated shoulder mantle with a folded hood, slim trousers and cuffed laced riding boots.
 * Limbs are jointed (hip-knee-ankle, shoulder-elbow-wrist); the coat tails and mantle are cloth sheets re-draped every frame.
 */
import * as THREE from "three";
import { ball, mesh, pivot, scatter, soften } from "./sanctuary-kit";
import { BEAD, Strands, loft, ramp, smooth01, type Ring } from "./wayfarer-forms";
import { MANTLE_ATLAS } from "./wayfarer-embroidery";
import { RIG, drapeRig, type DrapeRig } from "./wayfarer-drape";

export { RIG, drapeMantle, drapeSkirt, type Drape, type DrapeRig } from "./wayfarer-drape";
export { bootTexture, fabricFor, type Fabric } from "./wayfarer-embroidery";

/** Frame proportions for a presentation: factors on the neutral build (bust is added front depth in metres, jaw feeds the head sculpt). */
export interface Build { shoulders: number; chest: number; waist: number; hips: number; bust: number; neck: number; limb: number; jaw: number; brow: number }
export const BUILDS: Record<"male" | "female" | "neutral", Build> = {
  neutral: { shoulders: 1, chest: 1, waist: 1, hips: 1, bust: 0.004, neck: 1, limb: 1, jaw: 0, brow: 1 },
  male: { shoulders: 1.12, chest: 1.08, waist: 1.08, hips: 0.97, bust: 0, neck: 1.14, limb: 1.08, jaw: 1, brow: 1.35 },
  female: { shoulders: 0.92, chest: 0.94, waist: 0.88, hips: 1.05, bust: 0.017, neck: 0.9, limb: 0.92, jaw: -1, brow: 0.78 },
};

// ───────────────────────── Figure ─────────────────────────
export interface FigureMats {
  skin: THREE.Material; coat: THREE.Material; coatPlain: THREE.Material; sleeve: THREE.Material; skirt: THREE.Material; lining: THREE.Material;
  mantle: THREE.Material; cape: THREE.Material; boot: THREE.Material; capeBoth: THREE.Material; accent: THREE.Material; trim: THREE.Material; gold: THREE.Material;
  leather: THREE.Material; leatherLight: THREE.Material; sole: THREE.Material; trousers: THREE.Material; cream: THREE.Material; gem: THREE.Material;
}
export interface Joint { root: THREE.Group; mid: THREE.Group; end: THREE.Group }
export interface Figure {
  /** Half the shoulder span of this build, for draping the mantle over the arms. */
  shoulderX: number;
  spine: THREE.Group; legs: [Joint, Joint]; arms: [Joint, Joint]; neck: THREE.Group; grip: THREE.Group;
  skirt: DrapeRig; mantle: DrapeRig; cowl: THREE.Object3D; cowlTip: THREE.Object3D; chest: THREE.Mesh;
}

const THIGH: Ring[] = [[0.04, 0.064, 0.07], [-0.06, 0.069, 0.077, -0.004], [-0.2, 0.059, 0.065, -0.002], [-0.33, 0.05, 0.054], [-0.42, 0.046, 0.049]];
const SHIN: Ring[] = [[0.03, 0.049, 0.051], [-0.06, 0.053, 0.05, -0.006, 0.061], [-0.15, 0.048, 0.046, -0.008, 0.059], [-0.27, 0.04, 0.04, -0.004, 0.046], [-0.36, 0.036, 0.038], [-0.41, 0.042, 0.05, 0.006]];
const BOOT_CUFF: Ring[] = [[0.018, 0.057, 0.059, -0.002], [0.004, 0.064, 0.066, -0.003, 0.071], [-0.024, 0.061, 0.063, -0.004, 0.069], [-0.056, 0.056, 0.057, -0.005, 0.065]];
const UPPER_ARM: Ring[] = [[0.008, 0.025, 0.032], [-0.012, 0.043, 0.049], [-0.09, 0.044, 0.048], [-0.19, 0.041, 0.044], [-0.275, 0.04, 0.042]];
const FOREARM: Ring[] = [[0.02, 0.04, 0.042], [-0.07, 0.04, 0.042], [-0.145, 0.042, 0.044], [-0.195, 0.049, 0.051], [-0.228, 0.055, 0.057]];
const INNER_CUFF: Ring[] = [[-0.214, 0.044, 0.046], [-0.236, 0.042, 0.044], [-0.244, 0.038, 0.04]];

/** Torso rings as [y, rx, front rz, z, back rz] plus build factor and bust carry. */
const BODICE: Array<[number, number, number, number, number, "s" | "c" | "w" | "h" | "", number]> = [
  [1.442, 0.062, 0.058, -0.002, 0.056, "", 0],
  [1.418, 0.116, 0.07, -0.003, 0.066, "s", 0],
  [1.384, 0.154, 0.082, -0.002, 0.078, "s", 0],
  [1.326, 0.15, 0.092, 0.002, 0.084, "s", 0.55],
  [1.258, 0.139, 0.098, 0.004, 0.085, "c", 1],
  [1.176, 0.12, 0.089, 0.003, 0.08, "c", 0.25],
  [1.09, 0.103, 0.078, 0, 0.078, "w", 0],
  [1.035, 0.105, 0.081, 0, 0.081, "w", 0],
  [0.98, 0.124, 0.094, 0, 0.094, "h", 0],
];
/** Graceful neck & upper sternum (bare throat visible cleanly inside the open-V shirt collar for every skin tone). */
const NECK: Ring[] = [
  [1.545, 0.0365, 0.038, 0.004],
  [1.495, 0.036, 0.038, 0.004],
  [1.452, 0.04, 0.041, 0.003],
  [1.412, 0.054, 0.052, 0.005],
  [1.37, 0.068, 0.064, 0.008],
];
const BELT: Ring[] = [[1.064, 0.109, 0.084], [1.052, 0.115, 0.089], [1.02, 0.116, 0.09], [1.006, 0.11, 0.086]];
const HIP_STRAP: Ring[] = [[1.036, 0.117, 0.091], [1.022, 0.121, 0.094], [1.008, 0.119, 0.092]];
/** Tailored shoulder mantle: clears deltoids & collarbone smoothly without ballooning into a stiff bell. */
const MANTLE: Ring[] = [
  [1.434, 0.075, 0.072, -0.004],
  [1.422, 0.148, 0.094, -0.004],
  [1.396, 0.214, 0.112, -0.004],
  [1.345, 0.232, 0.124, -0.006],
  [1.275, 0.242, 0.134, -0.008],
  [1.204, 0.248, 0.142, -0.01],
];
const SKIRT: Ring[] = [
  [1.04, 0.109, 0.085],
  [0.97, 0.134, 0.103],
  [0.86, 0.16, 0.128],
  [0.72, 0.185, 0.152],
  [0.58, 0.205, 0.172],
  [0.472, 0.218, 0.185],
];

const widen = (rings: Ring[], fx: (y: number) => number): Ring[] =>
  rings.map((r) => {
    const f = fx(r[0]);
    return [r[0], r[1] * f, r[2] * (0.5 + f * 0.5), r[3], r[4] === undefined ? undefined : r[4] * (0.5 + f * 0.5), r[5]] as Ring;
  });
const mantleSpan = (t: number): [number, number] => {
  const open = 0.015 + 0.072 * Math.pow(t, 0.85);
  return [0.5 + open, 1.5 - open];
};
const skirtSpan = (t: number): [number, number] => [0.514 + 0.062 * t, 1.486 - 0.062 * t];
const collarSpan = (t: number): [number, number] => [0.558 - 0.041 * t, 1.442 + 0.041 * t];
const shirtCollarSpan = (t: number): [number, number] => [0.532 - 0.018 * t, 1.468 + 0.018 * t];
const lobe = (theta: number, at: number, power = 1.5) => Math.pow(Math.max(0, Math.cos(theta - at)), power);

/** Remaps geometry V coordinates linearly from [0,1] into [v0, v1] inside a shared texture atlas. */
function remapV(geo: THREE.BufferGeometry, v0: number, v1: number): THREE.BufferGeometry {
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i += 1) uv.setY(i, v0 + uv.getY(i) * (v1 - v0));
  return geo;
}

/**
 * Builds a thickened double-walled collar shell (outer face + reversed inner face + top & front rim walls)
 * so single-sided FrontSide materials like `m.cream` never disappear from behind the neck.
 */
function thickCollar(rings: Ring[], thickness: number, span: (t: number) => [number, number], warp: (p: THREE.Vector3, u: number, t: number, theta: number) => void, sides = 24, sub = 3): THREE.BufferGeometry {
  const outer = loft(rings, { sides, sub, span, warp });
  const innerRings: Ring[] = rings.map((r) => [r[0], Math.max(0.01, r[1] - thickness), Math.max(0.01, r[2] - thickness), r[3], r[4] !== undefined ? Math.max(0.01, r[4] - thickness) : undefined, r[5]]);
  const inner = loft(innerRings, { sides, sub, span, warp });
  const oPos = outer.attributes.position.array as Float32Array;
  const iPos = inner.attributes.position.array as Float32Array;
  const oUv = outer.attributes.uv.array as Float32Array;
  const n = outer.attributes.position.count;
  const w = sides + 1;
  const rows = (rings.length - 1) * sub;

  const pos = new Float32Array(n * 6);
  pos.set(oPos, 0);
  pos.set(iPos, n * 3);
  const uv = new Float32Array(n * 4);
  uv.set(oUv, 0);
  uv.set(oUv, n * 2);

  const idx: number[] = [...(outer.index?.array ?? [])];
  // Reversed-winding inner shell
  const iIdx = inner.index?.array ?? [];
  for (let k = 0; k < iIdx.length; k += 3) idx.push(n + iIdx[k], n + iIdx[k + 2], n + iIdx[k + 1]);
  // Top rim bridge connecting outer top row (row 0) to inner top row
  for (let j = 0; j < sides; j += 1) idx.push(j, n + j + 1, j + 1, j, n + j, n + j + 1);
  // Left & right open front edges connecting outer & inner shells
  for (let i = 0; i < rows; i += 1) {
    const l0 = i * w, l1 = (i + 1) * w;
    idx.push(l0, l1, n + l1, l0, n + l1, n + l0);
    const r0 = i * w + sides, r1 = (i + 1) * w + sides;
    idx.push(r0, n + r1, r1, r0, n + r0, n + r1);
  }
  outer.dispose();
  inner.dispose();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function footGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 18, 12), p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), toe = Math.max(0, z);
    p.setXYZ(i, x * 0.043 * (1 - 0.36 * toe * toe), (y > 0 ? y * (0.062 - 0.04 * smooth01((z + 0.3) / 1.15)) : y * 0.014) - 0.074, (z > 0 ? z * 0.128 : z * 0.054) + 0.016);
  }
  return soften(geo);
}

/** Samples front center (u = 0.5) [y, z] on a closed bodice loft at normalized vertical fraction `t` (0 top, 1 bottom). */
function sampleFrontBodice(geo: THREE.BufferGeometry, sides: number, rows: number, t: number): [number, number] {
  const row = Math.min(rows, Math.max(0, Math.round(t * rows)));
  const col = Math.round(sides * 0.5);
  const idx = row * (sides + 1) + col;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  return [pos.getY(idx), pos.getZ(idx)];
}

/** Builds the whole dressed figure under `body`; the caller animates the returned joints and drapes the cloth. */
export function buildFigure(body: THREE.Group, m: FigureMats, build: Build = BUILDS.neutral): Figure {
  const factor = { s: build.shoulders, c: build.chest, w: build.waist, h: build.hips, "": 1 };
  const shoulderX = RIG.shoulderX * build.shoulders;
  const slim = 0.5 + build.limb * 0.5;
  const neckFit = 0.4 + build.neck * 0.6;
  const lowpoly = (parent: THREE.Object3D, mat: THREE.Material, pos: [number, number, number], scale: number | [number, number, number], cast = true) => {
    const b = mesh(parent, BEAD, mat, pos, cast);
    if (typeof scale === "number") b.scale.setScalar(scale); else b.scale.set(scale[0], scale[1], scale[2]);
    return b;
  };
  const sheet = (parent: THREE.Object3D, geo: THREE.BufferGeometry, outer: THREE.Material, inner: THREE.Material) => {
    for (const mat of [outer, inner]) mesh(parent, geo, mat).frustumCulled = false;
  };

  // ── Hips, legs & cuffed laced riding boots ──
  ball(body, m.trousers, [0, 0.925, -0.004], [0.122 * Math.min(build.waist, build.hips), 0.084, 0.092]);
  const thighGeo = loft(THIGH, { sides: 12, sub: 3 }), shinGeo = loft(SHIN, { sides: 14, sub: 3 }), cuffGeo = loft(BOOT_CUFF, { sides: 16, sub: 3 }), footGeo = footGeometry();
  const legs = [1, -1].map((sx): Joint => {
    const root = pivot(body, [sx * RIG.hipX, RIG.hipY, 0]), mid = pivot(root, [0, -RIG.thigh, 0]), end = pivot(mid, [0, -RIG.shin, 0]);
    root.rotation.order = "YXZ";
    mesh(root, thighGeo, m.trousers).scale.set(slim, 1, slim);
    lowpoly(mid, m.trousers, [0, 0, 0.004], 0.049);
    mesh(mid, shinGeo, m.boot);
    mesh(mid, cuffGeo, m.leatherLight);
    mesh(end, footGeo, m.leather);
    const sole = mesh(end, footGeo, m.sole, [0, -0.0628, 0.0005]);
    sole.scale.set(1.07, 0.3, 1.04);
    return { root, mid, end };
  }) as [Joint, Joint];

  // ── Split riding-coat skirt with subtle tailored box-pleats ──
  const hipClear = Math.max(build.waist * 0.98, build.hips) * 1.02;
  const skirtGeo = loft(widen(SKIRT, (y) => (y > 1.01 ? build.waist : hipClear)), {
    sides: 32, sub: 3, span: skirtSpan,
    warp: (p, _u, t, theta) => {
      const back = Math.pow(Math.cos(theta / 2), 2);
      const pleat = Math.cos(theta * 10) * 0.0045 * t * t;
      p.x += Math.sin(theta) * pleat;
      p.z -= Math.cos(theta) * pleat;
      p.y -= t * t * 0.105 * back;
    },
  });
  const skirt = drapeRig(skirtGeo, skirtSpan, (theta, t, out) => {
    const follow = ramp(t, 0.02, 0.38) * (1 - 0.25 * t);
    out[0] = Math.pow(t, 1.3);
    out[1] = lobe(theta, Math.PI * 0.8) * follow; out[2] = lobe(theta, Math.PI * 0.2) * follow * 0.72;
    out[3] = lobe(theta, Math.PI * 1.2) * follow; out[4] = lobe(theta, Math.PI * 1.8) * follow * 0.72;
  });
  sheet(body, skirt.cloth.geo, m.skirt, m.lining);

  // ── Layered adventurer's belt, ornate bevelled brass buckle & tailored hip satchel ──
  const waistZ = 0.09 * (0.5 + build.waist * 0.5);
  mesh(body, loft(widen(BELT, () => build.waist), { sides: 30, sub: 2 }), m.leather);
  mesh(body, loft(widen(HIP_STRAP, () => build.waist * 1.01), {
    sides: 28, sub: 2,
    warp: (p, _u, _t, theta) => { p.y -= 0.022 * Math.max(0, Math.sin(theta + 0.5)); },
  }), m.leatherLight);
  // Sculpted rectangular filigree brass buckle (1 instanced draw call)
  scatter(body, BEAD, m.gold, 7, (i, o) => {
    const bz = waistZ + 0.0045;
    if (i === 0) { o.position.set(0, 1.05, bz); o.scale.set(0.022, 0.0042, 0.0048); } // top bar
    else if (i === 1) { o.position.set(0, 1.022, bz); o.scale.set(0.022, 0.0042, 0.0048); } // bottom bar
    else if (i === 2) { o.position.set(-0.019, 1.036, bz); o.scale.set(0.0044, 0.017, 0.0048); } // right bar
    else if (i === 3) { o.position.set(0.019, 1.036, bz); o.scale.set(0.0044, 0.017, 0.0048); } // left bar
    else if (i === 4) { o.position.set(0.001, 1.036, bz + 0.0022); o.scale.set(0.014, 0.0026, 0.003); } // tongue prong
    else if (i === 5) { o.position.set(0.032, 1.036, bz - 0.003); o.rotation.y = 0.25; o.scale.set(0.0045, 0.019, 0.0055); } // keeper loop
    else { o.position.set(-0.032, 1.036, bz - 0.003); o.rotation.y = -0.25; o.scale.set(0.0045, 0.019, 0.0055); } // keeper loop
  }, true);
  // Short hanging leather belt end tucked neatly beside the buckle
  mesh(body, new Strands(new THREE.Vector3(0, 1.0, 0), 5).lock([
    [0.044 * build.waist, 1.032, waistZ - 0.004],
    [0.056 * build.waist, 0.992, waistZ - 0.001],
    [0.062 * build.waist, 0.946, waistZ + 0.004],
  ], 0.02, 0.005, { root: 0.95, taper: 3.2 }).build(), m.leather);
  // Tailored traveler's hip satchel with stitched flap & brass turn-clasp
  const pouch = pivot(body, [0.114 * hipClear, 0.985, -0.028]);
  pouch.rotation.set(0.06, 1.28, -0.08);
  lowpoly(pouch, m.leatherLight, [0, -0.026, 0], [0.044, 0.052, 0.024]);
  lowpoly(pouch, m.leather, [0, 0.004, 0.005], [0.047, 0.025, 0.024]);
  lowpoly(pouch, m.leather, [0, 0.028, -0.008], [0.014, 0.02, 0.008]);
  lowpoly(pouch, m.gold, [0, -0.014, 0.026], [0.0075, 0.009, 0.005]);

  // ── Upper body rides on spine so shoulders counter-turn against hips ──
  const spine = pivot(body, [0, RIG.spineY, 0]), up = pivot(spine, [0, -RIG.spineY, 0]);
  const bodiceSides = 30, bodiceSub = 4, bodiceRows = (BODICE.length - 1) * bodiceSub;
  const bodiceGeo = loft(
    BODICE.map(([y, rx, rz, z, rb, key, bust]): Ring => [y, rx * factor[key], rz * (0.5 + factor[key] * 0.5) + bust * build.bust, z + bust * build.bust * 0.35, rb * (0.5 + factor[key] * 0.5)]),
    {
      sides: bodiceSides, sub: bodiceSub,
      warp: (p, _u, t, theta) => {
        if (t < 0.28) {
          const front = Math.pow(Math.max(0, -Math.cos(theta)), 2.4);
          p.y -= 0.044 * (1 - t / 0.28) * front;
        }
      },
    },
  );
  const chest = mesh(up, bodiceGeo, m.coat);

  // Four dainty 3D brass doublet buttons seated flush along the center-front placket (1 draw call)
  const buttonTs = [216 / 512, 268 / 512, 320 / 512, 372 / 512];
  scatter(up, BEAD, m.gold, buttonTs.length, (i, o) => {
    const [by, bz] = sampleFrontBodice(bodiceGeo, bodiceSides, bodiceRows, buttonTs[i]);
    o.position.set(0, by, bz + 0.0018);
    o.scale.set(0.0048, 0.0048, 0.003);
  }, true);

  // ── Graceful bare neck & upper throat (clean chin clearance on all builds!) ──
  const neckGeo = loft(widen(NECK, () => build.neck), { sides: 16, sub: 3 });
  const neckN = neckGeo.attributes.normal as THREE.BufferAttribute, nv = new THREE.Vector3();
  for (let i = 0; i < neckN.count; i += 1) {
    nv.fromBufferAttribute(neckN, i);
    nv.y -= 0.45 * Math.pow(neckGeo.attributes.uv.getY(i), 2);
    nv.normalize();
    neckN.setXYZ(i, nv.x, nv.y, nv.z);
  }
  mesh(up, neckGeo, m.skin);

  // ── Layer 1: Inner cream open-V linen shirt stand-collar (clearly peeking inside cloak collar, real 3D thickness) ──
  const shirtRings: Ring[] = [
    [1.464, 0.05 * neckFit, 0.05 * neckFit, 0.001],
    [1.44, 0.054 * neckFit, 0.054 * neckFit, 0.001],
    [1.41, 0.062 * neckFit, 0.06 * neckFit, 0.002],
  ];
  const shirtWarp = (p: THREE.Vector3, _u: number, t: number, theta: number) => {
    const front = Math.pow(Math.max(0, -Math.cos(theta)), 2.0);
    p.y -= front * 0.052 * (1 - 0.45 * t);
    p.z += front * 0.005 * (1 - t);
  };
  mesh(up, thickCollar(shirtRings, 0.0032, shirtCollarSpan, shirtWarp, 24, 3), m.cream);
  // Subtle fine gold edge trim tracing the upper rim of the cream shirt collar
  mesh(up, loft([[1.4655, 0.0512 * neckFit, 0.0512 * neckFit, 0.001], [1.462, 0.051 * neckFit, 0.051 * neckFit, 0.001]], {
    sides: 24, sub: 1, span: () => shirtCollarSpan(0),
    warp: (p, u, _t, theta) => shirtWarp(p, u, 0, theta),
  }), m.trim);

  // ── Arms, tailored embroidered gauntlet cuffs & crisp cream inner wrist cuffs ──
  const upperGeo = loft(UPPER_ARM, { sides: 14, sub: 3, cap: "top" });
  const foreGeo = loft(FOREARM, { sides: 14, sub: 3, cap: "bottom" });
  const innerCuffGeo = loft(INNER_CUFF, { sides: 14, sub: 2 });
  let grip = spine;
  const arms = [1, -1].map((sx): Joint => {
    const root = pivot(up, [sx * shoulderX, RIG.shoulderY, -0.004]), mid = pivot(root, [0, -RIG.upperArm, 0]), end = pivot(mid, [0, -RIG.forearm, 0]);
    mesh(root, upperGeo, m.coatPlain).scale.set(slim, 1, slim);
    lowpoly(mid, m.coatPlain, [0, 0, -0.002], 0.042 * slim);
    mesh(mid, foreGeo, m.sleeve).scale.set(slim, 1, slim);
    mesh(mid, innerCuffGeo, m.cream).scale.set(slim, 1, slim);
    scatter(end, BEAD, m.skin, 3, (i, o) => {
      o.position.set(i === 2 ? -sx * 0.004 : 0, [-0.028, -0.06, -0.034][i], [0.004, 0.012, 0.03][i]);
      o.rotation.x = [0, -0.4, -0.6][i];
      o.scale.set([0.017, 0.015, 0.011][i], [0.036, 0.027, 0.022][i], [0.029, 0.026, 0.011][i]);
    }, true);
    if (sx < 0) grip = pivot(end, [0, -0.04, 0.014]);
    return { root, mid, end };
  }) as [Joint, Joint];

  // ── Tailored pleated shoulder mantle (clears shoulders cleanly, flows longer down the back) ──
  const mantleGeo = loft(widen(MANTLE, (y) => (y < 1.43 ? build.shoulders : neckFit)), {
    sides: 42, sub: 3, span: mantleSpan,
    warp: (p, _u, t, theta) => {
      const back = Math.pow(Math.cos(theta / 2), 2);
      const front = Math.pow(Math.max(0, -Math.cos(theta)), 2.2);
      const fall = Math.pow(ramp(t, 0.24, 1), 1.4);
      // Dip front neckline smoothly down to meet the clasp & standing collar base
      if (t < 0.35) p.y -= 0.036 * front * (1 - t / 0.35);
      // Soft sculpted vertical cloth flutes & gentle hem wave
      const flute = fall * (0.0065 * Math.sin(theta * 8) + 0.003 * Math.cos(theta * 14));
      p.x += Math.sin(theta) * flute;
      p.z -= Math.cos(theta) * flute + fall * 0.024 * back;
      p.y -= fall * (0.24 * Math.pow(back, 1.25) + 0.007 * Math.sin(theta * 8));
    },
  });
  const mantle = drapeRig(mantleGeo, mantleSpan, (theta, t, out) => {
    const drop = ramp(t, 0.28, 0.7);
    out[0] = Math.pow(ramp(t, 0.26, 1), 1.2);
    out[1] = lobe(theta, Math.PI * 0.5, 0.8) * drop; out[2] = 0;
    out[3] = lobe(theta, Math.PI * 1.5, 0.8) * drop; out[4] = 0;
  });
  remapV(mantleGeo, MANTLE_ATLAS.capeV0, MANTLE_ATLAS.capeV1);
  sheet(up, mantle.cloth.geo, m.mantle, m.lining);

  // ── Layer 2: Embroidered standing cloak collar (seated flush into mantle, framing inner shirt collar) ──
  const cloakCollarRings: Ring[] = [
    [1.471, 0.075 * neckFit, 0.071 * neckFit, -0.007],
    [1.45, 0.069 * neckFit, 0.066 * neckFit, -0.005],
    [1.425, 0.076 * neckFit, 0.072 * neckFit, -0.004],
  ];
  const cloakCollarWarp = (p: THREE.Vector3, _u: number, t: number, theta: number) => {
    const front = Math.pow(Math.max(0, -Math.cos(theta)), 1.9);
    // Sweep front collar tips smoothly down below the chin to connect into the horizontal clasp!
    p.y -= front * (0.044 - 0.008 * t);
    // Gentle outward roll at the upper back/side rim like the portrait paintings
    const flare = (1 - t) * (1 - t) * 0.0065 * (1 - front * 0.55);
    p.x += Math.sin(theta) * flare;
    p.z -= Math.cos(theta) * flare;
  };
  const cloakCollarGeo = remapV(
    loft(cloakCollarRings, { sides: 32, sub: 3, span: collarSpan, warp: cloakCollarWarp }),
    MANTLE_ATLAS.collarV0,
    MANTLE_ATLAS.collarV1,
  );
  sheet(up, cloakCollarGeo, m.mantle, m.lining);
  // Crisp metallic gold piping bead tracing the entire upper rim of the standing cloak collar
  mesh(up, loft([
    [1.4735, 0.0765 * neckFit, 0.0725 * neckFit, -0.007],
    [1.4685, 0.075 * neckFit, 0.071 * neckFit, -0.007],
  ], {
    sides: 32, sub: 1, span: () => collarSpan(0),
    warp: (p, u, _t, theta) => cloakCollarWarp(p, u, 0, theta),
  }), m.trim);

  // ── Ornate horizontal bar & trefoil fairytale cloak clasp (signature detail from the paintings) ──
  const claspY = 1.394;
  const claspZ = 0.072 * neckFit + 0.0045 + build.bust * 0.25;
  // Two-tone antique gold: filigree trefoil end-plates & bars in `m.trim`, raised jewel bezel & bosses in `m.gold`
  scatter(up, BEAD, m.trim, 10, (i, o) => {
    if (i < 2) {
      const sy = i === 0 ? 0.0028 : -0.0028;
      o.position.set(0, claspY + sy, claspZ + 0.003);
      o.scale.set(0.026, 0.002, 0.0024);
    } else {
      const side = i < 6 ? 1 : -1;
      const k = (i - 2) % 4;
      const bx = side * 0.027;
      const bz = claspZ - 0.0018;
      if (k === 0) { o.position.set(bx, claspY, bz); o.rotation.y = side * 0.24; o.scale.set(0.01, 0.007, 0.0036); }
      else if (k === 1) { o.position.set(bx + side * 0.0095, claspY, bz - 0.0028); o.rotation.y = side * 0.34; o.scale.set(0.007, 0.0046, 0.003); }
      else if (k === 2) { o.position.set(bx + side * 0.002, claspY + 0.0072, bz - 0.0012); o.rotation.y = side * 0.26; o.scale.set(0.0052, 0.0052, 0.0028); }
      else { o.position.set(bx + side * 0.002, claspY - 0.0072, bz - 0.0012); o.rotation.y = side * 0.26; o.scale.set(0.0052, 0.0052, 0.0028); }
    }
  }, true);
  scatter(up, BEAD, m.gold, 3, (i, o) => {
    if (i === 0) { o.position.set(0, claspY, claspZ + 0.004); o.scale.set(0.0072, 0.0072, 0.0036); }
    else { const side = i === 1 ? 1 : -1; o.position.set(side * 0.022, claspY, claspZ + 0.0014); o.scale.set(0.0036, 0.0042, 0.0032); }
  }, true);
  lowpoly(up, m.gem, [0, claspY, claspZ + 0.0064], [0.004, 0.004, 0.0026], false);

  // ── Softly folded hood / cowl shawl resting cleanly over the mantle shoulders & above the back medallion ──
  const cowlGeo = remapV(
    loft([
      [1.45, 0.088 * neckFit, 0.042, -0.024, 0.082],
      [1.436, 0.132 * build.shoulders, 0.05, -0.022, 0.108],
      [1.416, 0.162 * build.shoulders, 0.058, -0.02, 0.12],
      [1.404, 0.156 * build.shoulders, 0.054, -0.024, 0.114],
    ], {
      sides: 26, sub: 3, span: () => [0.64, 1.36],
      warp: (p, _u, t, theta) => {
        const back = Math.pow(Math.cos(theta / 2), 2);
        p.y -= 0.01 * back * t + 0.002 * Math.sin(theta * 9) * t;
      },
    }),
    MANTLE_ATLAS.cowlV0,
    MANTLE_ATLAS.cowlV1,
  );
  const cowl = new THREE.Group();
  sheet(cowl, cowlGeo, m.mantle, m.lining);
  up.add(cowl);

  // Compact tucked hood point resting cleanly above the grand back medallion (zero overlap!)
  const cowlTip = mesh(
    up,
    new Strands(new THREE.Vector3(0, 1.41, 0.14), 8).lock([
      [0, 1.432, -0.108],
      [0, 1.414, -0.123],
      [0, 1.396, -0.131],
      [0, 1.38, -0.133],
    ], 0.084, 0.017, { root: 0.92, segs: 10, taper: 2.3 }).build(),
    m.cape,
  );

  return { shoulderX, spine, legs, arms, neck: pivot(up, [0, RIG.neckY, 0.004]), grip, skirt, mantle, cowl, cowlTip, chest };
}
