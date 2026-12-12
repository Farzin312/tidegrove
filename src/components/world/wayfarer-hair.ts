/**
 * Tidegrove Wayfarer — five hairstyles sculpted from overlapping, asymmetric locks (see `wayfarer-locks`): a fitted scalp
 * with a soft hairline hidden under layered fringes, locks that sweep from a parting or whorl, fall in S-waves and roll
 * into curls at the tips. Each style is two or three draw calls (scalp + locks, plus a swaying back fall for long hair).
 */
import * as THREE from "three";
import type { WayfarerHairStyle } from "@/contracts/avatar";
import { canvasTexture, mesh, pivot, rnd, scatter, type Vec3Tuple } from "./sanctuary-kit";
import { BEAD, Strands, TAU } from "./wayfarer-forms";
import { CENTER, Locks, hairline, onSkull, scalpGeometry, type Lock } from "./wayfarer-locks";

/** Texture height for hair, tied to head height (y -0.7 .. 0.16): the gloss band rings the head at one level, a softer one shines mid-length. */
const sheen = (y: number) => (y + 0.7) / 0.86;
const bandAt = (y: number) => (1 - sheen(y)) * 256;

/** Strand streaks, the broken "angel ring" of light below the crown, a fainter mid-length gloss and deeper tips. */
export const hairTexture = () => {
  const tex = canvasTexture("fx:wayfarer-hair-v2", 128, 256, (c) => {
    c.fillStyle = "rgb(196,196,196)"; c.fillRect(0, 0, 128, 256); c.shadowBlur = 0;
    const shade = c.createLinearGradient(0, 0, 0, 256);
    shade.addColorStop(0, "rgba(0,0,0,0.1)"); shade.addColorStop(0.1, "rgba(0,0,0,0)"); shade.addColorStop(0.55, "rgba(0,0,0,0.04)"); shade.addColorStop(1, "rgba(0,0,0,0.26)");
    c.fillStyle = shade; c.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 30; i += 1) { c.fillStyle = `rgba(0,0,0,${0.04 + rnd(i) * 0.1})`; c.fillRect(rnd(i + 40) * 128, 0, 1 + rnd(i + 9) * 2.2, 256); }
    for (let i = 0; i < 14; i += 1) { c.fillStyle = `rgba(255,255,255,${0.05 + rnd(i + 70) * 0.08})`; c.fillRect(rnd(i + 90) * 128, 0, 1, 256); }
    const gloss = (y: number, h: number, alpha: number, seed: number) => {
      for (let x = 0; x < 128; x += 4) {
        const top = y - h * (0.45 + rnd(x + seed) * 0.4), bottom = y + h * (0.35 + rnd(x + seed + 3) * 0.65), w = 3 + rnd(x + seed + 7) * 3;
        const g = c.createLinearGradient(0, top, 0, bottom);
        g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.3, `rgba(255,255,255,${alpha})`); g.addColorStop(0.6, `rgba(255,255,255,${alpha * 0.8})`); g.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = g;
        c.beginPath(); c.moveTo(x, top); c.lineTo(x + w, top + h * 0.3); c.lineTo(x + w * 0.5, bottom); c.closePath(); c.fill();
      }
    };
    gloss(bandAt(0.045), 20, 1, 0);
    gloss(bandAt(-0.3), 16, 0.5, 50);
  });
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
};

export interface HairParts { root: THREE.Group; tail: THREE.Group; mat: THREE.Material; pin: THREE.Material }

const J = (i: number, span: number) => (rnd(i) - 0.5) * span;

/** Fills `root` (rigid with the head) and `tail` (a pivot at the nape that sways) for one style. `covered`: a hat or hood sits on top. */
export function buildHair(style: WayfarerHairStyle, covered: boolean, { root, tail, mat, pin }: HairParts): void {
  const locks = new Locks(sheen, style === "curly_crown" ? 9 : 8), sway = new Locks(sheen);
  const add = (f: Lock, into = locks) => {
    if (!covered) { into.add(f); return; }
    // under a hat or hood: flatten the crown and tuck the back layers in so nothing pokes through the fabric
    const back = into === locks && Math.abs(f.az) > 1.7, side = into === locks && Math.abs(f.az) > 1.3;
    into.add({ ...f, lift: Math.min(f.lift ?? 0.04, 0.03), bulge: 0, ...(side ? { out: 0, flare: 0, curl: Math.min(f.curl ?? 0, 0.8) } : {}), ...(back ? { tip: Math.max(f.tip, -0.1), swing: 0, fwd: 0.02, curlDir: Math.PI } : {}) });
  };
  const scalp = (front: number, side: number, back: number, grow = 1) => mesh(root, scalpGeometry(hairline(front, side, back), sheen, grow), mat);
  /** Locks radiating from the crown whorl, twirling as they fall: top volume that hides the scalp. */
  const crown = (n: number, tip: number, lift: number, w: number, skipFront: number, twirl: number, seed: number) => {
    if (covered) return;
    for (let i = 0; i < n; i += 1) {
      const az = -Math.PI + ((i + 0.5) / n) * TAU + J(seed + i, 0.3);
      if (Math.abs(az) < skipFront) continue;
      add({ az, tip: tip + J(seed + i + 11, 0.03), w: w * (0.85 + rnd(seed + i + 5) * 0.3), th: w * 0.3, lift, bulge: 0.012, sweep: twirl * (0.6 + rnd(seed + i + 7) * 0.6), from: 0.04, exit: 1.5, root: 0.8, curl: 0.7, curlLen: 0.03, curlDir: 0.4 });
    }
  };

  if (style === "windswept") {
    scalp(1.0, 1.45, 2.15);
    // a wind-tossed fringe blowing toward the figure's left: broad and narrow layers of uneven length, each hooking downwind
    for (const [i, [az, tip, w, curl]] of ([[-0.86, -0.07, 0.05, 1.0], [-0.6, 0.012, 0.058, 1.2], [-0.33, 0.018, 0.062, 1.1], [-0.06, -0.019, 0.044, 1.05], [0.22, 0.022, 0.064, 1.0], [0.5, 0.004, 0.058, 1.25], [0.78, -0.05, 0.05, 1.1], [0.98, -0.095, 0.046, 0.9]] as const).entries()) {
      add({ az, tip, w, th: 0.02, lift: 0.04, bulge: 0.03, sweep: -0.5 + J(i, 0.2), from: 0.25 + rnd(i + 3) * 0.2, root: 0.7, curl, curlLen: 0.03, curlDir: 1.35 + J(i + 8, 0.4) });
    }
    // face-framing side locks: the downwind side flicks out, the upwind side curls in toward the cheek
    add({ az: 1.12, tip: -0.12, w: 0.058, lift: 0.055, sweep: -0.35, from: 0.4, fwd: 0.022, out: 0.012, curl: 1.6, curlLen: 0.045, curlDir: 0.35 });
    add({ az: 1.38, tip: -0.098, w: 0.074, lift: 0.06, sweep: -0.25, from: 0.35, out: 0.018, curl: 1.8, curlLen: 0.04, curlDir: 0.7 });
    add({ az: -1.1, tip: -0.142, w: 0.056, lift: 0.05, sweep: 0.2, from: 0.45, fwd: 0.03, curl: 1.3, curlLen: 0.04, curlDir: 1.4 });
    add({ az: -1.4, tip: -0.105, w: 0.07, lift: 0.055, sweep: 0.25, from: 0.4, out: 0.01, curl: 1.4, curlLen: 0.04, curlDir: 0.9 });
    // two tiers of layered back locks, upper ones flipping out, lower ones longer and covering the nape
    for (const [i, az] of [1.82, 2.28, 2.74, 3.2, -2.62, -2.16, -1.74].entries()) {
      add({ az, tip: covered ? -0.07 : -0.08 - rnd(i + 30) * 0.02, w: 0.085, th: 0.026, lift: 0.06, bulge: 0.01, sweep: 0.3, from: 0.3, swing: 0.012, curl: covered ? 0.6 : 1.35, curlLen: 0.04, curlDir: 0.3 + J(i + 2, 0.6) });
    }
    for (const [i, az] of [2.04, 2.52, 2.98, -2.86, -2.38, -1.96].entries()) {
      add({ az, tip: covered ? -0.12 : -0.15 - rnd(i + 40) * 0.025, w: 0.078, th: 0.024, lift: 0.045, sweep: 0.2, from: 0.95, out: 0.012, swing: 0.016, curl: covered ? 0.8 : 1.6, curlLen: 0.042, curlDir: 0.5 + J(i + 20, 0.8) });
    }
    crown(9, -0.03, 0.095, 0.09, 0.8, 0.8, 60);
    if (!covered) {
      // Fine crossing locks break the solid outline of the fringe without hiding the iris.
      add({ az: -0.13, from: 0.45, tip: -0.037, w: 0.013, th: 0.006, sweep: -0.64, lift: 0.137, curl: 0.5, curlLen: 0.027, curlDir: 1.3 });
      add({ az: 0.55, from: 0.49, tip: -0.014, w: 0.018, th: 0.006, sweep: -0.75, lift: 0.14, curl: 0.9, curlLen: 0.032, curlDir: 1.1 });
      locks.ribbon([[-0.064, 0.096, 0.005], [-0.038, 0.139, 0.012], [0.017, 0.146, 0.042], [0.058, 0.134, 0.05], [0.087, 0.137, 0.066]], 0.018, 0.009, { root: 0.65, taper: 1.3 });
    }
  } else if (style === "long_flow") {
    const part = -0.2;
    scalp(1.04, 1.5, 2.2);
    // an off-centre parting: a curtain fringe parting over the brow, the fuller side sweeping across the forehead
    const curtain: Array<[az: number, tip: number, w: number, from: number, curl: number, dir: number]> = [
      [-0.44, 0.016, 0.056, 0.74, 1.0, -1.4], [-0.72, -0.03, 0.06, 0.62, 1.2, -1.2], [-0.98, -0.085, 0.06, 0.5, 1.3, -0.9],
      [-0.02, 0.024, 0.058, 0.76, 0.9, 1.5], [0.26, 0.01, 0.064, 0.68, 1.05, 1.4], [0.55, -0.012, 0.066, 0.58, 1.2, 1.3], [0.82, -0.065, 0.064, 0.48, 1.3, 1.1],
    ];
    for (const [az, tip, w, from, curl, dir] of curtain) add({ az, sweep: part - az, tip, w, th: 0.019, lift: 0.035, bulge: 0.02, from, root: 0.75, curl, curlLen: 0.036, curlDir: dir });
    // long framing locks falling in soft S-waves past the collarbones, three on the fuller side, two on the other
    const frame: Array<[az: number, tip: number, w: number, fwd: number, out: number, phase: number, curl: number, dir: number]> = [
      [0.98, -0.39, 0.072, 0.07, 0.025, 0.3, 1.6, 0.4], [1.22, -0.31, 0.084, 0.05, 0.04, 2.2, 1.4, -0.5], [1.48, -0.26, 0.09, 0.025, 0.045, 4.0, 1.3, 0.3],
      [-1.04, -0.35, 0.072, 0.066, 0.025, 1.2, 1.5, -0.5], [-1.34, -0.28, 0.088, 0.032, 0.045, 3.3, 1.3, 0.4],
    ];
    for (const [i, [az, tip, w, fwd, out, phase, curl, dir]] of frame.entries()) {
      add({ az, sweep: (part - az) * 0.8, tip: covered ? tip * 0.9 : tip, w, th: 0.018, cup: 0.4, lift: 0.06, bulge: 0.01, from: 0.3 + rnd(i) * 0.12, fwd, out, wave: 0.016, waves: 1.15 + rnd(i + 4) * 0.3, phase, curl, curlLen: 0.07, curlDir: dir, root: 0.7, taper: 2.6 });
    }
    // layered crown locks from the parting line over the sides and back, so the top reads as hair rather than a cap
    if (!covered) for (const [i, az] of [1.66, 2.08, 2.52, -1.62, -2.04, -2.5, 2.96].entries()) {
      add({ az, sweep: (part - az) * 0.55, tip: -0.12 - rnd(i + 9) * 0.03, w: 0.1, th: 0.022, lift: 0.06, bulge: 0.01, cup: 0.4, from: 0.06 + rnd(i + 2) * 0.1, exit: 1.6, out: 0.01, curl: 0.9, curlLen: 0.035, curlDir: 0.3, root: 0.8 });
    }
    // the waist-length fall behind: wide, wavy locks fanning over the shoulders, every tip rolling a different way
    for (let i = -5; i <= 5; i += 1) {
      const az = Math.PI + i * 0.27 + J(i + 20, 0.06);
      add({ az, tip: -0.6 + Math.abs(i) * 0.026 - rnd(i + 24) * 0.04, w: 0.11, th: 0.019, cup: 0.42, lift: 0.05, from: covered ? 0.95 : 0.4 + rnd(i + 3) * 0.12, fwd: -0.065 * Math.cos(i * 0.27), out: Math.abs(i) > 2 ? 0.032 : 0.006, flare: 0.022, wave: 0.02, waves: 1.1 + rnd(i + 8) * 0.5, phase: rnd(i + 12) * TAU, curl: 1.0 + rnd(i + 14) * 0.7, curlLen: 0.09, curlDir: J(i + 16, 1.8), root: 0.75, taper: 3.2 }, sway);
    }
    for (let i = -3; i <= 2; i += 1) {
      const az = Math.PI + (i + 0.5) * 0.3;
      add({ az, tip: -0.52 - rnd(i + 44) * 0.04, w: 0.094, th: 0.018, cup: 0.42, lift: 0.035, from: covered ? 1.0 : 0.55, fwd: -0.07 * Math.cos(az - Math.PI), out: 0.008, wave: 0.018, waves: 1.3, phase: rnd(i + 46) * TAU, curl: 1.3, curlLen: 0.08, curlDir: J(i + 48, 1.6), root: 0.75, taper: 3 }, sway);
    }
  } else if (style === "short_crop") {
    scalp(1.0, 1.42, 2.05);
    // a cropped, tousled cut: an uneven fringe clear of the eyes whose tips hook alternately, close sides and a tucked nape
    for (const [i, [az, tip, w]] of ([[-0.76, -0.01, 0.05], [-0.48, 0.03, 0.062], [-0.18, 0.012, 0.066], [0.12, 0.038, 0.06], [0.4, 0.016, 0.064], [0.68, 0.034, 0.054], [0.9, -0.02, 0.046]] as const).entries()) {
      add({ az, tip, w, th: 0.022, lift: 0.08, sweep: -0.5 + J(i, 0.3), from: 0.3 + rnd(i + 5) * 0.15, root: 0.75, curl: 0.9 + rnd(i + 9) * 0.4, curlLen: 0.028, curlDir: i % 2 ? -1.2 : 1.4 });
    }
    add({ az: 1.1, tip: -0.064, w: 0.036, lift: 0.035, from: 0.6, curl: 1.0, curlLen: 0.025, curlDir: 2.4 });
    add({ az: -1.08, tip: -0.058, w: 0.036, lift: 0.035, from: 0.6, curl: 1.0, curlLen: 0.025, curlDir: -2.4 });
    for (const az of [1.42, -1.4]) add({ az, tip: -0.035, w: 0.068, lift: 0.045, sweep: 0.3 * Math.sign(az), from: 0.4, curl: 1.1, curlLen: 0.028, curlDir: 0.6 });
    for (const [i, az] of [1.8, 2.25, 2.7, 3.14, -2.7, -2.25, -1.8].entries()) add({ az, tip: -0.066 - rnd(i + 20) * 0.02, w: 0.086, th: 0.026, lift: 0.045, sweep: 0.25, from: 0.35, curl: 1.0, curlLen: 0.03, curlDir: 2.8 });
    for (const [i, az] of [2.2, 2.75, 3.14, -2.75, -2.2].entries()) add({ az, tip: -0.098 - rnd(i + 30) * 0.012, w: 0.062, th: 0.02, lift: 0.025, from: 1.2, curl: 0.8, curlLen: 0.022, curlDir: 3.0 });
    crown(11, 0.03, 0.1, 0.085, 0.72, 1.1, 80);
  } else if (style === "curly_crown") {
    scalp(1.0, 1.45, 2.1, 1.03);
    // a cloud of springy ringlets in rings around the head; each lock hangs a little, then coils a different way
    const ring = (pol: number, n: number, lift: number, drop: number, skipFront: number, seed: number) => {
      for (let i = 0; i < n; i += 1) {
        const az = -Math.PI + ((i + 0.5) / n) * TAU + J(seed + i, 0.35);
        if (Math.abs(az) < skipFront) continue;
        const front = Math.abs(az) < 1.3, d = front ? drop * 0.4 : drop;
        add({ az, tip: onSkull(az, pol, lift)[1] - d - rnd(seed + i + 3) * 0.02, w: 0.068 + rnd(seed + i + 5) * 0.016, th: 0.026, lift, from: Math.max(0.03, pol - 0.4), exit: pol, sweep: J(seed + i + 6, 0.8), out: 0.008, curl: 4.2 + rnd(seed + i + 7) * 1.0, curlLen: 0.062 + rnd(seed + i + 8) * 0.02, curlDir: J(seed + i + 9, 3.2), wave: 0.006, waves: 1.5, root: 0.65, cup: 0.3, taper: 2.4, blunt: 0.14 });
      }
    };
    if (!covered) { ring(0.35, 7, 0.15, 0.015, 0, 100); ring(0.8, 11, 0.13, 0.02, 0, 120); }
    ring(1.2, 13, covered ? 0.03 : 0.11, covered ? 0.02 : 0.03, covered ? 1.0 : 0, 140);
    ring(1.62, 11, 0.07, 0.06, 0.95, 160);
    // fringe curls tumbling over the forehead, clear of the eyes
    for (const [i, az] of [-0.56, -0.2, 0.16, 0.5].entries()) {
      add({ az, tip: 0.012 - rnd(i + 180) * 0.02, w: 0.064, th: 0.025, lift: covered ? 0.03 : 0.1, from: 0.45, exit: 1.2, sweep: J(i + 184, 0.6), curl: 4.0 + rnd(i + 186) * 0.8, curlLen: 0.055, curlDir: (i % 2 ? 1 : -1) * (0.9 + rnd(i + 188)), root: 0.65, cup: 0.3, taper: 2.4, blunt: 0.14 });
    }
  } else {
    // braided_bun: hair drawn up to a pinned knot, a side-swept fringe and two fine wavy framing wisps
    scalp(1.04, 1.5, 2.25);
    for (const [i, [az, tip, sweep]] of ([[-0.66, -0.05, -0.22], [-0.34, 0.03, -0.34], [0.04, -0.028, 0.42], [0.36, 0.03, 0.36], [0.68, -0.06, 0.26]] as const).entries()) {
      add({ az, tip, w: 0.062, th: 0.019, sweep, lift: 0.035, bulge: 0.02, from: 0.5, root: 0.72, curl: Math.abs(az) < 0.5 && Math.abs(az) > 0.2 ? 0.7 : 1.1, curlLen: 0.032, curlDir: Math.sign(az + 0.12) * (1.3 + J(i, 0.3)) });
    }
    add({ az: 1.04, tip: -0.2, w: 0.03, th: 0.012, lift: 0.04, from: 0.7, fwd: 0.02, wave: 0.008, waves: 1.3, curl: 1.8, curlLen: 0.03, curlDir: 0.4 });
    add({ az: -1.0, tip: -0.17, w: 0.028, th: 0.012, lift: 0.04, from: 0.7, fwd: 0.022, wave: 0.008, waves: 1.1, phase: 2, curl: 1.6, curlLen: 0.03, curlDir: -0.2 });
    const knot: Vec3Tuple = covered ? [0, -0.055, -0.135] : [0, 0.118, -0.082], r = covered ? 0.042 : 0.052;
    for (const az of [1.3, 1.72, 2.14, 2.56, 2.92, Math.PI, -2.92, -2.56, -2.14, -1.72, -1.3]) {
      const low = Math.abs(az) > 2 ? 2.25 : 1.8, up = [low, low - 0.3, low - 0.6, 1.15].map((pol, k) => onSkull(az, pol, [-0.01, 0.02, 0.035, 0.045][k]));
      const c2 = onSkull(az * 0.96, covered ? 1.6 : 0.62, 0.05);
      locks.ribbon(covered ? [onSkull(az, 0.5, 0.03), up[3], c2, knot] : [...up, c2, knot], 0.082, 0.018, { root: 0.85, taper: 3, cup: 0.35 });
    }
    if (!covered) for (const az of [2.7, -2.5]) add({ az, tip: -0.105, w: 0.026, th: 0.01, lift: 0.02, from: 1.7, curl: 1.4, curlLen: 0.022, curlDir: az > 0 ? 1.2 : -1.2 });
    const bun = pivot(root, knot), coil = new Strands(new THREE.Vector3());
    for (const k of [0, 1]) {
      coil.lock(Array.from({ length: 13 }, (_, i): Vec3Tuple => {
        const q = i / 12, lat = -1.05 + q * 2.3, a = q * TAU * 1.6 + k * Math.PI;
        return [Math.cos(a) * Math.cos(lat) * r, Math.sin(lat) * r * 0.86, Math.sin(a) * Math.cos(lat) * r];
      }), r * 1.15, r * 0.55, { segs: 30, root: 0.7 });
    }
    mesh(bun, coil.build(), mat);
    scatter(bun, BEAD, mat, 12, (i, o) => {
      const a = (i / 12) * TAU;
      o.position.set(Math.cos(a) * r * 0.92, -r * 0.62, Math.sin(a) * r * 0.92);
      o.rotation.set(0, -a, i % 2 ? 0.55 : -0.55);
      o.scale.set(r * 0.36, r * 0.2, r * 0.22);
    }, true);
    mesh(bun, new THREE.CapsuleGeometry(0.0035, r * 3.6, 3, 6).rotateZ(1.12), pin, [0, r * 0.1, 0]);
    mesh(bun, BEAD, pin, [-r * 1.72, r * 0.86, 0]).scale.setScalar(0.011);
    mesh(bun, BEAD, pin, [r * 1.72, -r * 0.74, 0]).scale.setScalar(0.006);
  }
  mesh(root, locks.build(), mat);
  if (sway.count) { const tailGeo = sway.build(); tailGeo.translate(-tail.position.x, -tail.position.y, -tail.position.z); mesh(tail, tailGeo, mat); }
}

/** Brow strokes that sit on the brow ridge and take the hair colour. */
export function browGeometry(point: (sx: number, sy: number) => Vec3Tuple, weight = 1): THREE.BufferGeometry {
  const s = new Strands(CENTER, 5), arch = weight > 1 ? 0.085 : 0.1;
  for (const sx of [-1, 1]) s.lock([point(sx * 0.2, 0.04 + (weight > 1 ? -0.012 : 0)), point(sx * 0.36, arch), point(sx * 0.52, arch + 0.004), point(sx * 0.66, 0.06)], 0.0062 * weight, 0.003, { root: 0.8, segs: 8, taper: 1.6 });
  return s.build();
}
