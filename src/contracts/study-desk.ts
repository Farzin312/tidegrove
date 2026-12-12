import type { LabResult, LabStage } from "./atlas-lab";
import type { Difficulty } from "./starfall";

export const deskKinds = ["expression", "multi_step", "written", "numeric"] as const;
export type DeskKind = typeof deskKinds[number];
export const deskLabels = {
  expression: "Formula", multi_step: "Linked problem", written: "Explain", numeric: "Measurement",
};

export interface DeskVariable { name: string; min: number; max: number; label: string }
export type Precision = { kind: "relative" | "absolute"; value: number };
export type DeskPart = { prompt: string } & (
  | { kind: "expression"; variables: DeskVariable[] }
  | { kind: "numeric"; unit: string; units: string[]; tolerance: Precision }
  | { kind: "choice"; choices: string[] }
);

export interface DeskExercise {
  id: string;
  kind: DeskKind;
  level: Difficulty;
  prompt: string;
  parts: DeskPart[];
}

export type DeskStatus = "solved" | "reviewed" | "revisit";
export type DeskMarks = Record<string, DeskStatus>;
export type DeskInput = { text: string; unit?: string };
export type DeskResult = {
  verdict: "correct" | "followed" | "miss";
  feedback: string;
  reference: string;
  explanation?: string;
};
export type Explanation = { example: string; criteria: string[]; note: string };
export type DeskResponse = {
  marks: DeskMarks;
  results?: DeskResult[];
  note?: string;
  comparison?: Explanation;
  reading?: LabResult;
};

export type DeskPage = {
  topic: string;
  cards: DeskExercise[];
  stages: LabStage[];
  marks: DeskMarks;
};

export type DeskRecord = { finished: number; sealed: boolean; experiment?: { solved: number; total: number; complete: boolean } };
export type DeskLedger = Record<string, DeskRecord>;

export function deskRecord(cards: { id: string; kind: DeskKind }[], marks: DeskMarks, stages: LabStage[] = []): DeskRecord {
  const finished = cards.filter(card => marks[card.id] === "solved" || marks[card.id] === "reviewed");
  const solved = stages.filter(stage => marks[stage.id] === "solved").length;
  return {
    ...(solved ? { experiment: { solved, total: stages.length, complete: solved === stages.length } } : {}),
    finished: finished.length,
    sealed: deskKinds.slice(0, 3).every(kind => finished.some(card => card.kind === kind)),
  };
}

/** Values for previewing a learner's formula. A preview has no answer key. */
export function exampleInputs(variables: DeskVariable[], fraction = 0.5) {
  return Object.fromEntries(variables.map(v => [v.name, v.min + (v.max - v.min) * fraction]));
}

export function quantity(value: number, digits = 7) {
  return String(Number(value.toPrecision(digits)));
}
