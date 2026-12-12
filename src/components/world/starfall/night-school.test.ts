import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { FirstClue, NightSchool, ShoreChoice } from "@/components/world/starfall/NightSchool";
import { inquiries, lastSlate, nightSchool, shoreFor } from "@/contracts/far-shores";
import type { StarProfile } from "@/contracts/starfall";

const choose = () => {};

function profile(wins: string[], choices?: StarProfile["choices"]): StarProfile {
  const won = { wins: 1, attempts: 1, solved: 1, due: 0, interval: 0 };
  return { xp: 0, relic: "reed", syllabus: [], choices, skills: Object.fromEntries(wins.map(id => [id, won])) };
}

function schoolPage(profile: StarProfile) {
  return renderToStaticMarkup(createElement(NightSchool, { profile, choose }));
}

// The project's test transform uses classic JSX for the shared StorySignature.
beforeAll(() => { vi.stubGlobal("React", React); });
afterAll(() => { vi.unstubAllGlobals(); });

describe("Night school", () => {
  it("opens only after a visit and keeps the slate hidden", () => {
    expect(schoolPage(profile([]))).toBe("");
    const page = schoolPage(profile([inquiries[1].after]));
    expect(page).toContain(lastSlate.opening);
    expect(page).not.toContain(lastSlate.reveal);
  });

  it("offers a different worked example in place and keeps the optional clue separate from earned evidence", () => {
    expect(inquiries).toHaveLength(3);
    const solutions = [`${20 + 2 + 2} coins`, "Only darkness", `${(6 + 8 + 12 + 14) / 4} units`];
    inquiries.forEach((shore, index) => {
      const { clue } = shore;
      expect(clue.options[clue.correct]).toBe(solutions[index]);
      expect(new Set(clue.options).size).toBe(clue.options.length);
      expect(clue.hint).not.toContain(solutions[index]);
      const html = renderToStaticMarkup(createElement(FirstClue, { shore }));
      expect(html).toContain(clue.prompt);
      expect(html).toContain(clue.reminder);
      expect(html).toContain(shore.example);
      expect(html.match(/<button /g)).toHaveLength(clue.options.length);
      expect(html).not.toContain(shore.evidence);
      expect(html).not.toContain(shore.question);
      expect(html).not.toContain(shore.choices[0].outcome);
    });
  });

  it("holds back the decision until both wins and shows only the selected outcome on return", () => {
    for (const shore of inquiries) {
      const render = (wins: string[], decision?: 0 | 1) => renderToStaticMarkup(createElement(ShoreChoice, {
        shore, profile: profile(wins, decision === undefined ? {} : { [shore.id]: decision }), busy: false, decide: choose,
      }));
      expect(shoreFor(shore.id, profile([shore.id]).skills)).toBeUndefined();
      expect(render([shore.id])).toBe("");
      expect(render([shore.after])).toBe("");
      const wins = [shore.id, shore.after];
      expect(render(wins)).toContain(shore.evidence);
      expect(render(wins)).not.toContain(shore.reflection);
      for (const decision of [0, 1] as const) {
        const page = render(wins, decision);
        expect(page).toContain(shore.choices[decision].outcome);
        expect(page).not.toContain(shore.choices[1 - decision].outcome);
        expect(page).toContain(shore.reflection);
      }
    }
  });

  it("counts each saved shore once in all six orders and restores changed choices after a reload", () => {
    const wins = inquiries.flatMap(item => [item.after, item.id]);
    for (const first of inquiries) for (const second of inquiries) {
      if (first === second) continue;
      const third = inquiries.find(item => item !== first && item !== second)!;
      const choices: Record<string, 0 | 1> = { keeper: 0, crossing: 1 };
      for (const [index, item] of [first, second, third].entries()) {
        expect(nightSchool(choices).letters).toHaveLength(index);
        expect(nightSchool(choices).ending).toBeUndefined();
        expect(schoolPage(profile(wins, choices))).not.toContain(lastSlate.reveal);
        choices[item.id] = 0;
      }
      expect(nightSchool(choices).ending).toEqual(lastSlate);
      choices[first.id] = 1;
      const saved = JSON.parse(JSON.stringify(profile(wins, choices)));
      const page = schoolPage(saved);
      expect(page).toContain(lastSlate.reveal);
      expect(page).toContain(first.choices[1].outcome);
      expect(page).not.toContain(first.choices[0].outcome);
      expect(page).toContain(second.choices[0].outcome);
      expect(page).toContain(third.choices[0].outcome);
      expect(nightSchool(saved.choices).letters.map(letter => letter.id)).toEqual(inquiries.map(item => item.id));
    }
  });
});
