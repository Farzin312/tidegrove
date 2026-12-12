import type { Lesson, PracticeSet, SetSize, Trial } from "@/contracts/starfall";
import { DomainError } from "./base";
import { challengeLevel, learningTurn, priorLevel, recordAttempt, type Progress, type TurnMemory } from "./learning-turn";
import type { StarQuestion } from "./star-questions";

export interface SetMemory {
  progress: Progress;
  // The original problem stays on the server. A return visit never counts as new evidence.
  pending: Array<{ after: number; item: StarQuestion }>;
  prompts: string[];
  avoid?: string;
}

type Run = Trial & TurnMemory & { training?: SetMemory };

export function prepareSet(battle: Run, size: SetSize, previous?: Progress, paused?: Trial) {
  battle.drill = { size, answered: 0, independent: 0, guided: 0, revisiting: false, recovered: 0, revisits: 0 };
  // Copy only pacing evidence. A first set may be seeded from a live story skill.
  const progress: Progress = {
    lastLevel: priorLevel(previous),
    unaidedAtLevel: previous?.unaidedAtLevel,
    recent: previous?.recent?.slice(),
  };
  battle.training = { progress, pending: [], prompts: [] };
  if (paused) {
    battle.drill.resume = paused.title;
    battle.training.avoid = paused.question?.prompt;
  }
  battle.practice = { solved: 0, target: size };
  battle.guardian = undefined;
  battle.stayAtLevel = true;
  // The set practises this one skill, even if a side quest or guardian would normally open here.
  battle.applied = true;
}

export function setProblem(battle: Run, lesson: Lesson | undefined, seed: number): StarQuestion {
  const set = battle.drill!;
  const memory = battle.training!;
  const first = memory.pending[0];
  set.revisiting = !!first && (set.answered >= set.size || first.after <= set.answered);
  if (set.revisiting) {
    const repeat = memory.pending.shift()!.item;
    memory.prompts = [...memory.prompts.slice(-5), repeat.prompt];
    return repeat;
  }
  const level = challengeLevel(memory.progress, battle.pace);
  const turn = set.answered + 1;
  battle.solvedTurns = set.answered;
  // Keep the paused question and planned retries out of the ordinary rotation.
  const skip = [memory.avoid ?? "", memory.prompts.at(-1) ?? "", ...memory.pending.map(p => p.item.prompt)];
  const make = (n: number) => learningTurn(battle, lesson, battle.topic, turn, level, n, false, skip);
  let item = make(seed);
  // The Atlas has its own index rotation. Story instruments draw their own numbers.
  for (let tries = 1; tries <= 24 && (memory.avoid === item.prompt || (!lesson && memory.prompts.includes(item.prompt))); tries++) {
    item = make(seed + tries * 7919);
  }
  if (memory.avoid === item.prompt) {
    // Fixed story tasks may have only one wording. Use a different task rather than reveal a live key.
    battle.solvedTurns++;
    item = learningTurn(battle, lesson, battle.topic, turn + 1, level === "foundation" ? "intermediate" : "foundation", seed, false, [memory.avoid]);
    if (memory.avoid === item.prompt) {
      throw new DomainError("INVALID_TURN", 409, "Try another skill while this question is paused.");
    }
  }
  memory.prompts = [...memory.prompts.slice(-5), item.prompt];
  return item;
}

export function checkSet(battle: Run, item: StarQuestion, correct: boolean, guided: boolean) {
  const set: PracticeSet = battle.drill!;
  const { progress, pending } = battle.training!;
  if (set.revisiting) {
    if (correct && !guided) set.recovered++;
  } else {
    set.answered++;
    if (correct) {
      battle.practice!.solved++;
      if (guided) set.guided++;
      else set.independent++;
    }
    recordAttempt(progress, item.level, correct, guided);
    if (!correct || guided) {
      pending.push({ item, after: set.answered + 2 });
      set.revisits++;
    }
  }
  if (set.answered === set.size && !pending.length) battle.status = "won";
}
