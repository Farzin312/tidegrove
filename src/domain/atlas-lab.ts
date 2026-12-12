import type { LabStage, LabResult } from "@/contracts/atlas-lab";
import { dialReading } from "@/contracts/atlas-lab";
import { DomainError } from "./base";
import data from "./atlas-instruments.json";

type DialKey = {
  spans: [number, -1 | 0 | 1][];
  low?: string;
  high?: string;
  exact?: number;
  note?: string;
};
type ChoiceKey = { correct: number; feedback: string[]; note: string };
export type InstrumentCase = LabStage & { key: DialKey | ChoiceKey };
export const instrumentSource = data.provenance;
const lessons = data.lessons as unknown as Record<string, InstrumentCase[]>;

export function labCases(topic: string) {
  const slug = topic.startsWith("atlas:") ? topic.slice(6) : "";
  if (!Object.hasOwn(lessons, slug)) throw new DomainError("UNKNOWN_LESSON", 404, "Choose an experiment from the Atlas.");
  return lessons[slug];
}

export function publicStage(item: InstrumentCase): LabStage {
  const { id, label, prompt, context } = item;
  const base = { id, label, prompt, context };
  return item.control ? { ...base, control: structuredClone(item.control) } : { ...base, choices: [...item.choices] };
}

export function gradeReading(item: InstrumentCase, tick: number): LabResult {
  const limit = item.control ? item.control.count : item.choices.length - 1;
  if (!Number.isInteger(tick) || tick < 0 || tick > limit) {
    throw new DomainError("INVALID_READING", 400, "Choose an available setting on this instrument.");
  }
  const { key } = item;
  if ("correct" in key) {
    const correct = tick === key.correct;
    return { correct, message: [key.feedback[tick], correct && key.note].filter(Boolean).join(" ") };
  }
  const direction = key.spans.find(([last]) => tick <= last)?.[1];
  if (!item.control || direction === undefined) throw new Error("Invalid instrument data");
  if (direction === 0) {
    const exact = key.exact === undefined || key.exact === dialReading(item.control, tick);
    return { correct: true, message: exact && key.note || "Your setting matches the requested reading." };
  }
  return {
    correct: false, message: (direction === -1 ? key.low : key.high) ?? "Check the setting against the goal and try again.",
  };
}
