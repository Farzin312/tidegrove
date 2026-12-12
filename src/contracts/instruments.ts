/**
 * Public state for the five story instruments. Each field repeats a quantity the prompt already states,
 * or limits how far the model runs. The answer never belongs here.
 */
export const INSTRUMENT_TOPICS = ["bells", "wings", "crown", "tides", "stars"] as const;
export type InstrumentTopic = typeof INSTRUMENT_TOPICS[number];

/** Pip’s workbench. `null` marks the quantity the learner has to work out. */
export type BellBench = {
  kind: "instrument"; type: "bells";
  basket: number | null;
  bells: number | null;
  fern: boolean;
  /** Bundles that fit on the bench. Zero means loose stems only. */
  room: number;
};

/** A glass vial for parts of a whole, or a tasting saucer for a ratio. */
export type NectarGlass =
  | { kind: "instrument"; type: "wings"; mode: "vial"; whole: number | null; part: number | null; marks: boolean }
  | { kind: "instrument"; type: "wings"; mode: "saucer"; honey: number; dew: number; cup: number };

/** Negative stones are lilies. Each one lifts as much as one stone weighs. */
export type Pan = { pouches: number; stones: number };
export type FordBalance = {
  kind: "instrument"; type: "crown";
  left: Pan; right: Pan;
  /** Stones in one pouch, when the prompt says. */
  pouch: number | null;
  /** An earlier level weighing that fixes the pouch instead. */
  proof: Pan | null;
};

/** Barnaby’s crossing. `clear` is how many seconds can be watched before the fog closes. */
export type TideBoard = {
  kind: "instrument"; type: "tides"; mode: "crossing" | "lantern" | "wave";
  pace: number | null; current: number;
  distance: number | null; spacing: number | null;
  watts: number | null;
  /** Joules in the lamp, when the question asks how long they last. */
  stored: number | null;
  clear: number;
};

export type SignalRule = { double: boolean; add: number };
export type SignalLamps = { kind: "instrument"; type: "stars"; plates: boolean } & (
  | { mode: "read"; flashes: string[] }
  | { mode: "send"; lamps: number; reading: string | null }
  | { mode: "patterns"; lamps: number; jammed: boolean; lines: number }
  | { mode: "loop"; lamps: number; start: number; rule: SignalRule; pulls: number }
);

export type Instrument = BellBench | NectarGlass | FordBalance | TideBoard | SignalLamps;

/** The weight of one pouch follows from the prompt, so the beam can tilt truthfully. */
export function pouchWeight({ pouch, proof, left, right }: FordBalance) {
  if (pouch !== null) return pouch;
  if (proof) return proof.stones / proof.pouches;
  return (right.stones - left.stones) / (left.pouches - right.pouches);
}

export const panWeight = (pan: Pan, pouch: number) => pan.pouches * pouch + pan.stones;

export const pulse = (value: number, rule: SignalRule) => (rule.double ? value * 2 : value) + rule.add;
