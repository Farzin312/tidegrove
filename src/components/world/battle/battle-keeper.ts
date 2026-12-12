/**
 * Tidegrove Battle Stage — the Bellkeeper: the ancient spirit of the lost ferry's bronze bell, who keeps a seat aboard for Nell.
 * A weathered bell that floats beneath a wind-torn mantle, eyes glowing out of the shadow under its brow and a warm heart-light
 * burning in its mouth. It strikes by swinging its mouth toward the Wayfarer so rings of sound roll across the water, and when
 * calmed it bows, tolls once more, softly, and lets its light go.
 */
import * as THREE from "three";
import { ball, glowMat, glowSprite, limb, mesh, pivot, rnd, toon, type Vec3Tuple } from "../sanctuary-kit";
import { TAU, WATER_Y, clamp01, easeOut, paint, smooth, type Sparks } from "./battle-fx";
import type { FoeRig } from "./battle-foes";

const lathe = (pts: Array<[number, number]>, seg = 40, start = 0, length = TAU) =>
  new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(pts.length * 5), seg, start, length);
const blinkOf = (time: number) => ((time * 0.23 + 0.15) % 1 > 0.962 ? 0.08 : 1);

// ───────────────────────── Painted surfaces ─────────────────────────
/** Lathe UVs run lip (bottom of the canvas) to crown (top); the front of the bell is the middle column. */
const BELL_PROFILE: Array<[number, number]> = [[0.62, -0.43], [0.6, -0.36], [0.53, -0.27], [0.45, -0.17], [0.4, -0.04], [0.375, 0.12], [0.36, 0.28], [0.335, 0.42], [0.27, 0.53], [0.16, 0.6], [0, 0.625]];
const LOWER_BAND = 206, UPPER_BAND = 92;

function bellArt(glow: boolean) {
  return paint(512, 256, (c) => {
    if (glow) { c.fillStyle = "#000"; c.fillRect(0, 0, 512, 256); }
    else {
      const g = c.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, "#35241A"); g.addColorStop(0.22, "#573822"); g.addColorStop(0.55, "#77502F"); g.addColorStop(0.84, "#A2703F"); g.addColorStop(0.95, "#CF9A5C"); g.addColorStop(1, "#55341E");
      c.fillStyle = g; c.fillRect(0, 0, 512, 256);
      // Hammer-softened tone and old weather: warm highlights, dark pitting, verdigris weeping down from every band.
      for (let i = 0; i < 70; i += 1) {
        const x = rnd(i) * 512, y = rnd(i + 70) * 256, r = 10 + rnd(i + 140) * 40, b = c.createRadialGradient(x, y, 0, x, y, r);
        b.addColorStop(0, i % 3 ? "rgba(40,20,10,0.16)" : "rgba(255,214,150,0.16)"); b.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = b; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
      c.lineCap = "round";
      for (let i = 0; i < 46; i += 1) {
        const x = rnd(i + 300) * 512, y0 = i % 2 ? UPPER_BAND + 8 : LOWER_BAND - 30, len = 18 + rnd(i + 400) * 60;
        c.strokeStyle = `rgba(${90 + rnd(i) * 40 | 0},${170 + rnd(i + 1) * 40 | 0},${150 + rnd(i + 2) * 30 | 0},${0.18 + rnd(i + 500) * 0.3})`;
        c.lineWidth = 2 + rnd(i + 600) * 5;
        c.beginPath(); c.moveTo(x, y0); c.bezierCurveTo(x + 3, y0 + len * 0.4, x - 3, y0 + len * 0.7, x + 1, y0 + len); c.stroke();
      }
      c.fillStyle = "rgba(96,186,164,0.32)"; c.fillRect(0, 0, 512, 22);
      // Old verdigris blooms where rain pooled on the shoulder and in the engraved grooves.
      for (let i = 0; i < 24; i += 1) {
        const x = rnd(i + 900) * 512, y = i % 3 ? rnd(i + 950) * 70 : LOWER_BAND - 24 + rnd(i + 990) * 40, r = 14 + rnd(i + 1000) * 34, b = c.createRadialGradient(x, y, 0, x, y, r);
        b.addColorStop(0, "rgba(92,178,156,0.42)"); b.addColorStop(0.6, "rgba(70,140,124,0.18)"); b.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = b; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    // Engraved bands: rolling waves along the lip, and the stars a ferry steers by around the shoulder.
    const ink = glow ? "#FFB45A" : "#3A2414", lit = glow ? "#FFE7B0" : "#F2C786";
    for (const y of [LOWER_BAND - 18, LOWER_BAND + 16, UPPER_BAND - 14, UPPER_BAND + 14]) {
      c.fillStyle = ink; c.fillRect(0, y, 512, glow ? 2 : 3);
      if (!glow) { c.fillStyle = "rgba(255,226,170,0.35)"; c.fillRect(0, y + 3, 512, 1); }
    }
    c.strokeStyle = glow ? ink : lit; c.lineWidth = glow ? 2.2 : 2.6;
    for (let k = 0; k < 16; k += 1) {
      const x = k * 32;
      c.beginPath(); c.moveTo(x, LOWER_BAND + 6); c.bezierCurveTo(x + 8, LOWER_BAND - 12, x + 22, LOWER_BAND - 10, x + 20, LOWER_BAND - 1); c.bezierCurveTo(x + 18, LOWER_BAND + 4, x + 12, LOWER_BAND + 2, x + 13, LOWER_BAND - 3); c.stroke();
    }
    c.fillStyle = glow ? "#FFD08A" : lit;
    for (let k = 0; k < 12; k += 1) {
      const x = 21 + k * 42.6, y = UPPER_BAND + (k % 2 ? 3 : -3), r = k % 3 ? 4 : 6.5;
      c.beginPath();
      for (let p = 0; p < 8; p += 1) { const a = (p / 8) * TAU - Math.PI / 2, d = p % 2 ? r * 0.38 : r; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
      c.fill();
    }
    // Two little ferries, stern lanterns lit, sail the shoulder band at the bell's flanks.
    for (const x of [128, 384]) {
      c.fillStyle = glow ? "#FFC170" : ink;
      c.beginPath(); c.moveTo(x - 15, UPPER_BAND - 2); c.lineTo(x + 15, UPPER_BAND - 2); c.lineTo(x + 10, UPPER_BAND + 5); c.lineTo(x - 10, UPPER_BAND + 5); c.fill();
      c.fillRect(x - 1, UPPER_BAND - 11, 2, 9);
      c.fillStyle = glow ? "#FFF2CC" : lit; c.beginPath(); c.arc(x + 12, UPPER_BAND - 6, 2.4, 0, TAU); c.fill();
    }
    // An old crack, mended long ago, still lets the light through.
    c.strokeStyle = glow ? "#FFC878" : "#2A170C"; c.lineWidth = glow ? 2.4 : 3.2; c.lineJoin = "round";
    c.beginPath(); c.moveTo(318, 256); c.lineTo(322, 236); c.lineTo(316, 221); c.lineTo(326, 203); c.lineTo(321, 186); c.lineTo(330, 168); c.stroke();
  });
}

/** Mantle cloth: copper-trimmed at the top edge, night-teal weave, torn ragged at the free bottom edge (alpha). */
const clothArt = () => paint(256, 128, (c) => {
  const g = c.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, "#2C5F7C"); g.addColorStop(0.45, "#1E4462"); g.addColorStop(1, "#182E4E");
  c.fillStyle = g; c.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 26; i += 1) { c.fillStyle = `rgba(${i % 2 ? "120,200,210" : "10,20,40"},0.09)`; c.fillRect(rnd(i + 20) * 256, 14, 3 + rnd(i) * 10, 120); }
  c.strokeStyle = "rgba(240,190,120,0.42)"; c.lineWidth = 1.6;
  for (let x = -16; x < 272; x += 32) { c.beginPath(); c.moveTo(x, 34); c.quadraticCurveTo(x + 8, 24, x + 16, 34); c.quadraticCurveTo(x + 24, 44, x + 32, 34); c.stroke(); }
  const trim = c.createLinearGradient(0, 0, 0, 18);
  trim.addColorStop(0, "#F7C890"); trim.addColorStop(0.4, "#D9874A"); trim.addColorStop(1, "#8A4A26");
  c.fillStyle = trim; c.fillRect(0, 0, 256, 16);
  c.fillStyle = "#FFE2B0"; for (let x = 6; x < 256; x += 16) { c.beginPath(); c.arc(x, 8, 1.8, 0, TAU); c.fill(); }
  // Tear the free edge into tatters and wear a few holes through the weave.
  c.globalCompositeOperation = "destination-out";
  c.beginPath(); c.moveTo(0, 128);
  for (let x = 0; x <= 256; x += 8) c.lineTo(x, 96 + Math.sin(x * 0.11) * 8 + rnd(x) * 26 - (x % 48 === 16 ? 22 : 0));
  c.lineTo(256, 128); c.fill();
  for (let i = 0; i < 7; i += 1) { c.beginPath(); c.ellipse(20 + rnd(i + 3) * 216, 58 + rnd(i + 9) * 30, 2 + rnd(i) * 5, 3 + rnd(i + 1) * 7, 0, 0, TAU); c.fill(); }
});

/** Ribbon: copper and cream, forked where the wind tore it. */
const ribbonArt = () => paint(32, 256, (c) => {
  const g = c.createLinearGradient(0, 0, 32, 0);
  g.addColorStop(0, "#9A4E2A"); g.addColorStop(0.3, "#E7A266"); g.addColorStop(0.5, "#FFD9A6"); g.addColorStop(0.7, "#E7A266"); g.addColorStop(1, "#9A4E2A");
  c.fillStyle = g; c.fillRect(0, 0, 32, 256);
  c.fillStyle = "rgba(255,240,210,0.55)"; for (let y = 10; y < 220; y += 22) c.fillRect(14, y, 4, 8);
  c.globalCompositeOperation = "destination-out";
  c.beginPath(); c.moveTo(0, 256); c.lineTo(0, 236); c.lineTo(16, 214); c.lineTo(32, 236); c.lineTo(32, 256); c.fill();
});

/** Sound ring: a bright leading wavefront and two fading echoes, each slightly warbled. */
const ringArt = () => paint(256, 256, (c) => {
  c.translate(128, 128); c.strokeStyle = "#fff"; c.shadowColor = "#fff"; c.lineCap = "round";
  for (const [r, w, a, blur] of [[114, 6, 1, 12], [96, 3, 0.55, 8], [80, 1.6, 0.3, 5]]) {
    c.globalAlpha = a; c.lineWidth = w; c.shadowBlur = blur; c.beginPath();
    for (let k = 0; k <= 96; k += 1) { const t = (k / 96) * TAU, rr = r + Math.sin(t * 9 + r) * 1.6; c.lineTo(Math.cos(t) * rr, Math.sin(t) * rr); }
    c.stroke();
  }
});

const softArt = () => paint(64, 64, (c) => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,0.45)"); g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
});

const beamArt = () => paint(64, 128, (c) => {
  const g = c.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, "rgba(255,255,255,0.9)"); g.addColorStop(0.5, "rgba(255,255,255,0.35)"); g.addColorStop(1, "rgba(255,255,255,0.05)");
  c.fillStyle = g; c.fillRect(0, 0, 64, 128);
  c.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 8; i += 1) { c.fillStyle = `rgba(0,0,0,${0.25 + rnd(i) * 0.4})`; c.fillRect(rnd(i + 5) * 64, 0, 2 + rnd(i + 2) * 5, 128); }
});

const ticketArt = () => paint(64, 96, (c) => {
  c.fillStyle = "#F6E7C4"; c.fillRect(0, 0, 64, 96);
  c.strokeStyle = "#B4743E"; c.lineWidth = 3; c.setLineDash([5, 4]); c.strokeRect(6, 14, 52, 74); c.setLineDash([]);
  c.fillStyle = "#3B2A4A"; c.beginPath(); c.arc(32, 8, 4, 0, TAU); c.fill();
  c.fillStyle = "#B4743E"; c.beginPath(); c.moveTo(16, 56); c.lineTo(48, 56); c.lineTo(42, 66); c.lineTo(22, 66); c.fill(); c.fillRect(31, 36, 2, 20);
  c.beginPath(); c.moveTo(33, 38); c.lineTo(46, 52); c.lineTo(33, 52); c.fill();
  c.strokeStyle = "#5C8FB0"; c.lineWidth = 2; c.beginPath(); c.moveTo(12, 74); c.quadraticCurveTo(22, 68, 32, 74); c.quadraticCurveTo(42, 80, 52, 74); c.stroke();
});

// ───────────────────────── Living cloth: sheets whose vertices ripple around a rest shape ─────────────────────────
interface Sheet { geo: THREE.BufferGeometry; rest: Float32Array; uv: Float32Array }
function sheet(cols: number, rows: number, place: (u: number, v: number) => Vec3Tuple): Sheet {
  const geo = new THREE.PlaneGeometry(1, 1, cols, rows), p = geo.attributes.position, t = geo.attributes.uv;
  for (let i = 0; i < p.count; i += 1) { const [x, y, z] = place(t.getX(i), t.getY(i)); p.setXYZ(i, x, y, z); }
  geo.computeVertexNormals();
  return { geo, rest: Float32Array.from(p.array as Float32Array), uv: Float32Array.from(t.array as Float32Array) };
}
const latheSheet = (geo: THREE.BufferGeometry): Sheet => ({ geo, rest: Float32Array.from(geo.attributes.position.array as Float32Array), uv: Float32Array.from(geo.attributes.uv.array as Float32Array) });
const off = new THREE.Vector3();
function ripple(s: Sheet, move: (u: number, v: number, x: number, y: number, z: number, out: THREE.Vector3) => void) {
  const p = s.geo.attributes.position as THREE.BufferAttribute, a = p.array as Float32Array;
  for (let i = 0; i < p.count; i += 1) {
    const j = i * 3, x = s.rest[j], y = s.rest[j + 1], z = s.rest[j + 2];
    off.set(0, 0, 0); move(s.uv[i * 2], s.uv[i * 2 + 1], x, y, z, off);
    a[j] = x + off.x; a[j + 1] = y + off.y; a[j + 2] = z + off.z;
  }
  p.needsUpdate = true;
  s.geo.computeVertexNormals();
}

type RingKind = "wave" | "bloom" | "halo" | "pool";
interface Ring { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; kind: RingKind; age: number; life: number; delay: number; size: number; from: THREE.Vector3 }

export function createKeeper(sparks: Sparks): FoeRig {
  const group = new THREE.Group(), hover = pivot(group, [0, 1.4, 0]), body = pivot(hover);
  const hue = new THREE.Color("#FFC56E"), ember = new THREE.Color("#FFE3A6"), verdigris = new THREE.Color("#8FE3CF");
  const at = new THREE.Vector3(), to = new THREE.Vector3(), up = new THREE.Vector3(), seen = new THREE.Vector3();

  const bronzeMap = bellArt(false), bronzeGlow = bellArt(true);
  const bronze = toon("#E8D6C2", { map: bronzeMap, emissive: "#FFB45A", emissiveMap: bronzeGlow, emissiveIntensity: 0.55 });
  const copper = toon("#E0965A", { emissive: "#7A3A12", emissiveIntensity: 0.4 }), dark = toon("#6A4024", { emissive: "#2A1206", emissiveIntensity: 0.3 });
  const hollow = toon("#3A1E10", { side: THREE.BackSide, emissive: "#FF9A3C", emissiveIntensity: 0.55 });
  const shadow = new THREE.MeshBasicMaterial({ color: "#120A1C" }), eyeLight = new THREE.MeshBasicMaterial({ color: "#FFE7A8" });
  const cloth = toon("#FFFFFF", { map: clothArt(), side: THREE.DoubleSide, alphaTest: 0.5, emissive: "#1B4A66", emissiveIntensity: 0.35 });
  const ribbon = toon("#FFFFFF", { map: ribbonArt(), side: THREE.DoubleSide, alphaTest: 0.5, emissive: "#8A3E16", emissiveIntensity: 0.35 });

  // The bell: weathered outer bronze, a glowing hollow, a heavy lip and a crown loop for the old ferry rope.
  const bellGeo = lathe(BELL_PROFILE, 44).rotateY(Math.PI); // the texture's seam goes to the back
  mesh(body, bellGeo, bronze);
  mesh(body, lathe(BELL_PROFILE.map(([r, y]): [number, number] => [r * 0.9, y * 0.92 - 0.035]), 36), hollow, [0, 0, 0], false);
  mesh(body, new THREE.TorusGeometry(0.615, 0.036, 10, 48).rotateX(Math.PI / 2), bronze, [0, -0.425, 0]);
  const crown = pivot(body, [0, 0.62, 0]);
  mesh(crown, new THREE.TorusGeometry(0.1, 0.03, 10, 28), dark, [0, 0.1, 0]);
  mesh(crown, new THREE.CylinderGeometry(0.1, 0.15, 0.06, 20), copper, [0, 0.015, 0]);
  ball(crown, copper, [0, 0.21, 0], 0.035);

  // The face: a shadowed hollow ringed in bronze, two lantern eyes, and the closed happy arcs it wears when calmed.
  const face = pivot(body, [0, 0.09, 0.33]);
  face.rotation.x = -0.07;
  ball(face, shadow, [0, 0, 0], [0.2, 0.165, 0.075], false);
  mesh(face, new THREE.TorusGeometry(1, 0.11, 8, 40), bronze, [0, 0, 0.035]).scale.set(0.205, 0.17, 0.2);
  const eyes = [-1, 1].map((sx) => {
    const socket = pivot(face, [sx * 0.078, 0.012, 0.072]);
    const oval = ball(socket, eyeLight, [0, 0, 0], [0.04, 0.058, 0.012], false);
    const arc = mesh(socket, new THREE.TorusGeometry(0.036, 0.009, 6, 16, Math.PI), eyeLight, [0, -0.012, 0.004], false);
    const halo = glowSprite(socket, "#FFC56E", 0.24, [0, 0, 0.02], 0.55);
    return { sx, socket, oval, arc, halo };
  });

  // The clapper hangs inside on a short iron rod; it is a pendulum, so every rock and flinch can ring the bell.
  const clapper = pivot(body, [0, 0.46, 0]);
  mesh(clapper, limb([[0, 0, 0], [0, -0.45, 0], [0, -0.92, 0]], (u) => 0.022 + u * 0.01, 10, 8), dark, [0, 0, 0], false);
  ball(clapper, copper, [0, -1.02, 0], [0.085, 0.1, 0.085]);
  const clapperGlow = glowSprite(clapper, "#FFD48A", 0.4, [0, -1.02, 0], 0);

  // A copper-trimmed mantle sits on the shoulders, open at the front so the face looks out from under its brow.
  // Lathe UVs climb hem-to-neck, so the copper trim lands at the neck and the tatters at the hem.
  const mantle = latheSheet(lathe([[0.53, 0.17], [0.47, 0.29], [0.41, 0.4], [0.31, 0.52], [0.18, 0.6], [0.09, 0.64]], 40, 0.62, TAU - 1.24));
  mesh(body, mantle.geo, cloth, [0, 0.015, 0]);

  // Torn wing-cloths spread from the shoulders like a ferryman's sleeves caught in the wind.
  const wingSheet = () => sheet(14, 6, (u, v) => [u * 1.02, 0.1 + 0.2 * Math.sin(u * Math.PI * 0.85) - (1 - v) * (0.38 + 0.52 * u), -0.3 * u * u - 0.08 * (1 - v) * u]);
  const wings = [-1, 1].map((sx) => {
    const root = pivot(body, [sx * 0.33, 0.38, -0.06]), s = wingSheet();
    root.scale.x = sx;
    mesh(root, s.geo, cloth, [0, 0, 0], false);
    mesh(root, limb([[0, 0.1, 0], [0.34, 0.27, -0.04], [0.7, 0.29, -0.15], [1.02, 0.17, -0.31]], (u) => 0.022 * (1 - u) + 0.008, 16, 6), copper, [0, 0, 0], false);
    return { sx, root, s, tip: pivot(root, [0.95, -0.4, -0.3]) };
  });

  // Ribbons stream from the crown; one still carries Nell's ferry ticket.
  const ribbons = [0, 1, 2, 3].map((k) => {
    const len = 0.85 + (k % 2) * 0.35, root = pivot(crown, [(k - 1.5) * 0.06, 0.06, -0.04]);
    root.rotation.y = (k - 1.5) * 0.42;
    const s = sheet(1, 18, (u, v) => { const d = 1 - v; return [(u - 0.5) * 0.075, -d * len * 0.5, -d * len * 0.85]; });
    mesh(root, s.geo, ribbon, [0, 0, 0], false);
    return { k, len, s };
  });
  const charm = pivot(body, [0.27, 0.5, 0.2]);
  mesh(charm, limb([[0, 0, 0], [0.01, -0.1, 0.01], [0, -0.18, 0]], () => 0.005, 6, 4), dark, [0, 0, 0], false);
  mesh(charm, new THREE.PlaneGeometry(0.1, 0.15), toon("#FFFFFF", { map: ticketArt(), side: THREE.DoubleSide, emissive: "#6A4A2A", emissiveIntensity: 0.3 }), [0, -0.25, 0], false);

  // Warm light: a heart-glow in the mouth, a lantern beam to the water and a pool of gold beneath.
  const heart = glowSprite(body, "#FFB45A", 1.1, [0, -0.2, 0], 0.5), aura = glowSprite(hover, "#FFC56E", 2.6, [0, 0, -0.1], 0.14);
  const beam = mesh(hover, new THREE.ConeGeometry(0.75, 1.25, 28, 1, true), glowMat("#FFC77A", 0.13, beamArt()), [0, -0.98, 0], false) as THREE.Mesh<THREE.ConeGeometry, THREE.MeshBasicMaterial>;
  beam.renderOrder = 3;
  const soft = softArt();
  const pool = mesh(group, new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2), glowMat("#FFB45A", 0.3, soft), [0, WATER_Y + 0.03, 0], false) as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  pool.renderOrder = 3;
  const light = new THREE.PointLight("#FFB866", 3.5, 7, 1.8);
  light.position.set(0, -0.25, 0.1);
  body.add(light);

  // Sound rings live inside the rig (so they leave with it) but travel through world space toward the Wayfarer.
  const ringTex = ringArt(), ringGeo = new THREE.PlaneGeometry(1, 1), rings: Ring[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(() => {
    const m = mesh(group, ringGeo, glowMat("#FFD38A", 0, ringTex), [0, 0, 0], false) as Ring["mesh"];
    m.visible = false; m.renderOrder = 7;
    return { mesh: m, kind: "wave", age: 1, life: 1, delay: 0, size: 1, from: new THREE.Vector3() };
  });
  const ring = (kind: RingKind, from: THREE.Vector3, life: number, size: number, delay = 0) => {
    const r = rings.find((x) => !x.mesh.visible && x.delay <= 0 && x.age >= x.life) ?? rings.reduce((a, b) => (a.age / a.life > b.age / b.life ? a : b));
    r.kind = kind; r.from.copy(from); r.life = life; r.size = size; r.delay = delay; r.age = 0; r.mesh.visible = false;
    r.mesh.material.color.set(kind === "halo" ? "#FFE6B0" : kind === "pool" ? "#FFB45A" : "#FFD38A");
  };

  const aim = pivot(hover, [0, 0.05, 0.1]), muzzle = pivot(body, [0, -0.5, 0]);
  const look = new THREE.Vector3();
  let armed = false, farewell = false, shed = 0, tollIn = 1.2, since = 9;
  let pend = 0, pendV = 0, lastBell = 0;

  const toll = (big: boolean) => {
    muzzle.getWorldPosition(at);
    ring("halo", at, big ? 1.9 : 1.5, big ? 1.6 : 1.1);
    hover.getWorldPosition(to); to.y = WATER_Y + 0.03;
    ring("pool", to, 1.4, big ? 2.6 : 1.8, 0.1);
    pendV += big ? 5 : 3;
  };

  return {
    group, aim, muzzle, hue, turn: 0.6, lunge: 0.3, yields: false, toll: 1.3, shot: { count: 1, arc: 0, ground: false, size: 0.36 },
    cue(kind) {
      if (kind === "attack") armed = true;
      else if (kind === "defeat") farewell = true;
      else if (kind === "reset") { armed = farewell = false; rings.forEach((r) => { r.mesh.visible = false; r.age = r.life; r.delay = 0; }); }
      if (kind === "gloat") tollIn = 0.9;
    },
    update({ dt, time: t, motion, attack, release, flinch, defeat, gloat, look: target }) {
      const live = 1 - defeat, calmed = smooth(defeat * 1.8), swing = clamp01(release * 2.2);
      look.copy(target);
      // Float on a slow swell, sink a little in defeat, rise and rock gently while standing watch over a fallen Wayfarer.
      hover.position.set(Math.sin(t * 0.53) * 0.04 * motion, 1.4 + Math.sin(t * 1.1) * 0.07 * motion * live - calmed * 0.22 + gloat * 0.08, -attack * (1 - swing) * 0.12 + swing * 0.16);
      hover.rotation.z = Math.sin(t * 0.7) * 0.05 * motion * live;
      // Glance toward the Wayfarer, rock back for the wind-up, swing the mouth through on the strike, bow when calmed.
      hover.worldToLocal(seen.copy(look));
      const glance = THREE.MathUtils.clamp(Math.atan2(seen.x, seen.z), -0.6, 0.6) * 0.45 * live;
      const bell = attack * (1 - swing) * 0.32 - swing * 0.78 * live + calmed * 0.42 + Math.sin(t * 1.3) * 0.12 * gloat * motion + Math.sin(t * 0.9) * 0.03 * motion;
      body.rotation.set(bell, glance + Math.sin(t * 0.41) * 0.08 * motion, Math.sin(t * 31) * flinch * 0.16 + Math.sin(t * 0.8 + 1) * 0.035 * motion);
      body.scale.setScalar(1 + attack * (1 - swing) * 0.04 - flinch * 0.04 + swing * 0.03);

      // The clapper keeps hanging while the bell rocks around it; when they meet, the bell rings.
      const bellV = (bell - lastBell) / Math.max(1e-3, dt); lastBell = bell;
      pendV += (-(pend * 26) - pendV * 2.4) * dt + Math.sin(t * 1.7) * 0.4 * dt * motion + (Math.random() - 0.5) * flinch * 30 * dt;
      pend += pendV * dt;
      let rel = pend - bell;
      if (Math.abs(rel) > 0.5) {
        const hit = Math.abs(pendV - bellV);
        rel = Math.sign(rel) * 0.5; pend = bell + rel; pendV = bellV - (pendV - bellV) * 0.35;
        if (hit > 1.4) { clapperGlow.material.opacity = Math.min(1, hit * 0.18); muzzle.getWorldPosition(at); sparks.burst(at, motion > 0.6 ? 6 : 2, 1.2, ember, { size: 0.1, life: 0.5 }); }
      }
      clapper.rotation.x = rel;
      clapperGlow.material.opacity *= Math.exp(-dt * 6);

      // The strike: the bell blooms where it stands, then rings roll out across the water to the Wayfarer.
      if (armed && release > 0.02) {
        armed = false;
        muzzle.getWorldPosition(at);
        const waves = motion > 0.6 ? 5 : 3;
        ring("bloom", at, 0.5, 1.5);
        for (let k = 0; k < waves; k += 1) ring("wave", at, 0.38 + k * 0.03, 1 - k * 0.12, k * 0.065);
        hover.getWorldPosition(to); to.y = WATER_Y + 0.03;
        ring("pool", to, 1.1, 2.4);
        sparks.burst(at, motion > 0.6 ? 18 : 6, 2.4, hue, { alt: ember, size: 0.16, life: 0.7 });
        pendV -= 9; since = 0;
      }
      since += dt;
      if (farewell && defeat > 0.25) { farewell = false; toll(true); }
      if (gloat > 0.6) { tollIn -= dt * (0.4 + 0.6 * motion); if (tollIn < 0) { tollIn = 2.8; toll(false); } }

      for (const r of rings) {
        if (r.delay > 0) { r.delay -= dt; if (r.delay > 0) continue; }
        if (r.age >= r.life) { r.mesh.visible = false; continue; }
        r.age += dt;
        const u = clamp01(r.age / r.life), m = r.mesh;
        m.visible = u < 1;
        if (r.kind === "wave") {
          to.copy(look);
          at.copy(r.from).lerp(to, u ** 0.9);
          group.worldToLocal(at); m.position.copy(at);
          m.lookAt(to);
          m.scale.setScalar(r.size * (0.35 + u * 0.95));
          m.material.opacity = (1 - u) ** 1.1 * Math.min(1, r.age * 25) * 0.95;
        } else if (r.kind === "bloom") {
          at.copy(r.from); group.worldToLocal(at); m.position.copy(at);
          m.lookAt(look);
          m.scale.setScalar(r.size * (0.3 + easeOut(u) * 1.4));
          m.material.opacity = (1 - u) ** 1.6;
        } else {
          const rise = r.kind === "halo" ? u * 0.9 : 0;
          at.copy(r.from); at.y += rise; up.copy(at); up.y += 1;
          group.worldToLocal(at); m.position.copy(at);
          m.lookAt(up);
          m.scale.setScalar(r.size * (0.4 + easeOut(u) * (r.kind === "halo" ? 1.2 : 1)));
          m.material.opacity = (1 - u) ** 1.5 * (r.kind === "halo" ? 0.75 : 0.5) * Math.min(1, r.age * 12);
        }
      }

      // Eyes: watchful ovals, narrowed for the strike, squeezed when hit, soft while keeping watch, closed happy arcs when calmed.
      const lid = blinkOf(t) * (1 - Math.min(0.85, flinch)) * (1 - attack * 0.42) * (1 - gloat * 0.35);
      for (const e of eyes) {
        e.oval.scale.set(0.04 * (1 + attack * 0.12), 0.058 * Math.max(0.1, lid) * (1 - calmed), 0.012);
        e.oval.visible = calmed < 0.98;
        e.socket.rotation.z = e.sx * (-attack * 0.38 + gloat * 0.22);
        e.socket.position.y = 0.012 - gloat * 0.01 + calmed * 0.01;
        e.arc.scale.setScalar(Math.max(0.001, calmed));
        e.arc.visible = calmed > 0.02;
        e.halo.material.opacity = (0.5 + attack * 0.4 + Math.sin(t * 2.3) * 0.06 * motion) * (0.7 + 0.3 * lid) * (1 - calmed * 0.3);
        e.halo.scale.setScalar(0.24 + attack * 0.12);
      }

      // Cloth: wind from behind, flaring wide on the wind-up, thrown forward on the strike, folding in protectively over a fallen Wayfarer, lifting free when calmed.
      const gust = 0.5 + 0.5 * Math.sin(t * 0.6), lift = calmed;
      for (const w of wings) {
        w.root.rotation.set(-attack * 0.2 + swing * 0.35, -0.12 - gloat * 0.55 + swing * 0.3, 0.12 + attack * (1 - swing) * 0.5 - swing * 0.25 - calmed * 0.35 + Math.sin(t * 1.2 + w.sx) * 0.07 * motion);
        ripple(w.s, (u, v, _x, _y, _z, o) => {
          const hang = 1 - v, reach = u * (0.35 + hang);
          o.z = (Math.sin(t * 2.3 - u * 4 + v * 1.4 + w.sx) * 0.07 * motion - gust * 0.06 - swing * 0.18 + flinch * Math.sin(t * 25 + u * 6) * 0.05) * reach;
          o.y = (Math.sin(t * 1.7 - u * 3 + w.sx) * 0.035 * motion + lift * 0.25 * hang) * u;
        });
      }
      ripple(mantle, (_u, v, x, _y, z, o) => {
        const hem = 1 - v, a = Math.atan2(x, z), push = (Math.sin(a * 5 + t * 2.6) * 0.022 * motion + attack * 0.03 + flinch * 0.03) * hem;
        o.set(Math.sin(a) * push, lift * 0.06 * hem, Math.cos(a) * push - gust * 0.03 * hem);
      });
      for (const r of ribbons) {
        ripple(r.s, (_u, v, _x, _y, _z, o) => {
          const d = 1 - v;
          o.x = Math.sin(t * 3 - d * 6 + r.k * 1.7) * 0.09 * d * (0.4 + 0.6 * motion);
          o.y = (Math.sin(t * 2.4 - d * 5 + r.k) * 0.06 * motion + gust * 0.08 + lift * 0.9) * d;
          o.z = (swing * 0.4 - attack * 0.1 + lift * 0.5) * d * r.len * 0.6;
        });
      }
      charm.rotation.set(-pend * 0.6 + Math.sin(t * 1.9) * 0.12 * motion, 0, Math.sin(t * 1.3) * 0.15 * motion - flinch * 0.4);

      // Light: a candle-steady heart that flares on the strike and swells golden as the spirit lets go.
      const flicker = 0.88 + 0.12 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1) * motion, strike = Math.exp(-since * 4);
      light.intensity = (3.2 * flicker + attack * 4 + strike * 9 + calmed * 4 - gloat * 0.6);
      heart.material.opacity = (0.45 * flicker + attack * 0.3 + strike * 0.4 + calmed * 0.4);
      heart.scale.setScalar(1.1 + attack * 0.4 + calmed * 0.6);
      aura.material.opacity = (0.14 + attack * 0.12 + strike * 0.15 + calmed * 0.15) * (0.9 + 0.1 * flicker);
      bronze.emissiveIntensity = 0.55 + attack * 0.7 + strike * 1.2 + calmed * 1.5 + Math.sin(t * 1.6) * 0.1 * motion;
      hollow.emissiveIntensity = 0.55 + attack * 0.4 + strike * 0.8 + calmed;
      beam.material.opacity = (0.13 * flicker + strike * 0.12 + calmed * 0.1) * (1 - Math.abs(bell) * 0.8);
      pool.material.opacity = (0.28 * flicker + strike * 0.2 + calmed * 0.25) * (1 - smooth(defeat * 1.6 - 0.6));
      pool.position.set(hover.position.x, WATER_Y + 0.03 - group.position.y / Math.max(0.001, group.scale.y), hover.position.z);

      // Motes: embers drift from the mouth; verdigris dust shakes loose when struck; gold rises from everything as it lets go.
      shed += dt * (2.5 + attack * 10 + calmed * 24 + flinch * 14) * motion;
      while (shed > 1) {
        shed -= 1;
        const from = calmed > 0.3 && Math.random() > 0.4 ? wings[Math.random() > 0.5 ? 1 : 0].tip : muzzle;
        from.getWorldPosition(at);
        const color = flinch > 0.3 && Math.random() > 0.5 ? verdigris : Math.random() > 0.4 ? hue : ember;
        sparks.emit(at.x + (Math.random() - 0.5) * 0.6, at.y + (Math.random() - 0.5) * 0.3, at.z + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.2, calmed > 0.2 ? 0.4 + Math.random() * 0.6 : -0.1 + Math.random() * 0.3, (Math.random() - 0.5) * 0.2, 1 + Math.random() * 0.9, 0.07 + Math.random() * 0.07, color, calmed > 0.2 ? -0.25 : 0.05, 0.6);
      }
    },
  };
}
