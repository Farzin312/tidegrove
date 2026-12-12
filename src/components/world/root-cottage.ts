/**
 * The Root Cottage — a round fairy-tale house folded between the Great Tree's roots: river-stone footing, lime plaster, an arched oak door in a
 * stone surround under a lifted brow of the roof, lattice windows with flower boxes, and a bell-flared spire of hand-cut clay shingles.
 * Measured for a Wayfarer 1.15 tall: the door is 1.50 clear and 0.85 wide, the walls stand 2.1. `root-cottage` is the whole house;
 * `root-cottage-door` is the leaf on its hinge (rotation.y 0 = closed, about -1.9 = thrown open), with a lit hallway behind it.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BALL, COTTAGE, TUFT, ball, canvasTexture, glowSprite, latticeTexture, limb, mesh, pivot, rnd, scatter, soften, terrainY, toon, type Vec3Tuple } from "./sanctuary-kit";

const TAU = Math.PI * 2, { clamp, lerp, smoothstep } = THREE.MathUtils;
const FLOOR = terrainY(COTTAGE.x, COTTAGE.z + 1.6) + 0.02;

export interface RootCottage { root: THREE.Group; update(f: { time: number; warmth: number; wind: number; flicker: number; lanterns: boolean }): void }
interface CottageKit { stone: THREE.Material; timber: THREE.Material; darkWood: THREE.Material; leafy: THREE.Material; brass: THREE.Material; glass: THREE.Material }

// ── Roof: one function of slope and bearing shapes the deck, the shingles, the eave and whatever grows along it ──
const PROFILE = new THREE.SplineCurve(([[1.96, 0], [1.74, 0.13], [1.4, 0.46], [1.06, 0.95], [0.76, 1.52], [0.5, 2.1], [0.28, 2.62], [0.12, 2.97], [0.05, 3.1]] as Array<[number, number]>).map(([r, y]) => new THREE.Vector2(r, y)));
const EAVE = 1.93, spot = new THREE.Vector2(), bend = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** The brow: the eave lifts over the door so the arch and its light are never hidden under the roof. */
const brow = (a: number) => Math.exp(-((bend(a) / 0.46) ** 2));
function roofAt(t: number, a: number, lift = 0): THREE.Vector3 {
  PROFILE.getPoint(clamp(t, 0, 1), spot);
  const low = (1 - t) ** 3, up = spot.y / 3.1, r = spot.x * (1 - 0.07 * brow(a) * low) + lift;
  return new THREE.Vector3(Math.sin(a) * r + 0.16 * up ** 2.4 + 0.05 * Math.sin(up * 5) * up, EAVE + spot.y + lift * 0.6 + low * (0.36 * brow(a) + 0.028 * Math.sin(a * 7 + 1)), Math.cos(a) * r - 0.1 * up ** 2);
}
/** A point along the eave's edge in world space, for the vine that remembers lessons. */
export function eaveAt(a: number): Vec3Tuple {
  const p = roofAt(0, a, 0.03);
  return [COTTAGE.x + p.x, FLOOR + p.y + 0.02, COTTAGE.z + p.z];
}

type Tone = (c: THREE.Color, x: number, y: number, z: number) => void;
function paint<G extends THREE.BufferGeometry>(geo: G, tone: Tone): G {
  const p = geo.attributes.position, out = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i += 1) { tone(c, p.getX(i), p.getY(i), p.getZ(i)); c.toArray(out, i * 3); }
  geo.setAttribute("color", new THREE.BufferAttribute(out, 3));
  return geo;
}
function surface(cols: number, rows: number, at: (u: number, v: number) => THREE.Vector3): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], w = cols + 1;
  for (let i = 0; i <= rows; i += 1) for (let j = 0; j <= cols; j += 1) {
    const p = at(j / cols, i / rows); pos.push(p.x, p.y, p.z); uv.push(j / cols, i / rows);
    if (i < rows && j < cols) { const q = i * w + j; idx.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3)); geo.setIndex(idx);
  return soften(geo);
}

/** A hand-cut clay tongue hanging from its nail: dark where the course above covers it, a burnt line round its rounded foot. */
function shingleGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1, 1, 6, 7).translate(0, -0.5, 0), p = geo.attributes.position, edge: number[] = [];
  for (let i = 0; i < p.count; i += 1) {
    const s = p.getX(i) * 2, t = -p.getY(i), foot = Math.sqrt(1 - s * s * 0.92), y = t * (0.52 + 0.48 * foot);
    edge.push(Math.max(Math.abs(s) ** 5, smoothstep(t, 0.8, 1)));
    p.setXYZ(i, s * 0.52, -y, 0.07 * (1 - s * s) + 0.1 * y - 0.06 * edge[i]);
  }
  geo.computeVertexNormals();
  let i = 0;
  return paint(geo, (c, _x, y) => { c.setScalar(lerp(0.5, 1.12, smoothstep(-y, 0.35, 0.85))).lerp(new THREE.Color(0.42, 0.3, 0.3), edge[i] * 0.75); i += 1; });
}

/** An arched opening `w` wide and `h` tall, its foot at y 0, optionally clipped to one plank between x0 and x1. */
function archShape(w: number, h: number, x0 = -w / 2, x1 = w / 2): THREE.Shape {
  const r = w / 2, shape = new THREE.Shape().moveTo(x0, 0);
  for (let i = 0; i <= 14; i += 1) { const x = lerp(x0, x1, i / 14); shape.lineTo(x, h - r + Math.sqrt(Math.max(0, r * r - x * x))); }
  return shape.lineTo(x1, 0).closePath() as THREE.Shape;
}

/** What you glimpse past the open door: firelight on a plastered hall, a shelf, a stair winding up into the trunk. */
const hallTexture = () => canvasTexture("fx:cottage-hall", 256, 448, (c) => {
  c.shadowBlur = 0; c.scale(2, 2);
  const g = c.createRadialGradient(44, 150, 8, 60, 130, 150);
  g.addColorStop(0, "#F7BE6C"); g.addColorStop(0.35, "#C97F3C"); g.addColorStop(1, "#4A2817");
  c.fillStyle = g; c.fillRect(0, 0, 128, 224);
  c.fillStyle = "#5B321C"; c.fillRect(0, 196, 128, 28); c.fillStyle = "#7A4725"; for (let i = 0; i < 5; i += 1) c.fillRect(0, 198 + i * 6, 128, 2);
  c.fillStyle = "#3C2114"; for (let i = 0; i < 6; i += 1) c.fillRect(74 + i * 9, 180 - i * 17, 54, 5);
  c.fillRect(12, 82, 46, 4); for (let i = 0; i < 7; i += 1) { c.fillStyle = ["#7E3B2B", "#3F5F55", "#A8803C"][i % 3]; c.fillRect(15 + i * 6, 64 + (i % 3) * 3, 5, 18 - (i % 3) * 3); }
  c.fillStyle = "#2A150D"; c.beginPath(); c.arc(34, 176, 20, Math.PI, 0); c.lineTo(54, 196); c.lineTo(14, 196); c.fill();
  c.fillStyle = "#FFB347"; c.beginPath(); c.ellipse(34, 186, 10, 13, 0, 0, TAU); c.fill(); c.fillStyle = "#FFE6A0"; c.beginPath(); c.ellipse(34, 190, 5, 7, 0, 0, TAU); c.fill();
});

export function createRootCottage(parent: THREE.Object3D, kit: CottageKit): RootCottage {
  const root = pivot(parent, [COTTAGE.x, FLOOR, COTTAGE.z]), { stone, timber, darkWood, leafy, brass, glass } = kit;
  root.name = "root-cottage";
  const white = toon("#FFFFFF"), tinted = toon("#FFFFFF", { vertexColors: true }), brick = new RoundedBoxGeometry(1, 1, 1, 3, 0.24), around = (a: number, r: number, y: number): Vec3Tuple => [Math.sin(a) * r, y, Math.cos(a) * r];
  const pane = new THREE.MeshBasicMaterial({ color: "#FFFFFF", map: latticeTexture(), fog: false }), hall = new THREE.MeshBasicMaterial({ color: "#FFFFFF", map: hallTexture(), fog: false });
  const ROCKS = ["#B9AD9B", "#A39A8D", "#C9BDA6", "#8F8A84", "#AFA28A"];

  // ── Walls: bellied lime plaster, cool under the eave, earth-stained at the foot, and set back flat behind the doorway ──
  const wallR = (y: number) => 1.36 + 0.05 * Math.sin((Math.PI * clamp(y, 0, 2.1)) / 2.1) - 0.04 * (y / 2.1);
  const plaster = paint(surface(72, 18, (u, v) => { const a = u * TAU, y = -0.15 + v * 2.5, r = wallR(y) + 0.012 * Math.sin(a * 5 + y * 3) + 0.008 * Math.sin(a * 13 - y * 7), z = Math.cos(a) * r; return new THREE.Vector3(Math.sin(a) * r, y, Math.abs(bend(a)) < 0.4 && y < 1.62 ? Math.min(z, 1.31) : z); }), (c, x, y, z) => {
    const a = Math.atan2(x, z), blot = 0.5 + 0.5 * Math.sin(a * 4 + Math.sin(y * 3) * 1.4) * Math.sin(y * 4.2 + a * 2);
    c.set("#DED0B4").lerp(new THREE.Color("#CDBB9A"), blot * 0.5).lerp(new THREE.Color("#8E7A66"), smoothstep(y, 1.62 + 0.36 * brow(a), 2.05 + 0.36 * brow(a)) * 0.75).lerp(new THREE.Color("#8C8258"), (1 - smoothstep(y, 0.25, 0.85)) * 0.55);
  });
  mesh(root, plaster, tinted);
  const FOOTING = 58;
  scatter(root, brick, white, FOOTING, (i, o, c) => { // irregular courses climb higher at the flanks and stop short of the door
    const row = i < 24 ? 0 : i < 44 ? 1 : 2, n = [24, 20, 14][row], k = i - [0, 24, 44][row], a = 0.44 + ((k + (row % 2) * 0.5 + rnd(i) * 0.3) / n) * (TAU - 0.88), s = 1 - row * 0.14;
    o.position.set(...around(a, 1.42 - row * 0.015, 0.05 + row * 0.2 + rnd(i + 2) * 0.06)); o.rotation.set((rnd(i + 3) - 0.5) * 0.3, a, (rnd(i + 4) - 0.5) * 0.35);
    o.scale.set((0.31 + rnd(i + 5) * 0.12) * s, (0.21 + rnd(i + 6) * 0.07) * s, 0.2); c.set(ROCKS[i % 5]).multiplyScalar(0.92 + rnd(i + 7) * 0.16);
  }, true);
  scatter(root, brick, white, 11, (i, o, c) => { // a few bare stones where the plaster has worn through
    const a = [0.62, 0.7, 1.32, 1.4, -0.58, -1.34, -1.42, 1.9, -1.95, 0.6, -0.66][i], y = [1.62, 0.78, 0.82, 1.5, 0.8, 1.56, 1.42, 1.1, 0.95, 1.5, 1.66][i];
    o.position.set(...around(a, wallR(y) - 0.045, y)); o.rotation.y = a; o.scale.set(0.17 + rnd(i) * 0.07, 0.1, 0.13); c.set(ROCKS[(i * 2) % 5]);
  });

  // ── Roof ──
  mesh(root, paint(surface(72, 22, (u, v) => roofAt(v, u * TAU)), (c, _x, y) => c.set("#5A2A1E").lerp(new THREE.Color("#7A3A25"), smoothstep(y, 2, 4.6))), tinted);
  mesh(root, paint(surface(72, 4, (u, v) => { const a = -u * TAU, e = roofAt(0, a), r = Math.hypot(e.x, e.z), k = lerp(1, 1.28 / r, v); return new THREE.Vector3(e.x * k, e.y - 0.035 + 0.1 * Math.sin(v * Math.PI) + v * 0.05, e.z * k); }), (c) => c.set("#7B5536")), tinted);
  const clay = ["#C2502F", "#D0693A", "#B04328", "#DB8148", "#A5402C", "#C85C36"], tiles: Array<{ t: number; a: number; w: number; row: number }> = [], COURSES = 23;
  for (let row = 0; row < COURSES; row += 1) {
    const t = (row / COURSES) ** 0.96 * 0.955, r = PROFILE.getPoint(t, spot).x, n = Math.max(6, Math.round((TAU * r) / 0.235));
    for (let k = 0; k < n; k += 1) tiles.push({ t, a: ((k + (row % 2) * 0.5) / n) * TAU, w: (TAU * r) / n, row });
  }
  const basis = new THREE.Matrix4(), bx = new THREE.Vector3(), by = new THREE.Vector3(), bz = new THREE.Vector3();
  const shingles = toon("#FFFFFF", { vertexColors: true, side: THREE.DoubleSide });
  scatter(root, shingleGeometry(), shingles, tiles.length, (i, o, c) => {
    const { t, a, w, row } = tiles[i], foot = roofAt(t, a), head = roofAt(t + 0.07, a), aside = roofAt(t, a + 0.04);
    by.copy(head).sub(foot).normalize(); bx.copy(aside).sub(foot).normalize(); bz.crossVectors(bx, by).normalize(); bx.crossVectors(by, bz);
    o.quaternion.setFromRotationMatrix(basis.makeBasis(bx, by, bz)); o.rotateZ((rnd(i) - 0.5) * 0.09); o.rotateX((rnd(i + 1) - 0.5) * 0.05);
    const long = 0.31 + rnd(i + 2) * 0.03; o.position.copy(foot).addScaledVector(by, long - 0.05).addScaledVector(bz, 0.012); o.scale.set(w * 1.02, long, 0.32);
    c.set(clay[Math.floor(rnd(i + 5) * 6)]).multiplyScalar(0.94 + rnd(i + 6) * 0.2);
    if (rnd(i + 9) < 0.05 * (1 - row / COURSES) + 0.2 * smoothstep(Math.abs(bend(a)), 1.7, 2.6)) c.lerp(new THREE.Color("#6F8A48"), 0.55); // moss on the old and shaded courses
  });
  mesh(root, limb(Array.from({ length: 49 }, (_, i): Vec3Tuple => { const p = roofAt(0, (i / 48) * TAU); return [p.x * 0.985, p.y - 0.045, p.z * 0.985]; }), () => 0.036, 144, 6), darkWood);
  scatter(root, brick, timber, 26, (i, o) => { const a = ((i + 0.5) / 26) * TAU, p = roofAt(0, a); o.position.set(p.x * 0.84, p.y - 0.075, p.z * 0.84); o.rotation.set(0.14, a, 0, "YXZ"); o.scale.set(0.075, 0.085, 0.62); }); // rafter tails
  const tip = roofAt(1, 0);
  mesh(root, new THREE.LatheGeometry(new THREE.SplineCurve(([[0.15, -0.16], [0.11, 0], [0.045, 0.06], [0.035, 0.13], [0.1, 0.2], [0.105, 0.27], [0.04, 0.35], [0.014, 0.5], [0, 0.56]] as Array<[number, number]>).map(([x, y]) => new THREE.Vector2(x, y))).getPoints(32), 18), brass, [tip.x, tip.y + 0.03, tip.z]);

  // ── Door: stone surround, hinged oak leaf, a lit hall behind it ──
  const W = 0.85, H = 1.5, porch = pivot(root, [0, 0.03, 1.36]);
  mesh(porch, new THREE.ShapeGeometry(archShape(W + 0.04, H + 0.02), 20), hall, [0, 0, 0.012], false);
  const huv = (porch.children[0] as THREE.Mesh).geometry.attributes.uv;
  for (let i = 0; i < huv.count; i += 1) huv.setXY(i, huv.getX(i) / (W + 0.04) + 0.5, huv.getY(i) / (H + 0.02));
  const ring = W / 2 + 0.095, spring = H - W / 2;
  scatter(porch, brick, white, 19, (i, o, c) => {
    if (i < 11) { const a = (i / 10) * Math.PI, key = i === 5; o.position.set(Math.cos(a) * ring, spring + Math.sin(a) * (key ? ring + 0.03 : ring), 0.08); o.rotation.z = a; o.scale.set(key ? 0.25 : 0.19, 0.155, key ? 0.34 : 0.29); }
    else { const k = Math.floor((i - 11) / 2), sx = i % 2 ? 1 : -1, wide = 0.2 + (k % 2) * 0.05; o.position.set(sx * (W + wide) / 2, 0.12 + k * 0.255, 0.08); o.rotation.z = (rnd(i) - 0.5) * 0.04; o.scale.set(wide, 0.25, 0.3); }
    c.set(ROCKS[(i * 3) % 5]).lerp(new THREE.Color("#CDBFA6"), 0.35);
  }, true);
  // The pin sits proud of the jamb, so the leaf swings clear of the stones.
  const hinge = pivot(porch, [-W / 2 + 0.015, 0.012, 0.21]), leaf = pivot(hinge, [0, 0, -0.125]);
  hinge.name = "root-cottage-door";
  const PLANKS = 5, planks = Array.from({ length: PLANKS }, (_, k) => {
    const gap = 0.008, w = W - 0.03, x0 = -w / 2 + (k / PLANKS) * w + gap / 2, geo = new THREE.ExtrudeGeometry(archShape(w, H - 0.03, x0, x0 + w / PLANKS - gap), { depth: 0.05, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.012, bevelSegments: 2 }), tone = 0.86 + rnd(k + 3) * 0.26;
    return paint(geo.translate(w / 2, 0, 0), (c, x, y) => c.set("#8C5B3B").multiplyScalar(tone * (0.9 + 0.12 * Math.sin(x * 90 + Math.sin(y * 5 + k) * 2.2)) * lerp(0.8, 1.05, smoothstep(y, 0, 0.6))));
  });
  const oak = mergeGeometries(planks);
  planks.forEach((g) => g.dispose());
  mesh(leaf, oak, tinted);
  const iron = toon("#4A4039");
  for (const y of [0.3, 0.98]) mesh(leaf, limb([[0, y, 0.07], [0.3, y + 0.015, 0.072], [0.56, y, 0.07], [0.63, y + 0.05, 0.068]], (u) => 0.024 * (1 - u * 0.55), 14, 6), iron, [0, 0, 0], false);
  const peep = mesh(leaf, new THREE.ShapeGeometry(archShape(0.27, 0.25), 14), pane, [W / 2 - 0.015, 1.085, 0.066], false), puv = peep.geometry.attributes.uv;
  for (let i = 0; i < puv.count; i += 1) puv.setXY(i, puv.getX(i) * 2 + 0.5, puv.getY(i) * 2 + 0.2);
  mesh(leaf, limb([[-0.14, 0, 0], [-0.14, 0.115, 0], [-0.1, 0.215, 0], [0, 0.262, 0], [0.1, 0.215, 0], [0.14, 0.115, 0], [0.14, 0, 0], [0, -0.008, 0], [-0.139, 0, 0]], () => 0.02, 44, 6), timber, [W / 2 - 0.015, 1.085, 0.07], false);
  mesh(leaf, new THREE.TorusGeometry(0.052, 0.013, 8, 20), brass, [W - 0.15, 0.72, 0.085], false).rotation.x = -0.18;
  ball(leaf, brass, [W - 0.15, 0.772, 0.078], 0.024, false);
  for (const [z, w, y] of [[0.3, 1.02, -0.005], [0.52, 1.28, -0.05]]) mesh(porch, new RoundedBoxGeometry(w, 0.1, 0.36, 4, 0.05), stone, [0, y, z]); // two worn steps

  // ── Windows: arched lattice in a stone hood, with flower boxes ──
  const PETALS = ["#F6A6B8", "#FFDF7C", "#FFF4DE", "#C4A4EC", "#F28C7A"];
  const sills: THREE.Sprite[] = [];
  for (const a of [0.86, -0.86]) {
    const bay = pivot(root, around(a, wallR(1.2) - 0.035, 0.92)); bay.rotation.y = a;
    const glassPane = mesh(bay, new THREE.ShapeGeometry(archShape(0.44, 0.66), 16), pane, [0, 0, 0.052], false), uv = glassPane.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 1.5 + 0.5, uv.getY(i) * 1.5);
    mesh(bay, limb([[-0.225, 0, 0], [-0.225, 0.22, 0], [-0.225, 0.43, 0], [-0.16, 0.6, 0], [0, 0.67, 0], [0.16, 0.6, 0], [0.225, 0.43, 0], [0.225, 0.22, 0], [0.225, 0, 0]], () => 0.03, 40, 8), timber, [0, 0, 0.065]);
    mesh(bay, new THREE.CapsuleGeometry(0.015, 0.6, 3, 6), timber, [0, 0.32, 0.065], false);
    scatter(bay, brick, white, 13, (i, o, c) => {
      if (i < 9) { const b = (i / 8) * Math.PI; o.position.set(Math.cos(b) * 0.315, 0.44 + Math.sin(b) * 0.315, 0.035); o.rotation.z = b; o.scale.set(0.115, 0.118, 0.15); }
      else { const k = Math.floor((i - 9) / 2); o.position.set((i % 2 ? 1 : -1) * 0.32, 0.1 + k * 0.2, 0.035); o.scale.set(0.12 + (k % 2) * 0.03, 0.19, 0.15); }
      c.set(ROCKS[(i * 3 + 1) % 5]).lerp(new THREE.Color("#D2C3A8"), 0.4);
    }, true);
    sills.push(glowSprite(bay, "#FFA94A", 1.25, [0, 0.34, 0.22], 0.1));
    mesh(bay, new RoundedBoxGeometry(0.74, 0.17, 0.2, 3, 0.04), timber, [0, -0.1, 0.15]);
    scatter(bay, TUFT, toon("#FFFFFF", { vertexColors: true }), 9, (i, o, c) => { o.position.set(-0.32 + i * 0.08, 0.0 + rnd(i) * 0.03 - (i % 3 === 0 ? 0.1 : 0), 0.17 + (i % 3 === 0 ? 0.1 : 0)); o.scale.set(0.075, 0.06 + rnd(i + 1) * 0.03, 0.07); c.set(i % 2 ? "#4F8F4B" : "#679F50"); });
    scatter(bay, BALL, white, 17, (i, o, c) => { o.position.set(-0.34 + (i / 16) * 0.68, 0.05 + rnd(i + a) * 0.07 - (i % 5 === 0 ? 0.14 : 0), 0.17 + (rnd(i + 2) - 0.3) * 0.11 + (i % 5 === 0 ? 0.07 : 0)); o.scale.setScalar(0.026 + rnd(i + 3) * 0.016); c.set(PETALS[(i + (a > 0 ? 0 : 2)) % 5]); });
  }

  // ── Doorside lantern on an iron crook, chimney with a clay pot, and the planting that settles the house into the roots ──
  const crook = pivot(porch, [0.66, 1.36, 0.12]);
  mesh(crook, limb([[0.02, -0.2, -0.1], [0.02, 0.06, 0.02], [0.03, 0.15, 0.16], [0.04, 0.1, 0.26], [0.04, 0.04, 0.26]], () => 0.014, 20, 6), iron);
  ball(crook, glass, [0.04, -0.1, 0.26], [0.058, 0.084, 0.058], false);
  for (let k = 0; k < 4; k += 1) { const a = (k + 0.5) * (TAU / 4); mesh(crook, new THREE.CapsuleGeometry(0.0075, 0.17, 2, 5), iron, [0.04 + Math.sin(a) * 0.062, -0.1, 0.26 + Math.cos(a) * 0.062], false); }
  for (const y of [-0.005, -0.195]) ball(crook, iron, [0.04, y, 0.26], [0.064, 0.022, 0.064], false);
  crook.scale.setScalar(1.25);
  const lanternGlow = glowSprite(crook, "#FFB455", 0.62, [0.04, -0.1, 0.28], 0.4);

  const chimney = pivot(root, [-0.78, 2.5, 0.02]); chimney.rotation.z = 0.05;
  mesh(chimney, new THREE.CylinderGeometry(0.17, 0.24, 1.3, 14), toon("#8B8074"), [0, 0.62, 0]);
  scatter(chimney, brick, white, 42, (i, o, c) => { const row = Math.floor(i / 7), a = ((i % 7) / 7) * TAU + (row % 2) * 0.45, r = 0.225 - row * 0.011; o.position.set(Math.sin(a) * r, 0.22 + row * 0.185, Math.cos(a) * r); o.rotation.y = a; o.scale.set(0.2, 0.165, 0.09); c.set(ROCKS[(i * 2 + row) % 5]); }, true);
  mesh(chimney, new RoundedBoxGeometry(0.54, 0.1, 0.54, 3, 0.045), stone, [0, 1.3, 0]);
  mesh(chimney, new THREE.LatheGeometry([[0.13, 0], [0.1, 0.14], [0.13, 0.25], [0.11, 0.26], [0.08, 0.14]].map(([x, y]) => new THREE.Vector2(x, y)), 16), toon("#B45F3C", { side: THREE.DoubleSide }), [0, 1.34, 0]);
  const puffs = Array.from({ length: 6 }, () => glowSprite(chimney, "#FFF4DE", 0.4, [0, 1.5, 0], 0, false));

  const beds = [0.52, 0.66, 1.2, 1.36, -0.54, -0.7, -1.16, -1.34, 1.62, -1.6];
  scatter(root, TUFT, toon("#FFFFFF", { vertexColors: true }), beds.length, (i, o, c) => { const s = (Math.abs(beds[i]) < 0.8 ? 0.13 : 0.2) + rnd(i + 2) * 0.08; o.position.set(...around(beds[i], 1.56 + rnd(i) * 0.1, 0.05)); o.scale.set(s * 1.15, s, s); o.rotation.y = i * 1.3; c.set(["#4C8B52", "#6BA352", "#5B9A5C"][i % 3]); }, true);
  scatter(root, BALL, white, 46, (i, o, c) => { const a = beds[i % beds.length] + (rnd(i) - 0.5) * 0.24; o.position.set(...around(a, 1.66 + rnd(i + 1) * 0.16, 0.13 + rnd(i + 2) * 0.15)); o.scale.setScalar(0.022 + rnd(i + 3) * 0.018); c.set(PETALS[i % 5]); });
  scatter(root, limb([[0, 0, 0], [0.02, 0.2, 0.02], [0.1, 0.42, 0.05]], (u) => 0.014 * (1 - u * 0.8), 6, 4), leafy, 34, (i, o) => { const a = beds[i % beds.length] + (rnd(i + 4) - 0.5) * 0.3; o.position.set(...around(a, 1.6 + rnd(i) * 0.15, 0)); o.rotation.y = rnd(i + 1) * TAU; o.scale.setScalar(0.6 + rnd(i + 2) * 0.6); });

  // One small warm light at the threshold: enough to bathe the steps, never enough to bleach the plaster.
  const hearth = new THREE.PointLight("#FFB668", 1, 6.5, 1.5);
  hearth.position.set(0.5, 0.95, 2.75); root.add(hearth);

  return {
    root,
    update: ({ time, warmth, wind, flicker, lanterns }) => {
      const glow = 0.74 + warmth * 0.42;
      pane.color.setRGB(glow, glow * 0.86, glow * 0.62); for (const s of sills) s.material.opacity = (0.04 + warmth * 0.3) * flicker; hall.color.setScalar((0.72 + warmth * 0.3) * flicker);
      hearth.intensity = (lanterns ? 2.6 : 1.5) * flicker * (0.35 + warmth * 1.5);
      lanternGlow.material.opacity = (0.16 + warmth * 0.4) * flicker;
      puffs.forEach((s, i) => { const u = (time * 0.13 + i / 6) % 1; s.position.set(u * u * 1.1 * wind, 1.6 + u * 2.2, Math.sin(u * 5 + i) * 0.14); s.scale.setScalar(0.22 + u * 0.85); s.material.opacity = Math.sin(Math.PI * u) ** 0.7 * 0.42; });
    },
  };
}
