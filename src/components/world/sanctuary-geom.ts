/**
 * Tidegrove Sanctuary — handcrafted organic geometry primitives, safe batch-merging (`fuse`),
 * botanical flower/fern builders, and painterly procedural textures shared by plots and stations.
 * Handcrafted curved silhouettes only (smooth normals, splines, lathes, and beveled extrusions).
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { canvasTexture, loadArt, rnd, soften, type Vec3Tuple } from "./sanctuary-kit";

export const TAU = Math.PI * 2;
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const easeOut = (x: number) => 1 - (1 - clamp01(x)) ** 3;
export const easeOutBack = (x: number) => {
  const t = clamp01(x) - 1;
  return 1 + 2.7 * t * t * t + 1.7 * t * t;
};

export const flatTorus = (r: number, tube: number, seg = 48) =>
  new THREE.TorusGeometry(r, tube, 8, seg).rotateX(Math.PI / 2);

/** Smooth surface of revolution from (radius, height) control points listed bottom-to-top. */
export const lathe = (pts: Array<[number, number]>, seg = 28, phi0 = 0, phi = TAU) =>
  new THREE.LatheGeometry(
    new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(pts.length * 4),
    seg,
    phi0,
    phi,
  );

/** Paints per-vertex RGB colors onto a geometry so merged assemblies keep distinct material tones in 1 draw call. */
export function tinted<G extends THREE.BufferGeometry>(
  geo: G,
  tone: (x: number, y: number, z: number, c: THREE.Color) => void,
): G {
  const p = geo.attributes.position;
  const out = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i += 1) {
    tone(p.getX(i), p.getY(i), p.getZ(i), c);
    c.toArray(out, i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(out, 3));
  return geo;
}

/** Uniformly tints every vertex of a geometry to one hex/Color tone. */
export function paintGeo<G extends THREE.BufferGeometry>(geo: G, color: THREE.ColorRepresentation): G {
  const c = new THREE.Color(color);
  return tinted(geo, (_x, _y, _z, out) => {
    out.copy(c);
  });
}

/**
 * Safely merges multiple geometries into one draw call and disposes all source parts.
 * Normalizes indexing and attribute presence (`normal`, `uv`, optional `color`) so merge never fails.
 */
export function fuse(parts: THREE.BufferGeometry[], keepUv = true): THREE.BufferGeometry {
  if (parts.length === 0) return new THREE.BufferGeometry();
  const hasColor = parts.some((g) => Boolean(g.attributes.color));
  const prepared: THREE.BufferGeometry[] = [];
  for (const src of parts) {
    const g = src.index ? src.toNonIndexed() : src.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (keepUv && !g.attributes.uv) {
      g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    } else if (!keepUv && g.attributes.uv) {
      g.deleteAttribute("uv");
    }
    if (hasColor && !g.attributes.color) {
      const n = g.attributes.position.count;
      const white = new Float32Array(n * 3).fill(1);
      g.setAttribute("color", new THREE.BufferAttribute(white, 3));
    }
    for (const key of Object.keys(g.attributes)) {
      if (key !== "position" && key !== "normal" && key !== "uv" && key !== "color") {
        g.deleteAttribute(key);
      }
    }
    prepared.push(g);
    src.dispose();
  }
  const merged = mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  if (!merged) return new THREE.BufferGeometry();
  return merged;
}

/** Folded, arching botanical blade/petal growing along +Y from origin. */
export function curvedBlade(
  halfWidth: number,
  length: number,
  arch: number,
  cup = 0.35,
  rows = 5,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(2, 1, 2, rows).translate(0, 0.5, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const s = p.getX(i);
    const t = p.getY(i);
    const w = halfWidth * Math.sin(Math.PI * t ** 0.78) ** 0.85;
    p.setXYZ(i, s * w, t * length, Math.abs(s) * w * cup + arch * t * t);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted multi-blade wild grass / sedge tuft (5 arching blades radiating from a mossy crown). */
export function grassTuftGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * TAU + (k % 2) * 0.25;
    const h = 0.24 + (k % 3) * 0.065;
    const b = curvedBlade(0.036, h, 0.08 + (k % 2) * 0.04, 0.22, 4);
    tinted(b, (_x, y, _z, c) => {
      const u = clamp01(y / h);
      c.setRGB(0.58, 0.74, 0.52).lerp(new THREE.Color(1.16, 1.12, 0.78), u * u);
    });
    b.rotateX(0.16 + (k % 2) * 0.09);
    b.rotateY(a);
    b.translate(Math.cos(a) * 0.035, 0, Math.sin(a) * 0.035);
    parts.push(b);
  }
  return fuse(parts, true);
}

/** Arching woodland fern rosette (6 curving fronds fanning low from center). */
export function fernClusterGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * TAU + (k % 2) * 0.2;
    const len = 0.28 + (k % 2) * 0.07;
    const frond = curvedBlade(0.068, len, 0.14, -0.22, 5);
    tinted(frond, (_x, y, _z, c) => {
      const u = clamp01(y / len);
      c.setRGB(0.36, 0.62, 0.42).lerp(new THREE.Color(0.82, 1.05, 0.66), u);
    });
    frond.rotateX(0.68 + (k % 3) * 0.09);
    frond.rotateY(a);
    parts.push(frond);
  }
  return fuse(parts, true);
}

/** Cupped daisy / chamomile / buttercup spray: 3 curving stems with 5-petal blossoms and golden centers. */
export function daisySprayGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stems: Array<[number, number, number, number]> = [
    [0, 0.34, 0, 1],
    [0.09, 0.27, 0.06, 0.82],
    [-0.08, 0.23, -0.05, 0.74],
  ];
  for (const [ox, h, oz, s] of stems) {
    const stem = new THREE.CylinderGeometry(0.008, 0.012, h, 5).translate(ox * 0.5, h * 0.5, oz * 0.5);
    paintGeo(stem, "#4F8748");
    parts.push(stem);
    const tiltX = oz * 1.4;
    const tiltZ = -ox * 1.4;
    for (let k = 0; k < 5; k += 1) {
      const petal = curvedBlade(0.036 * s, 0.085 * s, -0.015 * s, 0.25, 3);
      tinted(petal, (_x, y, _z, c) => {
        const u = clamp01(y / (0.085 * s));
        c.setRGB(0.92, 0.9, 0.85).lerp(new THREE.Color(1, 1, 1), u);
      });
      petal.rotateX(1.22);
      petal.rotateY((k / 5) * TAU);
      petal.rotateX(tiltX);
      petal.rotateZ(tiltZ);
      petal.translate(ox, h, oz);
      parts.push(petal);
    }
    const core = new THREE.SphereGeometry(0.028 * s, 8, 6).scale(1, 0.65, 1).translate(ox, h + 0.01, oz);
    paintGeo(core, "#F5C242");
    parts.push(core);
  }
  return fuse(parts, true);
}

/** Tiered lavender / bluebell perennial spire: 3 slender curving flower spikes with cupped floret whorls. */
export function spireSprayGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stalks: Array<[number, number, number, number]> = [
    [0, 0.44, 0, 1],
    [0.085, 0.35, -0.04, 0.86],
    [-0.075, 0.32, 0.06, 0.8],
  ];
  for (const [ox, h, oz, s] of stalks) {
    const stem = new THREE.CylinderGeometry(0.007, 0.012, h * 0.88, 5).translate(ox * 0.6, h * 0.44, oz * 0.6);
    paintGeo(stem, "#4D7E52");
    parts.push(stem);
    for (let tier = 0; tier < 4; tier += 1) {
      const u = tier / 3;
      const r = (0.034 - u * 0.011) * s;
      const y = h * (0.56 + u * 0.42);
      const bud = new THREE.SphereGeometry(r, 8, 6).scale(0.95, 1.35, 0.95).translate(ox, y, oz);
      tinted(bud, (_x, by, _z, c) => {
        c.setRGB(0.76 + u * 0.18, 0.74 + u * 0.2, 0.95 + Math.max(0, by - y) * 0.5);
      });
      parts.push(bud);
    }
  }
  return fuse(parts, true);
}

/** Rounded heirloom river-stone / mossy flagstone geometry (organic beveled pillow, never boxy). */
export function stonePillowGeo(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 14, 10);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const flatTop = y > 0 ? Math.pow(y, 0.62) * 0.78 : y * 0.52;
    const ripple = 1 + 0.09 * Math.sin(x * 3.1 + z * 2.4) + 0.05 * Math.cos(z * 4.3);
    p.setXYZ(i, x * ripple, flatTop, z * ripple * 0.88);
  }
  return soften(geo);
}

/** Botanical conservatory bell cloche glass dome (`moths.webp` silhouette: flared lip + high shoulder). */
export function bellClocheGlassGeo(): THREE.BufferGeometry {
  return lathe(
    [
      [0.64, 0],
      [0.61, 0.07],
      [0.57, 0.24],
      [0.56, 0.78],
      [0.52, 1.08],
      [0.39, 1.3],
      [0.19, 1.44],
      [0, 1.48],
    ],
    32,
  );
}

/** Turned antique-brass base collar, crown cap, and ring handle for the bell cloche (fused into 1 draw call). */
export function bellClocheBrassGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    lathe(
      [
        [0.68, 0],
        [0.69, 0.05],
        [0.64, 0.1],
        [0.59, 0.1],
        [0.59, 0.03],
      ],
      32,
    ),
    lathe(
      [
        [0.15, 1.44],
        [0.12, 1.5],
        [0.055, 1.54],
        [0.075, 1.58],
        [0, 1.62],
      ],
      20,
    ),
    new THREE.TorusGeometry(0.085, 0.018, 8, 22).translate(0, 1.69, 0),
  ];
  return fuse(parts, false);
}

/** Graceful beveled wooden board with softened edges (for weathered pier planks & rustic shelves). */
export function timberPlankGeo(w: number, h: number, d: number): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const r = Math.min(w, d) * 0.16;
  const shape = new THREE.Shape()
    .moveTo(-hw + r, -hd)
    .lineTo(hw - r, -hd)
    .quadraticCurveTo(hw, -hd, hw, -hd + r)
    .lineTo(hw, hd - r)
    .quadraticCurveTo(hw, hd, hw - r, hd)
    .lineTo(-hw + r, hd)
    .quadraticCurveTo(-hw, hd, -hw, hd - r)
    .lineTo(-hw, -hd + r)
    .quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: true,
    bevelThickness: h * 0.22,
    bevelSize: r * 0.38,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -h * 0.5, 0);
  return geo;
}

export function aspectOf(tex: THREE.Texture | null): number {
  const img = tex?.image as { width?: number; height?: number } | null | undefined;
  return img?.width && img.height ? img.width / img.height : 1;
}

export function artSprite(parent: THREE.Object3D, path: string | null, pos: Vec3Tuple): THREE.Sprite {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: path ? loadArt(path) : null, transparent: true, alphaTest: 0.25 }),
  );
  s.center.set(0.5, 0.03);
  s.position.set(pos[0], pos[1], pos[2]);
  parent.add(s);
  return s;
}

export const fitSprite = (s: THREE.Sprite, h: number) => s.scale.set(h * aspectOf(s.material.map), h, 1);

/** A carved rune: one stave plus two seeded diagonal strokes. */
function glyph(c: CanvasRenderingContext2D, x: number, y: number, s: number, seed: number): void {
  c.beginPath();
  c.moveTo(x, y - s);
  c.lineTo(x, y + s);
  for (let k = 0; k < 2; k += 1) {
    const y0 = y - s + rnd(seed + k * 7.3) * s * 1.3;
    c.moveTo(x, y0);
    c.lineTo(x + (k ? -0.75 : 0.75) * s, y0 + (rnd(seed + k) - 0.25) * s);
  }
  c.stroke();
}

export const runeRingTexture = () =>
  canvasTexture("fx:ring", 256, 256, (c) => {
    c.shadowBlur = 7;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(128, 128, 112, 0, TAU);
    c.stroke();
    c.lineWidth = 1.8;
    c.beginPath();
    c.arc(128, 128, 84, 0, TAU);
    c.stroke();
    c.lineWidth = 2.6;
    for (let i = 0; i < 12; i += 1) {
      c.save();
      c.translate(128, 128);
      c.rotate((i / 12) * TAU);
      glyph(c, 0, -98, 8, i * 3.1);
      c.restore();
    }
  });

/** Dashed rune ring: the mark of an AI-provisional shoot that has not been adopted yet. */
export const dashRingTexture = () =>
  canvasTexture("fx:dash", 256, 256, (c) => {
    c.shadowBlur = 7;
    c.lineWidth = 6;
    c.setLineDash([24, 18]);
    c.beginPath();
    c.arc(128, 128, 106, 0, TAU);
    c.stroke();
    c.lineWidth = 2.2;
    c.setLineDash([5, 13]);
    c.beginPath();
    c.arc(128, 128, 86, 0, TAU);
    c.stroke();
  });

export const wickerTexture = () =>
  canvasTexture("fx:wicker", 48, 48, (c) => {
    c.fillStyle = "#E8D5B7";
    c.fillRect(0, 0, 48, 48);
    c.shadowBlur = 0;
    c.strokeStyle = "rgba(104,70,38,0.48)";
    c.lineWidth = 3.5;
    for (let i = -48; i <= 96; i += 16) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + 48, 48);
      c.moveTo(i + 8, 0);
      c.lineTo(i - 40, 48);
      c.stroke();
    }
    c.strokeStyle = "rgba(255,246,225,0.35)";
    c.lineWidth = 1.5;
    for (let y = 8; y < 48; y += 16) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(48, y);
      c.stroke();
    }
  });

/** Warm heirloom linen-and-terracotta awning stripes with subtle woven cross-grain. */
export const stripeTexture = () =>
  canvasTexture("fx:stripes", 128, 16, (c) => {
    for (let i = 0; i < 16; i += 1) {
      c.fillStyle = i % 2 ? "#F8EDD4" : "#C95A42";
      c.fillRect(i * 8, 0, 8, 16);
      c.fillStyle = i % 2 ? "rgba(160,120,75,0.12)" : "rgba(70,22,12,0.14)";
      c.fillRect(i * 8, 0, 1.5, 16);
    }
  });

/** Engraved antique-brass & ivory wayfinder compass rose dial. */
export const compassTexture = () =>
  canvasTexture("fx:compass", 256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 10, 128, 128, 126);
    g.addColorStop(0, "#FAF0D4");
    g.addColorStop(0.78, "#E3C27A");
    g.addColorStop(1, "#A87C38");
    c.fillStyle = g;
    c.beginPath();
    c.arc(128, 128, 124, 0, TAU);
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = "#5C3D1E";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(128, 128, 112, 0, TAU);
    c.stroke();
    c.lineWidth = 2;
    c.beginPath();
    c.arc(128, 128, 96, 0, TAU);
    c.stroke();
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * TAU;
      c.beginPath();
      c.moveTo(128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96);
      c.lineTo(128 + Math.sin(a) * 112, 128 - Math.cos(a) * 112);
      c.stroke();
    }
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU;
      const len = i % 2 ? 56 : 94;
      c.fillStyle = i === 0 ? "#B83B2E" : i % 2 ? "#8D6333" : "#3E2F23";
      c.beginPath();
      c.moveTo(128 + Math.sin(a) * len, 128 - Math.cos(a) * len);
      c.lineTo(128 + Math.sin(a + 1.57) * 14, 128 - Math.cos(a + 1.57) * 14);
      c.lineTo(128 + Math.sin(a - 1.57) * 14, 128 - Math.cos(a - 1.57) * 14);
      c.fill();
    }
    c.fillStyle = "#D8A646";
    c.beginPath();
    c.arc(128, 128, 12, 0, TAU);
    c.fill();
  });
