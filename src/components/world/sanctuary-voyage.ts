/**
 * Tidegrove Sanctuary — moored Wooden Sky-Skiff, Cloud-Glider wings, and voyage wind streaks.
 */
import * as THREE from "three";
import type { TravelVessel } from "@/contracts/archipelago";
import {
  ball,
  canvasTexture,
  glowMat,
  glowSprite,
  limb,
  mesh,
  pivot,
  rnd,
  softDotTexture,
  soften,
  toon,
  type Vec3Tuple,
} from "./sanctuary-kit";

const TAU = Math.PI * 2;
const smooth = THREE.MathUtils.smoothstep;
const { clamp, lerp } = THREE.MathUtils;
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

// ───────────────────────── Sky-Skiff, Cloud-Glider and voyage wind ─────────────────────────
const strakeTexture = () => canvasTexture("fx:strakes", 64, 128, (c) => {
  c.fillStyle = "#A8743F"; c.fillRect(0, 0, 64, 128);
  c.shadowBlur = 0;
  for (let i = 0; i < 7; i += 1) { c.fillStyle = `rgba(70,42,20,${0.1 + rnd(i) * 0.12})`; c.fillRect(0, 20 + i * 16, 64, 16); c.fillStyle = "rgba(52,30,14,0.55)"; c.fillRect(0, 20 + i * 16, 64, 1.5); }
  c.fillStyle = "#F6EBD3"; c.fillRect(0, 0, 64, 13); c.fillStyle = "#5E916C"; c.fillRect(0, 13, 64, 5); c.fillStyle = "#E9B44C"; c.fillRect(0, 18, 64, 2);
});

const sailTexture = () => canvasTexture("fx:sail", 128, 128, (c) => {
  c.fillStyle = "#FFF6E0"; c.fillRect(0, 0, 128, 128);
  c.shadowBlur = 0;
  for (let i = 1; i < 6; i += 1) { c.fillStyle = "rgba(160,120,70,0.14)"; c.fillRect(i * 21.3, 0, 1.5, 128); }
  c.fillStyle = "#E9B44C"; c.fillRect(0, 100, 128, 7); c.fillStyle = "#D98A5B"; c.fillRect(0, 111, 128, 3);
  c.strokeStyle = "#5E916C"; c.lineWidth = 3.5; c.beginPath();
  c.moveTo(64, 78); c.lineTo(64, 34); c.moveTo(64, 62); c.quadraticCurveTo(46, 58, 44, 40); c.moveTo(64, 62); c.quadraticCurveTo(82, 58, 84, 40); c.moveTo(64, 46); c.quadraticCurveTo(54, 40, 54, 28); c.moveTo(64, 46); c.quadraticCurveTo(74, 40, 74, 28);
  c.stroke();
});

export interface VoyageFrame { recovered?: import("@/contracts/workshop").Beacon["skiff"]; dt: number; time: number; progress: number; vessel: TravelVessel; anchor: THREE.Vector3; heading: number; bank: number; climb: number }
export const SKIFF_MOORING: Vec3Tuple = [2.55, 0.14, 14.9];

export function createSkyVessels(parent: THREE.Object3D): { update(f: VoyageFrame): void } {
  const planks = toon("#FFFFFF", { map: strakeTexture(), side: THREE.DoubleSide }), deepWood = toon("#6B4630"), oak = toon("#A8743F"), brass = toon("#E9B44C", { emissive: "#7A4E00", emissiveIntensity: 0.45 });
  const sailcloth = toon("#FFFFFF", { map: sailTexture(), side: THREE.DoubleSide }), glass = new THREE.MeshBasicMaterial({ color: "#FFD27A", fog: false }), MOOR_YAW = 0.12;
  const moor = new THREE.Vector3(SKIFF_MOORING[0], SKIFF_MOORING[1], SKIFF_MOORING[2]), home = new THREE.Vector3(), launch = moor.clone(), dummy = new THREE.Object3D();

  const skiff = pivot(parent, SKIFF_MOORING);
  skiff.rotation.order = "YXZ"; skiff.rotation.y = MOOR_YAW;
  const hullShape = (x: number, y: number, z: number): Vec3Tuple => { const t = z / 0.6, e = Math.abs(t); return [x * 0.82 * (1 - 0.42 * e ** 2.4), y + 0.3 * e ** 2.6 * (0.35 + (y + 0.44) * 1.3) + (t > 0 ? 0.12 * t ** 4 : 0), z * 2.25 + Math.sign(t) * e ** 3 * 0.18]; };
  const hullGeo = new THREE.LatheGeometry(new THREE.SplineCurve(([[0, -0.44], [0.2, -0.425], [0.43, -0.31], [0.56, -0.13], [0.6, 0.06]] as Array<[number, number]>).map(([r, y]) => new THREE.Vector2(r, y))).getPoints(14), 44), hp = hullGeo.attributes.position;
  for (let i = 0; i < hp.count; i += 1) { const [x, y, z] = hullShape(hp.getX(i), hp.getY(i), hp.getZ(i)); hp.setXYZ(i, x, y, z); }
  mesh(skiff, soften(hullGeo), planks);
  const rim = Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * TAU, [x, y, z] = hullShape(Math.sin(a) * 0.6, 0.06, Math.cos(a) * 0.6); return new THREE.Vector3(x, y, z); });
  mesh(skiff, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 72, 0.034, 8, true), deepWood);
  mesh(skiff, new THREE.CircleGeometry(0.5, 28).rotateX(-Math.PI / 2), deepWood, [0, -0.2, 0]).scale.set(0.7, 1, 1.85);
  for (const z of [-0.58, 0.64]) mesh(skiff, new THREE.CapsuleGeometry(0.03, 0.62, 3, 8).rotateZ(Math.PI / 2), oak, [0, -0.03, z]).scale.z = 2.4;
  // Nell’s little tender shares the hull and seats with the island skiff, before the sail is fitted.
  const tender = skiff.clone();
  tender.position.set(-2.25, 0.18, 16.3);
  tender.scale.setScalar(0.9);
  tender.visible = false;
  parent.add(tender);
  const oar = pivot(tender, [0, 0.16, -0.12]);
  oar.rotation.set(0.22, -0.32, 0);
  mesh(oar, new THREE.CylinderGeometry(0.026, 0.032, 1.85, 8).rotateX(Math.PI / 2), oak);
  ball(oar, deepWood, [0, 0, -0.93], [0.105, 0.04, 0.36]);
  const wheel = pivot(tender, [0.48, 0.1, 0]);
  mesh(wheel, new THREE.TorusGeometry(0.31, 0.045, 6, 28).rotateY(Math.PI / 2), brass);
  for (let i = 0; i < 4; i++) {
    mesh(wheel, new THREE.BoxGeometry(0.1, 0.74, 0.046).rotateX(i * Math.PI / 4), oak);
  }
  ball(wheel, brass, [0, 0, 0], 0.095);
  const signal = pivot(tender, [0, 0.44, 1.13]);
  mesh(signal, new THREE.CylinderGeometry(0.032, 0.04, 0.69, 8), deepWood);
  ball(signal, glass, [0, 0.37, 0], [0.125, 0.195, 0.125]);
  for (const y of [0.2, 0.54]) mesh(signal, new THREE.CylinderGeometry(0.105, 0.155, 0.07, 8), brass, [0, y, 0]);
  const pulse = glowSprite(signal, "#FFB650", 1.5, [0, 0.37, 0], 0.78);
  mesh(skiff, limb([[0, 0.34, 1.47], [0, 0.72, 1.64], [0, 1, 1.6], [0, 1.08, 1.42], [0, 0.97, 1.3]], (u) => 0.05 - u * 0.026, 20, 8), deepWood);
  mesh(skiff, limb([[0, 0.26, -1.47], [0, 0.5, -1.6], [0, 0.66, -1.56]], (u) => 0.045 - u * 0.02, 10, 8), deepWood);
  ball(skiff, brass, [0, 0.7, -1.55], 0.045);
  const prow = pivot(skiff, [0, 0.97, 1.3]);
  mesh(prow, new THREE.CylinderGeometry(0.006, 0.006, 0.1, 5), brass, [0, -0.05, 0], false);
  ball(prow, brass, [0, -0.11, 0], [0.07, 0.03, 0.07]); ball(prow, glass, [0, -0.21, 0], [0.075, 0.1, 0.075], false); ball(prow, brass, [0, -0.31, 0], [0.05, 0.022, 0.05]);
  const prowGlow = glowSprite(prow, "#FFB347", 1.1, [0, -0.21, 0], 0.6);

  mesh(skiff, new THREE.CylinderGeometry(0.026, 0.042, 2.35, 10), oak, [0, 0.95, 0.12]); ball(skiff, brass, [0, 2.15, 0.12], 0.04);
  for (const [y, len] of [[1.98, 1.16], [0.56, 1]]) mesh(skiff, new THREE.CapsuleGeometry(0.02, len, 3, 8).rotateZ(Math.PI / 2), oak, [0, y, 0.16]);
  const sailGeo = new THREE.PlaneGeometry(1.12, 1.4, 12, 10), sp = sailGeo.attributes.position;
  for (let i = 0; i < sp.count; i += 1) { const u = sp.getX(i) / 1.12 + 0.5, v = sp.getY(i) / 1.4 + 0.5; sp.setXYZ(i, sp.getX(i) * (1 - 0.2 * v), sp.getY(i), 0.34 * Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.12 + 0.8 * v))); }
  sailGeo.computeVertexNormals();
  const sail = mesh(skiff, sailGeo, sailcloth, [0, 1.27, 0.19]);
  const pennant = mesh(skiff, new THREE.ShapeGeometry(new THREE.Shape().moveTo(0, 0.07).lineTo(0.38, 0).lineTo(0, -0.07).closePath()), toon("#E8684F", { side: THREE.DoubleSide }), [0, 2.26, 0.12], false);
  ball(skiff, toon("#C99B62"), [0.1, -0.1, -0.9], [0.14, 0.12, 0.14]); ball(skiff, oak, [0.1, -0.01, -0.9], [0.145, 0.03, 0.145]);
  mesh(skiff, new THREE.TorusGeometry(0.11, 0.028, 6, 20).rotateX(Math.PI / 2), toon("#D9C39A"), [-0.12, -0.17, -0.28]);
  const puffs = [-0.6, 0.55].map((z) => { const s = glowSprite(skiff, "#FFF6E4", 1, [0, -0.62, z], 0.4, false); s.scale.set(2.3, 0.85, 1); return s; });
  const swirl = pivot(skiff), swirlMat = glowMat("#FFE2A0", 0);
  for (let k = 0; k < 3; k += 1) mesh(swirl, limb(Array.from({ length: 12 }, (_, i): Vec3Tuple => { const a = k * 2.094 + i * 0.5; return [Math.cos(a) * (0.9 + i * 0.03), -0.5 + i * 0.12, Math.sin(a) * (1.7 - i * 0.03)]; }), (u) => 0.03 * Math.sin(Math.PI * u) + 0.004, 40, 5), swirlMat, [0, 0, 0], false);
  const rope = mesh(parent, limb([[0.95, 0.92, 15], [1.5, 0.2, 15.05], [2.14, 0.26, 15.03]], () => 0.014, 16, 5), toon("#D9C39A"), [0, 0, 0], false);

  const glider = pivot(parent);
  glider.rotation.order = "YXZ"; glider.visible = false;
  const wingAt = (u: number, v: number): Vec3Tuple => [0.06 + u * 1.7, 0.15 * Math.sin(Math.PI * u * 0.9) * (0.4 + v * 0.6) + 0.05 * Math.sin(Math.PI * v), (v - 0.72) * 0.86 * (1 - 0.55 * u ** 1.6) - 0.26 * u * u + (v < 0.01 ? 0.07 * Math.abs(Math.sin(u * Math.PI * 3)) : 0)];
  const wingGeo = new THREE.PlaneGeometry(1, 1, 12, 4), wp = wingGeo.attributes.position;
  for (let i = 0; i < wp.count; i += 1) { const [x, y, z] = wingAt(wp.getX(i) + 0.5, wp.getY(i) + 0.5); wp.setXYZ(i, x, y, z); }
  wingGeo.computeVertexNormals();
  const sparGeo = limb([0, 0.25, 0.5, 0.75, 1].map((u) => wingAt(u, 1)), (u) => 0.026 - u * 0.016, 16, 6), ribGeos = [0.28, 0.58, 0.86].map((u) => limb([1, 0.5, 0].map((v) => wingAt(u, v)), () => 0.01, 8, 5));
  const wings = [1, -1].map((sx) => {
    const side = pivot(glider), wing = pivot(side);
    side.scale.x = sx;
    mesh(wing, wingGeo, sailcloth); mesh(wing, sparGeo, oak);
    for (const rib of ribGeos) mesh(wing, rib, oak);
    return wing;
  });
  ball(glider, brass, [0, 0, 0], 0.06); mesh(glider, new THREE.CapsuleGeometry(0.022, 0.4, 3, 8).rotateX(Math.PI / 2), oak, [0, 0.01, -0.1]);

  const STREAKS = 18, streakMat = glowMat("#FFEBB8", 0, softDotTexture()), streaks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 1).rotateX(-Math.PI / 2), streakMat, STREAKS);
  streaks.frustumCulled = false; streaks.visible = false;
  parent.add(streaks);
  const wisps = Array.from({ length: 6 }, () => { const s = glowSprite(parent, "#FFFFFF", 1, [0, 0, 0], 0, false); s.visible = false; return s; });
  let wasRiding = false, launchYaw = MOOR_YAW;

  return {
    update(f) {
      const t = f.time, active = f.progress >= 0, u = clamp(f.progress, 0, 1), riding = active && f.vessel !== "cloud_glider", rush = active ? Math.sin(Math.PI * u) ** 0.6 : 0, k = 1 - Math.exp(-2.1 * f.dt);
      const sh = Math.sin(f.heading), ch = Math.cos(f.heading);
      wheel.visible = !!f.recovered?.wheel;
      signal.visible = !!f.recovered?.relay;
      tender.visible = wheel.visible || signal.visible;
      if (tender.visible) {
        tender.position.y = 0.2 + Math.sin(t * 1.4) * 0.075;
        tender.rotation.set(0.035 * Math.sin(t), -0.32, 0.065 * Math.sin(1.2 * t));
        wheel.rotation.x = t * 0.75;
        pulse.material.opacity = 0.5 + 0.3 * Math.sin(t * 2.8);
      }
      if (riding) {
        if (!wasRiding) { launch.copy(skiff.position); launchYaw = skiff.rotation.y; }
        const aboard = smooth(u, 0, 0.13);
        skiff.position.set(lerp(launch.x, f.anchor.x, aboard), lerp(launch.y, f.anchor.y + 0.2, aboard) + Math.sin(Math.PI * aboard) * 0.8, lerp(launch.z, f.anchor.z, aboard));
        skiff.rotation.set(-f.climb * 0.2 * aboard, launchYaw + wrapAngle(f.heading - launchYaw) * aboard, -f.bank * 0.42 * aboard);
      } else {
        home.copy(moor).setY(moor.y + Math.sin(t * 1.3) * 0.06);
        const far = skiff.position.distanceTo(home);
        home.y += Math.min(3.4, far * 0.55);
        skiff.rotation.y += wrapAngle((far > 1.5 ? Math.atan2(home.x - skiff.position.x, home.z - skiff.position.z) : MOOR_YAW) - skiff.rotation.y) * k;
        skiff.rotation.x += (Math.sin(t * 1.1) * 0.03 - skiff.rotation.x) * k; skiff.rotation.z += (Math.sin(t * 0.9 + 1) * 0.045 - skiff.rotation.z) * k;
        skiff.position.lerp(home, k);
      }
      wasRiding = riding;
      rope.visible = !riding && skiff.position.distanceToSquared(moor) < 0.05;
      swirlMat.opacity = riding ? rush * 0.7 : 0; swirl.visible = swirlMat.opacity > 0.01; swirl.rotation.y = t * 5;
      sail.scale.z = 0.82 + Math.sin(t * 1.4) * 0.16 + (riding ? rush * 0.5 : 0); pennant.rotation.y = Math.PI / 2 + Math.sin(t * 3.1) * 0.28;
      prow.rotation.x = Math.sin(t * 1.5) * 0.12 + f.climb * 0.2 * (riding ? 1 : 0); prowGlow.material.opacity = 0.5 + Math.sin(t * 7.3) * 0.06 + rush * 0.3;
      puffs.forEach((s, i) => { s.material.opacity = 0.3 + 0.1 * Math.sin(t * 0.8 + i * 2); });

      const open = active && f.vessel === "cloud_glider" ? smooth(u, 0, 0.16) * (1 - smooth(u, 0.9, 1)) : 0;
      glider.visible = open > 0.01;
      if (glider.visible) {
        glider.position.set(f.anchor.x - sh * 0.26, f.anchor.y + 1.12, f.anchor.z - ch * 0.26);
        glider.rotation.set(0.16 - f.climb * 0.25, f.heading, -f.bank * 0.5);
        for (const wing of wings) { wing.rotation.z = (1 - open) * 1.35 + Math.sin(t * 7) * 0.05 * open; wing.scale.x = 0.15 + 0.85 * open; }
      }

      streaks.visible = rush > 0.01; streakMat.opacity = rush * 0.75;
      if (streaks.visible) {
        for (let i = 0; i < STREAKS; i += 1) {
          const lane = (rnd(i + 3.3) - 0.5) * 7.5, along = 6 - ((t * (1.1 + rnd(i + 7.7) * 0.9) + rnd(i + 9.9)) % 1) * 18;
          dummy.position.set(f.anchor.x + ch * lane + sh * along, f.anchor.y + 1 + (rnd(i + 5.1) - 0.35) * 3.6, f.anchor.z - sh * lane + ch * along);
          dummy.rotation.set(0, f.heading, rnd(i) * 3); dummy.scale.set(1 + rnd(i + 1) * 1.5, 1, 2.4 + rnd(i + 2) * 2.6);
          dummy.updateMatrix(); streaks.setMatrixAt(i, dummy.matrix);
        }
        streaks.instanceMatrix.needsUpdate = true;
      }
      wisps.forEach((s, i) => {
        const lane = (rnd(i + 13.3) - 0.5) * 16, along = 10 - ((t * (0.7 + rnd(i + 17.7) * 0.5) + rnd(i + 19.9)) % 1) * 30;
        s.visible = rush > 0.01; s.material.opacity = rush * 0.5;
        s.position.set(f.anchor.x + ch * lane + sh * along, f.anchor.y + (rnd(i + 15.1) - 0.4) * 5, f.anchor.z - sh * lane + ch * along); s.scale.set(3.4 + rnd(i) * 2, 1.3, 1);
      });
    },
  };
}
