/**
 * Tidegrove Wayfarer — sculpted anime head (round cranium, soft cheeks, tapered jaw and small pointed chin) with a painted
 * face: almond eyes with lashes, layered irises and catch-lights, a hinted nose, a gentle mouth and a whisper of blush.
 * The paint lives on a thin shell over the skin so every skin tone keeps the same expressive features.
 */
import * as THREE from "three";
import { canvasTexture, soften, textureCache, type Vec3Tuple } from "./sanctuary-kit";
import { TAU, blend, ramp, tint } from "./wayfarer-forms";

/** Head space: origin at the centre of the cranium (brow line), +z is the face. Crown at +0.116, chin at -0.146. */
export const HEAD = { rx: 0.104, top: 0.116, chin: 0.146, rz: 0.116, cz: -0.006 } as const;

/**
 * Maps a unit-sphere direction to the sculpted head surface; `grow` lifts the point off the skin (paint shell, brows).
 * `jaw` runs -1 (soft, narrow) through 0 to +1 (broad, squarer).
 */
export function headPoint(sx: number, sy: number, sz: number, out: THREE.Vector3, grow = 0, jaw = 0): THREE.Vector3 {
  const k = sy < 0 ? -sy : 0, front = sz > 0;
  let x = HEAD.rx * (1 - (0.18 - jaw * 0.075) * ramp(k, 0.13 + jaw * 0.055, 1)) * sx;
  let z = HEAD.rz * (front ? 1 - 0.1 * k : 1 - 0.42 * ramp(k, 0.1, 0.9)) * sz + HEAD.cz + Math.pow(k, 1.55) * 0.074;
  let y = sy > 0 ? HEAD.top * sy : -HEAD.chin * (1 + jaw * 0.025) * k;
  if (!front) x *= 1 - 0.22 * ramp(k, 0.25, 1) * -sz;
  if (front) {
    // Keep the jaw forward in profile. A low bridge joins a rounded nose tip above the lip line.
    const ridge = (x: number, y: number, rx: number, ry: number) =>
      Math.exp(-(((Math.abs(sx) - x) / rx) ** 2 + ((k - y) / ry) ** 2));
    z += (0.013 + 0.002 * jaw) * ridge(0, 0.47, 0.13, 0.091)
      + 0.009 * ridge(0, 0.35, 0.12, 0.19)
      + 0.005 * ridge(0.49, 0.4, 0.28, 0.16)
      - 0.004 * ridge(0.4, 0.22, 0.22, 0.1)
      + 0.004 * ridge(0, 0.65, 0.24, 0.07)
      + 0.003 * ridge(0, 0.73, 0.19, 0.04)
      - 0.004 * ridge(0, 0.8, 0.2, 0.05);
  }
  if (grow) { const l = Math.hypot(x, y * 0.7, z - HEAD.cz) || 1; x += (x / l) * grow; y += ((y * 0.7) / l) * grow; z += ((z - HEAD.cz) / l) * grow; }
  return out.set(x, y, z);
}

function sculpt(geo: THREE.BufferGeometry, grow: number, jaw: number): THREE.BufferGeometry {
  const p = geo.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i).normalize();
    headPoint(v.x, v.y, v.z, v, grow, jaw);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return geo;
}

/**
 * Anime faces are lit as one soft form: the sculpted normals are eased toward an upright rounded column, so light wraps
 * the face side to side and the toon shade never cuts across the nose, lips or jaw.
 */
function faceLit(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = geo.attributes.position, n = geo.attributes.normal as THREE.BufferAttribute, a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    a.fromBufferAttribute(n, i);
    b.set(p.getX(i), p.getY(i) * 0.35 + 0.03, p.getZ(i) - HEAD.cz).normalize();
    a.lerp(b, 0.66).normalize();
    n.setXYZ(i, a.x, a.y, a.z);
  }
  return geo;
}

export const headGeometry = (jaw = 0) => faceLit(soften(sculpt(new THREE.SphereGeometry(1, 60, 46), 0, jaw)));

/** The painted window on the face, in head-space metres. */
const WIN = { w: 0.22, y0: -0.162, h: 0.22 } as const;

/** Front shell of the head carrying the face paint, planar-mapped so the drawing reads true from the front. */
export function faceGeometry(jaw = 0): THREE.BufferGeometry {
  const geo = sculpt(new THREE.SphereGeometry(1, 46, 36, Math.PI * 0.13, Math.PI * 0.74, Math.PI * 0.38, Math.PI * 0.54), 0.0012, jaw);
  const p = geo.attributes.position, t = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i += 1) t.setXY(i, 0.5 + p.getX(i) / WIN.w, (p.getY(i) - WIN.y0) / WIN.h);
  geo.computeVertexNormals();
  return faceLit(geo);
}

/** A point on the brow ridge / face surface from unit-sphere coordinates, for brows and ornaments. */
export function onFace(sx: number, sy: number, grow = 0.002, jaw = 0): Vec3Tuple {
  const v = new THREE.Vector3(sx, sy, Math.sqrt(Math.max(0, 1 - sx * sx - sy * sy)));
  headPoint(v.x, v.y, v.z, v, grow, jaw);
  return [v.x, v.y, v.z];
}

export type FaceMood = "open" | "closed" | "joy" | "focus" | "wonder";
const S = 512, MM = S / (WIN.w * 1000), LASH = "#2A1A20";
const EYE = { x: 40, y: -32, scale: 1.02 }, MOUTH_Y = -99, NOSE_Y = -72;

/** Iris colour that harmonises with a garment colour: same hue family, deepened and saturated. */
export function irisFor(fabricHex: string): string {
  const hsl = new THREE.Color(fabricHex).getHSL({ h: 0, s: 0, l: 0 });
  return `#${new THREE.Color().setHSL(hsl.h, Math.min(0.72, Math.max(0.46, hsl.s + 0.18)), 0.4).getHexString()}`;
}

function paintEye(c: CanvasRenderingContext2D, mood: FaceMood, iris: string): void {
  c.lineCap = "round"; c.lineJoin = "round";
  if (mood === "closed" || mood === "joy") {
    c.strokeStyle = LASH; c.lineWidth = 3.4;
    c.beginPath();
    if (mood === "joy") { c.moveTo(-18, 5); c.bezierCurveTo(-9, -9, 9, -10, 20, 3); }
    else { c.moveTo(-19, 2); c.bezierCurveTo(-9, 10, 9, 11, 20, 2); }
    c.stroke();
    c.lineWidth = 1.7; c.beginPath();
    if (mood === "joy") { c.moveTo(20, 3); c.lineTo(24, 4.5); }
    else { c.moveTo(20, 2); c.lineTo(24.5, -1); c.moveTo(14, 6.5); c.lineTo(17, 10); c.moveTo(7, 8.8); c.lineTo(8.5, 12.5); }
    c.stroke();
    return;
  }
  const lid = () => { c.moveTo(-20, 4.5); c.bezierCurveTo(-13, -8, 6, -16.5, 21, -7); };
  c.fillStyle = "rgba(69,28,47,0.26)";
  c.beginPath(); lid(); c.bezierCurveTo(7,-23,-12,-16,-20,4.5); c.fill();
  c.save();
  c.beginPath(); lid(); c.bezierCurveTo(21.5, 4, 11, 13.5, -1, 13.5); c.bezierCurveTo(-10, 13.5, -17, 9.5, -20, 3.5); c.closePath();
  const white = c.createLinearGradient(0, -11, 0, 13);
  white.addColorStop(0, "#948297"); white.addColorStop(0.55, "#E5D5C9"); white.addColorStop(1, "#FFF3E1");
  c.fillStyle = white; c.fill(); c.clip();
  const g = c.createLinearGradient(0, -15, 0, 13);
  g.addColorStop(0, tint(iris, 0.3)); g.addColorStop(0.42, tint(iris, 0.95)); g.addColorStop(1, blend(tint(iris, 1.45), "#FFFFFF", 0.16));
  c.fillStyle = g; c.beginPath(); c.ellipse(-1.8, -0.5, 11.5, 14.3, 0, 0, TAU); c.fill();
  c.strokeStyle = tint(iris, 0.3); c.lineWidth = 1.5; c.stroke();
  c.fillStyle = "#1A1016"; c.beginPath(); c.ellipse(-1.8, -1.5, 5.6, 8.2, 0, 0, TAU); c.fill();
  c.fillStyle = "rgba(255,246,224,0.36)"; c.beginPath(); c.ellipse(1, 8.4, 6, 3, 0, 0, TAU); c.fill();
  const shade = c.createLinearGradient(0, -16, 0, -2);
  shade.addColorStop(0, "rgba(40,22,36,0.5)"); shade.addColorStop(1, "rgba(40,22,36,0)");
  c.fillStyle = shade; c.fillRect(-24, -18, 48, 18);
  c.fillStyle = "#FFFFFF";
  c.beginPath(); c.ellipse(-5.6, -5.3, 2.9, 3.5, -0.3, 0, TAU); c.fill();
  c.beginPath(); c.arc(5.6, 5.2, 1.7, 0, TAU); c.fill();
  c.restore();
  c.strokeStyle = LASH; c.fillStyle = LASH;
  c.lineWidth = 3.3; c.beginPath(); lid(); c.stroke();
  c.beginPath(); lid(); c.bezierCurveTo(8,-21,-13,-11,-20,4.5); c.fill();
  c.beginPath(); c.moveTo(18.5, -9.5); c.quadraticCurveTo(23, -8.5, 26, -11.5); c.quadraticCurveTo(24.5, -5, 20, -2.5); c.closePath(); c.fill();
  c.lineWidth = 1.5; c.globalAlpha = 0.8; c.beginPath(); c.moveTo(20.5, -4); c.bezierCurveTo(20.5, 5, 13, 12, 3, 13.6); c.stroke();
  c.strokeStyle = "#7A4A44"; c.globalAlpha = 0.42; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-13, -14); c.bezierCurveTo(-4, -20.5, 10, -21, 20, -13); c.stroke();
  c.globalAlpha = 1;
}

const recentEyes: string[] = [];

/** Transparent face paint for one mood. Cache recent combinations of iris colour and facial proportions. */
export function faceTexture(mood: FaceMood, iris: string, jaw = 0): THREE.Texture {
  const key = `fx:face:${mood}:${jaw}:${iris}`;
  if (!textureCache.has(key)) {
    const at = recentEyes.indexOf(key);
    if (at >= 0) recentEyes.splice(at, 1);
    recentEyes.push(key);
    while (recentEyes.length > 16) { const old = recentEyes.shift() as string; textureCache.get(old)?.dispose(); textureCache.delete(old); }
  }
  const tex = canvasTexture(key, S, S, (c) => {
    c.clearRect(0, 0, S, S); c.shadowBlur = 0;
    c.translate(S / 2, S * (1 + WIN.y0 / WIN.h)); c.scale(MM, -MM); // head-space millimetres, +y up
    const wash = (x: number, y: number, w: number, h: number, color: string) => {
      c.save(); c.translate(x, y); c.scale(w, h);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, color); g.addColorStop(1, "transparent");
      c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
    };
    wash(0, 9, 94, 31, "rgba(66,22,47,0.20)");
    wash(0, -83, 22, 14, "rgba(111,42,38,0.21)");
    wash(-6, -66, 7, 15, "rgba(255,240,194,0.2)");
    wash(7, -56, 10, 23, "rgba(117,47,38,0.18)");
    wash(0, -69, 11, 9, "rgba(255,142,99,0.32)");
    wash(0, -99, 23, 7, "rgba(157,40,57,0.36)");
    wash(0, -106, 10, 3, "rgba(255,210,175,0.32)");
    for (const sx of [-1, 1]) {
      wash(sx * 46, -24, 33, 23, "rgba(78,32,41,0.31)");
      wash(sx * 82, -60, 24, 80, "rgba(62,28,42,0.27)");
      wash(sx * 54, -60, 34, 21, "rgba(224,74,71,0.10)");
      const blush = c.createRadialGradient(sx * 56, -70, 0, sx * 56, -70, 19);
      blush.addColorStop(0, `rgba(236,112,118,${mood === "joy" ? 0.32 : 0.18})`); blush.addColorStop(1, "rgba(236,112,118,0)");
      c.fillStyle = blush; c.save(); c.translate(sx * 56, -70); c.scale(1.35, 0.8); c.translate(-sx * 56, 70); c.fillRect(sx * 56 - 22, -92, 44, 44); c.restore();
      c.save(); c.translate(sx * EYE.x, EYE.y); c.scale(sx * EYE.scale, -(mood === "focus" ? 0.61 : mood === "wonder" ? 1.04 : 0.87) + jaw * 0.065); c.rotate(mood === "focus" ? -0.15 : 0.05); paintEye(c, mood, iris); c.restore();
    }
    c.lineCap = "round"; c.scale(1, -1);
    c.fillStyle = "rgba(96,37,29,0.42)";
    c.beginPath(); c.moveTo(-5,-NOSE_Y); c.lineTo(4,-NOSE_Y-4); c.lineTo(1,-NOSE_Y+2); c.fill();
    c.strokeStyle = "rgba(255,236,196,0.66)"; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-2,66); c.lineTo(-1,67); c.stroke();
    c.translate(0, -MOUTH_Y); c.scale(1.53 + jaw * 0.12, 1.05);
    if (mood === "joy") {
      c.fillStyle = "#6E272E"; c.beginPath(); c.moveTo(-10.5, -1.5); c.quadraticCurveTo(0, 1.5, 10.5, -1.5); c.bezierCurveTo(8.5, 10.5, -8.5, 10.5, -10.5, -1.5); c.fill();
      c.fillStyle = "#E98C8E"; c.beginPath(); c.ellipse(0, 6.4, 5, 2.6, 0, 0, TAU); c.fill();
      c.strokeStyle = "#5A1E26"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-12, -2.6); c.quadraticCurveTo(0, 1.5, 12, -2.6); c.stroke();
    } else {
      c.strokeStyle = "rgba(73,25,36,0.9)"; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(-10, 0); c.quadraticCurveTo(-3, mood === "focus" ? -1 : 2, 0, 1);
      c.quadraticCurveTo(5, mood === "focus" ? 0 : 2, 10, mood === "focus" ? 1 : -1.6); c.stroke();
      if (mood === "wonder") { c.fillStyle = "#773943"; c.beginPath(); c.ellipse(0,1,5,2.5,0,0,TAU); c.fill(); }
      c.strokeStyle = "rgba(150,70,66,0.32)"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-3.6, 6.6); c.quadraticCurveTo(0, 7.8, 3.6, 6.6); c.stroke();
    }
  });
  tex.anisotropy = 4;
  return tex;
}
