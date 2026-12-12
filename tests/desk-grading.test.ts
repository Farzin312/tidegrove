import { expect, describe, it } from "vitest";
import { formula } from "@/contracts/desk-formula";
import { deskRecord, type DeskInput, type DeskMarks } from "@/contracts/study-desk";
import { atlasLessons, atlasProvenance } from "@/domain/atlas-library";
import { deskExercise, deskShelf, deskSource, type DeskKey } from "@/domain/desk-library";
import { checkDesk, formulaTrials, fromEarlier, near } from "@/domain/desk-grading";

function key(card: DeskKey): DeskInput[] {
  return card.parts.map(part => ({ text: part.kind === "expression" ? part.formula : String(part.answer) }));
}

describe("Study desk curriculum", () => {
  it("can award every seal and keeps references off every unopened page", () => {
    const ids = new Set<string>();
    expect(deskSource.sourceCommit).toBe(atlasProvenance.sourceCommit);
    expect(deskSource.counts).toEqual({ multi_step: 815, expression: 804, written: 678, numeric: 353 });
    for (const lesson of atlasLessons) {
      const cards = deskShelf("atlas:" + lesson.id);
      expect(cards.some(card => card.level === "synthesis"), lesson.id).toBe(true);
      const marks: DeskMarks = {};
      for (const card of cards) {
        ids.add(card.id);
        expect(JSON.stringify(deskExercise(card))).not.toMatch(/"(?:formula|example|criteria|answer|carry|note|factor)":/);
        if (card.kind === "written") {
          expect(card.example.length).toBeGreaterThan(5);
          expect(card.criteria.length).toBeGreaterThanOrEqual(2);
          expect(card.parts).toEqual([]);
          expect(() => checkDesk(card, [])).toThrow();
          marks[card.id] = "reviewed";
        } else {
          expect(card.parts.length).toBeGreaterThanOrEqual(card.kind === "multi_step" ? 2 : 1);
          marks[card.id] = "solved";
        }
      }
      expect(deskRecord(cards, marks)).toEqual({ finished: cards.length, sealed: true });
      const unreviewed = Object.fromEntries(Object.entries(marks).filter(([, mark]) => mark !== "reviewed"));
      expect(deskRecord(cards, unreviewed).sealed).toBe(false);
    }
    expect(ids.size).toBe(deskSource.total + 1);
    expect(ids.has("ferry-winter-crossing")).toBe(true);
    expect(() => deskShelf("atlas:constructor")).toThrow();
    expect(() => deskShelf(atlasLessons[0].id)).toThrow();
  });

  it("reproduces the full bank, alternate units and each linked result", () => {
    let carried = 0, tested = 0, equations = 0, conversions = 0;
    for (const lesson of atlasLessons) for (const card of deskShelf("atlas:" + lesson.id)) {
      if (card.kind === "written") continue;
      const answers = key(card);
      expect(checkDesk(card, answers).every(item => item.verdict === "correct"), card.id).toBe(true);
      const previous = new Map<string, number>();
      card.parts.forEach((part, i) => {
        if (part.kind === "expression") {
          equations++;
          tested += formulaTrials(part).length;
          const equivalent = [...answers];
          equivalent[i] = { text: "2*(" + part.formula + ")/2" };
          expect(checkDesk(card, equivalent)[i].verdict, card.id).toBe("correct");
        } else if (part.kind === "numeric") {
          if (part.carry) {
            const value = fromEarlier(part, previous);
            expect(value !== undefined && near(part, value), card.id).toBe(true);
            carried++;
          }
          for (const option of part.units ?? []) {
            const converted = [...answers];
            converted[i] = { unit: option.unit, text: String(part.answer / option.factor) };
            expect(checkDesk(card, converted)[i].verdict, card.id).toBe("correct");
            conversions++;
          }
          previous.set(part.id, part.answer);
        }
      });
    }
    expect({ carried, equations, tested }).toEqual({ carried: 908, equations: 805, tested: 19459 });
    expect(conversions).toBeGreaterThan(1000);
  });

  it("shows a counterexample for a formula that only matches the midpoint", () => {
    const card = deskShelf("atlas:why-electrons-dont-collapse").find(item => item.kind === "expression")!;
    const part = card.parts[0];
    if (part.kind !== "expression") throw new Error("Missing formula");
    const midpoint = formula(part.formula)(formulaTrials(part)[0]);
    expect(checkDesk(card, [{ text: String(midpoint) }])[0]).toMatchObject({
      verdict: "miss", feedback: expect.stringContaining("target"),
    });
  });

  it("can give credit for a sound follow-on method while keeping the problem open", () => {
    const card: DeskKey = {
      id: "mill", level: "foundation", prompt: "Compare the wheels.", kind: "multi_step", note: "Twice as many teeth.",
      parts: [
        { kind: "numeric", id: "a", unit: "", prompt: "Teeth", answer: 4, tolerance: { kind: "absolute", value: 0 } },
        { kind: "numeric", id: "b", unit: "", prompt: "Double", answer: 8, tolerance: { kind: "absolute", value: 0 },
          carry: { variables: { x: "a" }, expression: "2*x" } },
      ],
    };
    expect(checkDesk(card, [{ text: "6" }, { text: "12" }]).map(x => x.verdict)).toEqual(["miss", "followed"]);
    expect(checkDesk(card, [{ text: "0,4 × 10^1" }, { text: "8e0" }]).map(x => x.verdict)).toEqual(["correct", "correct"]);
    expect(() => checkDesk(card, [{ text: "4" }])).toThrow();
    for (const text of ["1e-999", "1e999", "1e", "4+1", ""]) {
      expect(() => checkDesk(card, [{ text }, { text: "8" }])).toThrow(/Part 1/);
    }
    expect(() => checkDesk(card, [{ text: "4" }, { text: "8", unit: "m" }])).toThrow(/Part 2/);
  });
});

describe("Study desk arithmetic", () => {
  it("handles powers, unary signs, variable shadowing, multiplication and logs", () => {
    expect(formula("-2^2 + 2^-1")({})).toBe(-3.5);
    expect(formula("2^3^2")({})).toBe(512);
    expect(formula("2x² − 0.5(y+1)")({ x: 3, y: 1 })).toBe(17);
    expect(formula("sin(π/2)+log(100)+log2(8)+ln(e)")({})).toBeCloseTo(7);
    expect(formula("NA * e")({ NA: 3, e: 2 })).toBe(6);
  });

  it("bounds parsing and rejects undefined arithmetic or unrecognised names", () => {
    for (const text of ["", "1/0", "sqrt(-1)", "ln(0)", "1e999", "1e-999", "2 3", "cos(1,2)",
      "x=3", "toString", "abs.constructor", "window", "max(1)", "(".repeat(45) + "1" + ")".repeat(45), "1".repeat(401)]) {
      expect(() => formula(text)({})).toThrow();
    }
  });
});
