import { deskKinds, deskLabels, type DeskExercise, type DeskMarks, type DeskResult } from "@/contracts/study-desk";

type Card = Pick<DeskExercise, "id" | "kind">;

export const settled = (card: Pick<DeskExercise, "id">, marks: DeskMarks) =>
  marks[card.id] === "solved" || marks[card.id] === "reviewed";

/** Group pages by activity so each tab reads as one short set. */
export function orderCards<T extends Card>(cards: T[]) {
  return deskKinds.flatMap(kind => cards.filter(card => card.kind === kind));
}

/** Offer one of each activity before repeating a format. Players can still choose any page. */
export function nextCard<T extends Card>(cards: T[], marks: DeskMarks) {
  const pending = cards.filter(card => !settled(card, marks));
  return pending.find(card => !cards.some(other => other.kind === card.kind && settled(other, marks))) ?? pending[0];
}

/** The seal needs a formula, a linked problem and a self-review. Only activities on this shelf are listed. */
export function sealTrack(cards: Card[], marks: DeskMarks) {
  return deskKinds.slice(0, 3).filter(kind => cards.some(card => card.kind === kind)).map(kind => ({
    kind, label: deskLabels[kind], done: cards.some(card => card.kind === kind && settled(card, marks)),
  }));
}

export const verdictCue: Record<DeskResult["verdict"], { mark: string; label: string }> = {
  correct: { mark: "✓", label: "Correct" },
  followed: { mark: "↳", label: "Right method" },
  miss: { mark: "○", label: "Not yet" },
};

export type Tone = "correct" | "partial" | "miss";

/** One headline and one next move for a checked page, instead of a verdict box per step. */
export function checkSummary(results: DeskResult[]): { tone: Tone; title: string; hint: string } {
  const total = results.length;
  const right = results.filter(item => item.verdict === "correct").length;
  if (right === total) return {
    tone: "correct", title: total === 2 ? "Both steps correct" : total > 1 ? "All " + total + " steps correct" : "Correct", hint: "Saved at your desk.",
  };
  if (total === 1) return { tone: "miss", title: "Not yet", hint: results[0].feedback };
  const first = results.findIndex(item => item.verdict !== "correct") + 1;
  const misses = results.filter(item => item.verdict === "miss").length;
  const hint = results.some(item => item.verdict === "followed")
    ? "Fix step " + first + " first. Later steps build on it."
    : misses === 1 ? "Rework step " + first + ", then check again." : "Rework the marked steps, then check again.";
  return { tone: right ? "partial" : "miss", title: right + " of " + total + " steps correct", hint };
}

/** Self-review stays honest: list the ideas a learner did not tick so the next attempt has a target. */
export function reviewSummary(criteria: string[], covered: boolean[]) {
  const count = criteria.filter((_, index) => covered[index]).length;
  return {
    count, total: criteria.length,
    missing: criteria.filter((_, index) => !covered[index]),
    title: "Review saved · " + count + " of " + criteria.length + " ideas covered",
  };
}

/** Scientific notation help is shown once per page, beside the first number box. */
export function firstNumeric(parts: { kind: string }[]) {
  return parts.findIndex(part => part.kind === "numeric");
}
