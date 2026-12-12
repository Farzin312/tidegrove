import { describe, expect, it } from "vitest";
import type { DeskResult } from "@/contracts/study-desk";
import { checkSummary, firstNumeric, nextCard, orderCards, reviewSummary, sealTrack, settled } from "./desk-flow";

const cards = [
  { id: "w1", kind: "written" as const },
  { id: "m1", kind: "multi_step" as const },
  { id: "e1", kind: "expression" as const },
  { id: "e2", kind: "expression" as const },
  { id: "n1", kind: "numeric" as const },
];
const result = (verdict: DeskResult["verdict"], feedback = "Check it."): DeskResult => ({ verdict, feedback, reference: "1" });

describe("study desk flow", () => {
  it("orders pages by activity and offers each activity once before repeating", () => {
    const ordered = orderCards(cards);
    expect(ordered.map(card => card.id)).toEqual(["e1", "e2", "m1", "w1", "n1"]);
    expect(nextCard(ordered, {})?.id).toBe("e1");
    expect(nextCard(ordered, { e1: "solved" })?.id).toBe("m1");
    expect(nextCard(ordered, { e1: "solved", m1: "revisit" })?.id).toBe("m1");
    expect(nextCard(ordered, { e1: "solved", m1: "solved", w1: "reviewed", n1: "solved" })?.id).toBe("e2");
    expect(nextCard(ordered, { e1: "solved", e2: "solved", m1: "solved", w1: "reviewed", n1: "solved" })).toBeUndefined();
    expect(settled({ id: "m1" }, { m1: "revisit" })).toBe(false);
  });

  it("tracks only the three seal activities present on the shelf", () => {
    expect(sealTrack(cards, { e2: "solved", w1: "reviewed" })).toEqual([
      { kind: "expression", label: "Formula", done: true },
      { kind: "multi_step", label: "Linked problem", done: false },
      { kind: "written", label: "Explain", done: true },
    ]);
    expect(sealTrack([{ id: "n", kind: "numeric" }], {})).toEqual([]);
  });

  it("summarises checked work with one next move", () => {
    expect(checkSummary([result("correct")])).toMatchObject({ tone: "correct", title: "Correct" });
    expect(checkSummary([result("correct"), result("correct")]).title).toBe("Both steps correct");
    expect(checkSummary([result("miss", "Check the units.")])).toEqual({ tone: "miss", title: "Not yet", hint: "Check the units." });
    expect(checkSummary([result("miss"), result("followed"), result("correct")])).toEqual({
      tone: "partial", title: "1 of 3 steps correct", hint: "Fix step 1 first. Later steps build on it.",
    });
    expect(checkSummary([result("correct"), result("miss")]).hint).toBe("Rework step 2, then check again.");
    expect(checkSummary([result("miss"), result("miss")])).toMatchObject({ tone: "miss", hint: "Rework the marked steps, then check again." });
  });

  it("names the ideas a self-review left out", () => {
    expect(reviewSummary(["a", "b", "c"], [true, false, false])).toEqual({
      count: 1, total: 3, missing: ["b", "c"], title: "Review saved · 1 of 3 ideas covered",
    });
    expect(reviewSummary(["a"], [true]).missing).toEqual([]);
  });

  it("finds the first number box for the notation hint", () => {
    expect(firstNumeric([{ kind: "choice" }, { kind: "numeric" }, { kind: "numeric" }])).toBe(1);
    expect(firstNumeric([{ kind: "expression" }])).toBe(-1);
  });
});
