/**
 * Tidegrove Battle Stage — the opponents: Lantern Wisp, Moonmoth, Starlit Stag, the mirror-cloaked Rival mage, and the Bellkeeper (battle-keeper.ts).
 * Every rig faces +Z, owns its idle life, and answers the same envelopes: attack, release, flinch, defeat and gloat.
 */
import * as THREE from "three";
import type { WayfarerProfile } from "@/contracts/avatar";
import { TUFT, ball, glowMat, glowSprite, limb, mesh, pivot, toon, type Vec3Tuple } from "../sanctuary-kit";
import { createWayfarer } from "../sanctuary-wayfarer";
import { TAU, paint, type Sparks } from "./battle-fx";
import { battleGesture } from "./battle-motion";
import { createKeeper } from "./battle-keeper";
import type { BattleFoe } from "./battle-types";

export interface FoeFrame {
  dt: number; time: number;
  /** 0..1 ambient liveliness; reduced motion lowers it. */
  motion: number;
  /** Wind-up before a strike, then the strike itself as a short bell. */
  attack: number; release: number;
  flinch: number; defeat: number; gloat: number;
  /** The opponent's face, in world space. */
  look: THREE.Vector3;
}
export type FoeCue = "attack" | "gloat" | "defeat" | "reset";
export interface FoeRig {
  group: THREE.Group;
  /** Where bolts land, and where this foe's own strikes leave from. */
  aim: THREE.Object3D; muzzle: THREE.Object3D;
  hue: THREE.Color;
  /** Extra turn toward the lens so the face reads, how far a strike carries the body forward, and whether defeat is a graceful yield instead of a dissolve. */
  turn: number; lunge: number; yields: boolean;
  shot: { count: number; arc: number; ground: boolean; size: number };
  /** How hard this foe's strike shakes the whole stage (pool wave, exposure pulse, lens kick); absent for ordinary strikes. */
  toll?: number;
  cue(kind: FoeCue): void;
  update(f: FoeFrame): void;
}

const lathe = (pts: Array<[number, number]>, seg = 28) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(pts.length * 4), seg);
const flatTorus = (r: number, tube: number, seg = 40) => new THREE.TorusGeometry(r, tube, 8, seg).rotateX(Math.PI / 2);
const blinkOf = (time: number, seed: number) => ((time * 0.29 + seed) % 1 > 0.955 ? 0.1 : 1);
const mix = THREE.MathUtils.lerp;
type Eye = THREE.Mesh;

function eyePair(parent: THREE.Object3D, ink: THREE.Material, glint: THREE.Material, at: Vec3Tuple, size: Vec3Tuple, yaw = 0): Eye[] {
  return [-1, 1].map((sx) => {
    const eye = ball(parent, ink, [sx * at[0], at[1], at[2]], size, false);
    eye.rotation.y = sx * yaw;
    ball(eye, glint, [0.34, 0.4, 0.72], [0.3, 0.24, 0.4], false);
    ball(eye, glint, [-0.3, -0.32, 0.8], [0.13, 0.11, 0.3], false);
    return eye;
  });
}

// ───────────────────────── Lantern Wisp: a flame that slipped its lamp and kept the brass ─────────────────────────
function createWisp(sparks: Sparks): FoeRig {
  const group = new THREE.Group(), hover = pivot(group, [0, 1.12, 0]), body = pivot(hover);
  const hue = new THREE.Color("#7FF0D0"), pale = new THREE.Color("#EFFFF8"), at = new THREE.Vector3();
  const enamel = paint(256, 256, (c) => {
    const colors = c.createLinearGradient(0, 0, 0, 256);
    colors.addColorStop(0, "#EDFFF8"); colors.addColorStop(0.34, "#71EDCE");
    colors.addColorStop(0.61, "#289C96"); colors.addColorStop(0.77, "#123361"); colors.addColorStop(1, "#151741");
    c.fillStyle = colors; c.fillRect(0, 0, 256, 256);
    c.fillStyle = "#F8E5A8";
    for (let i = 0; i < 16; i++) {
      const x = i * 16, y = 193 + i % 2 * 10;
      c.beginPath(); c.moveTo(x, y - 11); c.lineTo(x + 3, y); c.lineTo(x, y + 12); c.lineTo(x - 3, y); c.fill();
    }
  });
  const flame = toon("#FFFFFF", { map: enamel, emissiveMap: enamel, emissive: "#9DFFF6", emissiveIntensity: 0.4 }), ember = toon("#9CF5DC", { emissive: "#12A88A", emissiveIntensity: 0.9 });
  const brass = toon("#E7BC62", { emissive: "#7A4E00", emissiveIntensity: 0.45 }), blush = toon("#FFB8C8", { emissive: "#B84A6A", emissiveIntensity: 0.5 });
  const ink = new THREE.MeshBasicMaterial({ color: "#12313A" }), glint = new THREE.MeshBasicMaterial({ color: "#FFFFFF" });
  const profile: Array<[number, number]> = [[0, -0.46], [0.17, -0.42], [0.31, -0.27], [0.37, -0.06], [0.34, 0.14], [0.25, 0.3], [0.14, 0.42], [0.06, 0.52], [0, 0.56]];
  mesh(body, lathe(profile, 32), flame);
  const veil = mesh(body, lathe(profile.map(([r, y]): [number, number] => [r * 1.24 + (r > 0 ? 0.03 : 0), y * 1.13]), 28), glowMat("#7FF0D0", 0.15), [0, 0.02, 0], false);
  const curl = pivot(body, [0, 0.46, 0]);
  mesh(curl, limb([[0, 0, 0], [0.02, 0.16, 0], [0.1, 0.28, 0], [0.2, 0.27, 0], [0.22, 0.17, 0]], (u) => 0.09 * (1 - u) + 0.012, 14, 8), ember);
  const halo = mesh(body, new THREE.TorusGeometry(0.17, 0.02, 8, 28), brass, [0.03, 0.92, 0]);
  const collar = pivot(body, [0, -0.2, 0]);
  // Floating golden ribs curl back like the broken cage of its old lantern.
  const ribbons = [-1, 1].map((sx) => {
    const wing = pivot(hover, [sx * 0.23, 0.1, -0.14]);
    const edge: Vec3Tuple[] = [[0, -0.14, 0], [sx * 0.27, 0.05, -0.05], [sx * 0.48, 0.35, -0.12], [sx * 0.56, 0.53, -0.26]];
    mesh(wing, limb(edge, (u) => 0.018 - u * 0.012, 20, 7), brass);
    mesh(wing, limb([edge[0], [sx * 0.18, 0.18, -0.09], [sx * 0.42, 0.32, -0.18], edge[3]], (u) => 0.047 * Math.sin(u * Math.PI) + 0.002, 20, 7), ember);
    ball(wing, brass, edge[3], [0.029, 0.057, 0.029]);
    glowSprite(wing, "#A3FFE5", 0.5, edge[3], 0.72);
    return wing;
  });
  mesh(collar, flatTorus(0.35, 0.019, 36), brass);
  mesh(collar, flatTorus(0.278, 0.012, 36), brass, [0, -0.11, 0]);
  for (let k = 0; k < 3; k += 1) { const a = (k / 3) * TAU + 0.5; ball(collar, brass, [Math.cos(a) * 0.345, -0.07, Math.sin(a) * 0.345], 0.036); }
  const eyes = eyePair(body, ink, glint, [0.125, 0.06, 0.338], [0.052, 0.074, 0.03], 0.34);
  for (const sx of [-1, 1]) ball(body, blush, [sx * 0.22, -0.055, 0.275], [0.055, 0.034, 0.02], false).rotation.y = sx * 0.6;
  const mouth = ball(body, ink, [0, -0.075, 0.356], [0.026, 0.018, 0.012], false);
  const hands = [-1, 1].map((sx) => {
    const h = pivot(body, [sx * 0.47, -0.04, 0.12]);
    ball(h, ember, [0, 0, 0], [0.085, 0.1, 0.085]);
    mesh(h, limb([[0, 0.06, 0], [sx * 0.02, 0.15, 0], [sx * 0.05, 0.21, 0]], (u) => 0.042 * (1 - u) + 0.006, 8, 6), ember);
    return h;
  });
  const tails = [0, 1, 2].map((k) => {
    const t = pivot(body, [0, -0.4, 0]), swing = pivot(t);
    t.rotation.y = (k / 3) * TAU + 0.4;
    mesh(swing, limb([[0, 0, 0], [0.05, -0.16, -0.04], [0.02, -0.34, -0.12], [-0.06, -0.47, -0.16]], (u) => 0.072 * (1 - u) + 0.008, 12, 7), k ? ember : flame);
    return swing;
  });
  const glow = glowSprite(hover, "#7FF0D0", 1.9, [0, 0, 0], 0.36), heart = glowSprite(hover, "#EFFFF8", 0.75, [0, 0.04, 0], 0.32);
  const light = new THREE.PointLight("#7FF0D0", 5, 7, 1.8);
  hover.add(light);
  const aim = pivot(hover, [0, 0.04, 0]), muzzle = pivot(body, [0, 0, 0.5]);
  let shed = 0;
  return {
    group, aim, muzzle, hue, turn: 0.62, lunge: 0.35, yields: false, shot: { count: 1, arc: 0.5, ground: false, size: 0.5 },
    cue() { /* a flame keeps no grudges: the envelopes carry everything */ },
    update({ dt, time: t, motion, attack, release, flinch, defeat, gloat }) {
      const live = 1 - defeat, loop = gloat * motion, flick = Math.sin(t * 9) * 0.02 * motion, puff = 1 + attack * 0.22 - release * 0.12;
      hover.position.set(Math.sin(t * 2.4) * 0.2 * loop, 1.12 + Math.sin(t * 1.7) * 0.07 * motion * live + Math.abs(Math.sin(t * 2.4)) * 0.22 * loop - defeat * 0.28, 0);
      body.scale.set(puff * (1 + flinch * 0.22 - flick), puff * (1 - flinch * 0.26 + flick * 1.5), puff * (1 + flinch * 0.22 - flick));
      ribbons.forEach((wing, i) => {
        const side = i ? 1 : -1;
        wing.rotation.set(-attack * 0.42, side * (0.15 + Math.sin(t * 3.1) * 0.22 * motion), side * (release * 0.54 - defeat * 1.35 - flinch * 0.81));
      });
      body.rotation.set(-attack * 0.4 + release * 0.75 + defeat * 0.5, Math.sin(t * 0.8) * 0.12 * motion, flinch * 0.33 + Math.sin(t * 1.3) * 0.06 * motion);
      curl.rotation.set(defeat * 1.1, 0, Math.sin(t * 2.6) * 0.22 * motion + flinch * 0.5 - release * 0.4);
      halo.rotation.set(1.22 + Math.sin(t * 1.1) * 0.09 * motion, 0.12 * Math.sin(t) * motion, 0.2 + defeat * 0.4);
      halo.position.y = 0.84 + Math.sin(t * 1.7 + 0.6) * 0.03 * motion - defeat * 0.16;
      collar.rotation.y = t * 0.5 * motion;
      const lid = blinkOf(t, 0.2) * (1 - Math.min(0.85, flinch)) * (1 + attack * 0.25) * (1 - defeat * 0.88) * (1 - gloat * 0.55);
      for (const eye of eyes) eye.scale.y = 0.074 * Math.max(0.08, lid);
      mouth.scale.set(0.026 * (1 + attack * 0.9 + gloat * 1.4), 0.018 * (1 + attack * 1.6 + release * 1.8 + gloat * 0.3), 0.012);
      hands.forEach((h, i) => {
        const sx = i ? 1 : -1, wave = Math.sin(t * 2.1 + i * 2);
        h.position.set(sx * (0.47 - release * 0.16 - attack * 0.05 - flinch * 0.24), -0.04 + flinch * 0.17 + wave * 0.03 * motion + gloat * (0.36 + Math.sin(t * 9 + i) * 0.05) - defeat * 0.22, 0.12 - attack * 0.2 + release * 0.42 + flinch * 0.28);
        h.rotation.z = sx * (wave * 0.2 * motion - gloat * 0.7);
      });
      tails.forEach((s, k) => s.rotation.set(Math.sin(t * 2 + k * 2.1) * 0.3 * motion + release * 0.7 - attack * 0.3, 0, Math.sin(t * 1.4 + k) * 0.16 * motion));
      veil.scale.setScalar(1 + Math.sin(t * 6.3) * 0.025 * motion + attack * 0.12);
      glow.material.opacity = (0.19 + Math.sin(t * 7) * 0.04 * motion + attack * 0.3) * (1 - defeat * 0.6);
      glow.scale.setScalar(1.9 + attack * 0.9 + Math.sin(t * 3.1) * 0.08 * motion);
      heart.material.opacity = 0.21 + attack * 0.3 + defeat * 0.5;
      light.intensity = (0.65 + attack * 5 + Math.sin(t * 7) * 0.5 * motion) * (1 - defeat * 0.7);
      flame.emissiveIntensity = 0.4 + attack * 0.6 + flinch * 0.4 + defeat * 1.3;
      shed += dt * (5 + attack * 26) * motion * live;
      if (shed > 1) {
        hover.getWorldPosition(at);
        while (shed > 1) { shed -= 1; sparks.emit(at.x + (Math.random() - 0.5) * 0.5, at.y + Math.random() * 0.4, at.z + (Math.random() - 0.5) * 0.5, 0, 0.35 + Math.random() * 0.5, 0, 0.7 + Math.random() * 0.6, 0.08 + Math.random() * 0.07, Math.random() > 0.4 ? hue : pale, -0.2, 0.6); }
      }
    },
  };
}

// ───────────────────────── Moonmoth: painted wings, a fur ruff and plume antennae ─────────────────────────
const wingTexture = (hind: boolean) => paint(256, 256, (c) => {
  const at = (u: number, v: number): [number, number] => [u * 256, (1 - v) * 256];
  const [rx, ry] = at(0.02, hind ? 0.52 : 0.4);
  const g = c.createRadialGradient(rx, ry, 6, rx, ry, 262);
  g.addColorStop(0, "#FFF7E8"); g.addColorStop(0.28, "#F6DDFF"); g.addColorStop(0.58, "#BE9CF4"); g.addColorStop(0.84, "#7352C8"); g.addColorStop(1, "#3B2A8A");
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  c.lineCap = "round"; c.strokeStyle = "rgba(74,44,140,0.38)"; c.lineWidth = 2;
  for (let k = 0; k < 9; k += 1) {
    const a = (hind ? -1.35 : -0.25) + k * (hind ? 0.17 : 0.13), len = 250;
    c.beginPath(); c.moveTo(rx, ry); c.quadraticCurveTo(rx + Math.cos(a) * len * 0.5, ry - Math.sin(a) * len * 0.5 - 12, rx + Math.cos(a + 0.08) * len, ry - Math.sin(a + 0.08) * len); c.stroke();
  }
  const [ex, ey] = at(hind ? 0.47 : 0.62, hind ? 0.27 : 0.66);
  for (const [r, fill] of [[hind ? 27 : 33, "#2A1B5E"], [hind ? 22 : 27, "#FFD77A"], [hind ? 15 : 19, "#2FC9B8"], [hind ? 9 : 11, "#1B1030"]] as Array<[number, string]>) { c.fillStyle = fill; c.beginPath(); c.arc(ex, ey, r, 0, TAU); c.fill(); }
  c.fillStyle = "#FFFFFF"; c.beginPath(); c.arc(ex - 4, ey - 5, 3.2, 0, TAU); c.fill();
  c.fillStyle = "rgba(255,244,214,0.85)";
  for (let k = 0; k < 14; k += 1) { const a = (hind ? -1.5 : -0.3) + k * 0.12, d = hind ? 168 : 232; c.beginPath(); c.arc(rx + Math.cos(a) * d, ry - Math.sin(a) * d, 3.4, 0, TAU); c.fill(); }
});

const abdomenTexture = () => paint(32, 64, (c) => {
  for (let k = 0; k < 8; k += 1) { c.fillStyle = k % 2 ? "#C9A8FF" : "#FFF3E2"; c.fillRect(0, k * 8, 32, 8); }
});

function wingGeometry(hind: boolean): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  if (hind) s.moveTo(0.02, 0.58).bezierCurveTo(0.3, 0.64, 0.62, 0.52, 0.72, 0.3).bezierCurveTo(0.8, 0.08, 0.62, -0.02, 0.5, 0.05).bezierCurveTo(0.42, 0.11, 0.28, 0.22, 0.02, 0.46).closePath();
  else s.moveTo(0.02, 0.44).bezierCurveTo(0.2, 0.8, 0.6, 1.03, 0.98, 0.9).bezierCurveTo(1.03, 0.7, 0.92, 0.5, 0.74, 0.36).bezierCurveTo(0.5, 0.22, 0.2, 0.24, 0.02, 0.36).closePath();
  const geo = new THREE.ShapeGeometry(s, 18);
  geo.translate(-0.02, hind ? -0.52 : -0.4, 0);
  return hind ? geo.scale(1.02, 1.02, 1) : geo.scale(1.32, 1.32, 1);
}

function createMoth(sparks: Sparks): FoeRig {
  const group = new THREE.Group(), hover = pivot(group, [0, 1.32, 0]), body = pivot(hover);
  const hue = new THREE.Color("#C9A8FF"), dustGold = new THREE.Color("#FFE2A0"), at = new THREE.Vector3();
  const fur = toon("#F7EAFF", { vertexColors: true, emissive: "#5B3FB8", emissiveIntensity: 0.22 }), cream = toon("#FFF3E2", { emissive: "#6A4A9A", emissiveIntensity: 0.25 });
  const stripe = toon("#FFFFFF", { map: abdomenTexture(), emissive: "#4A3390", emissiveIntensity: 0.25 }), plume = toon("#E7D2FF", { emissive: "#7A55D8", emissiveIntensity: 0.5 });
  const ink = new THREE.MeshBasicMaterial({ color: "#1B1030" }), glint = new THREE.MeshBasicMaterial({ color: "#FFFFFF" }), blush = toon("#FFB2CF", { emissive: "#B8527A", emissiveIntensity: 0.4 });
  mesh(body, TUFT, fur, [0, 0.1, 0]).scale.set(0.25, 0.3, 0.24);
  for (let k = 0; k < 8; k += 1) { const a = (k / 8) * TAU; mesh(body, TUFT, fur, [Math.cos(a) * 0.19, 0.28, Math.sin(a) * 0.17]).scale.setScalar(0.125); }
  const tail = pivot(body, [0, -0.1, -0.02]);
  mesh(tail, lathe([[0, -0.62], [0.07, -0.56], [0.13, -0.36], [0.165, -0.14], [0.14, 0.02], [0, 0.08]], 22), stripe);
  const head = pivot(body, [0, 0.45, 0.05]);
  ball(head, cream, [0, 0, 0], [0.2, 0.19, 0.19]);
  const eyes = eyePair(head, ink, glint, [0.108, 0.01, 0.15], [0.078, 0.094, 0.05], 0.5);
  for (const sx of [-1, 1]) ball(head, blush, [sx * 0.15, -0.085, 0.12], [0.04, 0.026, 0.02], false);
  const feelers = [-1, 1].map((sx) => {
    const f = pivot(head, [sx * 0.06, 0.13, 0.04]);
    mesh(f, limb([[0, 0, 0], [sx * 0.1, 0.24, 0.02], [sx * 0.24, 0.4, 0], [sx * 0.38, 0.44, -0.04]], (u) => 0.012 + 0.052 * Math.sin(Math.PI * u) ** 0.7, 16, 8), plume).scale.z = 0.3;
    return f;
  });
  for (const sx of [-1, 1]) for (const dz of [0, 1]) mesh(body, limb([[sx * 0.1, 0.02 - dz * 0.1, 0.18], [sx * 0.16, -0.08 - dz * 0.1, 0.3], [sx * 0.12, -0.2 - dz * 0.1, 0.27]], () => 0.016, 8, 5), cream);
  const wingMat = (hind: boolean) => { const map = wingTexture(hind); return toon("#FFFFFF", { map, emissive: "#FFFFFF", emissiveMap: map, emissiveIntensity: 0.42, side: THREE.DoubleSide }); };
  const foreMat = wingMat(false), hindMat = wingMat(true), foreGeo = wingGeometry(false), hindGeo = wingGeometry(true);
  const wings = [-1, 1].map((sx) => {
    const fore = pivot(body, [sx * 0.1, 0.18, -0.07]), hindP = pivot(body, [sx * 0.09, 0.04, -0.09]);
    fore.scale.x = hindP.scale.x = sx;
    mesh(fore, foreGeo, foreMat, [0, 0, 0], false); mesh(hindP, hindGeo, hindMat, [0, 0, 0], false);
    return { sx, fore, hind: hindP, tip: pivot(fore, [1.1, 0.5, 0]) };
  });
  const glow = glowSprite(hover, "#C9A8FF", 2.3, [0, 0.1, -0.1], 0.26);
  const light = new THREE.PointLight("#C9A8FF", 4.5, 7, 1.8);
  hover.add(light);
  const aim = pivot(hover, [0, 0.14, 0]), muzzle = pivot(body, [0, 0.2, 0.45]);
  let phase = 0, shed = 0, burst = 0;
  return {
    group, aim, muzzle, hue, turn: 0.86, lunge: 0.25, yields: false, shot: { count: 3, arc: 0.35, ground: false, size: 0.34 },
    cue(kind) { if (kind === "attack") burst = 0; },
    update({ dt, time: t, motion, attack, release, flinch, defeat, gloat }) {
      phase += dt * (6.6 + attack * 5 - gloat * 3.4 - defeat * 3) * (0.3 + 0.7 * motion);
      const beat = Math.sin(phase), lag = Math.sin(phase - 0.55), live = 1 - defeat;
      const open = 0.2 - attack * 0.85 + release * 1.5 - flinch * 0.7 - gloat * 0.12, amp = 0.46 * (1 - gloat * 0.45) * (1 - attack * 0.6) * live;
      hover.position.set(0, 1.32 - Math.cos(phase) * 0.05 * motion * live + Math.sin(t * 0.9) * 0.06 * motion * live - defeat * 0.42 + gloat * 0.22, -attack * 0.2 + release * 0.4);
      body.rotation.set(0.16 + attack * 0.2 - release * 0.4 + defeat * 0.5 + flinch * -0.3, gloat * Math.sin(t * 1.3) * 0.55 * motion, -flinch * 0.38 + Math.sin(t * 0.7) * 0.04 * motion);
      for (const w of wings) {
        w.fore.rotation.set(0, -w.sx * mix(open + amp * beat, -1.32, defeat), mix(0.08, -0.35, defeat) + gloat * 0.14);
        w.hind.rotation.set(0, -w.sx * mix(open * 0.8 + amp * 0.85 * lag, -1.2, defeat), mix(0, 0.3, defeat) - gloat * 0.1);
      }
      tail.rotation.x = 0.12 + Math.sin(phase - 1.2) * 0.1 * motion + attack * 0.5 - release * 0.4 + flinch * 0.68;
      head.rotation.set(Math.sin(t * 1.1) * 0.05 * motion + defeat * 0.5 - gloat * 0.2, Math.sin(t * 0.6) * 0.12 * motion, flinch * 0.3);
      feelers.forEach((f, i) => f.rotation.set(Math.sin(t * 1.7 + i) * 0.12 * motion + defeat * 0.9 - attack * 0.4, 0, (i ? -1 : 1) * (Math.sin(t * 1.3 + i * 2) * 0.1 * motion - flinch * 0.5)));
      const lid = blinkOf(t, 0.6) * (1 - Math.min(0.85, flinch)) * (1 - defeat * 0.88) * (1 - gloat * 0.45);
      for (const eye of eyes) eye.scale.y = 0.094 * Math.max(0.08, lid);
      glow.material.opacity = (0.26 + attack * 0.25 + gloat * 0.12) * (1 - defeat * 0.5);
      light.intensity = (4.5 + attack * 6) * (1 - defeat * 0.7);
      foreMat.emissiveIntensity = hindMat.emissiveIntensity = 0.42 + attack * 0.5 + gloat * 0.25 + defeat * 0.9;
      shed += dt * (7 + gloat * 16) * motion * live;
      if (release > 0.5 && burst < 26) { shed += 6; burst += 6; }
      while (shed > 1) {
        shed -= 1;
        wings[Math.random() > 0.5 ? 1 : 0].tip.getWorldPosition(at);
        sparks.emit(at.x + (Math.random() - 0.5) * 0.7, at.y + (Math.random() - 0.5) * 0.7, at.z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, -0.12 - Math.random() * 0.25, (Math.random() - 0.5) * 0.3, 1.1 + Math.random() * 0.8, 0.07 + Math.random() * 0.07, Math.random() > 0.45 ? hue : dustGold, 0.25, 0.5);
      }
    },
  };
}

// ───────────────────────── Starlit Stag: a night-blue coat of stars and antlers that carry lanterns ─────────────────────────
const coatTexture = () => paint(128, 128, (c) => {
  const g = c.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, "#2B4879"); g.addColorStop(0.5, "#33598E"); g.addColorStop(0.76, "#7FA4D6"); g.addColorStop(1, "#E4EEFF");
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 46; i += 1) {
    const x = (i * 53) % 128, y = ((i * 31) % 70) + 6, r = 0.9 + ((i * 7) % 5) * 0.42;
    c.fillStyle = i % 5 ? "rgba(226,238,255,0.85)" : "rgba(255,226,160,0.95)";
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
});

function createStag(sparks: Sparks): FoeRig {
  const group = new THREE.Group(), frame = pivot(group), torso = pivot(frame, [0, 1.08, 0]);
  frame.scale.setScalar(0.88);
  const hue = new THREE.Color("#9FD0FF"), starGold = new THREE.Color("#FFE9A6"), at = new THREE.Vector3();
  const coat = toon("#FFFFFF", { map: coatTexture(), emissive: "#16305E", emissiveIntensity: 0.4 }), deep = toon("#2B4879", { emissive: "#16305E", emissiveIntensity: 0.4 });
  const ruff = toon("#EEF4FF", { vertexColors: true, emissive: "#3B5FA0", emissiveIntensity: 0.25 }), pale = toon("#E4EEFF", { emissive: "#3B5FA0", emissiveIntensity: 0.2 });
  const horn = toon("#FFF0C8", { emissive: "#C99A2E", emissiveIntensity: 0.65 }), hoof = toon("#EDBB55", { emissive: "#7A4E00", emissiveIntensity: 0.5 });
  const bud = toon("#FFF6D8", { emissive: "#FFC94D", emissiveIntensity: 1.5 }), moss = toon("#5FAE8A", { emissive: "#1B5A4A", emissiveIntensity: 0.35 }), bloom = toon("#FFC2DC", { emissive: "#E85F9C", emissiveIntensity: 0.9 });
  const ink = new THREE.MeshBasicMaterial({ color: "#141B33" }), glint = new THREE.MeshBasicMaterial({ color: "#FFFFFF" });
  ball(torso, coat, [0, 0, 0], [0.34, 0.36, 0.66]);
  ball(torso, coat, [0, 0.02, -0.42], [0.31, 0.34, 0.36]);
  mesh(torso, TUFT, ruff, [0, -0.1, 0.5]).scale.set(0.3, 0.38, 0.27);
  const garland = mesh(torso, new THREE.TorusGeometry(0.385, 0.035, 8, 36), moss, [0, 0.02, 0.06]);
  garland.scale.set(0.93, 1, 1); garland.rotation.y = 0.14;
  for (let k = 0; k < 7; k += 1) { const a = 0.45 + (k / 6) * 2.25; ball(torso, k % 2 ? bud : bloom, [Math.cos(a) * 0.37, Math.sin(a) * 0.4 + 0.02, 0.06 + Math.cos(a) * 0.05], 0.042); }
  const tail = pivot(torso, [0, 0.16, -0.74]);
  mesh(tail, TUFT, ruff, [0, 0.04, -0.06]).scale.set(0.09, 0.14, 0.1);
  const neck = pivot(torso, [0, 0.1, 0.48]);
  mesh(neck, limb([[0, -0.04, 0], [0, 0.3, 0.14], [0, 0.6, 0.22]], (u) => 0.2 - u * 0.078, 14, 12), coat);
  mesh(neck, TUFT, ruff, [0, 0.12, 0.2]).scale.set(0.16, 0.26, 0.12);
  // The mane trails the arch of the neck. Its outer locks lift with the charge.
  const mane = pivot(neck, [0, 0.56, 0.15]);
  for (let i = 0; i < 9; i++) {
    const side = (i - 4) / 4, tuck = Math.abs(side);
    const points: Vec3Tuple[] = [[side * 0.09, 0, 0], [side * 0.16, -0.13, -0.23], [side * 0.21, -0.34, -0.45], [side * 0.28, -0.23 - tuck * 0.22, -0.74 + tuck * 0.33]];
    mesh(mane, limb(points, (u) => (0.068 + Math.sin(u * Math.PI) * 0.074) * (1 - u) + 0.002, 16, 8), i % 3 ? pale : coat);
  }
  const head = pivot(neck, [0, 0.64, 0.25]);
  ball(head, coat, [0, 0, 0.02], [0.155, 0.165, 0.2]);
  ball(head, pale, [0, -0.07, 0.2], [0.095, 0.088, 0.17]);
  ball(head, ink, [0, -0.045, 0.36], [0.042, 0.032, 0.03], false);
  ball(head, bud, [0, 0.1, 0.19], [0.028, 0.05, 0.012], false);
  const eyes = eyePair(head, ink, glint, [0.128, 0.03, 0.1], [0.036, 0.048, 0.03], 1.05);
  const ears = [-1, 1].map((sx) => {
    const e = pivot(head, [sx * 0.13, 0.1, -0.06]);
    mesh(e, limb([[0, 0, 0], [sx * 0.1, 0.06, -0.01], [sx * 0.22, 0.07, -0.03]], (u) => 0.012 + 0.055 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.8, 10, 8), deep).scale.z = 0.45;
    return e;
  });
  const antlerSpecs: Vec3Tuple[][] = [
    [[0, 0, 0], [0.14, 0.26, -0.06], [0.34, 0.52, -0.02], [0.46, 0.82, 0.1], [0.4, 1.08, 0.2]],
    [[0.2, 0.34, -0.04], [0.22, 0.52, 0.14], [0.2, 0.66, 0.2]],
    [[0.38, 0.6, 0], [0.56, 0.78, 0.04], [0.64, 0.96, 0.02]],
    [[0.45, 0.84, 0.11], [0.3, 0.98, 0.22], [0.26, 1.1, 0.2]],
  ];
  const lanterns: THREE.Sprite[] = [];
  const antlers = [-1, 1].map((sx) => {
    const a = pivot(head, [sx * 0.085, 0.13, -0.04]);
    antlerSpecs.forEach((pts, k) => {
      const flipped = pts.map(([x, y, z]): Vec3Tuple => [sx * x, y, z]), tip = flipped[flipped.length - 1];
      mesh(a, limb(flipped, (u) => (k ? 0.026 : 0.042) * (1 - u * 0.62), k ? 10 : 20, 8), horn);
      ball(a, bud, tip, 0.036, false);
      lanterns.push(glowSprite(a, "#FFE9A6", 0.3, tip, 0.6));
    });
    return a;
  });
  const crown = pivot(head, [0, 0.72, 0.06]);
  ball(crown, bud, [0, 0, 0], 0.06, false);
  mesh(crown, new THREE.TorusGeometry(0.156, 0.009, 7, 36), horn);
  mesh(crown, new THREE.TorusGeometry(0.198, 0.006, 7, 36), hoof).rotation.x = 0.36;
  const crownGlow = glowSprite(crown, "#FFF3C9", 0.9, [0, 0, 0], 0.6);
  const legOf = (x: number, z: number, hindLeg: boolean) => {
    const leg = pivot(torso, [x, hindLeg ? -0.08 : -0.12, z]);
    mesh(leg, limb([[0, 0.06, 0], [0, -0.34, hindLeg ? -0.07 : 0.03], [0, -0.68, hindLeg ? 0.05 : -0.02], [0, -0.96, 0]], (u) => 0.105 - u * 0.062 + Math.sin(Math.PI * u) * 0.008, 16, 9), coat);
    ball(leg, hoof, [0, -0.985, 0.02], [0.062, 0.05, 0.078]);
    return leg;
  };
  const fore = [legOf(-0.17, 0.4, false), legOf(0.17, 0.4, false)], hind = [legOf(-0.18, -0.44, true), legOf(0.18, -0.44, true)];
  const glow = glowSprite(torso, "#9FD0FF", 2.6, [0, 0.2, 0], 0.16);
  const light = new THREE.PointLight("#BFDFFF", 4, 8, 1.8);
  crown.add(light);
  const aim = pivot(torso, [0, 0.12, 0.3]);
  let shed = 0;
  return {
    group, aim, muzzle: crown, hue, turn: 0.31, lunge: 1.25, yields: false, shot: { count: 1, arc: 0, ground: true, size: 0.62 },
    cue() { /* the envelopes carry everything */ },
    update({ dt, time: t, motion, attack, release, flinch, defeat, gloat }) {
      const breath = Math.sin(t * 1.6), windup = attack * (1 - release), rear = gloat * (0.86 + Math.sin(t * 2.2) * 0.14 * motion);
      const pitch = -rear * 0.5 + defeat * 0.42 - flinch * 0.18 + windup * 0.1 - release * 0.1;
      torso.position.set(Math.sin(t * 0.5) * 0.012 * motion, 1.08 + breath * 0.012 * motion - defeat * 0.26 + rear * 0.16 - windup * 0.08 + release * 0.06, 0);
      torso.rotation.set(pitch, 0, Math.sin(t * 0.5) * 0.012 * motion);
      torso.scale.set(1 + breath * 0.012 * motion, 1 + breath * 0.016 * motion, 1);
      fore.forEach((leg, i) => {
        const paw = i * 0.64 * windup, air = rear * (-0.95 + Math.sin(t * 7 + i * Math.PI) * 0.32 * (0.3 + 0.7 * motion));
        leg.rotation.x = -pitch - defeat * 1.02 - release * (i ? 0.56 : 0.84) - flinch * (i ? 0.62 : 0.26) - paw + air;
      });
      hind.forEach((leg, i) => { leg.rotation.x = -pitch + release * (i ? 0.72 : 0.48) + flinch * 0.33; });
      neck.rotation.set(Math.sin(t * 0.7) * 0.05 * motion + windup * 0.85 + release * 0.35 + defeat * 0.95 - rear * 0.3 - flinch * 0.45, Math.sin(t * 0.43) * 0.1 * motion, 0);
      head.rotation.set(-neck.rotation.x * 0.5 + Math.sin(t * 3.1) * 0.1 * rear * motion, Math.sin(t * 0.5 + 1) * 0.16 * motion * (1 - attack), Math.sin(t * 0.37) * 0.07 * motion);
      mane.rotation.x = 0.13 * Math.sin(t * 2.2) * motion + release * 0.5 - windup * 0.48;
      crown.rotation.z = t * 0.45 + release * 1.4;
      ears.forEach((e, i) => { const sx = i ? 1 : -1, twitch = Math.max(0, Math.sin(t * 1.9 + i * 1.3)) ** 14; e.rotation.set(0, sx * (-0.25 - flinch * 0.7 - attack * 0.5), sx * (0.34 + twitch * 0.4 * motion - defeat * 0.7)); });
      antlers.forEach((a, i) => { a.rotation.z = (i ? -1 : 1) * 0.04; });
      tail.rotation.x = -0.5 + Math.max(0, Math.sin(t * 2.3)) ** 6 * 0.9 * motion + rear * 0.5;
      const lid = blinkOf(t, 0.4) * (1 - Math.min(0.85, flinch)) * (1 - defeat * 0.9);
      for (const eye of eyes) eye.scale.y = 0.048 * Math.max(0.08, lid);
      const flare = attack * 1.4 + gloat * 0.5;
      lanterns.forEach((s, k) => { s.material.opacity = (0.5 + 0.3 * Math.sin(t * 2.6 + k * 1.7) * motion + flare * 0.4) * (1 - defeat * 0.6); s.scale.setScalar(0.3 + flare * 0.16); });
      crownGlow.material.opacity = 0.55 + flare * 0.4; crownGlow.scale.setScalar(0.9 + flare * 0.9 + Math.sin(t * 3.4) * 0.06 * motion);
      crown.position.y = 0.72 + Math.sin(t * 1.9) * 0.03 * motion;
      bud.emissiveIntensity = 1.5 + flare * 1.2 + defeat * 1.5; horn.emissiveIntensity = 0.65 + flare * 0.5 + defeat;
      coat.emissiveIntensity = deep.emissiveIntensity = 0.4 + defeat * 1.2;
      glow.material.opacity = 0.16 + flare * 0.12;
      light.intensity = (4 + flare * 7) * (1 - defeat * 0.6);
      shed += dt * (3 + flare * 14) * motion * (1 - defeat);
      if (shed > 1) {
        crown.getWorldPosition(at);
        while (shed > 1) { shed -= 1; sparks.emit(at.x + (Math.random() - 0.5) * 1.1, at.y + (Math.random() - 0.5) * 0.6, at.z + (Math.random() - 0.5) * 0.6, 0, 0.1 + Math.random() * 0.3, 0, 0.9 + Math.random() * 0.7, 0.07 + Math.random() * 0.06, Math.random() > 0.5 ? starGold : hue, -0.05, 0.5); }
      }
    },
  };
}

// ───────────────────────── Rival: the Wayfarer's own rig, re-dressed as their mirror opposite beneath an eclipse halo ─────────────────────────
function rivalProfile(player: WayfarerProfile): WayfarerProfile {
  const fairHair = new THREE.Color(player.hairColor).getHSL({ h: 0, s: 0, l: 0 }).l > 0.55;
  return {
    ...player, archetypeId: "eclipse_rival", wayfarerTitle: "Eclipse Rival", skinTone: "#EAD9D0",
    hairStyle: player.hairStyle === "long_flow" ? "braided_bun" : "long_flow", hairColor: fairHair ? "#2C2836" : "#DCD6F2",
    cloakId: player.cloakId === "twilight_aurora" ? "cobalt_indigo" : "twilight_aurora",
    headgear: player.headgear === "starlight_circlet" ? "hood" : "starlight_circlet",
    tool: player.tool === "astrolabe_staff" ? "copper_wand" : "astrolabe_staff",
  };
}

function createRival(player: WayfarerProfile): FoeRig {
  const group = new THREE.Group(), mirror = pivot(group), rig = createWayfarer(rivalProfile(player));
  mirror.scale.x = -1; // the staff arm turns toward the lens, and the silhouette truly mirrors the Wayfarer's
  mirror.add(rig.group);
  const staffLight = rig.staffTip.children.find((child): child is THREE.PointLight => child instanceof THREE.PointLight);
  const hue = new THREE.Color("#B58CFF"), look = new THREE.Vector3();
  const violet = toon("#C9A8FF", { emissive: "#7A3FE0", emissiveIntensity: 1.3 });
  const eclipse = pivot(group, [0, 1.5, -0.36]);
  ball(eclipse, new THREE.MeshBasicMaterial({ color: "#150E33" }), [0, 0, 0], [0.4, 0.4, 0.03], false);
  mesh(eclipse, new THREE.TorusGeometry(0.42, 0.022, 8, 48), violet, [0, 0, 0], false);
  const corona = glowSprite(eclipse, "#B58CFF", 1.8, [0, 0, -0.02], 0.42);
  const shards = [0, 1, 2, 3, 4].map((k) => {
    const orbit = pivot(group, [0, 0.9, 0]), shard = ball(orbit, violet, [0.62, 0, 0], [0.03, 0.075, 0.03], false);
    orbit.rotation.set(0.3 * Math.sin(k * 2.2), (k / 5) * TAU, 0.2 * Math.cos(k * 1.7));
    return { orbit, shard, k };
  });
  const light = new THREE.PointLight("#B58CFF", 4.5, 7, 1.8);
  light.position.set(0, 1.3, 0.5);
  group.add(light);
  const aim = pivot(group, [0, 0.82, 0]), pose = { speed: 0, air: 0, vy: 0, glide: 0, crouch: 0, look: look as THREE.Vector3 | null };
  let state: FoeCue = "reset", since = 0, yielded = 0;
  return {
    group, aim, muzzle: rig.staffTip, hue, turn: 0.76, lunge: 0.48, yields: true, shot: { count: 1, arc: 0.55, ground: false, size: 0.5 },
    cue(kind) {
      state = kind; since = 0;
      if (kind === "gloat") rig.playEmote("celebrate");
      else if (kind === "defeat") rig.playEmote("reflect");
      else rig.cancelEmote();
    },
    update({ dt, time: t, motion, attack, release, flinch, defeat, gloat, look: target }) {
      since += dt;
      if (state === "defeat" && since > 3.4) { since = 0; rig.playEmote("reflect"); }
      if (state === "gloat" && since > 5.2) { since = 0; rig.playEmote("wave"); }
      look.copy(target);
      mirror.worldToLocal(look);
      // Keep the staff facing the other duellist at release. The island cast
      // turns a full circle and would send the shot out of the Rival's back.
      pose.crouch = state === "defeat" ? 0 : Math.max(flinch * 0.72, attack * 0.68);
      if (state === "defeat") rig.update(dt, t, pose);
      else rig.update(dt, t, { ...pose, calm: motion < 0.6 });
      battleGesture(rig, attack * (1 - release), release, 0, flinch, release * 0.36 - attack * 0.19 - flinch * 0.42, false);
      if (staffLight) staffLight.intensity *= 0.24;
      yielded += ((defeat > 0.5 ? 1 : 0) - yielded) * (1 - Math.exp(-dt * 3));
      eclipse.position.y = 1.5 + Math.sin(t * 1.3) * 0.03 * motion - yielded * 0.55 - flinch * 0.23 + attack * 0.14;
      eclipse.rotation.z = t * 0.25 * motion;
      eclipse.scale.setScalar(1 + gloat * 0.18 - yielded * 0.45);
      corona.material.opacity = (0.42 + Math.sin(t * 2.3) * 0.06 * motion + gloat * 0.25) * (1 - yielded * 0.7);
      violet.emissiveIntensity = (1.3 + gloat * 0.8) * (1 - yielded * 0.7);
      for (const { orbit, shard, k } of shards) {
        orbit.rotation.y += dt * (0.9 + gloat * 1.6) * motion;
        orbit.position.y = 0.9 - yielded * 0.5;
        shard.position.set(0.62 + Math.sin(t * 1.7 + k) * 0.04 - yielded * 0.2, Math.sin(t * 2.1 + k * 1.3) * 0.08 * motion, 0);
        shard.rotation.z = t * 2 * motion + k;
      }
      light.intensity = (0.48 + gloat * 1.3) * (1 - yielded * 0.6);
    },
  };
}

export function createFoe(kind: BattleFoe, sparks: Sparks, player: WayfarerProfile): FoeRig {
  if (kind === "moth") return createMoth(sparks);
  if (kind === "stag") return createStag(sparks);
  if (kind === "rival") return createRival(player);
  if (kind === "keeper") return createKeeper(sparks);
  return createWisp(sparks);
}
