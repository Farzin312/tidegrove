import { describe, expect, it } from "vitest";
import { CHAPTERS, LEVELS } from "@/contracts/starfall";
import { chapterGuide } from "@/contracts/chapter-guides";
import { describeTurn, loneNumber, nudges, openDial, sameNumber, shareSteps, twoIdeas } from "@/contracts/lesson-walk";
import { labCases, publicStage } from "@/domain/atlas-lab";
import { atlasGuide, atlasLessons } from "@/domain/atlas-library";

const chapters = CHAPTERS.map(chapter => chapter.id);
const guides = atlasLessons.map(lesson => ({ id: "atlas:" + lesson.id, guide: atlasGuide(lesson.id)! }));
const chapterGuides = chapters.flatMap(id => LEVELS.map(level => ({ id: id + level, guide: chapterGuide(id, level)! })));

describe("shared guides", () => {
  it("leaves a real last step, with clues that never include its result, in all 339 lessons and 27 chapter guides", () => {
    expect(guides).toHaveLength(339);
    expect(chapterGuides).toHaveLength(27);
    for (const { guide } of [...guides, ...chapterGuides]) {
      const { shown, last } = shareSteps(guide);
      expect(shown.length).toBeGreaterThan(0);
      expect([...shown, last]).toEqual(guide.steps);
      const clues = nudges(last);
      expect(clues).not.toContain(last.result);
      expect(new Set(clues).size).toBe(clues.length);
      expect(clues.length).toBeGreaterThan(0);
    }
  });

  it("opens every Atlas lesson with a live dial or two ideas, and never a covered answer", () => {
    let live = 0;
    const flips = new Set<boolean>();
    for (const { id, guide } of guides) {
      const ideas = twoIdeas(id, guide);
      expect(ideas.filter(idea => idea.holds).map(idea => idea.text)).toEqual([guide.reality]);
      expect(twoIdeas(id, guide)).toEqual(ideas);
      flips.add(ideas[0].holds);
      const stage = openDial(labCases(id).map(publicStage));
      if (!stage) continue;
      live++;
      expect(stage).not.toHaveProperty("key");
      const { count, gauge } = stage.control;
      expect(gauge!.series).toHaveLength(count + 1);
      const { dial, reading } = describeTurn(stage.control, Math.round(count / 2), count);
      expect(dial + reading).not.toMatch(/NaN|undefined|null/);
    }
    expect(live).toBe(234);
    expect(flips.size).toBe(2);
  });

  it("describes a turn of the dial without judging it", () => {
    const control = { name: "Drop", unit: "V", min: 0, step: 1, count: 3, gauge: { title: "Energy", unit: "J", series: [0, -2, -2, null] } };
    expect(describeTurn(control, 0, 1)).toEqual({ dial: "Drop: 0 V → 1 V", reading: "Energy: 0 J → −2 J (down)" });
    expect(describeTurn(control, 1, 2).reading).toContain("(no change)");
    expect(describeTurn(control, 1, 0).reading).toContain("(up)");
    expect(describeTurn(control, 0, 3).reading).toContain("No reading");
  });

  it("calls two numbers a match only when the line holds one plain number", () => {
    for (const [line, value] of [["5 dark lamps", 5], ["x = 5 stones per pouch", 5], ["15,400", 15400], ["Byte offset 15,400", 15400], ["−219.3 J/mol", -219.3],
      ["427.20 m/s", 427.2], ["≈ 66.2%", 66.2], ["1.2e3", 1200], ["12 m²", 12]] as const) expect(loneNumber(line), line).toBe(value);
    for (const line of ["", "oxygen", "7.96 × 10⁻⁴ W/m²", "10⁶ lanes", "625/1296", "8 cycles, 7 B", "0x1F", "Physical 0xA123", "H2O", "n − 1", "5–7"]) {
      expect(loneNumber(line), line).toBeNull();
    }
    expect(sameNumber("five... 5", "5 dark lamps")).toBe(true);
    expect(sameNumber("-5", "5 dark lamps")).toBe(false);
    expect(sameNumber("no idea", "a right angle")).toBe(false);
  });
});
