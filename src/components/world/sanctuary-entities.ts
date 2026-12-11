/**
 * Tidegrove Sanctuary — living entities: the playable storybook Wayfarer and Sproutling companion, 12 woven soil beds bound to
 * live ideas (one look per Idea Species), the five Garden Realms + Crossroads compass, and the five spell animations.
 */
import * as THREE from "three";
import type { SeedSpecies } from "@/contracts/garden-economy";
import type { GrowthStage, IdeaSummaryView } from "@/contracts/types";
import { BALL, PIER, TUFT, ball, canvasTexture, disposeTree, glowMat, glowSprite, limb, loadArt, mesh, pivot, rnd, scatter, softDotTexture, terrainY, tile, toon, waterMat, type Atmosphere, type Vec3Tuple } from "./sanctuary-scene";
import { SANCTUARY_STATIONS, SPECIES_HUE, type ActiveSpellCast } from "./world-types";

export { SANCTUARY_STATIONS };
const TAU = Math.PI * 2;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (x: number) => 1 - (1 - clamp01(x)) ** 3;
const easeOutBack = (x: number) => { const t = clamp01(x) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };
const flatTorus = (r: number, tube: number, seg = 48) => new THREE.TorusGeometry(r, tube, 8, seg).rotateX(Math.PI / 2);
/** Smooth surface of revolution from a few (radius, height) points listed bottom-to-top — pedestals, roofs, cloaks, basins. */
const lathe = (pts: Array<[number, number]>, seg = 32, phi0 = 0, phi = TAU) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(pts.length * 4), seg, phi0, phi);
const tuft = (parent: THREE.Object3D, mat: THREE.Material, pos: Vec3Tuple, scale: Vec3Tuple) => { const m = mesh(parent, TUFT, mat, pos); m.scale.set(scale[0], scale[1], scale[2]); m.rotation.y = pos[0] * 2.3 + pos[2]; return m; };
type GlowMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
function aspectOf(tex: THREE.Texture | null): number {
  const img = tex?.image as { width?: number; height?: number } | null | undefined;
  return img?.width && img.height ? img.width / img.height : 1;
}
/** A carved rune: one stave plus two seeded diagonal strokes. */
function glyph(c: CanvasRenderingContext2D, x: number, y: number, s: number, seed: number): void {
  c.beginPath();
  c.moveTo(x, y - s); c.lineTo(x, y + s);
  for (let k = 0; k < 2; k += 1) {
    const y0 = y - s + rnd(seed + k * 7.3) * s * 1.3;
    c.moveTo(x, y0); c.lineTo(x + (k ? -0.75 : 0.75) * s, y0 + (rnd(seed + k) - 0.25) * s);
  }
  c.stroke();
}
const runeRingTexture = () => canvasTexture("fx:ring", 256, 256, (c) => {
  c.shadowBlur = 8; c.lineWidth = 5; c.beginPath(); c.arc(128, 128, 112, 0, TAU); c.stroke();
  c.lineWidth = 2; c.beginPath(); c.arc(128, 128, 80, 0, TAU); c.stroke();
  c.lineWidth = 3;
  for (let i = 0; i < 12; i += 1) { c.save(); c.translate(128, 128); c.rotate((i / 12) * TAU); glyph(c, 0, -96, 9, i * 3.1); c.restore(); }
});
/** Dashed rune ring: the mark of an AI-provisional shoot that has not been adopted yet. */
const dashRingTexture = () => canvasTexture("fx:dash", 256, 256, (c) => {
  c.shadowBlur = 7; c.lineWidth = 7; c.setLineDash([26, 20]); c.beginPath(); c.arc(128, 128, 106, 0, TAU); c.stroke();
  c.lineWidth = 2.5; c.setLineDash([5, 13]); c.beginPath(); c.arc(128, 128, 84, 0, TAU); c.stroke();
});

/** 12 plots on a 300° ring (radius 5.8) that leaves the South avenue open. */
export const PLOT_POSITIONS: THREE.Vector3[] = Array.from({ length: 12 }, (_, i) => {
  const a = ((120 + (i * 300) / 11) * Math.PI) / 180;
  return new THREE.Vector3(Math.cos(a) * 5.8, 0, Math.sin(a) * 5.8);
});
/** Solid footprints the Wayfarer walks around (trunk, cottage and plots are added by the canvas). */
export const STATION_SOLIDS: Array<{ x: number; z: number; r: number }> = [
  { x: -9.75, z: -6.05, r: 2.05 }, { x: -7.43, z: -6.69, r: 0.62 }, { x: 8.2, z: 5.2, r: 0.9 }, { x: 9.4, z: -4.4, r: 0.9 }, { x: -9.88, z: 5.27, r: 1.15 },
  { x: -1.25, z: 11.2, r: 0.42 }, { x: 1.25, z: 11.2, r: 0.42 }, { x: -2.05, z: 10.85, r: 0.7 },
];
const STAGE_SCALE: Record<GrowthStage, number> = { seed: 1.05, sprout: 1.35, sapling: 1.65, tree: 2.05, bloom: 2.0, bulb: 1.0 };
const RUNE = { ai: "#58B4F2", dormant: "#9B7EC8", open: "#F1C45B", wicker: "#C9A06A" };

function artSprite(parent: THREE.Object3D, path: string | null, pos: Vec3Tuple): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: path ? loadArt(path) : null, transparent: true, alphaTest: 0.25 }));
  s.center.set(0.5, 0.03);
  s.position.set(pos[0], pos[1], pos[2]);
  parent.add(s);
  return s;
}
const fit = (s: THREE.Sprite, h: number) => s.scale.set(h * aspectOf(s.material.map), h, 1);

/** Sage travel cloak: soft folds, cream leaf embroidery and a golden hem along the bottom edge. */
const cloakTexture = () => canvasTexture("fx:cloak", 256, 128, (c) => {
  c.fillStyle = "#5E916C"; c.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 16; i += 1) { c.fillStyle = `rgba(30,70,48,${0.05 + rnd(i) * 0.1})`; c.fillRect(i * 16 + rnd(i + 3) * 6, 0, 5, 128); }
  c.fillStyle = "#E9B44C"; c.fillRect(0, 114, 256, 9);
  c.shadowBlur = 0; c.strokeStyle = "#F6EBD3"; c.lineWidth = 2.2;
  for (let i = 0; i < 16; i += 1) {
    const x = i * 16 + 8;
    c.beginPath(); c.arc(x, 108, 6, Math.PI, 0); c.stroke();
    if (i % 2) { c.beginPath(); c.moveTo(x, 92); c.lineTo(x, 72); c.moveTo(x, 84); c.quadraticCurveTo(x - 8, 82, x - 8, 73); c.moveTo(x, 84); c.quadraticCurveTo(x + 8, 82, x + 8, 73); c.stroke(); }
  }
});
const wickerTexture = () => canvasTexture("fx:wicker", 32, 32, (c) => {
  c.fillStyle = "#FFFFFF"; c.fillRect(0, 0, 32, 32);
  c.shadowBlur = 0; c.strokeStyle = "rgba(90,58,30,0.55)"; c.lineWidth = 3;
  for (let i = -32; i <= 64; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 32, 32); c.moveTo(i + 8, 0); c.lineTo(i - 24, 32); c.stroke(); }
});
const stripeTexture = () => canvasTexture("fx:stripes", 96, 8, (c) => { for (let i = 0; i < 12; i += 1) { c.fillStyle = i % 2 ? "#FFF3DC" : "#E8684F"; c.fillRect(i * 8, 0, 8, 8); } });
const compassTexture = () => canvasTexture("fx:compass", 128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, "#FFE9A8"); g.addColorStop(1, "#D9A441");
  c.fillStyle = g; c.beginPath(); c.arc(64, 64, 63, 0, TAU); c.fill();
  c.shadowBlur = 0; c.strokeStyle = "#6B4520"; c.lineWidth = 3; c.beginPath(); c.arc(64, 64, 55, 0, TAU); c.stroke();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU, len = i % 2 ? 26 : 50;
    c.fillStyle = i === 0 ? "#D8433A" : i % 2 ? "#8A5A2B" : "#4A3524";
    c.beginPath(); c.moveTo(64 + Math.sin(a) * len, 64 - Math.cos(a) * len); c.lineTo(64 + Math.sin(a + 1.57) * 7, 64 - Math.cos(a + 1.57) * 7); c.lineTo(64 + Math.sin(a - 1.57) * 7, 64 - Math.cos(a - 1.57) * 7); c.fill();
  }
});

// ───────────────────────── Storybook Wayfarer ─────────────────────────
/** speed: 0..1 stride · air: hop height · vy: vertical speed · glide: 0..1 breeze-sprint (cloak flare). */
export interface WayfarerPose { speed: number; air: number; vy: number; glide: number }
export interface WayfarerRig { group: THREE.Group; staffTip: THREE.Object3D; cast(): void; update(dt: number, time: number, pose: WayfarerPose): void }

export function createWayfarer(): WayfarerRig {
  const group = new THREE.Group(), body = pivot(group), eyes: THREE.Mesh[] = [];
  const skin = toon("#F8D3AE"), cloth = toon("#FFFFFF", { map: cloakTexture(), side: THREE.DoubleSide }), sage = toon("#5E916C"), sageLight = toon("#86B890"), cream = toon("#F6EBD3"), hair = toon("#8B5A3C"), leather = toon("#6B4630");
  const gold = toon("#EDBB55", { emissive: "#7A4E00", emissiveIntensity: 0.4 }), wood = toon("#9A6B42"), tan = toon("#C99B62"), blush = toon("#F4A09A"), ink = new THREE.MeshBasicMaterial({ color: "#2A1C16" }), glint = new THREE.MeshBasicMaterial({ color: "#FFFFFF" });
  const legGeo = new THREE.CapsuleGeometry(0.075, 0.2, 4, 12), armGeo = new THREE.CapsuleGeometry(0.06, 0.2, 4, 12);
  const legs = [-1, 1].map((sx) => { const leg = pivot(body, [sx * 0.11, 0.46, 0]); mesh(leg, legGeo, cream, [0, -0.17, 0]); ball(leg, leather, [0, -0.38, 0.045], [0.095, 0.08, 0.15]); return leg; });
  const torso = ball(body, cream, [0, 0.68, 0], [0.23, 0.33, 0.19]);
  const strap = mesh(body, new THREE.TorusGeometry(0.29, 0.017, 6, 30), leather, [0, 0.72, 0]); // woven crossbody satchel
  strap.scale.set(1, 1.12, 0.74); strap.rotation.z = 0.72;
  ball(body, tan, [0.25, 0.5, 0.07], [0.125, 0.105, 0.07]); ball(body, leather, [0.25, 0.56, 0.085], [0.13, 0.055, 0.07]); ball(body, gold, [0.25, 0.52, 0.155], 0.02);
  const cloak = pivot(body, [0, 1, 0]); // embroidered hooded travel cloak, open at the front
  mesh(cloak, lathe([[0.47, -0.76], [0.46, -0.73], [0.4, -0.6], [0.33, -0.4], [0.27, -0.2], [0.2, -0.06], [0.1, 0]], 40, 0.62, TAU - 1.24), cloth);
  ball(body, sageLight, [0, 0.96, 0], [0.27, 0.11, 0.23]); mesh(body, flatTorus(0.255, 0.02, 32), gold, [0, 0.93, 0]).scale.z = 0.86;
  ball(body, gold, [0, 0.95, 0.2], 0.035);
  ball(body, sage, [0, 1.05, -0.2], [0.21, 0.16, 0.15]); mesh(body, new THREE.TorusGeometry(0.15, 0.02, 6, 24), gold, [0, 1.09, -0.13]).rotation.x = -1; // hood resting back
  const head = pivot(body, [0, 1.27, 0.02]);
  ball(head, skin, [0, 0, 0], 0.29);
  mesh(head, new THREE.SphereGeometry(0.305, 28, 16, 0, TAU, 0, Math.PI * 0.58), hair).rotation.x = -0.42;
  for (const [x, y, z, rz] of [[-0.13, 0.19, 0.2, 0.5], [0.02, 0.215, 0.215, -0.1], [0.16, 0.17, 0.18, -0.6]]) ball(head, hair, [x, y, z], [0.12, 0.065, 0.09]).rotation.z = rz;
  for (const sx of [-1, 1]) {
    ball(head, hair, [sx * 0.265, -0.03, 0], [0.07, 0.15, 0.12]);
    const eye = ball(head, ink, [sx * 0.105, 0.005, 0.262], [0.04, 0.058, 0.022], false);
    ball(eye, glint, [0.35, 0.4, 0.75], [0.32, 0.22, 0.5], false);
    eyes.push(eye);
    ball(head, blush, [sx * 0.175, -0.075, 0.222], [0.055, 0.034, 0.02], false);
  }
  mesh(head, new THREE.TorusGeometry(0.036, 0.008, 6, 14, Math.PI), ink, [0, -0.085, 0.276], false).rotation.z = Math.PI;
  ball(head, cream, [0.2, 0.2, 0.13], 0.045); ball(head, gold, [0.215, 0.215, 0.165], 0.02); // meadow flower tucked in the hair
  const arm = (sx: number) => { const a = pivot(body, [sx * 0.25, 0.9, 0]); mesh(a, armGeo, sage, [0, -0.15, 0]); ball(a, skin, [0, -0.33, 0], 0.065); return a; };
  const armL = arm(1), armR = arm(-1), staff = pivot(armR, [0, -0.33, 0.05]);
  staff.rotation.order = "ZYX"; // exact inverse of the arm's XYZ swing, so the crook stays upright while it rises
  mesh(staff, limb([[0, -0.78, 0], [0, 0.3, 0], [0, 0.98, 0], [0, 1.17, 0.06], [0, 1.25, 0.21], [0, 1.16, 0.35], [0, 1.03, 0.33]], (u) => 0.032 - u * 0.012, 40, 8), wood);
  const lamp = pivot(staff, [0, 1.02, 0.33]), glassMat = toon("#FFD27A", { emissive: "#FF9A1F", emissiveIntensity: 1.2 }); // swinging brass firefly lantern
  mesh(lamp, new THREE.CylinderGeometry(0.006, 0.006, 0.08, 5), gold, [0, -0.04, 0], false);
  ball(lamp, gold, [0, -0.09, 0], [0.06, 0.028, 0.06]); ball(lamp, gold, [0, -0.27, 0], [0.045, 0.02, 0.045]);
  const glass = ball(lamp, glassMat, [0, -0.18, 0], [0.065, 0.085, 0.065], false), lampGlow = glowSprite(lamp, "#FFB347", 0.85, [0, -0.18, 0]);
  const light = new THREE.PointLight("#FFC56B", 5, 8, 1.8);
  light.position.set(0, -0.18, 0);
  lamp.add(light);
  let phase = 0, castT = 9, land = 0, wasAir = false;
  return {
    group, staffTip: glass, cast: () => { castT = 0; },
    update(dt, time, { speed, air, vy, glide }) {
      const flying = air > 0.02;
      if (wasAir && !flying) land = 1;
      wasAir = flying; land = Math.max(0, land - dt * 5); phase += dt * 11 * speed; castT += dt;
      const c = Math.min(1, castT / 1.5), raise = c < 1 ? Math.sin(Math.PI * c) ** 0.6 : 0, swing = Math.sin(phase) * speed * (flying ? 0.25 : 1);
      const stretch = flying ? THREE.MathUtils.clamp(vy * 0.035, -0.08, 0.16) : -land * 0.14; // stretch on the way up, squash on landing
      body.position.y = (flying ? 0 : Math.abs(Math.sin(phase)) * 0.06 * speed) + Math.sin(time * 2.1) * 0.012 + raise * 0.3;
      body.scale.set(1 - stretch * 0.5, 1 + stretch, 1 - stretch * 0.5);
      body.rotation.set(speed * 0.1 + glide * 0.16, c < 1 ? THREE.MathUtils.smootherstep(c, 0, 1) * TAU : 0, swing * 0.04);
      torso.scale.x = 0.23 * (1 + Math.sin(time * 2.1) * 0.025);
      head.rotation.set(Math.sin(time * 1.3) * 0.03 - speed * 0.05 - (flying ? 0.12 : 0), Math.sin(time * 0.7) * 0.07 * (1 - speed), -swing * 0.03);
      for (const eye of eyes) eye.scale.y = time % 3.9 < 0.13 ? 0.007 : 0.058;
      legs.forEach((leg, i) => { leg.rotation.x = flying ? -0.55 + i * 0.5 : Math.sin(phase + i * Math.PI) * 0.75 * speed; });
      armL.rotation.set(swing * 0.7 - raise * 1.4 + glide * 0.5, 0, 0.2 + raise * 0.5 + glide * 0.45);
      armR.rotation.set(-0.85 - swing * 0.12 - raise * 1.6, 0, -0.55); // forearm forward, crook planted
      staff.rotation.set(-armR.rotation.x, 0, -armR.rotation.z);
      cloak.rotation.x = 0.04 + speed * 0.2 + glide * 0.42 + Math.sin(time * 1.7) * 0.025 + (flying ? 0.18 : 0);
      cloak.scale.set(1 + glide * 0.32 + speed * 0.05, 1 - glide * 0.08, 1 + glide * 0.3 + speed * 0.05);
      lamp.rotation.set(speed * 0.28 + Math.sin(phase) * 0.14 * speed + Math.sin(time * 1.4) * 0.05 - vy * 0.03, 0, Math.sin(time * 1.1) * 0.05);
      const pulse = 1 + raise * 1.5 + Math.sin(time * 4) * 0.06;
      lampGlow.scale.setScalar(0.85 * pulse); glassMat.emissiveIntensity = 1.2 + raise * 1.6; light.intensity = 5 + raise * 30;
    },
  };
}

/** Sproutling companion: orbits warmly beside the Wayfarer's shoulder. */
export function createFamiliar(parent: THREE.Object3D): { update(dt: number, time: number, wayfarer: THREE.Object3D): void } {
  const sprite = artSprite(parent, "/art/ai-gardener-sproutling.webp", [0.7, 1.3, 4.6]), halo = glowSprite(parent, "#BFF2A0", 0.9, [0, 0, 0], 0.22);
  const base = sprite.position.clone(), want = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  return {
    update(dt, time, wayfarer) {
      want.set(0.66 + Math.cos(time * 1.1) * 0.24, 1.22 + Math.sin(time * 2.2) * 0.08, -0.12 + Math.sin(time * 1.1) * 0.3).applyAxisAngle(up, wayfarer.rotation.y).add(wayfarer.position);
      base.lerp(want, 1 - Math.exp(-dt * 4));
      sprite.position.copy(base);
      halo.position.set(base.x, base.y + 0.35, base.z);
      fit(sprite, 0.8);
    },
  };
}

/** Pooled petal / dust puffs under the Wayfarer's boots; golden sparkles while breeze-sprinting. Zero allocation per step. */
export function createFootsteps(parent: THREE.Object3D): { emit(x: number, y: number, z: number, sparkle: boolean): void; update(dt: number): void } {
  const N = 40, pos = new Float32Array(N * 3), col = new Float32Array(N * 4), age = new Float32Array(N).fill(9), geo = new THREE.BufferGeometry();
  const tones = [[1, 0.72, 0.82], [1, 0.95, 0.85], [0.86, 0.78, 0.6], [1, 0.84, 0.4]];
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(col, 4));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: softDotTexture(), size: 0.2, vertexColors: true, transparent: true, depthWrite: false }));
  pts.frustumCulled = false; pts.visible = false;
  parent.add(pts);
  let next = 0, live = 0;
  return {
    emit(x, y, z, sparkle) {
      const i = next, tone = tones[sparkle ? 3 : Math.floor(Math.random() * 3)];
      next = (next + 1) % N;
      pos[i * 3] = x + (Math.random() - 0.5) * 0.3; pos[i * 3 + 1] = y + 0.06; pos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.3;
      col[i * 4] = tone[0]; col[i * 4 + 1] = tone[1]; col[i * 4 + 2] = tone[2];
      age[i] = 0; live = 1.1; pts.visible = true;
    },
    update(dt) {
      if (!pts.visible) return;
      for (let i = 0; i < N; i += 1) { age[i] += dt; pos[i * 3 + 1] += dt * 0.32; col[i * 4 + 3] = Math.max(0, 1 - age[i] / 0.95) * 0.85; }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
      live -= dt; pts.visible = live > 0;
    },
  };
}

// ───────────────────────── 12 woven soil beds, one look per Idea Species ─────────────────────────
interface Plot {
  index: number; pos: THREE.Vector3; idea: IdeaSummaryView | null; sig: string; pop: number; height: number; ai: boolean; dormant: boolean;
  mound: THREE.Mesh; ring: GlowMesh; dash: GlowMesh; sprite: THREE.Sprite; cloche: THREE.Mesh; halo: THREE.Group; spark: THREE.Sprite; hit: THREE.Mesh; hoops: THREE.Mesh[]; crest: THREE.Group;
}
export interface PlotField {
  pickables: THREE.Object3D[];
  /** Binds ideas to plots: known ideas keep their plot, new ones sprout in the free plot nearest `near`. */
  sync(ideas: IdeaSummaryView[], selectedId: string | null, near: THREE.Vector3): void;
  update(dt: number, time: number): void;
  ideaAt(index: number): IdeaSummaryView | null;
  indexOf(ideaId: string): number;
}

export function createPlotField(parent: THREE.Object3D): PlotField {
  const soil = toon("#7A4E30"), soilOpen = toon("#5C3F2B"), brass = toon("#D9AE52", { emissive: "#6B4A12", emissiveIntensity: 0.4 }), white = toon("#FFFFFF"), tmp = new THREE.Color(), wickerTone = new THREE.Color(RUNE.wicker);
  const glass = new THREE.MeshStandardMaterial({ color: "#E4F6F8", transparent: true, opacity: 0.3, roughness: 0.12, depthWrite: false });
  const moundGeo = new THREE.SphereGeometry(0.74, 28, 10, 0, TAU, 0, Math.PI / 2).scale(1, 0.4, 1), ringGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const domeGeo = new THREE.SphereGeometry(0.7, 30, 16, 0, TAU, 0, Math.PI / 2).scale(1, 2.2, 1), baseGeo = flatTorus(0.72, 0.05), hoopGeo = flatTorus(1, 0.016, 64), haloGeo = flatTorus(0.5, 0.03);
  const vineGeo = limb(Array.from({ length: 13 }, (_, k): Vec3Tuple => [Math.cos(k * 1.05) * 0.36, 0.1 + k * 0.078, Math.sin(k * 1.05) * 0.36]), (u) => 0.028 * (1 - u * 0.5), 48, 6);
  const vineMat = toon("#F3B98C", { emissive: "#D98A4A", emissiveIntensity: 0.7 }), hoopMat = glowMat("#FFD466", 0.8), haloMat = glowMat("#FFD95E", 0.95);
  const hitGeo = new THREE.CylinderGeometry(0.95, 0.95, 1, 12).translate(0, 0.5, 0), hitMat = new THREE.MeshBasicMaterial({ visible: false }), rune = runeRingTexture(), dashes = dashRingTexture(), pickables: THREE.Object3D[] = [];
  const bedY = PLOT_POSITIONS.map((p) => terrainY(p.x, p.z));
  const rims = scatter(parent, tile(new THREE.TorusGeometry(0.86, 0.09, 10, 48).rotateX(Math.PI / 2), 18, 2), toon("#FFFFFF", { map: wickerTexture() }), 12, (i, o, c) => { o.position.set(PLOT_POSITIONS[i].x, bedY[i] + 0.09, PLOT_POSITIONS[i].z); c.set(RUNE.wicker); }, true);
  scatter(parent, BALL, white, 12 * 10, (i, o, c) => {
    const k = Math.floor(i / 10), p = PLOT_POSITIONS[k], a = ((i % 10) / 10) * TAU + rnd(i) * 0.3;
    o.position.set(p.x + Math.cos(a) * 1.03, bedY[k] + 0.06, p.z + Math.sin(a) * 1.03);
    o.scale.set(0.17 + rnd(i + 1) * 0.07, 0.11, 0.13 + rnd(i + 2) * 0.05); o.rotation.y = -a + 1.57;
    c.setHSL(0.09, 0.14 + rnd(i + 3) * 0.1, 0.68 + rnd(i + 4) * 0.14);
  }, true);
  const plots: Plot[] = PLOT_POSITIONS.map((pos, index) => {
    const g = pivot(parent, [pos.x, bedY[index], pos.z]);
    const ring = mesh(g, ringGeo, glowMat(RUNE.open, 0.4, rune), [0, 0.05, 0], false) as GlowMesh, dash = mesh(g, ringGeo, glowMat(RUNE.ai, 0.85, dashes), [0, 0.2, 0], false) as GlowMesh;
    ring.scale.setScalar(2.7); dash.scale.setScalar(2.15);
    const cloche = mesh(g, domeGeo, glass, [0, 0.12, 0], false), halo = pivot(g), crest = pivot(g);
    cloche.renderOrder = 2;
    ball(cloche, brass, [0, 1.6, 0], 0.09); mesh(cloche, baseGeo, brass, [0, 0.03, 0]);
    mesh(halo, haloGeo, haloMat, [0, 0, 0], false).rotation.x = 0.32;
    for (const turn of [0, Math.PI]) mesh(crest, vineGeo, vineMat).rotation.y = turn;
    const hoops = [1.16, 1.27, 1.38].map((r) => { const h = mesh(g, hoopGeo, hoopMat, [0, 0.07, 0], false); h.scale.set(r, 1, r); return h; });
    const hit = mesh(g, hitGeo, hitMat, [0, 0, 0], false);
    hit.userData = { kind: "plot", index };
    pickables.push(hit);
    return { index, pos, idea: null, sig: "?", pop: 1, height: 1, ai: false, dormant: false, mound: mesh(g, moundGeo, soilOpen, [0, 0.01, 0]), ring, dash, sprite: artSprite(g, null, [0, 0.24, 0]), cloche, halo, hit, hoops, crest, spark: glowSprite(g, "#FFE08A", 0.34, [0, 0.3, 0], 0.9) };
  });
  const select = pivot(parent), selectMat = glowMat("#FFD95E", 0.95);
  mesh(select, flatTorus(1.5, 0.04), selectMat, [0, 0.16, 0], false);
  mesh(select, new THREE.TorusGeometry(1.5, 0.022, 6, 48), selectMat, [0, 0.95, 0], false).rotation.x = 1.15;
  for (let k = 0; k < 3; k += 1) glowSprite(select, "#FFE9A6", 0.42, [Math.cos(k * 2.094) * 1.5, 0.16, Math.sin(k * 2.094) * 1.5], 0.95);
  let selected = -1;

  const apply = (p: Plot, idea: IdeaSummaryView | null) => {
    const sealed = !!idea && !idea.privacy.clientReadable, species: SeedSpecies = sealed ? "private_crystal" : idea?.seedSpecies ?? "spark_acorn";
    const sig = idea ? `${idea.id}|${idea.growthStage}|${idea.authorship}|${idea.state}|${species}|${idea.ringCount}|${idea.grafted}` : "";
    p.idea = idea;
    if (sig === p.sig) return;
    p.sig = sig; p.pop = 0; // bouncy pop whenever a plot gains an idea or its growth changes
    p.dormant = idea?.state === "dormant"; p.ai = idea?.authorship === "ai_provisional" && !p.dormant;
    p.ring.material.color.set(!idea ? RUNE.open : p.dormant ? RUNE.dormant : SPECIES_HUE[species]);
    rims.setColorAt(p.index, tmp.set(idea ? SPECIES_HUE[species] : RUNE.wicker).lerp(wickerTone, idea ? 0.3 : 0)); // woven trim wears the species colour
    if (rims.instanceColor) rims.instanceColor.needsUpdate = true;
    p.dash.visible = p.ai; p.spark.visible = !idea; p.mound.material = idea ? soil : soilOpen;
    p.hoops.forEach((h, k) => { h.visible = !!idea && (idea.ringCount ?? 1) - 1 > k; }); // one golden growth ring per "Changed My Mind"
    p.crest.visible = !!idea && (idea.grafted || species === "hybrid_graft");
    p.sprite.visible = !!idea; p.cloche.visible = !!idea && (sealed || species === "private_crystal"); p.halo.visible = !!idea && !sealed && idea.growthStage === "bloom";
    p.height = !idea ? 0.2 : sealed ? Math.min(1.45, STAGE_SCALE[idea.growthStage] + 0.3) : STAGE_SCALE[idea.growthStage];
    p.hit.scale.y = p.height + 0.4; // tap target hugs the plant so taller realms behind stay tappable
    if (!idea) return;
    p.sprite.material.map = loadArt(sealed ? "/art/greenhouse-glass.webp" : `/art/stage-${idea.growthStage}.webp`);
    p.sprite.material.needsUpdate = true;
  };

  return {
    pickables,
    sync(ideas, selectedId, near) {
      const live = new Set(ideas.map((idea) => idea.id));
      for (const p of plots) if (!p.idea || !live.has(p.idea.id)) apply(p, null);
      for (const idea of ideas) {
        const home = plots.find((p) => p.idea?.id === idea.id) ?? plots.filter((p) => !p.idea).sort((a, b) => a.pos.distanceToSquared(near) - b.pos.distanceToSquared(near))[0];
        if (home) apply(home, idea);
      }
      selected = selectedId ? plots.findIndex((p) => p.idea?.id === selectedId) : -1;
    },
    update(dt, time) {
      plots.forEach((p, i) => {
        p.pop = Math.min(1, p.pop + dt * 1.7);
        p.ring.rotation.y = time * 0.16 + i; p.dash.rotation.y = -time * 0.9;
        p.ring.material.opacity = !p.idea ? 0.3 + 0.16 * Math.sin(time * 1.3 + i) : p.dormant ? 0.4 + 0.2 * Math.sin(time * 0.8 + i) : 0.74 + 0.18 * Math.sin(time * 1.6 + i);
        p.dash.material.opacity = 0.62 + 0.26 * Math.sin(time * 2.2 + i);
        p.spark.position.set(Math.cos(time * 1.1 + i * 2) * 0.95, 0.28 + Math.sin(time * 2.3 + i) * 0.1, Math.sin(time * 1.1 + i * 2) * 0.95);
        if (p.sprite.visible) fit(p.sprite, p.height * easeOutBack(p.pop));
        p.halo.position.y = p.height + 0.28 + Math.sin(time * 1.5 + i) * 0.05; p.halo.rotation.y = time * 1.2;
        p.crest.rotation.y = time * 0.5 + i; p.crest.scale.y = Math.min(1.15, 0.55 + p.height * 0.3);
      });
      hoopMat.opacity = 0.62 + 0.25 * Math.sin(time * 1.9);
      select.visible = selected >= 0;
      if (selected >= 0) { const p = plots[selected]; select.position.set(p.pos.x, bedY[selected], p.pos.z); select.rotation.y = time * 1.6; select.scale.setScalar(1 + Math.sin(time * 4) * 0.03); }
    },
    ideaAt: (index) => plots[index]?.idea ?? null,
    indexOf: (ideaId) => plots.findIndex((p) => p.idea?.id === ideaId),
  };
}

// ───────────────────────── Five Garden Realms + the Crossroads compass ─────────────────────────
export interface StationFrame { time: number; aura: number; choicePending: boolean; gatePending: boolean; gateCount: number; mastery: number; atmos: Atmosphere }

export function createStations(parent: THREE.Object3D): { pickables: THREE.Object3D[]; update(f: StationFrame): void } {
  const stone = toon("#CDBFA8"), stoneDeep = toon("#A79C8B"), wood = toon("#A8743F"), woodDeep = toon("#6B4630"), leafBall = toon("#5DAE58"), white = toon("#FFFFFF");
  const leaf = toon("#62B45C", { vertexColors: true }), leafDeep = toon("#45965A", { vertexColors: true }); // sunlit-gradient puffs (TUFT only)
  const gold = toon("#EDBB55", { emissive: "#7A4E00", emissiveIntensity: 0.5 }), iron = toon("#3F4656"), rock = toon("#C4B8A4", { vertexColors: true }), amber = new THREE.MeshBasicMaterial({ color: "#FFC76B", fog: false }), amberTone = new THREE.Color("#FFC76B");
  const hitGeo = new THREE.CylinderGeometry(1.45, 1.45, 3.4, 12).translate(0, 1.7, 0), hitMat = new THREE.MeshBasicMaterial({ visible: false }), ringPlane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const pedestalGeo = lathe([[0.62, 0], [0.56, 0.12], [0.3, 0.26], [0.24, 0.7], [0.34, 0.86], [0.47, 0.93], [0.44, 1], [0, 1]]), pickables: THREE.Object3D[] = [], companions: Array<[THREE.Sprite, number, number]> = [], lampGlows: THREE.Sprite[] = [];
  const [hearth, cross, spire, stall, gate] = SANCTUARY_STATIONS.map((info, index) => {
    const g = pivot(parent, [info.worldPos[0], terrainY(info.worldPos[0], info.worldPos[2]), info.worldPos[2]]);
    g.rotation.y = Math.atan2(-info.worldPos[0], -info.worldPos[2]); // local +Z faces the Great Tree
    const hit = mesh(g, hitGeo, hitMat, [0, 0, 0], false);
    hit.userData = { kind: "station", index };
    pickables.push(hit);
    return g;
  });
  /** Height of the meadow under a station-local point, so props sit on the rolling ground. */
  const rise = (g: THREE.Group, x: number, z: number) => { const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); return terrainY(g.position.x + x * c + z * s, g.position.z - x * s + z * c) - g.position.y; };
  const companion = (g: THREE.Group, path: string, h: number, pos: Vec3Tuple) => { companions.push([artSprite(g, path, pos), h, pos[1]]); };
  const lantern = (g: THREE.Object3D, pos: Vec3Tuple, s = 1) => { ball(g, amber, pos, [0.09 * s, 0.13 * s, 0.09 * s], false); ball(g, iron, [pos[0], pos[1] + 0.14 * s, pos[2]], [0.06 * s, 0.03 * s, 0.06 * s]); lampGlows.push(glowSprite(g, "#FFB347", 1.25 * s, pos, 0.6)); };
  const saplingGeo = limb([[0, -0.1, 0], [0.08, 0.5, 0.03], [-0.05, 1.05, 0]], (u) => 0.12 - u * 0.07, 10, 8);
  const fruitTree = (g: THREE.Object3D, pos: Vec3Tuple, s: number, fruit: string) => {
    const t = pivot(g, pos), fruitMat = toon(fruit);
    t.scale.setScalar(s); t.rotation.y = pos[0] * 3;
    mesh(t, saplingGeo, wood); tuft(t, leaf, [0, 1.45, 0], [0.8, 0.68, 0.8]); tuft(t, leafDeep, [0.35, 1.2, 0.2], [0.5, 0.42, 0.5]);
    for (let k = 0; k < 5; k += 1) ball(t, fruitMat, [Math.cos(k * 1.9) * 0.62, 1.2 + (k % 3) * 0.2, Math.sin(k * 1.9) * 0.62], 0.075);
  };

  // 1 · Sunlit Spring & Orchard — mossy waterfall, shimmering dew spring, lily pads, glowing hearth basin, carved Tide Marks
  for (const [x, y, z, sx, sy, sz] of [[0, 1.45, -2.3, 1.5, 2.3, 1.1], [-1.4, 0.8, -1.95, 1, 1.4, 0.9], [1.35, 0.95, -2.05, 1.1, 1.6, 0.9], [-2.3, 0.3, -1.1, 0.6, 0.7, 0.6]]) {
    tuft(hearth, rock, [x, y, z], [sx, sy, sz]); tuft(hearth, leaf, [x, y + sy * 0.8, z - 0.05], [sx * 0.82, sy * 0.2, sz * 0.82]);
  }
  mesh(hearth, new THREE.CircleGeometry(1.5, 48).rotateX(-Math.PI / 2), waterMat("#1FA3B0", "#B8F5E6", 0.1, 1), [0, 0.15, -0.5], false).renderOrder = 2;
  const fallGeo = new THREE.PlaneGeometry(0.78, 3.1, 1, 10), fp = fallGeo.attributes.position;
  for (let i = 0; i < fp.count; i += 1) fp.setZ(i, 0.36 * Math.cos((fp.getY(i) / 1.55) * 1.4));
  mesh(hearth, fallGeo, waterMat("#58C7CE", "#F4FFFB", -1.25), [0, 1.5, -1.5], false).renderOrder = 3;
  const foam = [-0.25, 0.05, 0.3].map((x) => glowSprite(hearth, "#FFFFFF", 0.7, [x, 0.24, -1.3], 0.6, false));
  scatter(hearth, BALL, white, 18, (i, o, c) => {
    const a = (i / 18) * TAU;
    if (i === 7 || i === 8 || (i > 11 && i < 16)) { o.scale.setScalar(0); return; } // gaps for the brook mouth and the waterfall
    o.position.set(Math.cos(a) * 1.56, 0.26, -0.5 + Math.sin(a) * 1.56); o.scale.set(0.2 + rnd(i) * 0.1, 0.13, 0.17); o.rotation.y = -a + 1.57;
    c.set(i % 3 ? "#CDBFA8" : "#AEB7A2");
  }, true);
  const padGeo = new THREE.CircleGeometry(0.21, 20, 0.35, TAU - 0.7).rotateX(-Math.PI / 2), padAt = (i: number): [number, number] => [Math.cos(i * 1.33 + 0.4) * (0.5 + (i % 3) * 0.3), -0.3 + Math.sin(i * 1.33 + 0.4) * (0.4 + (i % 3) * 0.25)];
  scatter(hearth, padGeo, toon("#62B76C", { side: THREE.DoubleSide }), 6, (i, o) => { const [x, z] = padAt(i); o.position.set(x, 0.18, z); o.rotation.y = i * 2.1; o.scale.setScalar(0.8 + rnd(i) * 0.5); });
  for (let i = 0; i < 6; i += 2) { const [x, z] = padAt(i); ball(hearth, toon("#FF9EC0"), [x, 0.27, z], [0.075, 0.1, 0.075]); ball(hearth, toon("#FFD7E6"), [x, 0.31, z], [0.045, 0.085, 0.045]); }
  const tideMats = ["#B7A6FF", "#FFB27A", "#FFE08A", "#8CF0D2"].map((hue, k) => {
    const mat = glowMat(hue, 0.7), f = Math.sqrt(1 - ((0.75 + k * 0.5 - 1.45) / 2.3) ** 2) * 1.04, mark = mesh(hearth, new THREE.TorusGeometry(1, 0.02, 6, 40, 1.9).rotateZ(Math.PI / 2 - 0.95).rotateX(Math.PI / 2), mat, [0, 0.75 + k * 0.5, -2.3], false);
    mark.scale.set(1.5 * f, 1, 1.1 * f);
    return mat;
  });
  const basin = pivot(hearth, [1.85, rise(hearth, 1.85, 0.95), 0.95]), ember = new THREE.MeshBasicMaterial({ color: "#FF9A3D", fog: false });
  mesh(basin, lathe([[0.36, 0], [0.43, 0.1], [0.3, 0.26], [0.34, 0.42], [0.52, 0.56], [0.5, 0.64], [0.36, 0.58], [0, 0.52]], 30), stone);
  ball(basin, ember, [0, 0.58, 0], [0.32, 0.08, 0.32], false);
  const flames = ["#FF7A1F", "#FFB02E", "#FFF1B8"].map((hue) => glowSprite(basin, hue, 1, [0, 0.9, 0], 0.85));
  const aura = mesh(basin, ringPlane, glowMat("#FFC04D", 0.5, runeRingTexture()), [0, 0.05, 0], false) as GlowMesh;
  const hearthLight = new THREE.PointLight("#FFB347", 6, 11, 1.8);
  hearthLight.position.set(0, 1.4, 0.2);
  basin.add(hearthLight);
  for (const [x, z, s, fruit] of [[-2.7, 0.9, 1.15, "#E8573F"], [3, -0.6, 1.3, "#F2B23A"], [2.9, 2.3, 1, "#E8573F"]] as Array<[number, number, number, string]>) fruitTree(hearth, [x, rise(hearth, x, z), z], s, fruit);

  // 2 · Daily Crossroads — compass pedestal under a floating, spinning brass-and-crystal prism
  mesh(cross, pedestalGeo, stone);
  mesh(cross, new THREE.CircleGeometry(0.43, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: compassTexture() }), [0, 1.012, 0], false);
  for (let k = 0; k < 4; k += 1) { const x = Math.sin(k * 1.571 + 0.785) * 1.25, z = Math.cos(k * 1.571 + 0.785) * 1.25, y = rise(cross, x, z); ball(cross, stoneDeep, [x, y + 0.12, z], [0.24, 0.2, 0.2]); ball(cross, toon(["#FF9EBB", "#FFD95E", "#8CD9C8", "#C9A6F0"][k]), [x, y + 0.34, z], 0.07); }
  const prism = pivot(cross, [0, 2.05, 0]), crystalMat = toon("#D8FFF6", { emissive: "#FFC94D", emissiveIntensity: 0.6 });
  mesh(prism, lathe([[0, -0.4], [0.1, -0.24], [0.17, 0], [0.1, 0.24], [0, 0.4]], 24), crystalMat, [0, 0, 0], false);
  for (const y of [-0.42, 0.42]) ball(prism, gold, [0, y, 0], 0.045);
  mesh(prism, new THREE.CapsuleGeometry(0.014, 0.62, 3, 8).rotateZ(Math.PI / 2), gold); ball(prism, toon("#D8433A"), [0.34, 0, 0], 0.035);
  const prismRings = [0.52, 0.42].map((r) => mesh(cross, new THREE.TorusGeometry(r, 0.02, 8, 48), gold, [0, 2.05, 0], false)), prismGlow = glowSprite(cross, "#FFC94D", 2, [0, 2.05, 0], 0.3);

  // 3 · Starlight Observatory — mossy stone archway, brass astrolabe, orbiting sky-islets with tiny waterfalls, Learning Atlas constellation
  for (const sx of [-1, 1]) { mesh(spire, new THREE.CylinderGeometry(0.24, 0.31, 2, 20), stone, [sx * 1.2, 0.95 + rise(spire, sx * 1.2, -1.3), -1.3]); ball(spire, stoneDeep, [sx * 1.2, rise(spire, sx * 1.2, -1.3) + 0.05, -1.3], [0.42, 0.2, 0.42]); tuft(spire, leaf, [sx * 1.32, 1.15, -1.22], [0.3, 0.22, 0.26]); }
  mesh(spire, new THREE.TorusGeometry(1.2, 0.25, 16, 36, Math.PI), stone, [0, 1.95, -1.3]);
  ball(spire, stoneDeep, [0, 3.17, -1.3], [0.24, 0.3, 0.3]);
  for (let k = 0; k < 5; k += 1) { const a = 0.5 + k * 0.54; tuft(spire, k % 2 ? leaf : leafDeep, [Math.cos(a) * 1.4, 1.95 + Math.sin(a) * 1.4, -1.3], [0.36, 0.2, 0.34]); }
  mesh(spire, pedestalGeo, stone);
  const astro = pivot(spire, [0, 1.78, 0]), starCore = new THREE.MeshBasicMaterial({ color: "#FFF3C9", fog: false });
  const astroRings = [0.64, 0.52, 0.4].map((r) => mesh(astro, new THREE.TorusGeometry(r, 0.026, 8, 64), gold));
  ball(astro, starCore, [0, 0, 0], 0.1, false);
  const astroGlow = glowSprite(astro, "#CFEFFF", 1.5, [0, 0, 0], 0.5);
  companion(spire, "/art/companion-bramble.webp", 1.75, [1.5, rise(spire, 1.5, 0.6), 0.6]);
  const isletGeo = lathe([[0, -1.3], [0.26, -1.14], [0.6, -0.72], [0.9, -0.24], [0.97, 0], [0.6, 0.11], [0, 0.14]], 30), earth = toon("#B98C62"), trickle = waterMat("#58C7CE", "#F4FFFB", -0.9, 0, 1);
  const trickleGeo = new THREE.CylinderGeometry(0.06, 0.1, 1.9, 10, 1, true).translate(0, -0.95, 0);
  const islets = [0, 1, 2].map((k) => {
    const g = pivot(spire), s = 0.85 + k * 0.22;
    mesh(g, isletGeo, earth).scale.setScalar(s); ball(g, leafBall, [0, 0.06 * s, 0], [s * 0.99, s * 0.17, s * 0.99]);
    fruitTree(g, [-0.2 * s, 0.14 * s, 0.1], 0.5 * s, k % 2 ? "#F2B23A" : "#FF9EBB");
    ball(g, stoneDeep, [0.55 * s, 0.2 * s, 0.25 * s], [0.2 * s, 0.14 * s, 0.17 * s]);
    mesh(g, trickleGeo, trickle, [0.78 * s, 0.1 * s, 0.36 * s], false);
    return g;
  });
  const ATLAS: Vec3Tuple[] = [[-1.9, 3.5, -0.8], [-1.1, 4.3, -1.2], [-0.2, 3.9, -1.5], [0.6, 4.7, -1.3], [1.5, 4.2, -1], [2.1, 5.1, -0.6], [0.9, 5.6, -1.4], [-0.4, 5.3, -1.7], [-1.4, 5.8, -1.2]];
  const atlasLine = new THREE.LineBasicMaterial({ color: "#BFE8FF", transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  spire.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ATLAS.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), atlasLine));
  const atlas = ATLAS.map((p) => glowSprite(spire, "#DDF3FF", 0.5, p, 0.9));

  // 4 · Briar & Wildrose Hedge — flowering vine arch, Pip's striped pavilion, wild-rose bushes, amber dew lanterns
  const roseSpots: Vec3Tuple[] = [], bush = (x: number, z: number, s: Vec3Tuple, n: number) => {
    const y = rise(stall, x, z) + s[1] * 0.55;
    tuft(stall, (x + z) % 2 > 1 ? leaf : leafDeep, [x, y, z], s);
    for (let k = 0; k < n; k += 1) { const a = rnd(x * 7 + k) * TAU, e = 0.25 + rnd(z * 5 + k) * 1.1; roseSpots.push([x + Math.cos(a) * Math.cos(e) * s[0] * 0.97, y + Math.sin(e) * s[1] * 0.97, z + Math.sin(a) * Math.cos(e) * s[2] * 0.97]); }
  };
  for (let k = 0; k < 9; k += 1) { const a = Math.PI + (k - 4) * 0.36; bush(Math.sin(a) * 2.5, Math.cos(a) * 2.5 - 0.2, [0.72, 0.62 + (k % 3) * 0.12, 0.6], 4); }
  bush(2.15, 0.75, [0.55, 0.45, 0.5], 5); bush(-2.2, 0.6, [0.6, 0.5, 0.55], 5);
  for (const sx of [-1, 1]) mesh(stall, new THREE.CapsuleGeometry(0.06, 1.25, 4, 10), woodDeep, [sx * 0.95, 0.62, 0.6]);
  for (const [r, tilt] of [[0.95, 0.12], [0.97, -0.12]]) mesh(stall, new THREE.TorusGeometry(r, 0.055, 10, 36, Math.PI), leafBall, [0, 1.25, 0.6]).rotation.y = tilt;
  for (let k = 0; k < 9; k += 1) { const a = 0.15 + k * 0.355, at: Vec3Tuple = [Math.cos(a) * 0.97, 1.25 + Math.sin(a) * 0.97, 0.6 + (k % 2 ? 0.1 : -0.1)]; tuft(stall, leaf, at, [0.2, 0.13, 0.18]); roseSpots.push([at[0], at[1] + 0.1, at[2] + 0.12]); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(stall, new THREE.CylinderGeometry(0.05, 0.06, 1.9, 10), woodDeep, [sx * 0.95, 0.95, -1 + sz * 0.7]);
  mesh(stall, lathe([[1.5, 0], [1.43, 0.07], [1.02, 0.3], [0.56, 0.62], [0.2, 0.95], [0.06, 1.12], [0, 1.16]], 48), toon("#FFFFFF", { map: stripeTexture(), side: THREE.DoubleSide }), [0, 1.86, -1]);
  mesh(stall, flatTorus(1.47, 0.05), toon("#FFF3DC"), [0, 1.88, -1]); ball(stall, gold, [0, 3.06, -1], 0.08);
  mesh(stall, new THREE.CylinderGeometry(0.76, 0.68, 0.82, 30), wood, [0, 0.41, -1]); mesh(stall, flatTorus(0.76, 0.06), woodDeep, [0, 0.83, -1]);
  for (let k = 0; k < 3; k += 1) { const x = (k - 1) * 0.42; ball(stall, toon(["#D9B98A", "#C99A6B", "#E6CFA0"][k]), [x, 1, -0.75], [0.15, 0.17, 0.15]); ball(stall, leafBall, [x, 1.2, -0.75], [0.05, 0.08, 0.05]); }
  companion(stall, "/art/companion-pip.webp", 1.2, [0, 0.86, -1.15]);
  scatter(stall, BALL, white, roseSpots.length, (i, o, c) => { o.position.set(roseSpots[i][0], roseSpots[i][1], roseSpots[i][2]); o.scale.setScalar(0.085 + rnd(i) * 0.04); c.set(["#FF8FB1", "#FFD0DF", "#F2607F", "#FFF1F4"][i % 4]); });
  lantern(stall, [0, 1.98, 0.6]); lantern(stall, [-1.3, 1.62, -0.35], 0.9); lantern(stall, [1.3, 1.62, -0.35], 0.9);

  // 5 · Lantern Pier & Gate — stone-and-wrought-iron lantern arch, weathered pier over the clouds, Barnaby's root post, paper-lantern boats
  const gateGlass = new THREE.MeshBasicMaterial({ color: "#FFC76B", fog: false }), deckY = PIER.y - gate.position.y, pierStart = PIER.z0 - gate.position.z;
  for (const sx of [-1, 1]) {
    mesh(gate, new THREE.CylinderGeometry(0.3, 0.36, 2.1, 22), stone, [sx * 1.25, 1.05, 0]); ball(gate, stoneDeep, [sx * 1.25, 0.08, 0], [0.48, 0.2, 0.48]); ball(gate, stoneDeep, [sx * 1.25, 2.14, 0], [0.38, 0.17, 0.38]);
    ball(gate, gateGlass, [sx * 1.25, 2.5, 0], [0.14, 0.2, 0.14], false); ball(gate, iron, [sx * 1.25, 2.71, 0], [0.11, 0.05, 0.11]);
    mesh(gate, new THREE.TorusGeometry(0.24, 0.022, 6, 24, 4.4), iron, [sx * 0.78, 2.42, 0]).rotation.z = sx > 0 ? 0.2 : Math.PI - 4.6;
    const leafDoor = pivot(gate, [sx * 1.02, 0, 0]);
    leafDoor.rotation.y = sx * 1.2;
    for (let k = 1; k < 4; k += 1) mesh(leafDoor, new THREE.CapsuleGeometry(0.022, 1.5 + k * 0.12, 3, 8), iron, [-sx * k * 0.25, 0.9 + k * 0.06, 0]);
    mesh(leafDoor, new THREE.CapsuleGeometry(0.022, 0.8, 3, 8).rotateZ(Math.PI / 2), iron, [-sx * 0.48, 0.42, 0]);
  }
  mesh(gate, new THREE.TorusGeometry(1.25, 0.055, 10, 40, Math.PI), iron, [0, 2.3, 0]); mesh(gate, new THREE.TorusGeometry(1.03, 0.03, 8, 36, Math.PI), iron, [0, 2.3, 0]);
  mesh(gate, new THREE.TorusGeometry(0.19, 0.025, 8, 24), iron, [0, 3.44, 0]);
  for (let k = 0; k < 7; k += 1) { const a = 0.28 + k * 0.43; tuft(gate, k % 2 ? leaf : leafDeep, [Math.cos(a) * 1.27, 2.3 + Math.sin(a) * 1.27, 0.05], [0.2, 0.13, 0.17]); }
  const beacon = ball(gate, gateGlass, [0, 3.44, 0], 0.12, false), beaconGlow = glowSprite(gate, "#FFB347", 1.6, [0, 3.44, 0], 0.5), pillarGlows = [-1, 1].map((sx) => glowSprite(gate, "#FFB347", 1.5, [sx * 1.25, 2.5, 0], 0.55));
  const gateLight = new THREE.PointLight("#FFB347", 5, 10, 1.8);
  gateLight.position.set(0, 2.6, 0.5);
  gate.add(gateLight);
  scatter(gate, new THREE.CapsuleGeometry(0.09, 1.72, 4, 10).rotateZ(Math.PI / 2), white, 26, (i, o, c) => { o.position.set((rnd(i) - 0.5) * 0.08, deckY - 0.08, -pierStart - 0.1 - i * 0.196); o.rotation.y = (rnd(i + 1) - 0.5) * 0.05; c.setHSL(0.08, 0.3, 0.42 + rnd(i + 2) * 0.14); }, true);
  for (const sx of [-1, 1]) {
    mesh(gate, new THREE.CapsuleGeometry(0.07, 5, 4, 8).rotateX(Math.PI / 2), woodDeep, [sx * 0.6, deckY - 0.2, -pierStart - 2.6]);
    for (let k = 0; k < 4; k += 1) { mesh(gate, new THREE.CylinderGeometry(0.085, 0.11, 3.6, 12), woodDeep, [sx * 0.95, deckY - 1, -pierStart - 0.3 - k * 1.55]); ball(gate, wood, [sx * 0.95, deckY + 0.82, -pierStart - 0.3 - k * 1.55], 0.11); }
    mesh(gate, limb(Array.from({ length: 7 }, (_, k): Vec3Tuple => [sx * 0.95, deckY + (k % 2 ? 0.5 : 0.76), -pierStart - 0.3 - k * 0.775]), () => 0.022, 36, 6), toon("#D9C39A"));
    lantern(gate, [sx * 0.95, deckY + 1.08, -pierStart - 4.95], 1.1);
  }
  const post = pivot(gate, [2.05, rise(gate, 2.05, 0.35), 0.35]), barkArt = toon("#FFFFFF", { map: loadArt("/art/tex-storybook-bark.webp", undefined, true) });
  mesh(post, tile(new THREE.CylinderGeometry(0.5, 0.64, 0.95, 26), 2, 0.6), barkArt, [0, 0.47, 0]); tuft(post, leaf, [0, 1.02, 0], [0.74, 0.36, 0.74]); ball(post, toon("#E2604B"), [0.35, 1.3, 0.1], [0.13, 0.07, 0.13]);
  mesh(post, new THREE.CircleGeometry(0.17, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: "#2E1F16" }), [0.2, 0.3, 0.6], false).rotation.y = 0.33;
  mesh(post, new THREE.CircleGeometry(0.09, 16), gateGlass, [-0.22, 0.58, 0.52], false).rotation.y = -0.4;
  companion(gate, "/art/companion-barnaby.webp", 1.6, [1.35, rise(gate, 1.35, 1.05), 1.05]);
  const hullGeo = new THREE.SphereGeometry(1, 20, 10, 0, TAU, Math.PI / 2, Math.PI / 2), paper = toon("#FFF3DC", { side: THREE.DoubleSide }), roseGlass = new THREE.MeshBasicMaterial({ color: "#FF8FA3", fog: false });
  const boats = [[-1.9, -3.1], [1.8, -3.9], [-2.7, -5.2], [2.5, -5.9], [0.3, -6.9]].map(([x, z]) => {
    const g = pivot(gate, [x, deckY - 0.85, -pierStart + z + 0.4]), hull = mesh(g, hullGeo, paper);
    hull.scale.set(0.34, 0.17, 0.19);
    return { g, x, glass: ball(g, amber, [0, 0.1, 0], [0.085, 0.12, 0.085], false), glow: glowSprite(g, "#FFB347", 1.1, [0, 0.1, 0], 0.6) };
  });
  const crimson = new THREE.Color("#E5261C"), warm = new THREE.Color("#FF9A1F");

  return {
    pickables,
    update({ time: t, aura: v, choicePending, gatePending, gateCount, mastery, atmos }) {
      const lit = 0.5 + atmos.warmth * 0.85, flick = 0.92 + Math.sin(t * 8.1) * 0.05 + Math.sin(t * 13.3) * 0.03;
      amber.color.copy(amberTone).multiplyScalar(lit * flick);
      for (const g of lampGlows) g.material.opacity = (0.2 + atmos.warmth * 0.6) * flick;
      flames.forEach((s, k) => { const h = (0.75 + v * 0.9) * (1 - k * 0.24) * (0.92 + Math.sin(t * (7 + k * 3) + k) * 0.08); s.scale.set(0.62 - k * 0.14 + v * 0.2, h, 1); s.position.y = 0.6 + h * 0.42; s.material.opacity = 0.5 + v * 0.35 + atmos.warmth * 0.15; });
      aura.scale.setScalar(2.6 + v * 2.4 + Math.sin(t * 2.4) * 0.14 * (0.5 + v)); aura.rotation.y = t * 0.4; aura.material.opacity = 0.2 + v * 0.6;
      hearthLight.intensity = (2 + v * 7) * (0.6 + atmos.warmth * 0.8) * flick; ember.color.setRGB(1, 0.5 + v * 0.25, 0.2).multiplyScalar(0.8 + v * 0.5);
      tideMats.forEach((mat, k) => { mat.opacity = 0.3 + v * 0.45 + 0.14 * Math.sin(t * 1.4 + k * 1.3); });
      foam.forEach((s, k) => { s.scale.setScalar(0.55 + 0.2 * Math.sin(t * 5 + k * 2)); s.material.opacity = 0.45 + 0.2 * Math.sin(t * 6.3 + k); });
      const beat = 0.5 + 0.5 * Math.sin(t * 4.2), call = choicePending ? beat : 0;
      prism.rotation.y = t * 1.4; prism.position.y = 2.05 + Math.sin(t * 1.8) * 0.07; prism.scale.setScalar(1 + call * 0.14);
      crystalMat.emissiveIntensity = choicePending ? 0.9 + call * 1.1 : 0.55; prismGlow.material.opacity = choicePending ? 0.45 + call * 0.45 : 0.22;
      prismRings.forEach((r, k) => { r.position.y = prism.position.y; r.rotation.set(t * (0.9 - k * 0.4), t * 0.6 + k * 1.4, k * 0.7); });
      astroRings.forEach((r, k) => r.rotation.set(t * (0.5 + k * 0.23) + k, t * (0.34 - k * 0.2), k * 1.1));
      astroGlow.material.opacity = 0.4 + 0.15 * Math.sin(t * 2.1) + atmos.aurora * 0.35; atlasLine.opacity = 0.25 + atmos.aurora * 0.45;
      atlas.forEach((s, i) => { const on = i < mastery; s.scale.setScalar(on ? 0.44 + 0.1 * Math.sin(t * 2.3 + i * 1.7) : 0.2); s.material.opacity = (on ? 0.8 + 0.2 * Math.sin(t * 3.1 + i) : 0.35) * (0.6 + 0.4 * Math.max(atmos.aurora, atmos.warmth)); });
      islets.forEach((g, k) => { const a = t * (0.1 - k * 0.022) + k * 2.2, r = 4.4 + k * 1.1; g.position.set(Math.cos(a) * r, 4.4 + k * 1.5 + Math.sin(t * 0.6 + k * 2) * 0.25, Math.sin(a) * r - 1.5); g.rotation.y = -a * 0.5; });
      const alarm = gatePending ? 0.5 + 0.5 * Math.sin(t * 5) : 0;
      gateGlass.color.copy(warm).lerp(crimson, alarm * 0.9).multiplyScalar(gatePending ? 1 + alarm * 0.5 : lit);
      gateLight.color.copy(warm).lerp(crimson, alarm * 0.9); gateLight.intensity = gatePending ? 5 + alarm * 9 : 2 + atmos.warmth * 5;
      beacon.scale.setScalar(gatePending ? 0.14 + alarm * 0.07 : 0.1); beaconGlow.material.color.copy(gateLight.color); beaconGlow.material.opacity = gatePending ? 0.5 + alarm * 0.45 : 0.25;
      for (const g of pillarGlows) { g.material.color.copy(gateLight.color); g.material.opacity = (0.25 + atmos.warmth * 0.5) * flick; }
      boats.forEach((b, i) => { // visitor boats: the first `gateCount` glow rose and nudge toward the pier while they await approval
        const waiting = i < gateCount;
        b.g.position.x = b.x * (waiting ? 0.72 : 1) + Math.sin(t * 0.4 + i * 1.9) * 0.22; b.g.position.y = deckY - 0.85 + Math.sin(t * 1.1 + i * 2.3) * 0.07; b.g.rotation.set(Math.sin(t * 0.9 + i) * 0.06, i * 1.3 + Math.sin(t * 0.3 + i) * 0.3, Math.sin(t * 1.2 + i * 2) * 0.07);
        b.glass.material = waiting ? roseGlass : amber; b.glow.material.color.set(waiting ? 0xff8fa3 : 0xffb347); b.glow.material.opacity = (waiting ? 0.75 : 0.25 + atmos.warmth * 0.45) * flick;
      });
      companions.forEach(([s, h, y], i) => { fit(s, h); s.position.y = y + Math.sin(t * 1.6 + i * 2) * 0.05; });
    },
  };
}

// ───────────────────────── 5 Spell Animations ─────────────────────────
export interface SpellContext { target: THREE.Vector3; wizard: THREE.Vector3; staff: THREE.Vector3; hearth: THREE.Vector3 }
type FxTick = (age: number, k: number) => void;
interface Effect { root: THREE.Group; age: number; life: number; ticks: FxTick[] }

export function createSpellSystem(parent: THREE.Object3D): { cast(spell: ActiveSpellCast, ctx: SpellContext): void; update(dt: number): void } {
  const active: Effect[] = [], v = new THREE.Vector3(), dot = softDotTexture(), rune = runeRingTexture();
  const fade = (k: number) => clamp01((1 - k) * 5);
  /** CPU-driven glow motes: `place` writes each particle's position, or returns false to hide it. */
  const motes = (fx: Effect, n: number, color: string, size: number, place: (i: number, age: number, out: THREE.Vector3) => boolean | void, blending: THREE.Blending = THREE.AdditiveBlending) => {
    const geo = new THREE.BufferGeometry(), attr = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    geo.setAttribute("position", attr);
    const mat = new THREE.PointsMaterial({ map: dot, color, size, transparent: true, depthWrite: false, blending, fog: false });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    fx.root.add(pts);
    fx.ticks.push((age, k) => {
      for (let i = 0; i < n; i += 1) { if (place(i, age, v) === false) v.set(0, -999, 0); attr.setXYZ(i, v.x, v.y, v.z); }
      attr.needsUpdate = true; mat.opacity = fade(k);
    });
  };
  const flat = (fx: Effect, geo: THREE.BufferGeometry, color: string, at: THREE.Vector3, y: number, map: THREE.Texture | null = null) => mesh(fx.root, geo, glowMat(color, 0, map), [at.x, at.y + y, at.z], false) as GlowMesh;
  /** Expanding ground ripple / shockwave ring. */
  const ripple = (fx: Effect, color: string, at: THREE.Vector3, delay: number, dur: number, r0: number, r1: number) => {
    const ring = flat(fx, new THREE.RingGeometry(0.9, 1, 56).rotateX(-Math.PI / 2), color, at, 0.09 + delay * 0.02);
    fx.ticks.push((age) => { const u = clamp01((age - delay) / dur); ring.scale.setScalar(r0 + (r1 - r0) * easeOut(u)); ring.material.opacity = u > 0 && u < 1 ? (1 - u) * 0.85 : 0; });
  };
  const runeDisc = (fx: Effect, color: string, at: THREE.Vector3, size: number, delay: number, spin: number) => {
    const disc = flat(fx, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), color, at, 0.11, rune);
    fx.ticks.push((age, k) => { disc.scale.setScalar(Math.max(0.001, size * easeOutBack((age - delay) / 0.7))); disc.rotation.y = age * spin; disc.material.opacity = age > delay ? 0.9 * fade(k) : 0; });
    return disc;
  };
  /** Light vine/beam that grows along an arc. */
  const vine = (fx: Effect, curve: THREE.Curve<THREE.Vector3>, color: string, radius: number, delay: number, dur: number) => {
    const geo = new THREE.TubeGeometry(curve, 30, radius, 6), tube = mesh(fx.root, geo, glowMat(color, 0.9), [0, 0, 0], false) as GlowMesh;
    fx.ticks.push((age, k) => { geo.setDrawRange(0, Math.floor(easeOut((age - delay) / dur) * 30) * 36); tube.material.opacity = 0.9 * fade(k); });
  };
  const arc = (from: THREE.Vector3, to: THREE.Vector3, lift: number) => new THREE.QuadraticBezierCurve3(from.clone(), from.clone().lerp(to, 0.5).setY(Math.max(from.y, to.y) + lift), to.clone());
  /** Swirling cloud of soft round puffs that scales in bouncily and dissolves at the end. */
  const cloud = (fx: Effect, at: THREE.Vector3, y: number, n: number, colors: string[], emissive: string, spin: number) => {
    const g = pivot(fx.root, [at.x, at.y + y, at.z]), geo = new THREE.SphereGeometry(0.5, 18, 12);
    const mats = colors.map((c) => new THREE.MeshLambertMaterial({ color: c, emissive, emissiveIntensity: 0.4 }));
    for (let j = 0; j < n; j += 1) { const a = j * 2.4, r = 0.25 + (j / n) * 0.95; mesh(g, geo, mats[j % mats.length], [Math.cos(a) * r, (j % 3) * 0.16, Math.sin(a) * r], false).scale.setScalar(1.25 - (j / n) * 0.5); }
    fx.ticks.push((age, k) => { g.scale.setScalar(Math.max(0.001, easeOutBack(age / 0.55) * fade(k))); g.rotation.y = age * spin; });
  };

  const build: Record<ActiveSpellCast["kind"], (fx: Effect, spell: ActiveSpellCast, c: SpellContext) => void> = {
    water(fx, spell, { target: t }) {
      cloud(fx, t, 3.1, 8, ["#D6ECFC", "#A9D4F5", "#8FC3EE"], "#3F8FE0", 1.3);
      motes(fx, 30, "#2F7FE0", 0.27, (i, age, o) => { if (age < 0.45) return false; o.set(t.x + (rnd(i + 1) - 0.5) * 1.4, t.y + 2.9 - ((age * 1.5 + rnd(i)) % 1) * 2.7, t.z + (rnd(i + 2) - 0.5) * 1.4); }, THREE.NormalBlending);
      for (let j = 0; j < 3; j += 1) ripple(fx, "#8CCBF7", t, 0.65 + j * 0.5, 1.2, 0.3, 2);
      motes(fx, 7, "#FFD466", 0.36, (i, age, o) => { const u = age - 1.2 - i * 0.12; if (u < 0) return false; o.set(t.x + Math.cos(i * 0.9) * 0.75, t.y + 0.3 + u * 1.5, t.z + Math.sin(i * 0.9) * 0.75); });
      if (spell.brassTier) motes(fx, 26, "#FFC94D", 0.26, (i, age, o) => { const a = i * 0.7 + age * 2; o.set(t.x + Math.cos(a) * (0.5 + (i % 3) * 0.4), t.y + 0.4 + ((age * 0.5 + rnd(i)) % 1) * 3.1, t.z + Math.sin(a) * (0.5 + (i % 3) * 0.4)); });
      if (!spell.leveledUp) return;
      fx.life = 4.4;
      const pillar = flat(fx, new THREE.CylinderGeometry(0.55, 0.85, 7.5, 24, 1, true), "#FFD466", t, 3.75);
      fx.ticks.push((age) => { const u = clamp01((age - 1) / 3); pillar.material.opacity = Math.sin(Math.PI * u) * 0.5; pillar.scale.set(1 + Math.sin(age * 9) * 0.06, 1, 1 + Math.sin(age * 9) * 0.06); pillar.rotation.y = age * 2; });
      motes(fx, 44, "#FFE08A", 0.24, (i, age, o) => { const u = (age - 1) * 0.8 - i * 0.022; if (u < 0 || u > 1.2) return false; const a = i * 0.5 + age * 5; o.set(t.x + Math.cos(a) * 0.95, t.y + u * 6, t.z + Math.sin(a) * 0.95); });
      motes(fx, 36, "#FFB7D5", 0.26, (i, age, o) => { const u = age - 1.6; if (u < 0) return false; const a = rnd(i) * TAU, s = 0.7 + rnd(i + 1) * 1.6; o.set(t.x + Math.cos(a) * s * u, t.y + 1.2 + u * (3.6 + rnd(i + 2) * 2) - u * u * 2.6, t.z + Math.sin(a) * s * u); });
    },
    plant(fx, _spell, { target: t, staff }) {
      const beam = arc(staff, v.copy(t).setY(t.y + 0.35), 2.3);
      vine(fx, beam, "#4FD68A", 0.05, 0, 0.5);
      motes(fx, 18, "#FFD466", 0.24, (i, age, o) => { const u = age * 1.9 - i * 0.045; if (u < 0 || u > 1) return false; o.copy(beam.getPoint(u)); });
      runeDisc(fx, "#7BE39A", t, 2.9, 0.45, 3);
      ripple(fx, "#FFD466", t, 0.55, 0.9, 0.2, 1.7);
      const sprout = pivot(fx.root, [t.x, t.y + 0.3, t.z]), green = toon("#5CCB6B", { emissive: "#2E8B57", emissiveIntensity: 0.6 }), leafGeo = new THREE.SphereGeometry(0.15, 14, 10);
      mesh(sprout, new THREE.CapsuleGeometry(0.035, 0.36, 3, 8), green, [0, 0.21, 0]);
      for (const sx of [-1, 1]) { const l = mesh(sprout, leafGeo, green, [sx * 0.13, 0.46, 0]); l.scale.set(1, 0.3, 0.6); l.rotation.z = sx * 0.5; }
      fx.ticks.push((age, k) => sprout.scale.setScalar(Math.max(0.001, easeOutBack((age - 0.75) / 0.5) * fade(k) * 1.5)));
    },
    branch(fx, spell, { target: t }) {
      const from = t.clone().setY(t.y + 0.45);
      const arcs = [0, 1, 2].map((j) => { const a = j * 2.094 + rnd(spell.id + j) * 1.3; return arc(from, new THREE.Vector3(t.x + Math.cos(a) * 2.7, t.y + 0.15, t.z + Math.sin(a) * 2.7), 2.3 + j * 0.3); });
      arcs.forEach((curve, j) => vine(fx, curve, j === 1 ? "#F2C14E" : "#3FD6C6", 0.045, j * 0.14, 0.75));
      motes(fx, 3, "#FFE08A", 0.42, (i, age, o) => { o.copy(arcs[i].getPoint(easeOut((age - i * 0.14) / 0.75))); });
      motes(fx, 14, "#7CF0E0", 0.24, (i, age, o) => { const a = i * 0.449 + age * 2.6; o.set(t.x + Math.cos(a) * 1.2, t.y + 0.5 + (i % 3) * 0.45 + Math.sin(age * 2 + i) * 0.15, t.z + Math.sin(a) * 1.2); });
      runeDisc(fx, "#3FD6C6", t, 2.7, 0, -2);
    },
    storm(fx, _spell, { target: t }) {
      cloud(fx, t, 4.3, 13, ["#5B3F8C", "#3F3C80", "#7A5BA8"], "#2A1F5C", -2.6);
      const sunbeam = flat(fx, new THREE.CylinderGeometry(0.1, 0.75, 9, 24, 1, true), "#FFD466", t, 4.5);
      fx.ticks.push((age, k) => { sunbeam.material.opacity = clamp01((age - 0.9) / 0.4) * fade(k) * 0.55; sunbeam.rotation.y = age; });
      const compass = runeDisc(fx, "#FFD466", t, 3, 0.9, 1.1);
      for (const turn of [0, Math.PI / 2]) mesh(compass, new THREE.CapsuleGeometry(0.012, 1, 2, 6).rotateZ(Math.PI / 2), compass.material, [0, 0, 0], false).rotation.y = turn + Math.PI / 4;
      motes(fx, 22, "#C9A6F0", 0.22, (i, age, o) => { const u = (age * 0.7 + rnd(i)) % 1, a = i * 0.6 + age * 4; o.set(t.x + Math.cos(a) * (0.3 + u * 1.3), t.y + 4.2 - u * 3.9, t.z + Math.sin(a) * (0.3 + u * 1.3)); });
    },
    vitality(fx, _spell, { wizard: w, hearth }) {
      for (const [j, at] of [w, hearth].entries()) { ripple(fx, "#FFD466", at, 0.1 + j * 0.2, 1.9, 0.4, 11); ripple(fx, "#5FDB8E", at, 0.38 + j * 0.2, 1.9, 0.4, 9); }
      const dome = flat(fx, new THREE.SphereGeometry(1, 28, 12, 0, TAU, 0, Math.PI / 2), "#FFC94D", w, 0);
      fx.ticks.push((age) => { const u = clamp01(age / 1.7); dome.scale.setScalar(0.6 + easeOut(u) * 7); dome.material.opacity = (1 - u) * 0.3; });
      motes(fx, 54, "#FFB347", 0.24, (i, age, o) => { const a = rnd(i) * TAU, r = rnd(i + 1) * 9.5 * clamp01(age * 0.9); const at = i % 3 ? w : hearth; o.set(at.x + Math.cos(a) * r, at.y + 0.2 + ((age * 0.8 + rnd(i + 2)) % 1) * 3.4, at.z + Math.sin(a) * r); });
    },
  };

  return {
    cast(spell, ctx) {
      const fx: Effect = { root: new THREE.Group(), age: 0, life: spell.kind === "plant" ? 2.6 : 3.1, ticks: [] };
      build[spell.kind](fx, spell, ctx);
      parent.add(fx.root);
      active.push(fx);
    },
    update(dt) {
      for (let i = active.length - 1; i >= 0; i -= 1) {
        const fx = active[i];
        fx.age += dt;
        for (const tick of fx.ticks) tick(fx.age, fx.age / fx.life);
        if (fx.age < fx.life) continue;
        parent.remove(fx.root);
        disposeTree(fx.root);
        active.splice(i, 1);
      }
    },
  };
}
