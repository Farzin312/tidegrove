import tips from "./arena-tips.json";
import { contact, shots } from "./battle-clock";
import { resolveToolSignature } from "./battle-signatures";
import type { BattleStageProps } from "./battle-types";

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const pulse = (age: number, rise: number, fall: number) => smooth(age / rise) * (1 - smooth((age - rise) / fall));
const colors = { wisp: "#76ffea", keeper: "#ffb961", stag: "#abc7ff", moth: "#ebbbff", rival: "#acafff" };

/** Coordinates are relative to a single square of the offline rig export. */
export function illustratedPose(props: BattleStageProps, t: number, time: number) {
  const { effect, blocked, quiet } = props;
  const idle = quiet ? 0 : Math.abs(5 - Math.floor(time * 4) % 10);
  const hurt = effect === "hurt";
  const cast = effect === "bolt" || effect === "ward" || effect === "nova";
  const strike = hurt || cast ? t - contact(effect) : -1;
  const hit = strike >= 0 && strike < 0.64;
  const launch = effect === "nova" ? 0.76 : hurt || cast ? shots[effect].release : 0;
  const wind = pulse(t, launch * 0.72 || 1, 0.22);
  const drive = pulse(t - launch + 0.11, 0.11, 0.52);
  const recoil = pulse(strike, 0.17, 0.49);
  const release = t < launch ? Math.floor(t / launch * 3) : 3 + Math.floor((t - launch) * 6);
  const attacking = release < 6 ? 6 + release : idle;
  const struck = 12 + Math.floor(strike * 9);
  const bow = 18 + Math.round(5 * smooth(t / 1.05));
  const returns = effect !== "ward" || !!props.palette;
  return {
    hero: effect === "lost" ? bow : cast ? attacking : hurt && hit && !blocked ? struck : idle,
    foe: effect === "won" ? bow : hurt ? attacking : cast && hit && returns ? struck : idle,
    heroX: cast ? drive * 0.07 - wind * 0.04 : hurt ? -recoil * (blocked ? 0.03 : 0.145) : 0,
    foeX: hurt ? wind * 0.07 - drive * 0.13 : cast && returns ? recoil * (effect === "nova" ? 0.145 : 0.105) : 0,
    hop: effect === "nova" ? 0.12 * pulse(t - 0.28, 0.35, 0.39) : 0,
    strike, launch, returns, hurt, cast,
  };
}

type Ctx = CanvasRenderingContext2D;
type Point = { x: number; y: number };
function ring(ctx: Ctx, at: Point, rx: number, ry: number, alpha: number, color: string, width = 1) {
  ctx.globalAlpha = clamp(alpha);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.ellipse(at.x, at.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function actor(ctx: Ctx, sheet: HTMLImageElement, index: number, x: number, y: number, size: number, opacity: number, hop = 0) {
  if (!sheet.naturalWidth) return;
  const draw = () => ctx.drawImage(sheet, index % 6 * 320, Math.floor(index / 6) * 320, 320, 320,
    -size / 2, size * (-0.84 - hop), size, size);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = opacity;
  draw();
  ctx.scale(1, -0.55);
  ctx.globalAlpha = opacity * 0.19;
  draw();
  ctx.restore();
}

/** A bowed glass shield faces the opponent. Its ribs meet at the contact point. */
function glass(ctx: Ctx, at: Point, size: number, power: number, edge: string, pane: string) {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.scale(size * power, size * power);
  ctx.lineWidth = 1.5 / size;
  ctx.strokeStyle = edge;
  ctx.fillStyle = pane;
  ctx.beginPath();
  ctx.moveTo(0, -0.29);
  ctx.bezierCurveTo(0.14, -0.18, 0.11, 0.21, 0, 0.3);
  ctx.bezierCurveTo(-0.085, 0.21, -0.115, -0.15, 0, -0.29);
  ctx.globalAlpha = 0.23;
  ctx.fill();
  ctx.globalAlpha = 0.85;
  ctx.stroke();
  ctx.globalAlpha = 0.55;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, -0.29);
    ctx.quadraticCurveTo(0.08 * dir, -0.12, 0, 0);
    ctx.quadraticCurveTo(0.08 * dir, 0.12, 0, 0.3);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, -0.065);
  ctx.lineTo(0.025, 0);
  ctx.lineTo(0, 0.065);
  ctx.lineTo(-0.025, 0);
  ctx.closePath();
  ctx.fillStyle = edge;
  ctx.fill();
  ctx.restore();
}

export function arenaMarks(w: number, h: number, mode: BattleStageProps["effect"]) {
  const active = mode !== "idle";
  const compact = h < 215 && w / h > 3;
  const top = compact ? h * 0.17 : Math.min(h * 0.47, h < 210 ? 68 : 89);
  const ground = h * (active ? 0.745 : 0.81);
  const far = h * (active ? 0.57 : 0.68);
  const size = Math.min(h * 0.78, w * 0.62, (far - top) / 0.56);
  const scale = size * (active ? 0.73 : 0.81);
  const gap = Math.min(w * 0.206, h * 0.47);
  return { ground, far, size, scale, gap };
}

export function paintArena(ctx: Ctx, w: number, h: number, sheets: HTMLImageElement[], props: BattleStageProps, t: number, time: number) {
  const { effect, wayfarer, foe, blocked } = props;
  const pose = illustratedPose(props, t, time);
  const { hurt, cast, strike, launch, returns } = pose;
  const ink = resolveToolSignature(wayfarer.tool);
  const color = hurt ? colors[foe] : ink.primary;
  const { ground, far, size, scale, gap } = arenaMarks(w, h, props.still ? "idle" : effect);
  const x = w / 2 - gap + size * pose.heroX, u = w / 2 + gap + scale * pose.foeX;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  for (const foot of [{ x, y: ground }, { x: u, y: far }]) {
    const r = (time * 0.38 + foot.y) % 1;
    ring(ctx, foot, size * (0.12 + 0.24 * r), size * (0.035 + 0.07 * r), 0.55 * (1 - r), ink.accent);
    ring(ctx, foot, size * 0.18, size * 0.05, 0.42, ink.core);
  }
  actor(ctx, sheets[1], pose.foe, u, far, scale, effect === "won" && foe !== "rival" ? 1 - smooth(t - 0.36) : 1);
  actor(ctx, sheets[0], pose.hero, x, ground, size, 1, pose.hop);
  const shield = { x: x + size * 0.26, y: ground - size * 0.32 };
  if ((effect === "ward" && t > 0.4) || (hurt && blocked && strike < 0.25)) {
    const power = hurt ? 1 - smooth(strike / 0.25) : smooth((t - 0.4) / 0.18);
    glass(ctx, shield, size, power, ink.wardEdge, ink.wardPane);
  }
  const target = hurt ? blocked ? shield : { x, y: ground - size * 0.33 } : { x: u, y: far - scale * 0.36 };
  ctx.globalCompositeOperation = "lighter";
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  if (!props.still && (hurt || cast) && returns && t >= launch && strike < 0.15) {
    const [tx, ty] = tips[hurt ? foe : wayfarer.tool];
    const origin = hurt ? { x: w / 2 + gap + scale * (tx - 0.63), y: far + scale * (ty - 0.84) }
      : { x: w / 2 - gap + size * (tx - 0.43), y: ground + size * (ty - 0.84) };
    if (effect === "ward") Object.assign(origin, shield);
    if (effect === "nova") { origin.x = target.x; origin.y = 0; }
    const progress = (t - launch) / (t - launch - strike);
    for (let i = 12; i >= 0; i--) {
      const p = progress - i * 0.04;
      if (p < 0 || p > 1) continue;
      const px = origin.x + (target.x - origin.x) * p;
      const py = origin.y + (target.y - origin.y) * p - (effect === "nova" ? 0 : size * 0.12 * Math.sin(Math.PI * p));
      ctx.fillStyle = i < 3 ? ink.core : color;
      ctx.globalAlpha = 1 - i / 14;
      ctx.beginPath();
      ctx.arc(px, py, size * (effect === "nova" ? 0.05 : 0.025) * ctx.globalAlpha, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  if (strike >= 0 && strike < 0.56 && returns || effect === "won") {
    const p = clamp((effect === "won" ? t / 1.4 : strike / 0.56));
    const r = size * (0.025 + 0.35 * p);
    ring(ctx, target, r, r, (1 - p) ** 2, color, 2);
    for (let i = 0; i < 14; i++) {
      const angle = Math.PI * i / 7;
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = i % 2 ? color : ink.core;
      const distance = r * (0.7 + (i % 3) * 0.21);
      ctx.beginPath();
      ctx.moveTo(target.x + distance * Math.cos(angle), target.y + distance * Math.sin(angle));
      ctx.lineTo(target.x + distance * 1.2 * Math.cos(angle), target.y + distance * 1.2 * Math.sin(angle) - (effect === "won" ? p * h * 0.15 : 0));
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = ctx.fillStyle;
      ctx.stroke();
    }
  }
  ctx.restore();
}
