import type { ExpeditionPhase, ExpeditionView } from "@/contracts/expedition";

/** Solo chapter that teaches each Together mission's skill. */
export const MISSION_CHAPTERS = { ferry: "stars", nectar: "wings", gears: "gears" } as const;

/** One answer this player submitted. Kept in memory only, on this device, for this room. */
export interface Attempt {
  turn: number;
  phase: ExpeditionPhase;
  taskId: string;
  prompt: string;
  unit: string;
  answer: number;
  /** A clue was already showing when the answer was entered. */
  clued: boolean;
}

export interface Step {
  key: string;
  turn: number;
  phase: ExpeditionPhase;
  prompt: string;
  unit: string;
  wrong: number[];
  feedback: string | null;
  /** The accepted answer, or null while unfinished. */
  answer: number | null;
  clued: boolean;
}

type Seen = Pick<ExpeditionView, "turn" | "phase" | "task" | "you" | "ending">;

export const stepKey = (turn: number, phase: ExpeditionPhase) => `${turn}:${phase}`;

/**
 * Settle a submitted attempt against the next server view. A miss rotates the task id and
 * attaches feedback; a solve marks the seat ready or advances the phase. Returns null while
 * the outcome is still unknown, so a dropped or conflicting response is never miscounted.
 */
export function settleAttempt(steps: Step[], attempt: Attempt, room: Seen): Step[] | null {
  const key = stepKey(attempt.turn, attempt.phase);
  const prior = steps.find((s) => s.key === key);
  const base: Step = prior ?? {
    key, turn: attempt.turn, phase: attempt.phase, prompt: attempt.prompt, unit: attempt.unit,
    wrong: [], feedback: null, answer: null, clued: false,
  };
  const here = room.turn === attempt.turn && room.phase === attempt.phase;
  let next: Step;
  if (here && !room.you.ready && room.task && room.task.id !== attempt.taskId && room.task.feedback) {
    next = { ...base, wrong: [...base.wrong, attempt.answer], feedback: room.task.feedback, clued: base.clued || attempt.clued };
  } else if ((here && room.you.ready) || room.turn > attempt.turn || (room.turn === attempt.turn && room.phase !== attempt.phase) || room.ending) {
    next = { ...base, answer: attempt.answer, clued: base.clued || attempt.clued };
  } else return null;
  return prior ? steps.map((s) => (s === prior ? next : s)) : [...steps, next];
}

export function summarize(steps: Step[]) {
  const solved = steps.filter((s) => s.answer !== null);
  return {
    solved: solved.length,
    independent: solved.filter((s) => !s.wrong.length && !s.clued).length,
    revisit: steps.filter((s) => s.wrong.length > 0 || s.clued),
  };
}

/** Server feedback is the worked explanation plus a retry nudge that no longer applies in review. */
export const working = (feedback: string) => feedback.replace(/\s*Try again\.[\s\S]*$/, "").trim();
