// Each partial has its own tuning, strength and fraction of the note's life.
// The bright attack dies first, leaving the softer, slightly beating strings.
export type PartialTone = [ratio: number, amplitude: number, sustain: number];
export const piano: PartialTone[] = [[1, 0.8, 1], [1.002, 0.2, 0.74], [2.001, 0.36, 0.57], [3.006, 0.19, 0.37], [5.03, 0.095, 0.11], [7.09, 0.05, 0.055]];
export const harp: PartialTone[] = [[1, 1, 1], [2, 0.45, 0.53], [3.001, 0.18, 0.39], [4, 0.19, 0.18], [6, 0.09, 0.08]];
export const air: PartialTone[] = [[0.998, 0.55, 1], [1.003, 0.45, 1], [2, 0.16, 0.83], [3, 0.065, 0.78]];
export const pierBell: PartialTone[] = [[1, 1, 1], [0.5, 0.32, 0.82], [1.196, 0.25, 0.45], [2.01, 0.29, 0.7], [2.74, 0.13, 0.27]];
export const supperBell: PartialTone[] = [[1, 1, 1], [2.004, 0.37, 0.8], [3.02, 0.25, 0.5], [4.17, 0.11, 0.23]];

// Beyond the pier: a seed-packet music box, wet glass, a mill's wooden bars and a low bowed string.
export const musicBox: PartialTone[] = [[1, 1, 1], [2.003, 0.16, 0.5], [3.01, 0.2, 0.3], [5.42, 0.1, 0.09]];
export const glass: PartialTone[] = [[1, 1, 1], [1.004, 0.3, 0.9], [2.32, 0.11, 0.36], [4.25, 0.06, 0.12]];
export const marimba: PartialTone[] = [[1, 1, 1], [2, 0.12, 0.4], [3.93, 0.26, 0.2], [9.2, 0.07, 0.05]];
export const bow: PartialTone[] = [[0.9985, 0.5, 1], [1.0015, 0.42, 1], [2, 0.36, 0.98], [3, 0.2, 0.95], [4, 0.08, 0.9], [5, 0.04, 0.85]];

// Out past the chart, in the Atlas: a workshop reed with only odd partials, a breathy wooden flute,
// a thumb piano's tongues, a little celesta's struck bars and a room of people humming.
export const reed: PartialTone[] = [[1, 0.8, 1], [1.003, 0.18, 1], [3, 0.3, 0.95], [5, 0.13, 0.85], [7, 0.06, 0.7]];
export const flute: PartialTone[] = [[1, 1, 1], [1.002, 0.22, 0.95], [2, 0.16, 0.82], [3, 0.045, 0.6]];
export const kalimba: PartialTone[] = [[1, 1, 1], [2.001, 0.08, 0.35], [5.93, 0.16, 0.12], [7.2, 0.05, 0.06]];
export const celesta: PartialTone[] = [[1, 1, 1], [2, 0.08, 0.6], [4.01, 0.22, 0.24], [9.03, 0.035, 0.07]];
export const hum: PartialTone[] = [[0.997, 0.5, 1], [1.002, 0.46, 1], [2, 0.22, 0.9], [3, 0.12, 0.82], [4.01, 0.035, 0.7]];

type Envelope = "swell" | "bow" | "blown" | "quick" | "struck";
const envelopes = new Map<PartialTone[], Envelope>([
  [air, "swell"], [hum, "swell"], [bow, "bow"], [reed, "blown"], [flute, "blown"],
  [harp, "quick"], [musicBox, "quick"], [marimba, "quick"], [kalimba, "quick"],
]);

/** Voices that keep sounding for as long as they are held, rather than dying away after the attack. */
export const sustains = (voice: PartialTone[]) => {
  const kind = envelopes.get(voice);
  return kind === "bow" || kind === "blown" || kind === "swell";
};

const softened = new Map<PartialTone[], PartialTone[]>();

/** The same instrument behind a curtain: bright upper partials dropped, the rest rounded. For study. */
export function soften(voice: PartialTone[]) {
  let soft = softened.get(voice);
  if (!soft) {
    soft = voice.filter(([ratio]) => ratio < 3.5).map(([ratio, amplitude, sustain]) =>
      [ratio, ratio < 1.5 ? amplitude : amplitude * 0.55, sustain] as PartialTone);
    softened.set(voice, soft);
    const kind = envelopes.get(voice);
    if (kind) envelopes.set(soft, kind);
  }
  return soft;
}

/** Partials quieter than this, about 66 dB down, are never heard. Skipping them keeps faint ornaments cheap. */
const FAINT = 0.0005;

/** One struck, plucked, blown or bowed note. Every oscillator stops itself. */
export function sound(bus: GainNode, voice: PartialTone[], pitch: number, time: number, level: number, length: number, pan: number) {
  const ctx = bus.context;
  const place = ctx.createStereoPanner();
  place.pan.value = pan;
  place.connect(bus);
  const frequency = 440 * 2 ** ((pitch - 69) / 12);
  const kind = envelopes.get(voice) ?? "struck";
  for (const [ratio, strength, sustain] of voice) {
    const peak = level * strength;
    if (peak < FAINT) continue;
    const string = ctx.createOscillator();
    const envelope = ctx.createGain();
    const duration = length * sustain;
    string.frequency.value = frequency * ratio;
    envelope.gain.setValueAtTime(0, time);
    if (kind === "swell") {
      envelope.gain.linearRampToValueAtTime(peak, time + duration * 0.31);
      envelope.gain.linearRampToValueAtTime(peak * 0.8, time + duration * 0.61);
    } else if (kind === "bow") {
      envelope.gain.linearRampToValueAtTime(peak, time + Math.min(0.14, duration * 0.3));
      envelope.gain.linearRampToValueAtTime(peak * 0.62, time + duration * 0.72);
    } else if (kind === "blown") {
      // Breath arrives a little ahead of the tone, then the player eases off.
      envelope.gain.linearRampToValueAtTime(peak * 0.85, time + Math.min(0.07, duration * 0.25));
      envelope.gain.linearRampToValueAtTime(peak, time + Math.min(0.2, duration * 0.4));
      envelope.gain.linearRampToValueAtTime(peak * 0.7, time + duration * 0.85);
    } else {
      envelope.gain.linearRampToValueAtTime(peak, time + (kind === "quick" ? 0.005 : 0.012));
      envelope.gain.exponentialRampToValueAtTime(peak * 0.007, time + duration);
    }
    envelope.gain.linearRampToValueAtTime(0, time + duration + 0.015);
    string.connect(envelope).connect(place);
    string.start(time);
    string.stop(time + duration + 0.02);
  }
}
