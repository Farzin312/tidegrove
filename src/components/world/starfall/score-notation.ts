import type { PartialTone } from "./score-voices";

export type Mood = "calm" | "study" | "battle" | "guardian" | "return";

/** Everything an ornament may need to know about the eighth it is decorating. */
export type Moment = {
  bus: GainNode;
  time: number;
  pulse: number;
  step: number;
  bar: number;
  beat: number;
  round: number;
  chord: number[];
  pitch: number;
  mood: Mood;
  /** The contrasting middle section is sounding, not the main strain. */
  bridging: boolean;
};

/** A passage loops. `answer` is a second voice from the other side of the stage. */
export type Strain = { pulse: number; changes: number[][]; tune: number[][]; answer?: number[][] };

export type Piece = {
  title: string;
  beats: number;
  /** Stressed eighths after the downbeat. */
  strong: number[];
  calm: Strain;
  /** Battles. Without one, the calm strain is driven harder. */
  tense?: Strain;
  /** A contrasting middle for calm and homecoming: main, main, bridge, main. */
  bridge?: Strain;
  /** A plainer strain for long study. Without one, study slows and thins the calm strain. */
  study?: Strain;
  /** Instruments that take the tune on the last pass of each four, one after another. */
  colours?: PartialTone[][];
  lead: PartialTone[];
  second?: PartialTone[];
  /** Accompaniment figures, one per bar in turn. Indexes into the chord, -1 for a rest. */
  hand: number[][];
  drive: number[][];
  /** The tone Barnaby's bell takes in this key. Nell's answer is always eight cents flat. */
  bell: number;
  /** Stretch of the last eighth in each four-bar breath. Machines use 1. */
  linger?: number;
  /** Four-bar swell of the whole texture, from 0 to 1. */
  swell?: number;
  ornament?: (moment: Moment) => void;
};

const degrees: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "D4 . F#4 | Bb3" → MIDI bars, one eighth per token. A dot lets the last note ring. */
export function read(score: string): number[][] {
  return score.split("|").map(bar => bar.trim().split(/\s+/).map(token => {
    if (token === ".") return 0;
    const [, letter, accidental, octave] = /^([A-G])([#b]?)(\d)$/.exec(token) ?? [];
    if (!letter) throw new Error("Unreadable note: " + token);
    return 12 * (Number(octave) + 1) + degrees[letter] + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0);
  }));
}

/** Spell each chord once (bass, tenor, then three sustained voices), then name the progression. */
export function harmony(chords: Record<string, string>, progression: string): number[][] {
  const voiced = Object.fromEntries(Object.entries(chords).map(([name, notes]) => [name, read(notes)[0]]));
  return progression.trim().split(/[\s|]+/).map(name => voiced[name]);
}
