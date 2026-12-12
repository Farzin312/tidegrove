import { LEVELS, type Difficulty, type Lesson, type Pace, type Skill } from "@/contracts/starfall";
import { atlasChallenge } from "./atlas-library";
import { hasInstrument, instrumentQuestion } from "./instrument-question";
import { pierProblem } from "./lantern-pier";
import { questProblem } from "./quest-problems";
import { foundationQuestion, type StarQuestion } from "./star-questions";
import { workshopQuestion } from "./workshop";

export type Progress = Pick<Skill, "lastLevel" | "recent" | "unaidedAtLevel">;

export function recordAttempt(progress: Progress, level: Difficulty | undefined, correct: boolean, guided: boolean) {
  const outcome = correct ? guided ? "guided" : "solved" : "miss";
  progress.recent = [...(progress.recent ?? []).slice(-7), outcome];
  progress.unaidedAtLevel = level && outcome === "solved"
    ? Math.min(2, 1 + (progress.lastLevel === level ? progress.unaidedAtLevel ?? 0 : 0)) : 0;
  if (level) progress.lastLevel = level;
}

// Older saves may know how long a skill was retained but lack per-level history.
export function priorLevel(skill?: Progress & { interval?: number }): Difficulty {
  return skill?.lastLevel ?? ((skill?.interval ?? 0) >= 4 ? "intermediate" : "foundation");
}

export function challengeLevel(skill?: Progress & { interval?: number }, pace: Pace = "adaptive"): Difficulty {
  if (pace !== "adaptive") return pace;
  const recent = skill?.recent ?? [];
  const prior = priorLevel(skill);
  if (!recent.length) return prior;
  const last = recent.at(-1);
  if (last === "guided") return prior;
  const index = LEVELS.indexOf(prior);
  if (last === "miss") return LEVELS[Math.max(0, index - 1)];
  return (skill?.unaidedAtLevel ?? 0) >= 2 ? LEVELS[Math.min(2, index + 1)] : prior;
}

export interface TurnMemory {
  solvedTurns?: number;
  applied?: boolean;
  stayAtLevel?: boolean;
  used?: Partial<Record<string, number[]>>;
}

export function learningTurn(
  memory: TurnMemory, lesson: Lesson | undefined, topic: string, turn: number,
  level: Difficulty, seed: number, recall: boolean, skip?: string[],
): StarQuestion {
  if (topic === "pier" || topic === "keeper") {
    return pierProblem(recall ? "pier" : topic, (memory.solvedTurns ?? 0) % 3, seed, level);
  }
  if (topic === "gears" || topic === "program") {
    const variant = level === "foundation" ? 1 + (turn - 1) % 2
      : level === "synthesis" ? 3 + (turn - 1) % 2 : 2 + (turn % 2);
    return { ...workshopQuestion(topic, variant, seed), level };
  }
  if (hasInstrument(topic)) return instrumentQuestion(topic, memory.solvedTurns ?? 0, seed, level);
  if (!lesson) return foundationQuestion(["pier", "bells", "wings", "crown", "tides", "stars"].indexOf(topic), seed, level);
  if (!recall && !memory.applied) {
    const quest = questProblem(topic, seed);
    if (quest) return quest;
  }
  const used = memory.used ??= {};
  const recent = used[lesson.id] ?? [];
  const { index, question } = atlasChallenge(lesson.id.slice(6), level, seed, recent, memory.stayAtLevel, skip);
  used[lesson.id] = [...recent.filter(item => item !== index), index].slice(-lesson.count);
  return question;
}
