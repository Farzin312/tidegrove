import { expect, it } from "vitest";
import { CHAPTERS, LEVELS } from "@/contracts/starfall";
import { LETTERS } from "@/contracts/shore-tales";
import { SHORES } from "@/contracts/far-shores";
import { learningTurn } from "@/domain/learning-turn";
import { assess, correction } from "@/domain/grade-turn";
import { questProblem } from "@/domain/quest-problems";
import type { StarQuestion } from "@/domain/star-questions";

function check(item: StarQuestion, location: string) {
  const printable = [item.prompt, item.hint, item.explanation, ...item.choices];
  for (const line of printable) {
    if (!line || line.trim() !== line || /[\uFFFD\t]| {2}|\b(?:NaN|undefined|Infinity|null)\b|\[object Object\]|\$\{|\s[?!,]|[?!]\.|\b1 (?:tickets|more lamps|dark lamps)\b/u.test(line)) {
      throw Error(location + " · " + JSON.stringify(line));
    }
  }
  if (item.hint === item.explanation || item.hint === item.prompt) throw Error(location + " · duplicated hint");
  if (new Set(item.choices).size !== item.choices.length || !assess(item, item.answer)) throw Error(location + " · invalid key");
  if (!item.interaction || item.interaction.kind === "order" || item.interaction.kind === "classify") {
    if (/[\[\]{}]/.test(correction(item))) throw Error(location + " · encoded correction");
  }
}

it("prints and grades complete instructions for the story, instruments, workshops and side quests", () => {
  for (const { id } of CHAPTERS) for (const level of LEVELS) for (let stage = 0; stage < 3; stage++) {
    for (let seed = 1; seed <= 80; seed++) {
      const item = learningTurn({ solvedTurns: stage }, undefined, id, stage + 1, level, seed, false);
      check(item, [id, level, stage, seed].join("/"));
      const board = item.interaction;
      if (board?.kind === "ferry") {
        const n = board.mode === "join" ? board.total - board.reserved : board.mode === "signal"
          ? board.occupied + board.reserved : board.total - board.occupied - board.reserved;
        if (n !== Number(item.answer)) throw Error(item.prompt);
      }
    }
  }
  for (const { id } of [...LETTERS, ...SHORES]) for (let seed = 1; seed <= 4; seed++) check(questProblem(id, seed)!, id);
});

it("grades a binary lamp pattern as lamps, including leading dark lamps", () => {
  const item = learningTurn({ solvedTurns: 1 }, undefined, "stars", 2, "foundation", 6, false);
  expect(correction(item)).toMatch(/^[01]{4}$/);
  expect(assess(item, correction(item))).toBe(true);
  for (const wrong of ["1e1", "1.01", "2", "00001"]) expect(() => assess(item, wrong)).toThrow(/lamp/);
});
