import { dialReading, type LabDial, type LabStage } from "@/contracts/atlas-lab";
import { readNumber } from "@/contracts/numeric-entry";
import type { LessonGuide } from "@/contracts/starfall";
import { quantity } from "@/contracts/study-desk";


/** The guide works every step but the last. The learner gets to finish. */
export function shareSteps({ steps }: LessonGuide) {
  return { shown: steps.slice(0, -1), last: steps[steps.length - 1] };
}

/** Help arrives one line at a time. Some guides repeat a line, so never offer the same one twice. */
export function nudges({ formula, substitution, result }: LessonGuide["steps"][number]) {
  return [...new Set([formula, substitution])].filter(line => line && line !== result);
}

/** One plain number, or null when a line holds several, a power, a product or a code. */
export function loneNumber(text: string) {
  const whole = readNumber(text);
  if (whole !== null) return whole;
  const found = [...text.matchAll(/(?<![\p{L}\d_.,])[−+-]?\d(?:[\d,]*\d)?(?:\.\d+)?/gu)];
  if (found.length !== 1) return null;
  const [{ 0: digits, index }] = found;
  // A power, a fraction, a code such as 0x1F or an unfinished sum is not a plain number.
  if (/^(?:[⁰¹²³⁴-⁹⁺⁻^/]|x[\dA-F])/.test(text.slice(index + digits.length)) || /[−+×÷*/-]\s*$/.test(text.slice(0, index))) return null;
  return readNumber(digits);
}

/** Say two numbers agree only when that is certain. Anything else goes side by side, with no verdict. */
export function sameNumber(entry: string, result: string) {
  const mine = loneNumber(entry);
  return mine !== null && mine === loneNumber(result);
}

const amount = (value: number, unit: string) => quantity(value, 5).replace("-", "−") + (unit === "°" ? unit : unit ? " " + unit : "");

/** Describe what the player did and what followed. Reading the pattern is left to them. */
export function describeTurn(control: LabDial, from: number, to: number) {
  const dial = `${control.name}: ${amount(dialReading(control, from), control.unit)} → ${amount(dialReading(control, to), control.unit)}`;
  const before = control.gauge?.series[from];
  const after = control.gauge?.series[to];
  if (!control.gauge || before == null || after == null) return { dial, reading: "No reading at this setting. Try another." };
  const { title, unit } = control.gauge;
  const change = after > before ? "up" : after < before ? "down" : "no change";
  return { dial, reading: `${title}: ${amount(before, unit)} → ${amount(after, unit)} (${change})` };
}

/** A dial whose readings are public. Covered dials keep their question for the study desk. */
export function openDial(stages: LabStage[]) {
  return stages.find((stage): stage is LabStage & { control: LabDial } => !!stage.control?.gauge);
}

/** Two honest candidates, in an order that gives nothing away but never moves. */
export function twoIdeas(id: string, { misconception, reality }: LessonGuide) {
  const ideas = [{ text: misconception, holds: false }, { text: reality, holds: true }];
  const flip = [...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 2;
  return flip ? ideas.reverse() : ideas;
}
