import { readNumber } from "@/contracts/numeric-entry";
import type { Instrument } from "@/contracts/instruments";
import type { Difficulty } from "@/contracts/starfall";
import type { StarQuestion } from "./star-questions";

export interface InstrumentQuestion extends StarQuestion {
  level: Difficulty;
  interaction: Instrument;
  /** Wrong answers that point to one particular misstep. Keys are normalised numbers. Server only. */
  slips: Record<string, string>;
}

export type Draw = (low: number, high: number) => number;

export function dice(seed: number): Draw {
  let state = Math.imul(seed ^ (seed >>> 15), 2654435761) >>> 0;
  return (low, high) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return low + Math.floor((state / 4294967296) * (high - low + 1));
  };
}

export const pick = <Item>(draw: Draw, items: readonly Item[]) => items[draw(0, items.length - 1)];
export const many = (amount: number, one: string, more = one + "s") => `${amount} ${amount === 1 ? one : more}`;

type Draft = {
  interaction: Instrument;
  prompt: string;
  /** Digits only. Lamp patterns pass a string so their zeros survive. */
  answer: number | string;
  hint: string;
  working: string;
  check: string;
  slips: Array<[value: number, note: string]>;
};

export function compose(level: Difficulty, draft: Draft): InstrumentQuestion {
  const { interaction, prompt, hint, working, check } = draft;
  const slips: Record<string, string> = {};
  for (const [value, note] of draft.slips) {
    // Keep values a learner could type exactly. When two missteps meet, the likelier one is listed first.
    const exact = Number(value.toFixed(2));
    if (Math.abs(exact - value) < 1e-9 && exact >= 0 && exact !== Number(draft.answer)) slips[exact] ??= note;
  }
  return {
    level, interaction, prompt, choices: [], answer: String(draft.answer), hint,
    explanation: working + " Check: " + check, slips,
  };
}

/** Name the likely misstep, or say nothing. A guess about a guess would not be honest. */
export function slipNote(solution: StarQuestion, value: string): string {
  const slips = "slips" in solution ? (solution as InstrumentQuestion).slips : undefined;
  const key = String(readNumber(value));
  return slips && Object.hasOwn(slips, key) ? slips[key] : "";
}
