import { describe, expect, it } from "vitest";
import { chapterGuide } from "@/contracts/chapter-guides";
import { panWeight, pulse } from "@/contracts/instruments";
import { CHAPTERS, LEVELS, type Difficulty, type LessonGuide } from "@/contracts/starfall";
import { runProgram, simulateGears } from "@/contracts/workshop";

const STORY_IDS = CHAPTERS.map(chapter => chapter.id);
const SPOILERS = /\b(?:nell|barnaby|pip|bramble|bellkeeper|handprint|chimney|uphill|coming home|bring tea|hairpin|erased|sister|eleven winters|white stones|hundred windows|reunion|kettle|empty seat)\b/i;
const BAD_TEXT = /\b(?:undefined|NaN|null|Infinity)\b|  |\b1 (?:lamps|seats|bells|spoons|stones|pouches|lilies|stems|bundles|crests|signals|tickets|passengers)\b/;

function allGuides() {
  const entries: Array<{ topic: string; level: Difficulty; guide: LessonGuide }> = [];
  for (const topic of STORY_IDS) {
    for (const level of LEVELS) {
      const guide = chapterGuide(topic, level);
      expect(guide, `${topic}:${level}`).toBeDefined();
      entries.push({ topic, level, guide: guide! });
    }
  }
  return entries;
}

describe("chapterGuide contract", () => {
  it("covers all 9 story chapters across foundation, intermediate, and synthesis", () => {
    expect(STORY_IDS).toEqual(["pier", "keeper", "bells", "wings", "crown", "tides", "stars", "gears", "program"]);
    expect(allGuides()).toHaveLength(27);
  });

  it("returns undefined for unknown topics, prototype keys, and invalid levels", () => {
    for (const topic of ["", "unknown", "atlas:voltage-and-flow", "__proto__", "constructor", "toString"]) {
      for (const level of LEVELS) expect(chapterGuide(topic, level)).toBeUndefined();
    }
    expect(chapterGuide("pier", "expert" as Difficulty)).toBeUndefined();
    expect(chapterGuide("pier", "toString" as Difficulty)).toBeUndefined();
  });

  it("returns a fresh copy so caller mutations cannot leak across calls", () => {
    const first = chapterGuide("pier", "foundation")!;
    first.insight = "mutated";
    first.steps[0].result = "999";
    first.steps.push({ title: "x", formula: "x", substitution: "x", result: "x", explanation: "x" });
    const fresh = chapterGuide("pier", "foundation")!;
    expect(fresh.insight).not.toBe("mutated");
    expect(fresh.steps[0].result).not.toBe("999");
    expect(fresh.steps).toHaveLength(3);
  });

  it("keeps formatting clean, distinct across levels, and free of story spoilers", () => {
    for (const { topic, level, guide } of allGuides()) {
      const tag = `${topic}:${level}`;
      for (const field of [guide.insight, guide.scenario, guide.misconception, guide.reality]) {
        expect(field.trim(), tag).toBe(field);
        expect(field.length, tag).toBeGreaterThan(20);
        expect(field, tag).toMatch(/[.!?]$/);
        expect(field, tag).not.toMatch(SPOILERS);
        expect(field, tag).not.toMatch(BAD_TEXT);
      }
      expect(guide.steps.length, tag).toBeGreaterThanOrEqual(3);
      expect(guide.steps.length, tag).toBeLessThanOrEqual(4);
      for (const item of guide.steps) {
        const parts = [item.title, item.formula, item.substitution, item.result, item.explanation];
        for (const text of parts) {
          expect(text.trim(), tag).toBe(text);
          expect(text.length, tag).toBeGreaterThan(0);
          expect(text, tag).not.toMatch(SPOILERS);
          expect(text, tag).not.toMatch(BAD_TEXT);
        }
        expect(item.explanation, tag).toMatch(/[.!?]$/);
        // FieldNotes deduplicates [formula, substitution, result], so keep all three distinct.
        expect(new Set([item.formula, item.substitution, item.result]).size, `${tag}:${item.title}`).toBe(3);
      }
    }

    for (const topic of STORY_IDS) {
      const guides = LEVELS.map(level => chapterGuide(topic, level)!);
      expect(new Set(guides.map(g => g.insight)).size, topic).toBe(3);
      expect(new Set(guides.map(g => g.scenario)).size, topic).toBe(3);
      expect(new Set(guides.map(g => g.misconception)).size, topic).toBe(3);
    }
  });
});

describe("worked example mathematics", () => {
  const resultsOf = (topic: string, level: Difficulty) => chapterGuide(topic, level)!.steps.map(s => s.result);

  it("verifies pier and keeper arithmetic and offset rules", () => {
    expect(resultsOf("pier", "foundation")).toEqual([`${9 - 4} dark lamps`, `${5 + 3} fireflies`, `${8 - 3} shells`]);
    expect(resultsOf("pier", "intermediate")).toEqual([`${23 - 14} dark lamps`, `${16 + 9} boats`, `${21 - 8}`]);
    expect(resultsOf("pier", "synthesis")).toEqual([
      `${14 + 9 - 5} shining lamps`, `${18 + 6 - 11} dark lamps`, `${28 - (20 - 4)} lamps needed`,
    ]);

    expect(resultsOf("keeper", "foundation")).toEqual([`${9 - 4 - 1} tickets`, `${9 - (3 + 1)} passengers`, `subtract ${4 + 1} seats`]);
    expect(resultsOf("keeper", "intermediate")).toEqual([`${16 - 7 - 1} tickets`, `${16 - (6 + 1)} passengers`, `subtract ${8 + 1} seats`]);
    const synthWithheld = 13 + 2;
    expect(resultsOf("keeper", "synthesis")).toEqual([
      `${24 - 11 - 2} tickets`, `${24 - (9 + 2)} passengers`,
      `subtract ${synthWithheld} seats (${24 - synthWithheld} or ${28 - synthWithheld} open)`,
    ]);
  });

  it("verifies bells multiplication, division, exclusions, remainders, and singles", () => {
    expect(resultsOf("bells", "foundation")).toEqual([`${5 * 4} bells`, `${20 / 4} stems`, `${12 / 4} bells per stem`]);
    expect(resultsOf("bells", "intermediate")).toEqual([`${5 * 4 * 3} bells`, `${36 / (4 * 3)} full bundles`, `${60 / 4 / 3} stems per bundle`]);
    expect(resultsOf("bells", "synthesis")).toEqual([
      `${4 * (5 - 1) * 3} bells`, `${12 - (53 % 12)} extra bells`, `${(69 - 3 * 5 * 3) / 3} single stems`,
    ]);
  });

  it("verifies wings fractions, ratios, inverse wholes, sequential remainders, and top-ups", () => {
    expect(resultsOf("wings", "foundation")).toEqual([`${(15 / 3) * 2} spoons`, `${16 - 16 / 4} spoons left`, `${(12 / 3) * 2} spoons of honey`]);
    expect(resultsOf("wings", "intermediate")).toEqual([`${(30 / 5) * 3} spoons`, `${(20 / 4) * 3} spoons of honey`, `${(18 / 3) * 5} spoons full`]);
    const afterFirst = 24 - 24 / 3;
    expect(resultsOf("wings", "synthesis")).toEqual([
      `${afterFirst - afterFirst / 4} spoons remain`, `${(28 / (2 + 5)) * 2} spoons of honey`, `${(12 / 3) * 2 - 5} more spoons of honey`,
    ]);
  });

  it("verifies crown balance equations, uneven beams, lifts, and proof weighings", () => {
    expect(panWeight({ pouches: 3, stones: 4 }, 5)).toBe(19);
    expect(panWeight({ pouches: 3, stones: 2 }, 5) - panWeight({ pouches: 0, stones: 6 }, 5)).toBe(11);
    expect(panWeight({ pouches: 2, stones: -3 }, 5)).toBe(7);
    expect(resultsOf("crown", "foundation")).toEqual(["x = 5 stones per pouch", "add 11 stones", "x = 5 stones per pouch"]);

    expect(panWeight({ pouches: 4, stones: 7 }, 7)).toBe(35);
    expect(panWeight({ pouches: 4, stones: 5 }, 6) - panWeight({ pouches: 2, stones: 3 }, 6)).toBe(14);
    expect(panWeight({ pouches: 4, stones: -9 }, 7)).toBe(19);
    expect(resultsOf("crown", "intermediate")).toEqual(["x = 7 stones", "add 14 stones", "x = 7 stones"]);

    expect(panWeight({ pouches: 5, stones: 6 }, 7)).toBe(panWeight({ pouches: 2, stones: 27 }, 7));
    const proofX = 21 / 3;
    expect(panWeight({ pouches: 5, stones: 4 }, proofX) - panWeight({ pouches: 2, stones: 9 }, proofX)).toBe(16);
    expect(panWeight({ pouches: 5, stones: -8 }, 7)).toBe(panWeight({ pouches: 2, stones: 13 }, 7));
    expect(resultsOf("crown", "synthesis")).toEqual(["x = 7 stones", "add 16 stones", "x = 7 stones"]);
  });

  it("verifies tides speed, energy, wavelength, current, and coupled crossing problems", () => {
    expect(resultsOf("tides", "foundation")).toEqual([`${20 / 5} m/s`, `${6 * 4} J`, `${12 / 3} m between crests`]);
    expect(resultsOf("tides", "intermediate")).toEqual([`${10 - 24 / 4} s to spare`, `${42 / 6} s of light`, `${(15 / 3) * 4} crests`]);
    expect(resultsOf("tides", "synthesis")).toEqual([`${18 / (5 - 2)} s`, `${5 * (24 / 4)} J`, `${(4 * 6) / 3} m between crests`]);
  });

  it("verifies stars binary conversions, pattern counts, jammed lamps, and loops", () => {
    expect(resultsOf("stars", "foundation")).toEqual([
      `${parseInt("1011", 2)}`, (13).toString(2), `${2 ** 3} signals`, `${3 + 3 * 4}`,
    ]);
    expect(resultsOf("stars", "intermediate")).toEqual([
      `${parseInt("10110", 2)}`, (25).toString(2), `${2 ** 5} signals`, `${parseInt("1010", 2) + 4 * 5}`,
    ]);
    let value = parseInt("101", 2);
    for (let turn = 0; turn < 3; turn++) value = pulse(value, { double: true, add: 1 });
    expect(value.toString(2)).toBe("101111");
    expect(resultsOf("stars", "synthesis")).toEqual([
      `${parseInt("10101", 2) + parseInt("01011", 2)}`,
      (parseInt("1010", 2) + 7).toString(2),
      `${2 ** (5 - 1)} signals`,
      `${value}`,
    ]);
  });

  it("verifies every gears worked design with simulateGears", () => {
    const cases: Array<{ level: Difficulty; index: number; rpm: number; target: number; shafts: number }> = [
      { level: "foundation", index: 0, rpm: 48, target: 24, shafts: 1 },
      { level: "foundation", index: 1, rpm: 36, target: 12, shafts: 1 },
      { level: "foundation", index: 2, rpm: 24, target: 72, shafts: 1 },
      { level: "intermediate", index: 0, rpm: 36, target: 72, shafts: 1 },
      { level: "intermediate", index: 1, rpm: 96, target: 24, shafts: 2 },
      { level: "intermediate", index: 2, rpm: 72, target: 12, shafts: 2 },
      { level: "synthesis", index: 0, rpm: 108, target: 18, shafts: 2 },
      { level: "synthesis", index: 1, rpm: 24, target: 96, shafts: 2 },
      { level: "synthesis", index: 2, rpm: 24, target: 144, shafts: 2 },
    ];
    for (const item of cases) {
      const result = chapterGuide("gears", item.level)!.steps[item.index].result;
      const match = /\(design: ([\d,]+)\)$/.exec(result);
      expect(match, result).not.toBeNull();
      const { output } = simulateGears({ kind: "gears", rpm: item.rpm, target: item.target, shafts: item.shafts }, match![1]);
      expect(output, result).toBe(item.target);
      expect(result).toContain(`${item.target} rpm`);
    }
    // Alternative equivalent designs mentioned in explanations also hold.
    expect(simulateGears({ kind: "gears", rpm: 48, target: 24, shafts: 1 }, "18,36").output).toBe(24);
    expect(simulateGears({ kind: "gears", rpm: 36, target: 72, shafts: 1 }, "36,18").output).toBe(72);
    expect(simulateGears({ kind: "gears", rpm: 108, target: 18, shafts: 2 }, "12,36,12,24").output).toBe(18);
  });

  it("verifies every program worked trace with runProgram", () => {
    const trace = (source: string, inputs: number[]) =>
      inputs.map(input => `${input} → ${runProgram(source, input, 3).output}`).join(", ");
    const format = (text: string) => text.replace(/-/g, "−");

    expect(chapterGuide("program", "foundation")!.steps[0].result).toBe(format(trace("mul 2\nadd 5", [0, 4, 11])));
    expect(chapterGuide("program", "foundation")!.steps[1].result).toBe(format(trace("sub 3\nmul 2", [0, 4, 11])));
    expect(runProgram("sub 3\nmul 2", 4, 3).output).toBe(2);
    expect(runProgram("mul 2\nsub 3", 4, 3).output).toBe(5);

    expect(chapterGuide("program", "intermediate")!.steps[0].result).toBe(format(trace("sub 4\nmul 3", [0, 4, 11])));
    expect(chapterGuide("program", "intermediate")!.steps[1].result).toBe(format(trace("sub 5\nmax 0", [0, 4, 11])));
    expect([4, 5, 6].map(x => runProgram("sub 5\nmax 0", x, 3).output).join(", ")).toBe(chapterGuide("program", "intermediate")!.steps[2].result);

    expect(chapterGuide("program", "synthesis")!.steps[1].result).toBe(format(trace("add 3\nmod 5", [0, 4, 11])));
    expect([0, 4, 11].map(x => runProgram("sub 6\nmax 0", x, 3).output)).toEqual([0, 0, 5]);
    expect([0, 4, 11].map(x => runProgram("add 3\nmod 5", x, 3).output)).toEqual([3, 2, 4]);
  });
});
