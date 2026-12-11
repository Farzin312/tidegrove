/**
 * The shell's small side channels: the garden refresh event, synthesized
 * chimes (Web Audio, no files) and remembered on/off preferences.
 */

/** Fired on `window` whenever garden data changed; rooms re-fetch on it. */
export const GARDEN_REFRESH_EVENT = "idea-branch:refresh";

export interface GardenRefreshDetail {
  affectedIdeaIds?: string[];
  /** Who caused it, e.g. "gardener" for MCP tool calls made from the drawer. */
  source?: string;
}

export function emitGardenRefresh(detail: GardenRefreshDetail = {}) {
  window.dispatchEvent(new CustomEvent<GardenRefreshDetail>(GARDEN_REFRESH_EVENT, { detail }));
}

/* ───────────── Chimes ───────────── */

export type GardenChime = "water" | "plant" | "bloom" | "coin";

const CHIMES: Record<GardenChime, { notes: number[]; gap: number; drip?: boolean }> = {
  water: { notes: [880, 1174.66, 1567.98], gap: 0.085, drip: true },
  plant: { notes: [392, 523.25], gap: 0.11 },
  bloom: { notes: [523.25, 659.25, 783.99, 1046.5], gap: 0.09 },
  coin: { notes: [987.77, 1318.51], gap: 0.07 },
};
/** A marimba bar: sine fundamental plus a short 4th-harmonic knock. */
const PARTIALS = [
  { ratio: 1, level: 0.07, decay: 0.42 },
  { ratio: 4, level: 0.016, decay: 0.09 },
];

let audio: AudioContext | null = null;

/** Call from a user gesture. Sound is a garnish: it never throws. */
export function ringGardenChime(kind: GardenChime = "coin") {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = (audio ??= new Ctor());
    if (ctx.state === "suspended") void ctx.resume();
    const { notes, gap, drip } = CHIMES[kind] ?? CHIMES.coin;
    notes.forEach((freq, i) => {
      const start = ctx.currentTime + i * gap;
      for (const { ratio, level, decay } of PARTIALS) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq * ratio * (drip ? 0.62 : 1), start);
        if (drip) osc.frequency.exponentialRampToValueAtTime(freq * ratio, start + 0.06);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(level, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + decay);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + decay + 0.03);
      }
    });
  } catch {
    /* no audio device, or the browser said no */
  }
}

/* ───────────── Remembered toggles ───────────── */

export function readPref(key: string, fallback: boolean) {
  try {
    const stored = window.localStorage.getItem(key);
    return stored === null ? fallback : stored === "1";
  } catch {
    return fallback;
  }
}

export function writePref(key: string, value: boolean) {
  try {
    window.localStorage.setItem(key, value ? "1" : "0");
  } catch {
    /* private mode: the preference just lasts for this visit */
  }
}
