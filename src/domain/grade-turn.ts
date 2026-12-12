import { readNumber } from "@/contracts/numeric-entry";
import { DomainError } from "./base";
import type { StarQuestion } from "./star-questions";
import type { Blueprint } from "@/contracts/workshop";
import { evaluateDesign } from "./workshop";

function reject(message: string): never {
  throw new DomainError("INVALID_TURN", 409, message);
}

export function gradeDesign(plan: Blueprint, reference: string, design: string) {
  try {
    return evaluateDesign(plan, reference, design);
  } catch (reason) {
    reject(reason instanceof Error ? reason.message : "Check the design.");
  }
}

export function assess(solution: StarQuestion, value: string) {
  const { answer, interaction, choices } = solution;
  if (interaction?.kind === "program" || interaction?.kind === "gears") {
    return !gradeDesign(interaction, answer, value).advice;
  }
  if (interaction?.kind === "order" || interaction?.kind === "classify") {
    let entries: unknown;
    try { entries = JSON.parse(value); } catch { reject("Complete the whole puzzle first."); }
    const count = interaction.kind === "order" ? choices.length : interaction.items.length;
    if (!Array.isArray(entries) || entries.length !== count || entries.some(entry => !choices.includes(entry)) ||
      (interaction.kind === "order" && new Set(entries).size !== count)) reject("Complete the whole puzzle first.");
    return JSON.stringify(entries) === answer;
  }
  if (choices.length) {
    if (!choices.includes(value)) reject("Select an answer.");
    return value === answer;
  }
  if (interaction?.kind === "instrument" && interaction.type === "stars" && interaction.mode === "send") {
    if (!/^[01]+$/.test(value) || value.length > interaction.lamps) reject("Use one 0 or 1 for each lamp.");
    return value.padStart(interaction.lamps, "0") === answer.padStart(interaction.lamps, "0");
  }
  const decimal = readNumber(value);
  if (decimal === null) reject("Enter a number without units.");
  const target = Number(answer);
  return interaction?.kind === "estimate"
    ? Math.abs(decimal - target) <= Math.abs(target) * (interaction.tolerancePct / 100 + Number.EPSILON)
    : decimal === target;
}

export function correction(solution: StarQuestion) {
  const { answer, interaction } = solution;
  if (interaction?.kind === "order") return JSON.parse(answer).join(" → ");
  if (interaction?.kind === "classify") {
    const labels: string[] = JSON.parse(answer);
    return interaction.items.map((item, index) => item + ": " + labels[index]).join("; ");
  }
  if (interaction?.kind === "instrument" && interaction.type === "stars" && interaction.mode === "send") {
    return answer.padStart(interaction.lamps, "0");
  }
  return answer;
}
