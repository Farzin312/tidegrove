/**
 * Tidegrove Wayfarer — heirloom fairytale textile & goldwork embroidery painter.
 * Generates cached, high-resolution procedural fabrics for all six cloaks (standing collar, folded hood edge,
 * front lapels, grand back compass/geometric medallion, tailored doublet/waistcoat, split riding-coat skirt,
 * embroidered gauntlet cuffs, and burnished laced leather boots).
 */
import * as THREE from "three";
import type { CloakOption, WayfarerCloakId } from "@/contracts/avatar";
import { canvasTexture, rnd } from "./sanctuary-kit";
import { TAU, blend, tint } from "./wayfarer-forms";

export interface Fabric { mantle: THREE.Texture; skirt: THREE.Texture; bodice: THREE.Texture; sleeve: THREE.Texture; coatHex: string }

/** Normalized UV v-bands inside the 1024x512 mantle atlas (v = 1 is canvas y = 0). */
export const MANTLE_ATLAS = { collarV0: 0.922, collarV1: 0.996, cowlV0: 0.861, cowlV1: 0.912, capeV0: 0.0, capeV1: 0.848 } as const;

interface Palette {
  pale: boolean; coatHex: string; coatShade: string; shirtHex: string;
  primary: string; primaryHi: string; primaryDeep: string; accent: string;
  gold: string; goldBright: string; goldDark: string; stitch: string; coatGold: string; coatStitch: string;
}

function paletteFor(cloak: CloakOption): Palette {
  const pale = new THREE.Color(cloak.primaryHex).getHSL({ h: 0, s: 0, l: 0 }).l > 0.42;
  const gold = pale ? "#6E4C2B" : blend(cloak.trimHex, "#E8C36A", 0.35);
  return {
    pale, coatHex: pale ? "#ECE1CB" : "#F3E8D2", coatShade: pale ? "#CEBE9E" : "#D7C4A3", shirtHex: "#FBF4E4",
    primary: cloak.primaryHex, primaryHi: tint(cloak.primaryHex, 1.12), primaryDeep: tint(cloak.primaryHex, 0.64), accent: cloak.accentHex,
    gold, goldBright: pale ? "#A47B4E" : blend(cloak.trimHex, "#FFF1C4", 0.45), goldDark: pale ? "#34200F" : tint(gold, 0.56),
    stitch: pale ? "#5B3C20" : blend(cloak.trimHex, "#F9E9BC", 0.45),
    coatGold: pale ? "#7A5530" : blend(cloak.trimHex, "#D8AE52", 0.35), coatStitch: pale ? "#C8A46E" : blend(cloak.trimHex, "#F7E6B6", 0.35),
  };
}

function crispTexture(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.Texture {
  const tex = canvasTexture(key, w, h, (c) => { c.shadowBlur = 0; c.lineJoin = "round"; c.lineCap = "round"; draw(c); });
  tex.anisotropy = 4;
  return tex;
}

const dot = (c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) => {
  c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
};

/** Subtle painterly woven cloth grain + diagonal twill. */
function paintWeave(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, alpha = 0.045, step = 4): void {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = `rgba(255,248,232,${alpha * 0.7})`;
  for (let py = y; py < y + h; py += step * 2) c.fillRect(x, py, w, 1);
  c.fillStyle = `rgba(18,22,36,${alpha})`;
  for (let px = x; px < x + w; px += step * 2) c.fillRect(px, y, 1, h);
  c.strokeStyle = `rgba(255,245,220,${alpha * 0.45})`; c.lineWidth = 0.8; c.beginPath();
  for (let d = -h; d < w + h; d += step * 4) { c.moveTo(x + d, y); c.lineTo(x + d - h * 0.5, y + h); }
  c.stroke(); c.restore();
}

function paintFolds(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, count: number, darkA: number, lightA: number, seed = 0): void {
  for (let i = 0; i < count; i += 1) {
    const fx = x + (i / count) * w + rnd(i + seed) * (w / count) * 0.4, fw = (w / count) * (0.65 + rnd(i + seed + 13) * 0.45);
    const g = c.createLinearGradient(fx, 0, fx + fw, 0);
    g.addColorStop(0, "rgba(18,22,38,0)");
    g.addColorStop(0.32, `rgba(18,22,38,${darkA * (0.55 + rnd(i + seed + 7) * 0.45)})`);
    g.addColorStop(0.68, `rgba(255,246,225,${lightA * (0.45 + rnd(i + seed + 21) * 0.55)})`);
    g.addColorStop(1, "rgba(18,22,38,0)");
    c.fillStyle = g; c.fillRect(fx, y, fw, h);
  }
}

function goldRuleH(c: CanvasRenderingContext2D, x0: number, x1: number, y: number, w: number, gold: string, dark: string, hi: string): void {
  c.fillStyle = dark; c.fillRect(x0, y - w * 0.5 + 1.2, x1 - x0, w + 1);
  c.fillStyle = gold; c.fillRect(x0, y - w * 0.5, x1 - x0, w);
  c.fillStyle = hi; c.fillRect(x0, y - w * 0.5, x1 - x0, Math.max(0.8, w * 0.34));
}

function goldRuleV(c: CanvasRenderingContext2D, x: number, y0: number, y1: number, w: number, gold: string, dark: string, hi: string): void {
  c.fillStyle = dark; c.fillRect(x - w * 0.5 + 1.1, y0, w + 1, y1 - y0);
  c.fillStyle = gold; c.fillRect(x - w * 0.5, y0, w, y1 - y0);
  c.fillStyle = hi; c.fillRect(x - w * 0.5, y0, Math.max(0.8, w * 0.35), y1 - y0);
}

/** Delicate fairytale scalloped filigree arch border with pearl dots & trefoil tips. */
function scallopH(c: CanvasRenderingContext2D, x0: number, x1: number, y: number, period: number, amp: number, dir: 1 | -1, gold: string, hi: string, dark: string, lw = 1.8): void {
  const n = Math.max(1, Math.round((x1 - x0) / period)), step = (x1 - x0) / n;
  const stroke = (oy: number, col: string, w: number) => {
    c.strokeStyle = col; c.lineWidth = w; c.beginPath();
    for (let i = 0; i < n; i += 1) {
      const sx = x0 + i * step, mx = sx + step * 0.5, ex = sx + step;
      c.moveTo(sx, y + oy);
      c.bezierCurveTo(sx + step * 0.16, y + oy + dir * amp * 0.95, mx - step * 0.14, y + oy + dir * amp * 1.05, mx, y + oy + dir * amp);
      c.bezierCurveTo(mx + step * 0.14, y + oy + dir * amp * 1.05, ex - step * 0.16, y + oy + dir * amp * 0.95, ex, y + oy);
    }
    c.stroke();
  };
  stroke(1.1, dark, lw + 1.1);
  stroke(0, gold, lw);
  for (let i = 0; i < n; i += 1) {
    const mx = x0 + (i + 0.5) * step, vx = x0 + i * step;
    dot(c, mx, y + dir * amp * 0.48, Math.max(1.2, lw * 0.95), hi);
    dot(c, mx, y + dir * (amp + lw * 1.45), Math.max(1.0, lw * 0.72), gold);
    dot(c, vx, y + dir * lw * 1.1, Math.max(0.9, lw * 0.6), gold);
  }
}

/** Vertical scalloped gold filigree lace along front cloak lapels & split coat openings. */
function scallopV(c: CanvasRenderingContext2D, x: number, y0: number, y1: number, period: number, amp: number, dir: 1 | -1, gold: string, hi: string, dark: string, lw = 1.7): void {
  const n = Math.max(1, Math.round((y1 - y0) / period)), step = (y1 - y0) / n;
  const stroke = (ox: number, col: string, w: number) => {
    c.strokeStyle = col; c.lineWidth = w; c.beginPath();
    for (let i = 0; i < n; i += 1) {
      const sy = y0 + i * step, my = sy + step * 0.5, ey = sy + step;
      c.moveTo(x + ox, sy);
      c.bezierCurveTo(x + ox + dir * amp, sy + step * 0.18, x + ox + dir * amp, my - step * 0.14, x + ox + dir * amp, my);
      c.bezierCurveTo(x + ox + dir * amp, my + step * 0.14, x + ox + dir * amp, ey - step * 0.18, x + ox, ey);
    }
    c.stroke();
  };
  stroke(dir * 0.8, dark, lw + 1.0);
  stroke(0, gold, lw);
  for (let i = 0; i < n; i += 1) {
    const my = y0 + (i + 0.5) * step;
    dot(c, x + dir * amp * 0.48, my, Math.max(1.1, lw * 0.85), hi);
    dot(c, x + dir * (amp + lw * 1.5), my, Math.max(0.95, lw * 0.65), gold);
  }
}

/** Crisp geometric diamond-lattice & star frieze. */
function geometricFrieze(c: CanvasRenderingContext2D, x0: number, x1: number, yMid: number, halfH: number, period: number, gold: string, hi: string, dark: string, accent: string, lw = 1.6): void {
  const n = Math.max(1, Math.round((x1 - x0) / period)), step = (x1 - x0) / n;
  c.fillStyle = "rgba(12,16,28,0.22)"; c.fillRect(x0, yMid - halfH, x1 - x0, halfH * 2);
  const lattice = (oy: number, col: string, w: number) => {
    c.strokeStyle = col; c.lineWidth = w; c.beginPath();
    for (let i = 0; i < n; i += 1) {
      const sx = x0 + i * step, mx = sx + step * 0.5, ex = sx + step;
      c.moveTo(sx, yMid + oy); c.lineTo(mx, yMid - halfH * 0.82 + oy); c.lineTo(ex, yMid + oy); c.lineTo(mx, yMid + halfH * 0.82 + oy); c.closePath();
      c.moveTo(sx + step * 0.22, yMid + oy); c.lineTo(mx, yMid - halfH * 0.44 + oy); c.lineTo(ex - step * 0.22, yMid + oy); c.lineTo(mx, yMid + halfH * 0.44 + oy); c.closePath();
    }
    c.stroke();
  };
  lattice(1, dark, lw + 0.9);
  lattice(0, gold, lw);
  for (let i = 0; i < n; i += 1) {
    const sx = x0 + i * step, mx = sx + step * 0.5;
    c.fillStyle = accent; c.beginPath();
    c.moveTo(mx, yMid - halfH * 0.28); c.lineTo(mx + step * 0.11, yMid); c.lineTo(mx, yMid + halfH * 0.28); c.lineTo(mx - step * 0.11, yMid); c.closePath(); c.fill();
    dot(c, mx, yMid, Math.max(1.2, lw * 0.85), hi);
    dot(c, sx, yMid, Math.max(1.1, lw * 0.78), hi);
    dot(c, sx, yMid - halfH * 0.62, Math.max(0.9, lw * 0.6), gold);
    dot(c, sx, yMid + halfH * 0.62, Math.max(0.9, lw * 0.6), gold);
  }
}

/** Cloak-specific heirloom embroidery emblem. */
function cloakMotif(c: CanvasRenderingContext2D, id: WayfarerCloakId, x: number, y: number, s: number, gold: string, hi: string, dark: string): void {
  const draw = () => {
    c.beginPath();
    if (id === "cobalt_indigo") {
      for (let k = 0; k < 8; k += 1) {
        const a = (k / 8) * TAU, r = k % 2 ? 4.2 * s : 10.5 * s;
        if (k === 0) c.moveTo(x + Math.sin(a) * r, y - Math.cos(a) * r); else c.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r);
      }
      c.closePath(); c.moveTo(x + 8.5 * s, y); c.arc(x, y, 8.5 * s, 0, Math.PI, false);
    } else if (id === "sunbreak_mantle") {
      c.arc(x, y, 4.2 * s, 0, TAU);
      for (let k = 0; k < 8; k += 1) {
        const a = (k / 8) * TAU, r0 = k % 2 ? 6.2 * s : 5.8 * s, r1 = k % 2 ? 9.5 * s : 12 * s;
        c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
      }
    } else if (id === "twilight_aurora") {
      c.moveTo(x - 11 * s, y + 3.5 * s); c.bezierCurveTo(x - 5 * s, y - 7 * s, x + s, y + 8 * s, x + 11 * s, y - 2 * s);
      c.moveTo(x - 9 * s, y + 7 * s); c.bezierCurveTo(x - 3 * s, y - s, x + 3 * s, y + 10 * s, x + 9 * s, y + 2.5 * s);
      for (const [dx, dy, r] of [[-5, -7, 2.5], [4, -9, 3.2], [9, -5, 2]]) {
        c.moveTo(x + dx * s, y + (dy - r) * s); c.lineTo(x + (dx + r * 0.7) * s, y + dy * s); c.lineTo(x + dx * s, y + (dy + r) * s); c.lineTo(x + (dx - r * 0.7) * s, y + dy * s); c.closePath();
      }
    } else if (id === "terracotta_clay") {
      for (const [rx, ry] of [[8, 10], [4.2, 5.2]]) {
        c.moveTo(x, y - ry * s); c.lineTo(x + rx * s, y); c.lineTo(x, y + ry * s); c.lineTo(x - rx * s, y); c.closePath();
      }
      for (const k of [-1, 1]) { c.moveTo(x + k * 9.5 * s, y - 4 * s); c.lineTo(x + k * 12.5 * s, y); c.lineTo(x + k * 9.5 * s, y + 4 * s); }
    } else if (id === "oatmeal_linen") {
      c.moveTo(x, y - 9.5 * s); c.lineTo(x + 9.5 * s, y); c.lineTo(x, y + 9.5 * s); c.lineTo(x - 9.5 * s, y); c.closePath();
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * TAU + Math.PI / 4, px = x + Math.cos(a) * 6.5 * s, py = y + Math.sin(a) * 6.5 * s;
        c.moveTo(px + 2.6 * s, py); c.arc(px, py, 2.6 * s, 0, TAU);
      }
    } else {
      c.moveTo(x, y + 10 * s); c.lineTo(x, y - 10 * s);
      for (const k of [-1, 1]) {
        c.moveTo(x, y + 5 * s); c.bezierCurveTo(x + k * 8 * s, y + 3 * s, x + k * 10 * s, y - 4 * s, x + k * 6 * s, y - 7 * s);
        c.moveTo(x, y - s); c.bezierCurveTo(x + k * 6 * s, y - 2 * s, x + k * 7 * s, y - 8 * s, x + k * 3 * s, y - 10.5 * s);
      }
    }
    c.stroke();
  };
  c.save(); c.translate(0, 1.1); c.strokeStyle = dark; c.lineWidth = Math.max(1.5, 2.4 * s); draw(); c.restore();
  c.strokeStyle = gold; c.lineWidth = Math.max(1.1, 1.7 * s); draw();
  dot(c, x, y, Math.max(1.2, 2.1 * s), hi);
}

/** Grand geometric-celestial back medallion for the mantle (positioned cleanly below the folded hood). */
function backMedallion(c: CanvasRenderingContext2D, id: WayfarerCloakId, cx: number, cy: number, rx: number, ry: number, pal: Palette): void {
  c.save(); c.translate(cx, cy); c.scale(rx / ry, 1);
  const r = ry, halo = c.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.15);
  halo.addColorStop(0, "rgba(12,16,28,0.28)"); halo.addColorStop(0.75, "rgba(12,16,28,0.12)"); halo.addColorStop(1, "rgba(12,16,28,0)");
  c.fillStyle = halo; c.beginPath(); c.arc(0, 0, r * 1.15, 0, TAU); c.fill();
  const ring = (rad: number, lw: number, col: string) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.arc(0, 0, rad, 0, TAU); c.stroke(); };
  ring(r, 2.4, pal.goldDark); ring(r, 1.7, pal.gold); ring(r * 0.88, 1.3, pal.stitch); ring(r * 0.62, 1.4, pal.gold);
  c.strokeStyle = pal.gold; c.lineWidth = 1.45;
  for (let k = 0; k < 16; k += 1) {
    const a0 = (k / 16) * TAU, am = ((k + 0.5) / 16) * TAU, a1 = ((k + 1) / 16) * TAU;
    c.beginPath(); c.moveTo(Math.cos(a0) * r, Math.sin(a0) * r); c.quadraticCurveTo(Math.cos(am) * (r * 1.18), Math.sin(am) * (r * 1.18), Math.cos(a1) * r, Math.sin(a1) * r); c.stroke();
    dot(c, Math.cos(am) * (r * 1.07), Math.sin(am) * (r * 1.07), 1.7, pal.goldBright);
  }
  const octagram = (rad: number, lw: number, col: string) => {
    c.strokeStyle = col; c.lineWidth = lw;
    for (const off of [0, Math.PI / 4]) {
      c.beginPath();
      for (let k = 0; k < 4; k += 1) { const a = off + (k / 4) * TAU; if (k === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
      c.closePath(); c.stroke();
    }
  };
  octagram(r * 0.87, 2.4, pal.goldDark); octagram(r * 0.87, 1.5, pal.gold);
  c.beginPath();
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * TAU - Math.PI / 2, rad = k % 4 === 0 ? r * 0.86 : k % 2 === 0 ? r * 0.64 : r * 0.28;
    if (k === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  c.closePath(); c.fillStyle = pal.goldDark; c.fill(); c.strokeStyle = pal.goldBright; c.lineWidth = 1.6; c.stroke();
  cloakMotif(c, id, 0, 0, (r / 42) * 1.18, pal.goldBright, pal.stitch, pal.goldDark);
  dot(c, 0, 0, r * 0.13, pal.accent);
  c.strokeStyle = pal.goldBright; c.lineWidth = 1.6; c.stroke();
  for (const sx of [-1, 1]) {
    c.strokeStyle = pal.gold; c.lineWidth = 1.6; c.beginPath();
    c.moveTo(sx * r * 1.18, 0); c.lineTo(sx * r * 1.48, -r * 0.14); c.lineTo(sx * r * 1.72, 0); c.lineTo(sx * r * 1.48, r * 0.14); c.closePath(); c.stroke();
    c.beginPath();
    c.moveTo(sx * r * 1.14, -r * 0.24); c.quadraticCurveTo(sx * r * 1.46, -r * 0.42, sx * r * 1.62, -r * 0.18);
    c.moveTo(sx * r * 1.14, r * 0.24); c.quadraticCurveTo(sx * r * 1.46, r * 0.42, sx * r * 1.62, r * 0.18); c.stroke();
    dot(c, sx * r * 1.48, 0, 2.4, pal.goldBright); dot(c, sx * r * 1.84, 0, 1.8, pal.goldBright);
  }
  c.restore();
}

function paintMantle(cloak: CloakOption, pal: Palette): THREE.Texture {
  return crispTexture(`fx:wf-mantle-v2:${cloak.id}`, 1024, 512, (c) => {
    // Band 1 (y 0..44): Standing collar embroidered outer face
    const cg = c.createLinearGradient(0, 0, 0, 44);
    cg.addColorStop(0, pal.primaryHi); cg.addColorStop(0.55, pal.primary); cg.addColorStop(1, pal.primaryDeep);
    c.fillStyle = cg; c.fillRect(0, 0, 1024, 44); paintWeave(c, 0, 0, 1024, 44, 0.04, 3);
    goldRuleH(c, 0, 1024, 3.5, 3.2, pal.gold, pal.goldDark, pal.goldBright);
    goldRuleH(c, 0, 1024, 9.5, 1.4, pal.goldBright, pal.goldDark, pal.stitch);
    scallopH(c, 18, 1006, 12, 44, 11.5, 1, pal.gold, pal.goldBright, pal.goldDark, 1.6);
    for (let x = 40; x < 990; x += 88) {
      c.strokeStyle = pal.stitch; c.lineWidth = 1.25; c.beginPath(); c.moveTo(x - 14, 32); c.quadraticCurveTo(x, 23, x + 14, 32); c.stroke();
      dot(c, x, 34, 1.5, pal.goldBright);
    }
    goldRuleH(c, 0, 1024, 39.5, 1.6, pal.goldDark, pal.goldDark, pal.gold);

    // Band 2 (y 44..76): Folded hood / cowl drape with delicate gold scalloped hem
    const hg = c.createLinearGradient(0, 44, 0, 76);
    hg.addColorStop(0, pal.primaryDeep); hg.addColorStop(0.45, pal.primary); hg.addColorStop(1, pal.primaryHi);
    c.fillStyle = hg; c.fillRect(0, 44, 1024, 32); paintWeave(c, 0, 44, 1024, 32, 0.04, 3);
    goldRuleH(c, 0, 1024, 71, 2.4, pal.gold, pal.goldDark, pal.goldBright);
    scallopH(c, 16, 1008, 69, 64, 5.8, -1, pal.gold, pal.goldBright, pal.goldDark, 1.45);

    // Band 3 (y 76..512): Main shoulder mantle (front lapels + grand back medallion + multi-tier hem)
    const mg = c.createLinearGradient(0, 76, 0, 512);
    mg.addColorStop(0, pal.primaryHi); mg.addColorStop(0.45, pal.primary); mg.addColorStop(1, pal.primaryDeep);
    c.fillStyle = mg; c.fillRect(0, 76, 1024, 436);
    paintWeave(c, 0, 76, 1024, 436, 0.05, 4); paintFolds(c, 0, 76, 1024, 436, 22, 0.17, 0.065, 2);
    c.strokeStyle = "rgba(255,244,214,0.09)"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(40, 182); c.quadraticCurveTo(512, 146, 984, 182); c.stroke();

    c.fillStyle = "rgba(12,16,28,0.22)"; c.fillRect(0, 76, 28, 436); c.fillRect(996, 76, 28, 436);
    goldRuleV(c, 5.5, 76, 512, 6.5, pal.gold, pal.goldDark, pal.goldBright); goldRuleV(c, 14.5, 76, 512, 2.0, pal.goldBright, pal.goldDark, pal.stitch);
    goldRuleV(c, 1018.5, 76, 512, 6.5, pal.gold, pal.goldDark, pal.goldBright); goldRuleV(c, 1009.5, 76, 512, 2.0, pal.goldBright, pal.goldDark, pal.stitch);
    scallopV(c, 17, 84, 476, 26, 12.5, 1, pal.gold, pal.goldBright, pal.goldDark, 1.9);
    scallopV(c, 1007, 84, 476, 26, 12.5, -1, pal.gold, pal.goldBright, pal.goldDark, 1.9);
    for (let y = 104; y < 440; y += 52) {
      for (const [lx, dir] of [[35, 1], [989, -1]] as const) {
        c.strokeStyle = pal.stitch; c.lineWidth = 1.3; c.beginPath(); c.moveTo(lx, y - 9); c.quadraticCurveTo(lx + dir * 10, y, lx, y + 9); c.stroke();
        dot(c, lx + dir * 5, y, 1.6, pal.goldBright);
      }
    }

    goldRuleH(c, 16, 1008, 392, 2.2, pal.gold, pal.goldDark, pal.goldBright);
    goldRuleH(c, 16, 1008, 398, 1.2, pal.stitch, pal.goldDark, pal.goldBright);
    geometricFrieze(c, 22, 1002, 424, 20, 40, pal.gold, pal.goldBright, pal.goldDark, pal.accent, 1.7);
    goldRuleH(c, 16, 1008, 449, 2.0, pal.gold, pal.goldDark, pal.goldBright);
    scallopH(c, 22, 1002, 482, 32, 18, -1, pal.gold, pal.goldBright, pal.goldDark, 2.1);
    c.fillStyle = pal.primaryDeep; c.fillRect(0, 486, 1024, 26);
    goldRuleH(c, 0, 1024, 488, 3.2, pal.gold, pal.goldDark, pal.goldBright);
    goldRuleH(c, 0, 1024, 496, 1.4, pal.accent, pal.goldDark, pal.goldBright);
    goldRuleH(c, 0, 1024, 506, 6.0, pal.gold, pal.goldDark, pal.goldBright);

    // Grand Back Medallion (centered cleanly between folded hood and hem frieze)
    backMedallion(c, cloak.id, 512, 318, 56, 60, pal);
    for (const sx of [210, 814]) {
      cloakMotif(c, cloak.id, sx, 308, 1.68, pal.gold, pal.goldBright, pal.goldDark);
      c.strokeStyle = pal.gold; c.lineWidth = 1.3; c.beginPath(); c.moveTo(sx - 25, 308); c.lineTo(sx - 16, 300); c.moveTo(sx + 25, 308); c.lineTo(sx + 16, 300); c.stroke();
    }
  });
}

function paintBodice(cloak: CloakOption, pal: Palette): THREE.Texture {
  return crispTexture(`fx:wf-bodice-v2:${cloak.id}`, 512, 512, (c) => {
    const bg = c.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, tint(pal.coatHex, 1.03)); bg.addColorStop(0.65, pal.coatHex); bg.addColorStop(1, tint(pal.coatHex, 0.92));
    c.fillStyle = bg; c.fillRect(0, 0, 512, 512);
    paintWeave(c, 0, 0, 512, 512, pal.pale ? 0.055 : 0.04, 4);

    // Subtle tonal jacquard diamond brocade
    c.strokeStyle = pal.pale ? "rgba(120,92,58,0.065)" : "rgba(130,104,68,0.065)"; c.lineWidth = 1; c.beginPath();
    for (let y = 0; y < 512; y += 28) for (let x = 0; x < 512; x += 28) { c.moveTo(x + 14, y); c.lineTo(x + 28, y + 14); c.lineTo(x + 14, y + 28); c.lineTo(x, y + 14); c.closePath(); }
    c.stroke();

    for (const sx of [128, 384]) {
      const sg = c.createLinearGradient(sx - 44, 0, sx + 44, 0);
      sg.addColorStop(0, "rgba(24,20,30,0)"); sg.addColorStop(0.5, "rgba(72,56,42,0.16)"); sg.addColorStop(1, "rgba(24,20,30,0)");
      c.fillStyle = sg; c.fillRect(sx - 44, 0, 88, 512);
    }

    // Center-front layered linen shirt V-insert + gold-piped doublet lapels
    const vTopL = 200, vTopR = 312, vMidY = 188;
    c.fillStyle = "rgba(44,32,24,0.18)"; c.beginPath(); c.moveTo(vTopL - 4, 0); c.lineTo(256, vMidY + 6); c.lineTo(vTopR + 4, 0); c.closePath(); c.fill();
    c.fillStyle = pal.shirtHex; c.beginPath(); c.moveTo(vTopL, 0); c.lineTo(256, vMidY); c.lineTo(vTopR, 0); c.closePath(); c.fill();
    c.save(); c.beginPath(); c.moveTo(vTopL, 0); c.lineTo(256, vMidY); c.lineTo(vTopR, 0); c.closePath(); c.clip();
    c.strokeStyle = "rgba(120,96,68,0.22)"; c.lineWidth = 1.4;
    for (const px of [224, 238, 256, 274, 288]) { c.beginPath(); c.moveTo(px, 0); c.lineTo(px, vMidY); c.stroke(); }
    c.strokeStyle = "rgba(90,68,48,0.28)"; c.lineWidth = 2; c.beginPath(); c.moveTo(240, 0); c.lineTo(256, 74); c.lineTo(272, 0); c.stroke();
    c.restore();

    const drawV = (off: number, col: string, lw: number) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(vTopL - off, 0); c.lineTo(256, vMidY + off * 1.4); c.lineTo(vTopR + off, 0); c.stroke(); };
    drawV(0, pal.goldDark, 5.4); drawV(0, pal.coatGold, 3.4); drawV(7.5, pal.coatGold, 1.4);

    // Tailored front placket + dainty stitched buttonhole loops aligned with the 4 3D brass buttons
    c.fillStyle = "rgba(110,88,62,0.11)"; c.fillRect(247, vMidY, 18, 512 - vMidY);
    goldRuleV(c, 256, vMidY, 512, 1.8, pal.coatGold, pal.goldDark, pal.coatStitch);
    goldRuleV(c, 247, vMidY + 6, 512, 1.1, pal.coatGold, pal.goldDark, pal.coatStitch);
    goldRuleV(c, 265, vMidY + 6, 512, 1.1, pal.coatGold, pal.goldDark, pal.coatStitch);
    for (const by of [216, 268, 320, 372]) {
      c.strokeStyle = "rgba(74,54,36,0.45)"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(247, by); c.lineTo(265, by); c.stroke();
      c.strokeStyle = pal.coatGold; c.lineWidth = 1.2; c.beginPath(); c.moveTo(247, by); c.lineTo(265, by); c.stroke();
      dot(c, 256, by + 1.5, 4.4, "rgba(32,22,14,0.32)");
    }

    // Curved front princess seams + back tailoring seams + waist sash trim
    for (const sx of [-1, 1]) {
      c.strokeStyle = "rgba(115,92,66,0.26)"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(256 + sx * 86, 0); c.bezierCurveTo(256 + sx * 76, 175, 256 + sx * 64, 340, 256 + sx * 54, 512); c.stroke();
      c.strokeStyle = pal.coatGold; c.lineWidth = 1.2; c.beginPath(); c.moveTo(256 + sx * 82, 0); c.bezierCurveTo(256 + sx * 72, 175, 256 + sx * 60, 340, 256 + sx * 50, 512); c.stroke();
    }
    c.fillStyle = pal.primary; c.fillRect(0, 468, 512, 44);
    goldRuleH(c, 0, 512, 468, 2.8, pal.coatGold, pal.goldDark, pal.coatStitch);
    c.strokeStyle = "rgba(115,92,66,0.24)"; c.lineWidth = 2.2;
    for (const bx of [54, 458]) { c.beginPath(); c.moveTo(bx, 0); c.quadraticCurveTo(bx + (bx < 256 ? 12 : -12), 260, bx, 512); c.stroke(); }
    goldRuleV(c, 2, 0, 468, 1.8, pal.coatGold, pal.goldDark, pal.coatStitch);
    goldRuleV(c, 510, 0, 468, 1.8, pal.coatGold, pal.goldDark, pal.coatStitch);
  });
}

function paintSkirt(cloak: CloakOption, pal: Palette): THREE.Texture {
  return crispTexture(`fx:wf-skirt-v2:${cloak.id}`, 1024, 512, (c) => {
    const bg = c.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, pal.coatHex); bg.addColorStop(0.72, tint(pal.coatHex, 0.96)); bg.addColorStop(1, pal.coatShade);
    c.fillStyle = bg; c.fillRect(0, 0, 1024, 512);
    paintWeave(c, 0, 0, 1024, 512, 0.04, 4); paintFolds(c, 0, 0, 1024, 512, 20, 0.14, 0.06, 5);
    c.strokeStyle = "rgba(130,104,68,0.055)"; c.lineWidth = 1; c.beginPath();
    for (let y = 24; y < 368; y += 36) for (let x = 24; x < 1000; x += 36) { c.moveTo(x + 18, y); c.lineTo(x + 36, y + 18); c.lineTo(x + 18, y + 36); c.lineTo(x, y + 18); c.closePath(); }
    c.stroke();

    const hg = c.createLinearGradient(0, 368, 0, 512);
    hg.addColorStop(0, pal.primaryHi); hg.addColorStop(0.5, pal.primary); hg.addColorStop(1, pal.primaryDeep);
    c.fillStyle = hg; c.fillRect(0, 368, 1024, 144);
    paintWeave(c, 0, 368, 1024, 144, 0.045, 4); paintFolds(c, 0, 368, 1024, 144, 20, 0.16, 0.05, 5);
    goldRuleH(c, 0, 1024, 368, 4.5, pal.coatGold, pal.goldDark, pal.coatStitch);
    goldRuleH(c, 0, 1024, 376, 1.8, pal.goldBright, pal.goldDark, pal.stitch);
    scallopH(c, 22, 1002, 365, 32, 13.5, -1, pal.coatGold, pal.coatStitch, pal.goldDark, 1.8);
    geometricFrieze(c, 22, 1002, 412, 18, 42, pal.gold, pal.goldBright, pal.goldDark, pal.accent, 1.6);
    for (let i = 0; i < 12; i += 1) cloakMotif(c, cloak.id, 44 + i * 85.1, 464, 1.42, pal.gold, pal.goldBright, pal.goldDark);
    goldRuleH(c, 0, 1024, 492, 2.0, pal.goldBright, pal.goldDark, pal.stitch);
    goldRuleH(c, 0, 1024, 504, 7.5, pal.gold, pal.goldDark, pal.goldBright);

    goldRuleV(c, 5.5, 0, 512, 6.5, pal.coatGold, pal.goldDark, pal.coatStitch); goldRuleV(c, 14.5, 0, 512, 2.0, pal.coatStitch, pal.goldDark, pal.coatGold);
    goldRuleV(c, 1018.5, 0, 512, 6.5, pal.coatGold, pal.goldDark, pal.coatStitch); goldRuleV(c, 1009.5, 0, 512, 2.0, pal.coatStitch, pal.goldDark, pal.coatGold);
    scallopV(c, 16.5, 16, 360, 28, 10.5, 1, pal.coatGold, pal.coatStitch, pal.goldDark, 1.7);
    scallopV(c, 1007.5, 16, 360, 28, 10.5, -1, pal.coatGold, pal.coatStitch, pal.goldDark, 1.7);

    // Center-back riding-coat vent with twin brass coat-tail buttons
    c.fillStyle = "rgba(24,18,24,0.22)"; c.fillRect(509, 128, 6, 384);
    goldRuleV(c, 512, 128, 368, 1.8, pal.coatGold, pal.goldDark, pal.coatStitch);
    for (const bx of [488, 536]) {
      c.strokeStyle = pal.coatGold; c.lineWidth = 1.6; c.beginPath(); c.moveTo(bx, 120); c.lineTo(bx + 10, 132); c.lineTo(bx, 144); c.lineTo(bx - 10, 132); c.closePath(); c.stroke();
      dot(c, bx, 133, 6.2, pal.goldDark); dot(c, bx, 132, 5.2, pal.coatGold); dot(c, bx - 1.5, 130.5, 1.8, pal.coatStitch);
    }
  });
}

function paintSleeve(cloak: CloakOption, pal: Palette): THREE.Texture {
  return crispTexture(`fx:wf-sleeve-v2:${cloak.id}`, 256, 256, (c) => {
    c.fillStyle = pal.coatHex; c.fillRect(0, 0, 256, 256);
    paintWeave(c, 0, 0, 256, 256, 0.045, 4); paintFolds(c, 0, 0, 256, 152, 8, 0.12, 0.05, 11);
    c.fillStyle = "rgba(30,24,26,0.16)"; c.fillRect(0, 0, 3, 256); c.fillRect(253, 0, 3, 256);
    const cg = c.createLinearGradient(0, 144, 0, 256);
    cg.addColorStop(0, pal.primaryHi); cg.addColorStop(0.5, pal.primary); cg.addColorStop(1, pal.primaryDeep);
    c.fillStyle = cg; c.fillRect(0, 144, 256, 112); paintWeave(c, 0, 144, 256, 112, 0.045, 3);
    goldRuleH(c, 0, 256, 145, 4.5, pal.coatGold, pal.goldDark, pal.coatStitch);
    goldRuleH(c, 0, 256, 153, 1.8, pal.goldBright, pal.goldDark, pal.stitch);
    scallopH(c, 0, 256, 141, 32, 12, -1, pal.coatGold, pal.coatStitch, pal.goldDark, 1.7);
    geometricFrieze(c, 0, 256, 198, 22, 32, pal.gold, pal.goldBright, pal.goldDark, pal.accent, 1.7);
    goldRuleH(c, 0, 256, 238, 2.2, pal.goldBright, pal.goldDark, pal.stitch);
    goldRuleH(c, 0, 256, 249, 7.5, pal.gold, pal.goldDark, pal.goldBright);
    for (const by of [174, 218]) { dot(c, 64, by + 1, 4.4, pal.goldDark); dot(c, 64, by, 3.6, pal.goldBright); }
  });
}

/** Garment paint for one cloak: high-resolution tailored fabrics with heirloom geometric embroidery. */
export function fabricFor(cloak: CloakOption): Fabric {
  const pal = paletteFor(cloak);
  return { mantle: paintMantle(cloak, pal), skirt: paintSkirt(cloak, pal), bodice: paintBodice(cloak, pal), sleeve: paintSleeve(cloak, pal), coatHex: pal.coatHex };
}

/** High-res 256x512 burnished laced riding-boot shaft with brass eyelets, stitched seams, and buckled ankle strap. */
export const bootTexture = (): THREE.Texture => crispTexture("fx:wf-boot-v2", 256, 512, (c) => {
  const g = c.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, "#3D241A"); g.addColorStop(0.24, "#5A3828"); g.addColorStop(0.5, "#694331"); g.addColorStop(0.76, "#5A3828"); g.addColorStop(1, "#3D241A");
  c.fillStyle = g; c.fillRect(0, 0, 256, 512); paintWeave(c, 0, 0, 256, 512, 0.04, 5);
  for (const cy of [96, 210, 342]) {
    const cg = c.createLinearGradient(0, cy - 16, 0, cy + 16);
    cg.addColorStop(0, "rgba(24,12,8,0)"); cg.addColorStop(0.5, "rgba(24,12,8,0.18)"); cg.addColorStop(1, "rgba(24,12,8,0)");
    c.fillStyle = cg; c.fillRect(0, cy - 16, 256, 32);
  }
  c.fillStyle = "#3B2218"; c.fillRect(102, 74, 52, 304);
  c.strokeStyle = "#8C6342"; c.lineWidth = 2.2; c.setLineDash([6, 5]); c.strokeRect(92, 70, 72, 312); c.setLineDash([]);
  c.strokeStyle = "#22130D"; c.lineWidth = 5; c.beginPath(); c.moveTo(128, 76); c.lineTo(128, 378); c.stroke();
  for (let y = 92; y <= 344; y += 36) {
    for (const ex of [105, 151]) { dot(c, ex, y + 1.5, 5.5, "#26140D"); dot(c, ex, y, 4.6, "#D9A84E"); dot(c, ex, y, 2.2, "#2A160E"); }
    if (y < 344) {
      for (const [oy, col, lw] of [[2.5, "rgba(20,10,6,0.55)", 5.6], [0, "#DEC091", 4.2], [-0.8, "#F5E2BE", 1.5]] as const) {
        c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(105, y + oy); c.lineTo(151, y + 36 + oy); c.moveTo(151, y + oy); c.lineTo(105, y + 36 + oy); c.stroke();
      }
    }
  }
  c.fillStyle = "rgba(18,8,6,0.45)"; c.fillRect(0, 398, 256, 44);
  const sg = c.createLinearGradient(0, 396, 0, 434);
  sg.addColorStop(0, "#B88656"); sg.addColorStop(0.5, "#9C6D44"); sg.addColorStop(1, "#744D2D");
  c.fillStyle = sg; c.fillRect(0, 396, 256, 38);
  c.strokeStyle = "#DFC092"; c.lineWidth = 1.6; c.setLineDash([7, 5]); c.beginPath(); c.moveTo(0, 402); c.lineTo(256, 402); c.moveTo(0, 428); c.lineTo(256, 428); c.stroke(); c.setLineDash([]);
  c.fillStyle = "#2E190C"; c.fillRect(102, 390, 52, 52); c.fillStyle = "#E5B452"; c.fillRect(104, 392, 48, 46);
  c.fillStyle = "#FFF0B8"; c.fillRect(104, 392, 48, 5); c.fillStyle = "#4C2E20"; c.fillRect(114, 402, 28, 26); c.fillStyle = "#F0C562"; c.fillRect(126, 400, 5, 30);
});
