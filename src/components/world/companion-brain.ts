/**
 * Tidegrove Sanctuary — the behaviour "brain" shared by every living companion (Sproutling, Pip the Bee, Bramble the
 * Crow, Barnaby the Mole), whether it is the Wayfarer's familiar or a realm-station keeper.
 *
 * Pure and deterministic (seeded, no Three.js): a small act scheduler picks species-specific occupations while the
 * companion is alone, greets a subject (the Wayfarer, or a close camera) the moment it comes near, keeps attending with
 * nods, head tilts and prop gestures while it stays, and eventually settles down when left alone for a while. Each act
 * writes a target `CritterPose`; the brain eases the rendered pose toward it so every change has weight and follow-through.
 * Calm (quiet mode / prefers-reduced-motion) drops flourishes, shrinks oscillations and slows transitions.
 */

export type CritterSpecies = "sproutling" | "pip" | "bramble" | "barnaby";
export const CRITTER_SPECIES: readonly CritterSpecies[] = ["sproutling", "pip", "bramble", "barnaby"];

/** Generic articulated pose, in rig units (the rig stands 1 unit tall) and radians. Each species maps it to its own bones. */
export interface CritterPose {
  /** Whole-body lift off the feet (hops, hover). */
  lift: number;
  /** Body lean forward (+) / back (-) about the hips; feet stay planted. */
  pitch: number;
  roll: number;
  /** Extra body yaw (twirls, hop-turns) on top of the facing chosen by the owner. */
  turn: number;
  /** Squash (+) / stretch (-), volume-preserving. */
  squash: number;
  headYaw: number;
  headPitch: number;
  headRoll: number;
  /** Arm (or wing) raise out to the side, 0 = resting at the side, 1 = overhead. */
  armL: number;
  armR: number;
  /** Arm (or wing) reach forward, radians. */
  reachL: number;
  reachR: number;
  /** Gait phase (radians) and stride strength 0..1, driven by real displacement so feet never skate. */
  stride: number;
  step: number;
  /** Sit / settle / perch-fluff 0..1. */
  sit: number;
  /** Wing beat rate multiplier (Pip buzz, Bramble flight) and wing spread 0..1. */
  wingRate: number;
  wingSpread: number;
  /** 0 open .. 1 closed. */
  blink: number;
  /** 0 closed smile .. 1 open (beak open for Bramble). */
  mouth: number;
  /** Species prop emphasis 0..1: lantern glow, compass spin, satchel flap, bulb offered. */
  prop: number;
  /** Drift away from the home spot, in the owner's facing frame (rig units; +z toward the subject when facing it). */
  driftX: number;
  driftY: number;
  driftZ: number;
}

const POSE_KEYS = [
  "lift", "pitch", "roll", "turn", "squash", "headYaw", "headPitch", "headRoll", "armL", "armR", "reachL", "reachR",
  "stride", "step", "sit", "wingRate", "wingSpread", "blink", "mouth", "prop", "driftX", "driftY", "driftZ",
] as const satisfies ReadonlyArray<keyof CritterPose>;
/** Fields copied straight through instead of eased: phases and snaps. */
const UNSMOOTHED = new Set<keyof CritterPose>(["stride", "blink"]);

export function neutralPose(out: CritterPose = {} as CritterPose): CritterPose {
  for (const k of POSE_KEYS) out[k] = 0;
  out.wingRate = 1;
  return out;
}

export type ActKind = "rest" | "occupy" | "flourish" | "greet" | "attend" | "settle";
export interface Act {
  id: string;
  kind: ActKind;
  /** Seconds [min, max]. */
  span: readonly [number, number];
  /** How strongly the head (and body) track the subject during this act, 0..1. */
  look: number;
  /** Writes the act on top of the idle base. `u` progress 0..1, `t` clock, `a` motion amplitude (1, or less when calm), `s` per-instance seed 0..1. */
  drive(p: CritterPose, u: number, t: number, a: number, s: number): void;
}

const TAU = Math.PI * 2;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => { const v = clamp01(x); return v * v * (3 - 2 * v); };
/** Ease in over the first `edge` of an act and out over its last `edge`. */
export const bell = (u: number, edge = 0.18) => smooth(u / edge) * smooth((1 - u) / edge);
/** A quick hop arc for `u` within [a, b]. */
const hop = (u: number, a: number, b: number) => (u > a && u < b ? Math.sin(((u - a) / (b - a)) * Math.PI) : 0);

// ───────────────────────── Shared acts ─────────────────────────
const rest = (id: string, look = 0): Act => ({
  id, kind: "rest", span: [2.4, 4.6], look,
  drive(p, u, t, a, s) {
    p.headYaw += Math.sin(t * 0.37 + s * 6) * 0.42 * a;
    p.headRoll += Math.sin(t * 0.53 + s * 4) * 0.07 * a;
    p.roll += Math.sin(t * 0.61 + s) * 0.025 * a;
  },
});
const lookAround: Act = {
  id: "look-around", kind: "rest", span: [3, 4.4], look: 0,
  drive(p, u, t, a, s) {
    const side = s < 0.5 ? 1 : -1, e = bell(u, 0.12);
    p.headYaw += side * Math.sin(u * TAU) * 0.75 * e;
    p.headRoll += side * Math.sin(u * TAU) * 0.18 * e;
    p.headPitch += -0.12 * e * Math.max(0, Math.cos(u * TAU * 2)) * a;
  },
};
const nod: Act = {
  id: "nod", kind: "attend", span: [1.6, 2.2], look: 1,
  drive(p, u, _t, a) {
    const e = bell(u, 0.15);
    p.headPitch += Math.max(0, Math.sin(u * TAU * 2)) * 0.32 * e * Math.max(0.5, a);
    p.mouth += 0.45 * e;
  },
};
const tilt: Act = {
  id: "tilt", kind: "attend", span: [1.8, 2.8], look: 1,
  drive(p, u, _t, a, s) {
    const e = bell(u, 0.25), side = s < 0.5 ? 1 : -1;
    p.headRoll += side * 0.36 * e;
    p.pitch += 0.06 * e;
    p.lift += hop(u, 0.55, 0.7) * 0.03 * a;
  },
};
const watch: Act = { ...rest("watch", 1), kind: "attend", span: [2.2, 3.6] };
const settle = (id: string, extra: (p: CritterPose, e: number, t: number, a: number) => void): Act => ({
  id, kind: "settle", span: [7, 11], look: 0,
  drive(p, u, t, a) {
    const e = bell(u, 0.12);
    p.sit += e;
    p.blink = Math.max(p.blink, 0.55 * e + 0.45 * e * smooth(Math.sin(t * 0.9) * 2));
    p.headPitch += 0.14 * e;
    p.squash += Math.sin(t * 1.1) * 0.015 * e;
    extra(p, e, t, a);
  },
});

// ───────────────────────── Species repertoires ─────────────────────────
export interface Repertoire { rest: Act[]; occupy: Act[]; flourish: Act[]; greet: Act[]; attend: Act[]; settle: Act[] }

const sproutling: Repertoire = {
  rest: [rest("rest"), lookAround],
  occupy: [
    { id: "polish-lantern", kind: "occupy", span: [3.2, 4.4], look: 0, drive(p, u, t, a) {
      const e = bell(u); p.armR += 0.32 * e; p.reachR += 0.7 * e; p.reachL += 0.85 * e; p.armL += 0.15 * e;
      p.reachL += Math.sin(t * 9) * 0.16 * e * a; p.headPitch += 0.32 * e; p.headYaw += -0.2 * e; p.prop += e; p.mouth += 0.3 * e;
    } },
    { id: "tip-hat", kind: "occupy", span: [2.2, 2.8], look: 0, drive(p, u, _t, a) {
      const e = bell(u, 0.25); p.armL += 0.92 * e; p.reachL += 0.35 * e; p.headPitch += (0.25 * hop(u, 0.35, 0.75) - 0.06) * e;
      p.headRoll += 0.12 * e; p.lift += hop(u, 0.7, 0.9) * 0.025 * a; p.mouth += 0.5 * e;
    } },
    { id: "sniff-flower", kind: "occupy", span: [3.4, 4.2], look: 0, drive(p, u, t, a) {
      const e = bell(u, 0.2), down = smooth(u / 0.25) * (1 - smooth((u - 0.72) / 0.1));
      p.pitch += 0.32 * down; p.headPitch += 0.4 * down + Math.sin(t * 15) * 0.035 * down * a; p.reachL += 0.3 * down;
      p.blink = Math.max(p.blink, 0.7 * down); p.lift += hop(u, 0.8, 0.95) * 0.06 * a; p.mouth += hop(u, 0.78, 1) * e;
    } },
    { id: "stretch", kind: "occupy", span: [2.6, 3.2], look: 0, drive(p, u) {
      const e = bell(u, 0.3); p.armL += 0.95 * e; p.armR += 0.6 * e; p.squash -= 0.07 * e; p.lift += 0.02 * e;
      p.blink = Math.max(p.blink, e); p.mouth += e; p.headPitch -= 0.25 * e;
    } },
  ],
  flourish: [{ id: "twirl", kind: "flourish", span: [1.6, 1.9], look: 0, drive(p, u) {
    const e = bell(u, 0.1); p.turn += TAU * smooth(u); p.lift += Math.sin(u * Math.PI) * 0.07; p.armL += 0.55 * e; p.armR += 0.35 * e; p.mouth += e;
  } }],
  greet: [{ id: "wave", kind: "greet", span: [2.2, 2.8], look: 1, drive(p, u, t, a) {
    const e = bell(u, 0.15); p.armL += 0.9 * e; p.headRoll += Math.sin(t * 10) * 0.05 * e * a; p.armL += Math.sin(t * 11) * 0.12 * e * a;
    p.lift += Math.abs(Math.sin(t * 7)) * 0.035 * e * a; p.mouth += e; p.pitch -= 0.07 * e;
  } }],
  attend: [nod, tilt, watch, { id: "offer-lantern", kind: "attend", span: [2.2, 3], look: 1, drive(p, u) {
    const e = bell(u, 0.22); p.armR += 0.5 * e; p.reachR += 0.85 * e; p.prop += e; p.mouth += 0.7 * e; p.pitch += 0.05 * e;
  } }],
  settle: [settle("sit", (p, e) => { p.armR -= 0.05 * e; p.reachR += 0.25 * e; })],
};

const pip: Repertoire = {
  rest: [rest("hover"), lookAround],
  occupy: [
    { id: "tend-roses", kind: "occupy", span: [4.2, 5.6], look: 0, drive(p, u, t, a, s) {
      const e = bell(u, 0.24), side = s < 0.5 ? -1 : 1, work = smooth((u - 0.3) / 0.1) * (1 - smooth((u - 0.82) / 0.1));
      p.driftX += side * (0.45 + s * 0.3) * e; p.driftY += (-0.05 - 0.2 * work) * e; p.driftZ += (0.1 - s * 0.2) * e;
      p.pitch += 0.45 * work; p.headPitch += 0.35 * work; p.reachL += 0.8 * work; p.reachR += 0.8 * work;
      p.reachR += Math.sin(t * 12) * 0.2 * work * a; p.mouth += 0.4 * work;
    } },
    { id: "rummage-satchel", kind: "occupy", span: [2.8, 3.6], look: 0, drive(p, u, t, a) {
      const e = bell(u, 0.2); p.headPitch += 0.45 * e; p.headYaw += 0.45 * e; p.reachL += 0.45 * e; p.armL -= 0.2 * e;
      p.reachL += Math.sin(t * 13) * 0.18 * e * a; p.prop += e; p.roll += 0.12 * e;
    } },
    { id: "hover-nap", kind: "occupy", span: [3.6, 5], look: 0, drive(p, u, t, a) {
      const e = bell(u, 0.2); p.blink = Math.max(p.blink, e); p.headPitch += 0.22 * e; p.wingRate -= 0.35 * e;
      p.lift += Math.sin(t * 1.3) * 0.035 * e * a - 0.06 * e; p.armL -= 0.25 * e; p.armR -= 0.25 * e;
    } },
  ],
  flourish: [{ id: "loop", kind: "flourish", span: [2, 2.4], look: 0, drive(p, u) {
    const w = smooth(u) * TAU; p.driftZ += Math.sin(w) * 0.22; p.driftY += (1 - Math.cos(w)) * 0.2;
    p.pitch -= Math.sin(w) * 0.6; p.wingRate += 0.5 * bell(u); p.mouth += bell(u);
  } }],
  greet: [{ id: "zip-and-wave", kind: "greet", span: [2.4, 3], look: 1, drive(p, u, t, a) {
    const e = bell(u, 0.15); p.driftZ += 0.3 * e; p.driftY += 0.06 * e; p.armL += 0.75 * e; p.armR += 0.75 * e;
    p.armL += Math.sin(t * 12) * 0.14 * e * a; p.armR += Math.sin(t * 12 + 1) * 0.14 * e * a; p.mouth += e; p.wingRate += 0.45 * e;
    p.lift += Math.abs(Math.sin(t * 6)) * 0.04 * e * a;
  } }],
  attend: [nod, tilt, watch, { id: "pat-satchel", kind: "attend", span: [2, 2.6], look: 1, drive(p, u, t, a) {
    const e = bell(u, 0.2); p.reachL += 0.5 * e + Math.sin(t * 9) * 0.1 * e * a; p.prop += e; p.mouth += 0.8 * e; p.roll -= 0.1 * e;
  } }],
  settle: [settle("perch-low", (p, e) => { p.lift -= 0.1 * e; p.wingRate -= 0.45 * e; p.armL -= 0.25 * e; p.armR -= 0.25 * e; })],
};

const bramble: Repertoire = {
  rest: [rest("perch"), lookAround],
  occupy: [
    { id: "preen", kind: "occupy", span: [2.8, 3.6], look: 0, drive(p, u, t, a, s) {
      const e = bell(u, 0.22), side = s < 0.5 ? 1 : -1;
      p.headYaw += side * 1.25 * e; p.headPitch += 0.55 * e + Math.sin(t * 17) * 0.07 * e * a; p.headRoll += side * 0.25 * e;
      if (side > 0) p.armL += 0.22 * e; else p.armR += 0.22 * e; p.blink = Math.max(p.blink, 0.6 * e);
    } },
    { id: "consult-compass", kind: "occupy", span: [3.6, 4.6], look: 0, drive(p, u) {
      const e = bell(u, 0.18), sky = smooth((u - 0.55) / 0.15);
      p.armR += 0.55 * e; p.reachR += 0.75 * e; p.headPitch += (0.28 - 0.85 * sky) * e; p.headYaw -= 0.3 * e * (1 - sky);
      p.headRoll += 0.2 * e; p.prop += e;
    } },
    { id: "stargaze", kind: "occupy", span: [3, 4], look: 0, drive(p, u, t, a) {
      const e = bell(u, 0.25); p.headPitch -= 0.8 * e; p.headRoll += 0.16 * e; p.pitch -= 0.1 * e; p.headYaw += Math.sin(t * 0.8) * 0.2 * e * a;
    } },
    { id: "hop-turn", kind: "occupy", span: [2.2, 2.8], look: 0, drive(p, u, _t, a, s) {
      const side = s < 0.5 ? 1 : -1;
      p.lift += (hop(u, 0.1, 0.3) + hop(u, 0.45, 0.65)) * 0.07 * Math.max(0.25, a);
      p.turn += side * (smooth((u - 0.1) / 0.2) * 0.5 + smooth((u - 0.45) / 0.2) * 0.4) * (1 - smooth((u - 0.85) / 0.15));
      p.wingSpread += (hop(u, 0.1, 0.3) + hop(u, 0.45, 0.65)) * 0.25 * a;
    } },
  ],
  flourish: [{ id: "ruffle", kind: "flourish", span: [1.2, 1.5], look: 0, drive(p, u, t) {
    const e = bell(u, 0.2); p.roll += Math.sin(t * 34) * 0.1 * e; p.squash += 0.06 * e + Math.sin(t * 34) * 0.03 * e;
    p.wingSpread += 0.28 * e; p.blink = Math.max(p.blink, e);
  } }],
  greet: [{ id: "spread-and-caw", kind: "greet", span: [2.2, 2.8], look: 1, drive(p, u, t, a) {
    const e = bell(u, 0.15), flap = Math.max(0, Math.sin(u * TAU * 2)) * e;
    p.armL += 0.8 * flap; p.armR += 0.8 * flap; p.wingSpread += flap; p.mouth += hop(u, 0.15, 0.45) + hop(u, 0.55, 0.85);
    p.lift += hop(u, 0.2, 0.4) * 0.05 * a; p.headPitch += Math.sin(t * 9) * 0.08 * e * a; p.pitch -= 0.06 * e;
  } }],
  attend: [nod, { ...tilt, id: "head-cock", drive(p, u, t, a, s) { tilt.drive(p, u, t, a, s); p.headRoll += (s < 0.5 ? 1 : -1) * 0.18 * bell(u, 0.25); } }, watch,
    { id: "show-the-way", kind: "attend", span: [2.4, 3.2], look: 1, drive(p, u) {
      const e = bell(u, 0.2); p.armR += 0.35 * e; p.reachR += 1.05 * e; p.prop += e; p.headRoll -= 0.15 * e; p.pitch += 0.06 * e;
    } }],
  settle: [settle("fluff-up", (p, e) => { p.squash += 0.07 * e; })],
};

const barnaby: Repertoire = {
  rest: [rest("stand"), lookAround],
  occupy: [
    { id: "push-up-glasses", kind: "occupy", span: [2, 2.6], look: 0, drive(p, u) {
      const e = bell(u, 0.25); p.armL += 0.42 * e; p.reachL += 1.25 * e; p.headPitch -= 0.1 * e; p.blink = Math.max(p.blink, hop(u, 0.45, 0.6));
    } },
    { id: "inspect-bulb", kind: "occupy", span: [3.4, 4.4], look: 0, drive(p, u, t, a) {
      const e = bell(u, 0.2); p.reachL += 0.95 * e; p.armL += 0.15 * e; p.headPitch += 0.3 * e + Math.sin(t * 14) * 0.03 * e * a;
      p.headRoll += 0.14 * e; p.mouth += 0.4 * e;
    } },
    { id: "lantern-peer", kind: "occupy", span: [3.4, 4.4], look: 0, drive(p, u, t, a) {
      const e = bell(u, 0.2); p.armR += 0.7 * e; p.reachR += 0.55 * e; p.headYaw += Math.sin(u * TAU) * 0.6 * e;
      p.headPitch -= 0.14 * e; p.prop += e; p.pitch -= 0.05 * e; p.roll += Math.sin(t * 0.9) * 0.03 * e * a;
    } },
    { id: "shuffle", kind: "occupy", span: [3.2, 4], look: 0, drive(p, u, _t, _a, s) {
      const side = s < 0.5 ? 1 : -1; p.driftX += side * 0.22 * bell(u, 0.35); p.headYaw += side * 0.3 * bell(u);
    } },
    { id: "yawn", kind: "occupy", span: [2.4, 3], look: 0, drive(p, u) {
      const e = bell(u, 0.3); p.armL += 0.45 * e; p.armR += 0.35 * e; p.mouth += e; p.blink = Math.max(p.blink, e);
      p.squash -= 0.05 * e; p.headPitch -= 0.25 * e;
    } },
  ],
  flourish: [{ id: "happy-hop", kind: "flourish", span: [1.2, 1.5], look: 0, drive(p, u) {
    p.lift += hop(u, 0.1, 0.45) * 0.06 + hop(u, 0.5, 0.85) * 0.05; p.mouth += bell(u); p.squash += hop(u, 0.42, 0.52) * 0.08;
  } }],
  greet: [{ id: "raise-lantern", kind: "greet", span: [2.6, 3.2], look: 1, drive(p, u) {
    const e = bell(u, 0.15), bow = hop(u, 0.45, 0.8);
    p.armR += 0.42 * e; p.reachR += 1.15 * e; p.prop += e; p.pitch += 0.22 * bow; p.headPitch += 0.18 * bow; p.mouth += 0.7 * e;
  } }],
  attend: [nod, tilt, watch, { id: "offer-bulb", kind: "attend", span: [2.4, 3], look: 1, drive(p, u) {
    const e = bell(u, 0.2); p.reachL += 1.1 * e; p.armL += 0.1 * e; p.mouth += 0.6 * e; p.pitch += 0.07 * e;
  } }],
  settle: [settle("sit-back", (p, e) => { p.armR -= 0.1 * e; p.reachR += 0.2 * e; p.reachL += 0.3 * e; })],
};

export const REPERTOIRES: Record<CritterSpecies, Repertoire> = { sproutling, pip, bramble, barnaby };
const TRAVEL: Act = { id: "travel", kind: "rest", span: [1, 1], look: 0, drive() {} };

// ───────────────────────── Brain ─────────────────────────
export interface BrainOptions {
  /** Distance at which a subject is noticed and greeted (world units). */
  notice?: number;
  /** Distance past which the subject counts as gone again. */
  forget?: number;
  /** Seconds alone before the companion may settle down. */
  settleAfter?: number;
}
export interface BrainInput {
  dt: number;
  /** Distance to the subject (Wayfarer or close camera), or null when there is none. */
  subject: number | null;
  calm: boolean;
  /** The owner is moving the body (familiar trailing the Wayfarer): acts pause. */
  travelling?: boolean;
  /** One-shot cue: the Wayfarer just arrived after a journey — react to them. */
  arrive?: boolean;
}
export interface Brain {
  readonly species: CritterSpecies;
  readonly act: Act;
  /** Act progress 0..1. */
  readonly progress: number;
  /** Eased head-tracking weight toward the subject 0..1. */
  readonly look: number;
  readonly greeted: boolean;
  /** Advance the scheduler and return the eased pose for clock `t`. */
  update(input: BrainInput, t: number): CritterPose;
}

/** Deterministic mulberry32. */
export function seeded(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function createBrain(species: CritterSpecies, seed = 1, opts: BrainOptions = {}): Brain {
  const rep = REPERTOIRES[species], rand = seeded(seed + species.length * 97);
  const notice = opts.notice ?? 5.5, forget = opts.forget ?? Math.max(notice + 2, 8), settleAfter = opts.settleAfter ?? 16;
  const target = neutralPose(), out = neutralPose();
  let act: Act = rep.rest[0], age = 0, span = 1.5 + rand() * 2, instance = rand(), look = 0;
  let greeted = false, alone = 0, away = 0, lastKind: ActKind = "rest", blinkAt = 1 + rand() * 3, turnFrom = 0;

  const pick = (list: Act[]) => {
    const pool = list.length > 1 ? list.filter((x) => x.id !== act.id) : list;
    return pool[Math.floor(rand() * pool.length) % pool.length];
  };
  const start = (next: Act, calm: boolean) => {
    lastKind = act.kind;
    act = next; age = 0; instance = rand();
    span = (next.span[0] + rand() * (next.span[1] - next.span[0])) * (calm ? 1.25 : 1);
  };
  const choose = (input: BrainInput) => {
    const near = input.subject !== null && input.subject < forget && greeted;
    if (near) return start(rand() < 0.3 && act.id !== watch.id ? watch : pick(rep.attend), input.calm);
    if (act.kind === "settle") alone = 0; // wakes up, looks about, then finds something to do
    if (act.kind !== "rest") return start(pick(rep.rest), input.calm);
    if (alone > settleAfter && rand() < 0.4) return start(pick(rep.settle), input.calm);
    if (!input.calm && lastKind !== "flourish" && rand() < 0.18) return start(pick(rep.flourish), input.calm);
    return start(pick(rep.occupy), input.calm);
  };

  return {
    species,
    get act() { return act; },
    get progress() { return clamp01(age / span); },
    get look() { return look; },
    get greeted() { return greeted; },
    update(input, t) {
      const dt = Math.max(0, Math.min(0.25, input.dt)), calm = input.calm, amp = calm ? 0.35 : 1;
      age += dt;
      const noticed = input.subject !== null && input.subject < notice;
      const gone = input.subject === null || input.subject > forget;
      away = gone ? away + dt : 0;
      alone = noticed ? 0 : alone + dt;
      if (greeted && away > 2.5) greeted = false;

      if (input.travelling) {
        if (act !== TRAVEL) { lastKind = act.kind; act = TRAVEL; age = 0; span = 1; }
        alone = 0;
      } else if (input.arrive) {
        start(pick(rep.greet.concat(rep.attend.filter((x) => x.id !== "watch"))), calm);
      } else if (noticed && !greeted) {
        greeted = true;
        start(pick(rep.greet), calm);
      } else if (act === TRAVEL || age >= span || (act.kind === "attend" && gone) || (calm && act.kind === "flourish")) {
        choose(input);
      }

      const wantLook = act === TRAVEL ? 0 : Math.max(act.look * (noticed || act.kind === "greet" || input.arrive ? 1 : 0), noticed ? 0.55 : 0);
      look += (wantLook - look) * (1 - Math.exp(-dt * (calm ? 3 : 5)));

      neutralPose(target);
      // Idle base: breathing, weight shift and an irregular blink.
      target.squash = Math.sin(t * 1.7 + seed) * 0.018 * Math.max(0.5, amp);
      target.headPitch = Math.sin(t * 0.83 + seed * 2) * 0.03;
      if (t > blinkAt + 0.16) blinkAt = t + 2.2 + rand() * 3.4;
      if (t < blinkAt - 6) blinkAt = t + 1;
      target.blink = t >= blinkAt && t < blinkAt + 0.16 ? Math.sin(((t - blinkAt) / 0.16) * Math.PI) : 0;
      act.drive(target, clamp01(age / span), t, amp, instance);

      const k = 1 - Math.exp(-dt * (calm ? 5 : 9));
      for (const key of POSE_KEYS) out[key] = UNSMOOTHED.has(key) ? target[key] : out[key] + (target[key] - out[key]) * k;
      // Turns ease along the short way round, so a finished twirl (2π) never unwinds back to 0.
      out.turn = turnFrom + Math.atan2(Math.sin(target.turn - turnFrom), Math.cos(target.turn - turnFrom)) * k;
      turnFrom = out.turn;
      return out;
    },
  };
}
