import { describe, expect, it } from "vitest";
import { EXPEDITION_MISSIONS, type ExpeditionView } from "@/contracts/expedition";
import { CHAPTERS } from "@/contracts/starfall";
import { MISSION_CHAPTERS, settleAttempt, summarize, working, type Attempt } from "./expedition-review";

type Seen = Pick<ExpeditionView, "turn" | "phase" | "task" | "you" | "ending">;
const seat = (ready: boolean) => ({ name: "West", ready, signal: null, target: null, tactic: null });
const task = (id: string, feedback: string | null = null, hint: string | null = null) =>
  ({ id, prompt: "How many turns?", unit: "turns", hint, findings: [], feedback });
const view = (over: Partial<Seen>): Seen => ({ turn: 1, phase: "find", task: task("a"), you: seat(false), ending: null, ...over });
const attempt = (answer: number, over: Partial<Attempt> = {}): Attempt =>
  ({ turn: 1, phase: "find", taskId: "a", prompt: "How many turns?", unit: "turns", answer, clued: false, ...over });

describe("Together own-step review", () => {
  it("links every mission to a real solo chapter", () => {
    for (const mission of Object.keys(EXPEDITION_MISSIONS) as Array<keyof typeof MISSION_CHAPTERS>) {
      expect(CHAPTERS.some((c) => c.id === MISSION_CHAPTERS[mission])).toBe(true);
    }
  });

  it("records a miss when the server rotates the task and explains it", () => {
    const steps = settleAttempt([], attempt(12), view({ task: task("b", "3 × 4 = 12 is the input. Try again. Your partner’s work is safe.", "Multiply.") }))!;
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ key: "1:find", wrong: [12], answer: null });
    const solved = settleAttempt(steps, attempt(15, { taskId: "b", clued: true }), view({ task: null, you: seat(true) }))!;
    expect(solved[0]).toMatchObject({ wrong: [12], answer: 15, clued: true });
    expect(summarize(solved)).toMatchObject({ solved: 1, independent: 0 });
    expect(working(solved[0].feedback!)).toBe("3 × 4 = 12 is the input.");
  });

  it("counts a first-try solve as independent and a clued solve honestly", () => {
    const first = settleAttempt([], attempt(8), view({ turn: 1, phase: "link", task: task("c") }))!;
    const clued = settleAttempt(first, attempt(4, { phase: "link", taskId: "c", clued: true }), view({ turn: 2, phase: "find", task: task("d") }))!;
    const summary = summarize(clued);
    expect(summary).toMatchObject({ solved: 2, independent: 1 });
    expect(summary.revisit.map((s) => s.key)).toEqual(["1:link"]);
  });

  it("treats the final solve as settled when the expedition ends", () => {
    const steps = settleAttempt([], attempt(9, { turn: 3, phase: "link" }), view({ turn: 3, phase: "link", task: null, ending: { story: "", badge: "Twin Cogs", turns: 3 } }))!;
    expect(steps[0].answer).toBe(9);
  });

  it("waits instead of guessing when the outcome is unclear", () => {
    expect(settleAttempt([], attempt(5), view({}))).toBeNull();
    expect(settleAttempt([], attempt(5), view({ task: task("z") }))).toBeNull();
  });
});
