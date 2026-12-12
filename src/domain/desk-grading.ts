import { formula } from "@/contracts/desk-formula";
import { exampleInputs, quantity, type DeskInput, type DeskResult } from "@/contracts/study-desk";
import { DomainError } from "./base";
import type { DeskKey, Equation, KeyPart, Measure } from "./desk-library";
import { readNumber } from "@/contracts/numeric-entry";

function invalid(message: string): never {
  throw new DomainError("CHECK_ENTRY", 400, message);
}

/** Try endpoints and each variable independently before checking mixed inputs.
 * The sample is reproducible so an offline retry gets identical feedback. */
export function formulaTrials(item: Equation) {
  const { variables } = item;
  const middle = exampleInputs(variables);
  const trials = [middle, exampleInputs(variables, 0), exampleInputs(variables, 1)];
  for (const { name, min, max } of variables) {
    trials.push({ ...middle, [name]: min }, { ...middle, [name]: max });
  }
  let seed = 7823;
  for (let i = 0; i < 16; i++) {
    const scope: Record<string, number> = {};
    for (const v of variables) {
      seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
      scope[v.name] = v.min + (v.max - v.min) * (seed / 4294967296);
    }
    trials.push(scope);
  }
  return trials;
}

function checkFormula(item: Equation, text: string): DeskResult {
  const reference = item.formula;
  const target = formula(reference);
  const inputs = formulaTrials(item);
  const entered = formula(text);
  for (const scope of inputs) {
    const expected = target(scope);
    const actual = entered(scope);
    if (Math.abs(expected - actual) <= Math.abs(expected) * (item.tolerance ?? 1e-4)) continue;
    const values = Object.entries(scope).map(([name, value]) => name + " = " + quantity(value, 10)).join(", ");
    return {
      verdict: "miss", reference,
      feedback: "Try " + values + ". Your formula gives " + quantity(actual, 10) + ". The target is " + quantity(expected, 10) + ".",
    };
  }
  return { verdict: "correct", reference, feedback: "Your formula matched all " + inputs.length + " test cases." };
}

function asNumber(part: Measure, input: DeskInput) {
  const number = readNumber(input.text);
  if (number === null) {
    invalid("Enter a number without units. Scientific notation such as 2.5e-4 works.");
  }
  const unit = input.unit ?? part.unit;
  const factor = unit === part.unit ? 1 : part.units?.find(option => option.unit === unit)?.factor;
  if (factor === undefined) invalid("Choose one of the listed units.");
  const value = number * factor;
  if (!Number.isFinite(value) || (value === 0 && number !== 0)) {
    invalid("This number is outside the supported range. Check the exponent.");
  }
  return value;
}

export function near(item: Measure, actual: number, expected = item.answer) {
  if (!Number.isFinite(actual) || !Number.isFinite(expected)) return false;
  const tolerance = item.tolerance.kind === "relative"
    ? Math.abs(expected) * item.tolerance.value : item.tolerance.value;
  const rounding = Number.EPSILON * Math.max(Math.abs(actual), Math.abs(expected)) * 4;
  return Math.abs(actual - expected) <= tolerance + rounding;
}

export function fromEarlier(item: Measure, previous: Map<string, number>) {
  if (!item.carry) return;
  const values: Record<string, number> = {};
  for (const [name, id] of Object.entries(item.carry.variables)) {
    const value = previous.get(id);
    if (value === undefined) return;
    values[name] = value;
  }
  return formula(item.carry.expression)(values);
}

function checkPart(part: KeyPart, entry: DeskInput, previous: Map<string, number>): DeskResult {
  if (part.kind === "expression") return checkFormula(part, entry.text);
  if (part.kind === "choice") {
    if (!part.choices.includes(entry.text)) invalid("Choose an answer.");
    const ok = entry.text === part.answer;
    return { verdict: ok ? "correct" : "miss", reference: part.answer, feedback: ok ? "That fits." : "Reconsider this choice." };
  }
  const value = asNumber(part, entry);
  previous.set(part.id, value);
  const reference = (quantity(part.answer, 14) + " " + part.unit).trim();
  if (near(part, value)) return { verdict: "correct", reference, feedback: "Within the requested precision." };
  try {
    const carried = fromEarlier(part, previous);
    if (carried !== undefined && near(part, value, carried)) {
      return { verdict: "followed", reference, feedback: "This works with your earlier answer. Update it when you change that answer." };
    }
  } catch {
    // A wrong earlier value may make this operation undefined, even for a valid reference.
  }
  const factor = Math.log10(value / part.answer);
  const scale = Math.round(factor);
  const feedback = Number.isFinite(factor) && scale !== 0 && Math.abs(factor - scale) < 0.06
    ? "Check the units or exponent. This is about 10^" + Math.abs(scale) + " times too " + (scale > 0 ? "large." : "small.")
    : "Check the calculation and the requested unit.";
  return { verdict: "miss", reference, feedback };
}

export function checkDesk(card: DeskKey, entries: DeskInput[]) {
  if (card.kind === "written" || entries.length !== card.parts.length) invalid("Complete every part before checking.");
  const previous = new Map<string, number>();
  return card.parts.map((part, index) => {
    try {
      return { ...checkPart(part, entries[index], previous), explanation: part.note };
    } catch (error) {
      const lead = card.parts.length > 1 ? "Part " + (index + 1) + ". " : "";
      invalid(lead + (error instanceof Error ? error.message : "Check this entry."));
    }
  });
}
