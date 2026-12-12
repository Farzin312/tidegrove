/**
 * Tidegrove Wayfarer — headgear (six pieces, fitted to the sculpted head) and carried tools and floating orbs. Sizes are in metres: head space for headgear, hand space for tools.
 */
import * as THREE from "three";
import type { WayfarerHeadgear, WayfarerTool } from "@/contracts/avatar";
import { canvasTexture, glowSprite, limb, mesh, pivot, scatter, toon, type Vec3Tuple } from "./sanctuary-kit";
import { BEAD, Strands, TAU } from "./wayfarer-forms";

const flatTorus = (r: number, tube: number, seg = 48) => new THREE.TorusGeometry(r, tube, 8, seg).rotateX(Math.PI / 2);
const lathe = (pts: Array<[number, number]>, seg = 32) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(pts.length * 4), seg);
const bead = (parent: THREE.Object3D, mat: THREE.Material, pos: Vec3Tuple, scale: number | Vec3Tuple, cast = true) => {
  const b = mesh(parent, BEAD, mat, pos, cast);
  if (typeof scale === "number") b.scale.setScalar(scale); else b.scale.set(scale[0], scale[1], scale[2]);
  return b;
};
/** Closed band around the head: an ellipse (wider front-to-back) with an optional ripple. */
const band = (rx: number, rz: number, tube: number, ripple = 0, phase = 0) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => {
  const a = (i / 24) * TAU;
  return new THREE.Vector3(Math.sin(a) * rx, Math.sin(a * 5 + phase) * ripple, Math.cos(a) * rz);
}), true), 72, tube, 6, true);

const strawTexture = () => canvasTexture("fx:straw", 64, 64, (c) => {
  c.fillStyle = "#EBD08C"; c.fillRect(0, 0, 64, 64); c.shadowBlur = 0; c.lineWidth = 1.4;
  for (let y = 3; y < 64; y += 6) { c.strokeStyle = "rgba(150,104,40,0.5)"; c.beginPath(); c.moveTo(0, y); c.lineTo(64, y); c.stroke(); }
  c.strokeStyle = "rgba(255,244,205,0.5)";
  for (let i = -64; i < 128; i += 8) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 32, 64); c.moveTo(i + 32, 0); c.lineTo(i, 64); c.stroke(); }
});

export interface GearMats { gold: THREE.Material; trim: THREE.Material; ribbon: THREE.Material; leaf: THREE.Material; hood: THREE.Material; hoodPlain: THREE.Material; wood: THREE.Material }
export interface HeadgearRig { bobber: THREE.Object3D | null; twinkle: THREE.Sprite | null }

export const HEADGEAR: Record<WayfarerHeadgear, (g: THREE.Group, m: GearMats) => HeadgearRig> = {
  none() { return { bobber: null, twinkle: null }; },
  blossom(g, m) {
    const spray = pivot(g, [-0.103, 0.058, 0.05]), blooms: Array<[number, number, number, number, string]> = [[0, 0, 0.012, 1, "#FFF6E0"], [0.03, -0.022, 0.002, 0.62, "#FFD9DE"], [-0.026, -0.02, 0, 0.5, "#FFF6E0"]];
    spray.rotation.set(-0.3, -1.12, 0.2);
    scatter(spray, BEAD, toon("#FFFFFF"), 15, (i, o, c) => {
      const [x, y, z, size, hex] = blooms[Math.floor(i / 5)], a = ((i % 5) / 5) * TAU + 0.3;
      o.position.set(x + Math.cos(a) * 0.019 * size, y + Math.sin(a) * 0.019 * size, z);
      o.rotation.z = a;
      o.scale.set(0.016 * size, 0.016 * size, 0.006 * size);
      c.set(hex);
    }, true);
    scatter(spray, BEAD, m.gold, 3, (i, o) => { const [x, y, z, size] = blooms[i]; o.position.set(x, y, z + 0.006 * size); o.scale.setScalar(0.0085 * size); });
    scatter(spray, BEAD, m.leaf, 2, (i, o) => { o.position.set(i ? 0.034 : -0.03, i ? 0.014 : 0.022, -0.004); o.rotation.z = i ? 0.5 : -0.6; o.scale.set(0.023, 0.0095, 0.005); });
    return { bobber: null, twinkle: null };
  },
  sunhat(g, m) {
    const hat = pivot(g, [0, 0.07, -0.014]);
    hat.rotation.set(-0.2, 0, 0.05);
    mesh(hat, lathe([[0.27, -0.022], [0.225, 0], [0.165, 0.014], [0.133, 0.02], [0.13, 0.062], [0.116, 0.1], [0.064, 0.122], [0, 0.126]], 48).scale(1, 1, 1.07), toon("#FFFFFF", { map: strawTexture(), side: THREE.DoubleSide }));
    mesh(hat, flatTorus(0.1335, 0.012, 40).scale(1, 2.1, 1.07), m.ribbon, [0, 0.04, 0]);
    const bow = new Strands(new THREE.Vector3(0, 0.04, 0), 5);
    for (const sx of [-1, 1]) {
      bow.lock([[0.03, 0.04, -0.146], [0.03 + sx * 0.034, 0.052, -0.158], [0.03 + sx * 0.05, 0.036, -0.15]], 0.03, 0.012, { root: 0.5 });
      bow.lock([[0.03, 0.036, -0.148], [0.03 + sx * 0.018, -0.01, -0.172], [0.03 + sx * 0.03, -0.075, -0.18]], 0.024, 0.006, { root: 0.8 });
    }
    mesh(hat, bow.build(), m.ribbon);
    bead(hat, m.ribbon, [0.03, 0.04, -0.15], [0.012, 0.012, 0.009]);
    return { bobber: null, twinkle: null };
  },
  hood(g, m) {
    const shape = (geo: THREE.BufferGeometry) => geo.rotateX(-1.12).scale(0.139, 0.15, 0.158).translate(0, 0.012, -0.016);
    mesh(g, shape(new THREE.SphereGeometry(1, 32, 18, 0, TAU, 0, Math.PI * 0.7)), m.hood);
    mesh(g, shape(new THREE.TorusGeometry(0.809, 0.02, 6, 48).rotateX(Math.PI / 2).translate(0, -0.588, 0)), m.trim);
    // A soft peak that folds down the back of the hood instead of standing off it.
    mesh(g, new Strands(new THREE.Vector3(0, 0, 0), 10).lock([[0, 0.128, -0.112], [0, 0.084, -0.17], [0, 0.014, -0.19], [0, -0.05, -0.18], [0, -0.092, -0.166]], 0.17, 0.05, { root: 0.95, segs: 14, taper: 1.7 }).build(), m.hoodPlain);
    return { bobber: null, twinkle: null };
  },
  sprout_leaf(g, m) {
    const s = pivot(g, [0.03, 0.118, 0.022]);
    s.rotation.set(0.12, 0, -0.16);
    s.scale.setScalar(0.72);
    mesh(s, limb([[0, -0.014, 0], [0.004, 0.03, 0.002], [0, 0.06, 0]], (u) => 0.0065 - u * 0.002, 8, 6), m.leaf);
    for (const sx of [-1, 1]) {
      mesh(s, limb([[0, 0.056, 0], [sx * 0.03, 0.09, 0], [sx * 0.064, 0.098, 0], [sx * 0.09, 0.08, 0]], (u) => 0.005 + Math.sin(Math.PI * u) * 0.019, 12, 8), m.leaf).scale.z = 0.3;
    }
    bead(s, toon("#BFF2A0", { emissive: "#6FBF62", emissiveIntensity: 0.4 }), [0, 0.062, 0], 0.0095);
    return { bobber: s, twinkle: null };
  },
  starlight_circlet(g) {
    const c = pivot(g, [0, 0.05, -0.008]), starGold = toon("#F6D77A", { emissive: "#C98A12", emissiveIntensity: 0.9 }), star = new THREE.Shape();
    c.rotation.x = -0.3;
    for (let k = 0; k < 10; k += 1) {
      const a = (k / 10) * TAU + Math.PI / 2, r = k % 2 ? 0.009 : 0.023;
      if (k) star.lineTo(Math.cos(a) * r, Math.sin(a) * r); else star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const starGeo = new THREE.ExtrudeGeometry(star.closePath(), { depth: 0.005, bevelEnabled: true, bevelSize: 0.0025, bevelThickness: 0.0025, bevelSegments: 2 }).translate(0, 0, -0.0025);
    mesh(c, band(0.1215, 0.1365, 0.0042), starGold);
    for (const [a, s, y] of [[0, 1, 0.03], [-0.5, 0.52, 0.016], [0.5, 0.52, 0.016]]) {
      const st = mesh(c, starGeo, starGold, [Math.sin(a) * 0.1235, y, Math.cos(a) * 0.1385]);
      st.rotation.y = a;
      st.scale.setScalar(s);
    }
    return { bobber: c, twinkle: glowSprite(c, "#FFF3C9", 0.14, [0, 0.032, 0.146], 0.7) };
  },
  wildrose_crown(g, m) {
    const w = pivot(g, [0, 0.056, -0.008]), vine = toon("#5B8A4E"), hues = ["#F2607F", "#FF8FB1", "#FFD0DF"];
    w.rotation.x = -0.28;
    for (const k of [0, 1]) mesh(w, band(0.1215, 0.1365, 0.0052, 0.007, k * Math.PI), vine);
    const rose = new THREE.Object3D(), at = (k: number) => -1.86 + k * 0.62;
    scatter(w, BEAD, toon("#FFFFFF"), 42, (i, o, c) => { // seven rosettes: a heart and five petals each
      const k = Math.floor(i / 6), j = i % 6, a = at(k), size = k % 2 ? 0.34 : 0.44, b = ((j - 1) / 5) * TAU;
      rose.position.set(Math.sin(a) * 0.127, 0.005, Math.cos(a) * 0.142);
      rose.rotation.set(0, a, 0);
      rose.updateMatrix();
      o.position.set(j ? Math.cos(b) * 0.03 * size : 0, j ? Math.sin(b) * 0.03 * size : 0, j ? 0 : 0.012 * size).applyMatrix4(rose.matrix);
      o.rotation.y = a;
      o.scale.set((j ? 0.026 : 0.024) * size, (j ? 0.026 : 0.024) * size, (j ? 0.014 : 0.024) * size);
      c.set(hues[j ? 1 + (j % 2) : 0]);
    }, true);
    scatter(w, BEAD, m.leaf, 7, (k, o) => { const a = at(k) + 0.3; o.position.set(Math.sin(a) * 0.125, -0.005, Math.cos(a) * 0.14); o.rotation.y = a; o.scale.set(0.015, 0.005, 0.008); });
    return { bobber: null, twinkle: null };
  },
};

export interface ToolRig {
  tip: Vec3Tuple; hue: string; core: THREE.MeshToonMaterial; coreGlow: number; halo: THREE.Sprite; haloSize: number;
  /** Distance from the grip down to the tool's foot when it is a walking staff (0 for a hand-held wand). */
  foot: number;
  tick(time: number, speed: number, vy: number, phase: number): void;
}

/** A carved cradle sits in the palm. The light, rings and orbiting beads share a suspended centre. */
function orb(g: THREE.Group, m: GearMats, tide: boolean): ToolRig {
  const hue = tide ? "#87F4ED" : "#FFBD69", heart = tide ? "#097585" : "#BC4722";
  const core = toon(hue, { emissive: heart, emissiveIntensity: 0.85 });
  const enamel = toon(tide ? "#154F64" : "#572955");
  const socket = pivot(g);
  mesh(socket, lathe([[0, -0.09], [0.021, -0.075], [0.015, 0.052], [0.05, 0.1], [0.085, 0.117], [0.045, 0.111], [0, 0.092]], 18), enamel);
  mesh(socket, flatTorus(0.079, 0.009, 24), m.gold, [0, 0.116, 0]);
  const centre = pivot(g, [0, 0.38, 0]);
  bead(centre, core, [0, 0, 0], tide ? 0.116 : 0.098, false);
  const shell = toon(tide ? "#65DCE8" : "#E596F4", { transparent: true, opacity: 0.32, depthWrite: false });
  bead(centre, shell, [0, 0, 0], 0.15, false);
  const glint = toon("#FFFAE8", { emissive: "#FFFBE7", emissiveIntensity: 0.45 });
  bead(centre, glint, [-0.052, 0.069, 0.078], 0.021, false);
  const track = pivot(centre), moon = pivot(centre);
  mesh(track, flatTorus(0.159, 0.007, 32), m.gold);
  mesh(moon, flatTorus(0.184, 0.004, 32), m.gold);
  if (tide) {
    bead(moon, glint, [0.184, 0, 0], 0.032, false);
    for (const side of [-1, 1]) mesh(track, flatTorus(0.133, 0.004, 26), enamel, [0, side * 0.063, 0]);
  } else {
    scatter(moon, new THREE.OctahedronGeometry(0.026), glint, 8, (i, o) => {
      o.position.set(Math.cos(i * TAU / 8) * 0.184, 0, Math.sin(i * TAU / 8) * 0.184);
      o.scale.y = i % 3 === 0 ? 1.8 : 0.6;
    });
  }
  return {
    tip: [0, 0.38, 0], hue, core, coreGlow: 0.85, foot: 0,
    halo: glowSprite(centre, hue, 0.61, [0, 0, 0], 0.34), haloSize: 0.61,
    tick(time, speed, vy, phase) {
      centre.position.y = 0.38 + Math.sin(time * 2.7) * 0.024 - THREE.MathUtils.clamp(vy * 0.008, -0.032, 0.032);
      centre.position.z = -speed * 0.036 * Math.cos(phase);
      track.rotation.set(0.38 + Math.sin(time) * 0.18, time * 0.41, tide ? 0.25 : 1.2);
      moon.rotation.set(-0.65, time * (tide ? 1.15 : -0.85), -0.4);
    },
  };
}

export const TOOLS: Record<WayfarerTool, (g: THREE.Group, m: GearMats) => ToolRig> = {
  tide_orb: (g, m) => orb(g, m, true),
  signal_orb: (g, m) => orb(g, m, false),
  lantern_crook(g, m) {
    mesh(g, limb([[0, -1, 0], [0, -0.3, 0], [0, 0.45, 0], [0, 0.76, 0], [0, 0.915, 0.04], [0, 0.975, 0.14], [0, 0.93, 0.235], [0, 0.85, 0.252]], (u) => 0.0175 - u * 0.007, 44, 8), m.wood);
    for (const y of [-0.985, -0.06, 0.07]) mesh(g, flatTorus(0.0185, 0.005, 14), m.gold, [0, y, 0]);
    const lamp = pivot(g, [0, 0.85, 0.252]), core = toon("#FFD27A", { emissive: "#FF9A1F", emissiveIntensity: 1.05 });
    mesh(lamp, new THREE.TorusGeometry(0.012, 0.003, 5, 12), m.gold, [0, -0.014, 0], false);
    mesh(lamp, lathe([[0, -0.026], [0.012, -0.03], [0.034, -0.05], [0.04, -0.058], [0.036, -0.064]], 16), m.gold);
    bead(lamp, core, [0, -0.108, 0], [0.034, 0.05, 0.034], false);
    scatter(lamp, new THREE.CylinderGeometry(0.0022, 0.0022, 0.092, 5), m.gold, 4, (k, o) => { const a = (k / 4) * TAU + 0.4; o.position.set(Math.cos(a) * 0.036, -0.108, Math.sin(a) * 0.036); });
    mesh(lamp, lathe([[0.036, -0.152], [0.04, -0.158], [0.03, -0.17], [0.01, -0.178], [0, -0.19]], 16), m.gold);
    return {
      tip: [0, 0.742, 0.252], hue: "#FFC56B", core, coreGlow: 1.05, foot: 1,
      halo: glowSprite(lamp, "#FFB347", 0.4, [0, -0.108, 0], 0.55), haloSize: 0.4,
      tick: (time, speed, vy, phase) => { lamp.rotation.set(speed * 0.3 + Math.sin(phase) * 0.14 * speed + Math.sin(time * 1.4) * 0.05 - vy * 0.03, 0, Math.sin(time * 1.1) * 0.05); },
    };
  },
  copper_wand(g) {
    const copper = toon("#C97B4A", { emissive: "#5A2A0C", emissiveIntensity: 0.35 }), core = toon("#BDF3FF", { emissive: "#39C6E8", emissiveIntensity: 1.2 });
    mesh(g, limb([[0, -0.2, 0], [0.004, 0.08, 0], [0, 0.32, 0], [0, 0.48, 0]], (u) => 0.013 - u * 0.005, 20, 8), copper);
    mesh(g, limb(Array.from({ length: 14 }, (_, k): Vec3Tuple => [Math.cos(k * 0.9) * (0.018 + k * 0.0013), 0.33 + k * 0.013, Math.sin(k * 0.9) * (0.018 + k * 0.0013)]), () => 0.0042, 40, 5), copper);
    bead(g, copper, [0, -0.2, 0], 0.019);
    mesh(g, flatTorus(0.0165, 0.005, 16), copper, [0, 0.07, 0]);
    const drop = mesh(g, lathe([[0, 0], [0.027, 0.015], [0.037, 0.045], [0.03, 0.08], [0.012, 0.12], [0, 0.14]], 20), core, [0, 0.51, 0], false);
    return {
      tip: [0, 0.58, 0], hue: "#8FE9FF", core, coreGlow: 1.2, foot: 0,
      halo: glowSprite(g, "#7FE3F2", 0.26, [0, 0.58, 0], 0.42), haloSize: 0.26,
      tick: (time) => { drop.position.y = 0.51 + Math.sin(time * 2.2) * 0.008; drop.rotation.y = time * 0.8; },
    };
  },
  oak_staff(g, m) {
    const oak = toon("#8A5E3A"), core = toon("#3FBF7A", { emissive: "#0F8F4F", emissiveIntensity: 1 });
    mesh(g, limb([[0, -1, 0], [0.018, -0.5, 0.012], [-0.014, 0, -0.008], [0.018, 0.42, 0.012], [0, 0.76, 0], [0.03, 0.88, 0.02]], (u, a) => (0.019 - u * 0.006) * (1 + 0.14 * Math.sin(a * 2 + u * 17) + 0.1 * Math.sin(u * 31)), 40, 9), oak);
    bead(g, oak, [0.012, 0.16, 0.008], [0.027, 0.022, 0.027]);
    bead(g, oak, [-0.008, 0.56, -0.004], [0.024, 0.019, 0.024]);
    mesh(g, limb([[0.03, 0.88, 0.02], [0.065, 0.94, 0.02], [0.055, 1.01, 0.014], [0.008, 1.02, 0.006]], (u) => 0.012 - u * 0.007, 12, 6), oak);
    const blade = new THREE.Shape().moveTo(0, 0).quadraticCurveTo(0.075, 0.05, 0, 0.19).quadraticCurveTo(-0.075, 0.05, 0, 0);
    const leaf = mesh(g, new THREE.ExtrudeGeometry(blade, { depth: 0.008, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 12 }).translate(0, 0, -0.004), core, [0, 0.93, 0]);
    mesh(leaf, new THREE.CapsuleGeometry(0.003, 0.14, 2, 5), m.gold, [0, 0.09, 0.01], false);
    return {
      tip: [0, 1.03, 0], hue: "#8CF0A8", core, coreGlow: 1, foot: 1,
      halo: glowSprite(g, "#8CF0A8", 0.38, [0, 1.03, 0], 0.45), haloSize: 0.38,
      tick: (time) => { leaf.rotation.set(0, 0.5 + Math.sin(time * 1.3) * 0.3, -0.12); },
    };
  },
  astrolabe_staff(g, m) {
    const brassDeep = toon("#B98A3A"), core = toon("#FFF3C9", { emissive: "#FFC94D", emissiveIntensity: 1.4 });
    mesh(g, new THREE.CylinderGeometry(0.012, 0.016, 1.93, 10), brassDeep, [0, -0.035, 0]);
    bead(g, m.gold, [0, -0.995, 0], 0.02);
    for (const y of [-0.7, -0.07, 0.07, 0.5, 0.9]) mesh(g, flatTorus(0.018, 0.0065, 16), m.gold, [0, y, 0]);
    const orrery = pivot(g, [0, 1.07, 0]);
    mesh(g, new THREE.TorusGeometry(0.135, 0.008, 6, 28, Math.PI), m.gold, [0, 1.07, 0]).rotation.z = Math.PI;
    const outer = mesh(orrery, new THREE.TorusGeometry(0.115, 0.0075, 8, 40), m.gold), inner = mesh(orrery, new THREE.TorusGeometry(0.084, 0.007, 8, 36), m.gold);
    bead(orrery, core, [0, 0, 0], 0.033, false);
    return {
      tip: [0, 1.07, 0], hue: "#FFE9A6", core, coreGlow: 1.4, foot: 1,
      halo: glowSprite(orrery, "#FFE9A6", 0.4, [0, 0, 0], 0.45), haloSize: 0.4,
      tick: (time) => { outer.rotation.set(time * 1.4, time * 0.5, 0); inner.rotation.set(-time * 1.9, 0.6, -time * 0.7); },
    };
  },
};
