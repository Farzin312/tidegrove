import data from "./atlas-desk.json";
import type { DeskExercise, DeskKind, DeskPart, DeskVariable, Precision } from "@/contracts/study-desk";
import type { Difficulty } from "@/contracts/starfall";
import { DomainError } from "./base";

export type Equation = { kind: "expression"; formula: string; variables: DeskVariable[]; tolerance?: number };
export type Measure = {
  kind: "numeric"; answer: number; unit: string; tolerance: Precision;
  units?: { unit: string; factor: number }[];
  carry?: { expression: string; variables: Record<string, string> };
};

export type KeyPart = { id: string; prompt: string; note?: string } & (
  | Equation | Measure | { kind: "choice"; answer: string; choices: string[] }
);

type Base = { id: string; kind: DeskKind; level: Difficulty; prompt: string; note: string; parts: KeyPart[] };
export type DeskKey = Base & (
  | { kind: "written"; example: string; criteria: string[] }
  | { kind: "expression" | "numeric" | "multi_step" }
);

const shelves = data.lessons as unknown as Record<string, DeskKey[]>;
export const deskSource = data.provenance;
export function deskShelf(topic: string) {
  const slug = topic.startsWith("atlas:") ? topic.slice(6) : "";
  if (!Object.hasOwn(shelves, slug)) throw new DomainError("UNKNOWN_LESSON", 404, "Choose a lesson from the Atlas.");
  return slug === "lesson-heat-pump-ledger" ? [...shelves[slug], winterCrossing] : shelves[slug];
}

// This shelf has no advanced problem upstream. Keep the local exercise separate from source metadata.
const winterCrossing: DeskKey = {
  id: "ferry-winter-crossing", kind: "multi_step", level: "synthesis",
  prompt: "The ferry hall needs 18 kWh of heat overnight. The heat pump delivers 3 kWh of heat for every 1 kWh of electricity. A battery holds 7 kWh of usable electricity. The lights need 1.5 kWh from it too. Ignore other losses.",
  note: "The heat pump brings energy in from outdoors. Only the electrical input and the lights draw on the battery.",
  parts: [
    { id: "electricity", kind: "numeric", unit: "kWh", answer: 6, tolerance: { kind: "absolute", value: 0.01 },
      prompt: "How much electricity does the heat pump need?", note: "Divide the heat needed by the heat delivered per unit of electricity. 18 ÷ 3 = 6 kWh." },
    { id: "outside", kind: "numeric", unit: "kWh", answer: 12, tolerance: { kind: "absolute", value: 0.01 },
      carry: { expression: "18 - work", variables: { work: "electricity" } },
      prompt: "How much heat comes from outdoors?", note: "The pump delivers 18 kWh in all. Subtract the electrical input to find the other 12 kWh." },
    { id: "reserve", kind: "numeric", unit: "kWh", answer: 0.5, tolerance: { kind: "absolute", value: 0.01 },
      prompt: "How much extra electricity must the ferryman find to keep both the lights and the heat on?",
      note: "Together they use 6 + 1.5 = 7.5 kWh. The battery supplies 7 kWh, leaving a gap of 0.5 kWh." },
  ],
};

function deskPart(part: KeyPart): DeskPart {
  const { kind, prompt } = part;
  if (kind === "expression") return { kind, prompt, variables: structuredClone(part.variables) };
  if (kind === "choice") return { kind, prompt, choices: [...part.choices] };
  const units = [...new Set([part.unit, ...(part.units?.map(option => option.unit) ?? [])])];
  return { kind, prompt, unit: part.unit, units, tolerance: { ...part.tolerance } };
}

// Keep model explanations, carry expressions, reference values and choice identifiers server-side.
export function deskExercise({ id, level, prompt, kind, parts }: DeskKey): DeskExercise {
  return { id, level, prompt, kind, parts: parts.map(deskPart) };
}
