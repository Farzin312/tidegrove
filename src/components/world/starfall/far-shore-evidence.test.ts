import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ShoreChoice } from "@/components/world/starfall/NightSchool";
import { SHORES } from "@/contracts/far-shores";
import type { StarProfile } from "@/contracts/starfall";

/** The orchard and the dawn town show what the lesson changed, then ask for a choice. They hold no slate. */
const shores = SHORES.flatMap(shore => "evidence" in shore && !("clue" in shore) ? [shore] : []);

function page(shore: typeof shores[number], wins: string[], decision?: 0 | 1) {
  const won = { wins: 1, attempts: 1, solved: 1, due: 0, interval: 0 };
  const profile: StarProfile = {
    xp: 0, relic: "reed", syllabus: [], skills: Object.fromEntries(wins.map(id => [id, won])),
    choices: decision === undefined ? {} : { [shore.id]: decision },
  };
  return renderToStaticMarkup(createElement(ShoreChoice, { shore, profile, busy: false, decide: () => {} }));
}

beforeAll(() => { vi.stubGlobal("React", React); });
afterAll(() => { vi.unstubAllGlobals(); });

describe("far shore evidence", () => {
  it("shows the consequence of the lesson only after the chapter and the trial are won", () => {
    expect(shores.map(shore => shore.after)).toEqual(["wings", "program"]);
    for (const shore of shores) {
      expect(page(shore, [shore.id])).toBe("");
      expect(page(shore, [shore.after])).toBe("");
      const html = page(shore, [shore.after, shore.id]);
      expect(html.indexOf(shore.evidence)).toBeGreaterThan(-1);
      expect(html.indexOf(shore.evidence)).toBeLessThan(html.indexOf(shore.question));
      for (const choice of shore.choices) expect(html).not.toContain(choice.outcome);
    }
  });

  it("follows the chosen ending without adding a piece of slate", () => {
    for (const shore of shores) for (const decision of [0, 1] as const) {
      const html = page(shore, [shore.after, shore.id], decision);
      expect(html).toContain(shore.choices[decision].outcome);
      expect(html).not.toContain(shore.choices[1 - decision].outcome);
      expect(html).not.toContain("pieces of slate");
    }
  });
});
