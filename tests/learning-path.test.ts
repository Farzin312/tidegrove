import { describe, expect, it } from "vitest";
import { LEVELS, CHAPTERS, type Skill, type StarProfile } from "@/contracts/starfall";
import { LETTERS } from "@/contracts/shore-tales";
import { SHORES } from "@/contracts/far-shores";
import { prepareGoal, studyLinks } from "@/contracts/study-links";
import { realmMission } from "@/contracts/realm-mission";
import { beaconFor, traceDesign } from "@/contracts/workshop";
import { atlasChallenge, atlasGuide } from "@/domain/atlas-library";
import { challengeLevel, learningTurn } from "@/domain/learning-turn";
import { assess, library } from "@/domain/starfall";
import { questProblem } from "@/domain/quest-problems";

const done: Skill = { wins: 1, solved: 3, attempts: 3, interval: 1, due: 100 };
describe("Learning journeys", () => {
  it("covers the complete library with teaching material, selectable levels and finite paths", () => {
    const ids = new Set(library.map(item => item.id));
    let steps = 0, stretch = 0;
    for (const item of library) {
      const key = item.id.slice(6);
      const guide = atlasGuide(key)!;
      for (const field of [guide.insight, guide.misconception, guide.reality, guide.scenario]) expect(field.trim()).toBeTruthy();
      expect(guide.steps.length).toBeGreaterThan(0);
      for (const step of guide.steps) {
        expect(step.explanation.trim()).toBeTruthy();
        expect(step.title.trim()).toBeTruthy();
        steps++;
      }
      const links = studyLinks(item.id, library);
      expect(links.length).toBeGreaterThan(0);
      expect(links.every(link => ids.has(link.id) || CHAPTERS.some(ch => ch.id === link.id))).toBe(true);
      const path = prepareGoal(item.id, library, {});
      expect(path.at(-1)).toBe(item.id);
      expect(new Set(path).size).toBe(path.length);
      for (const level of LEVELS) {
        const { question, index } = atlasChallenge(key, level, 0, []);
        if (level === "synthesis") {
          expect(question.level).not.toBe("foundation");
          if (question.level === level) stretch++;
        } else {
          expect(question.level).toBe(level);
          expect(atlasChallenge(key, level, 0, [index]).index).not.toBe(index);
        }
      }
    }
    expect([steps, stretch]).toEqual([825, 215]);
    expect(atlasGuide("__proto__")).toBeNull();
  });

  it("breaks dependency cycles and skips skills learned earlier", () => {
    const a = { ...library[0], id: "a", teaches: ["A"], needs: ["B"] };
    const b = { ...a, id: "b", teaches: ["B"], needs: ["A"] };
    expect(prepareGoal("b", [a, b], {})).toEqual(["a", "b"]);
    expect(prepareGoal("b", [a, b], { a: done })).toEqual(["b"]);
  });

  it("reserves the guardian for the last distinct win in any order and scopes its memory", () => {
    for (const realm of new Set(library.map(lesson => lesson.realm))) {
      const entries = library.filter(item => item.realm === realm).reverse();
      const skills: StarProfile["skills"] = {};
      for (const [i, lesson] of entries.entries()) {
        const mission = realmMission(lesson, library, { syllabus: [], skills });
        expect(mission.done).toBe(i);
        if (!i) expect(mission.foe).toBe("wisp");
        expect(mission.foe === "stag").toBe(i === entries.length - 1);
        if (mission.foe === "stag") {
          expect(skills[mission.recall!.id]).toBeDefined();
          expect(realmMission(lesson, library, { skills, syllabus: [lesson.id] }).recall).toBeUndefined();
        }
        skills[lesson.id] = done;
      }
      expect(realmMission(entries[0], library, { skills, syllabus: [] }).complete).toBe(true);
    }
  });

  it("keeps every side story tied to an applied problem before the Atlas questions", () => {
    for (const { id } of [...LETTERS, ...SHORES]) {
      const lesson = library.find(item => item.id === id)!;
      for (let seed = 1; seed <= 5; seed++) {
        const question = questProblem(id, seed)!;
        expect(assess(question, question.answer)).toBe(true);
        expect(learningTurn({}, lesson, id, 1, "foundation", seed, false)).toEqual(question);
        expect(learningTurn({ applied: true }, lesson, id, 2, "foundation", seed, false).level).toBe("foundation");
      }
    }
  });

  it("steps up after two independent solves at the same level, stays with guided work and steps down after a miss", () => {
    const skill = { ...done, lastLevel: "intermediate" as const };
    expect(challengeLevel()).toBe("foundation");
    expect(challengeLevel({ ...skill, recent: ["solved"] })).toBe("intermediate");
    expect(challengeLevel({ ...skill, recent: ["solved", "solved"], unaidedAtLevel: 2 })).toBe("synthesis");
    expect(challengeLevel({ ...skill, recent: ["guided"] })).toBe("intermediate");
    expect(challengeLevel({ ...skill, recent: ["miss"] })).toBe("foundation");
    expect(challengeLevel({ ...skill, recent: ["miss"] }, "synthesis")).toBe("synthesis");
    for (const level of LEVELS) {
      for (const { id } of CHAPTERS) {
        for (let turn = 1; turn < 6; turn++) {
          const question = learningTurn({}, undefined, id, turn, level, 200091 * turn, false);
          expect(assess(question, question.answer)).toBe(true);
        }
      }
    }
  });

  it("uses the submitted build in the feedback and on the pier", () => {
    const program = "mul 2\nsub 1";
    expect(traceDesign({ kind: "program", limit: 3, examples: [{ input: 0, target: -1 }, { input: 4, target: 7 }] }, program).values).toEqual([4, 8, 7]);
    const gears = "12,24,18,36";
    expect(traceDesign({ kind: "gears", shafts: 2, rpm: 80, target: 20 }, gears).values).toEqual([80, 40, 20]);
    expect(beaconFor({ program, gears })).toEqual({ ratio: 0.25, readings: [-1, 7, 15, 23, 31, 39, 47, 55, 61] });
  });
});
