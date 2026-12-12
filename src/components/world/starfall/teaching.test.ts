import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chapterGuide } from "@/contracts/chapter-guides";
import { CHAPTERS, type Lesson, type StarProfile, type Trial } from "@/contracts/starfall";
import { runProgram } from "@/contracts/workshop";
import { ExploreChapter, TwoIdeas } from "./Explore";
import { ceiling, explorations, opening, turnKnob, type ChapterId, type Settings } from "./explorations";
import { ChapterNotes, FieldNotes } from "./FieldNotes";
import { LessonWalk } from "./LessonWalk";
import { PracticeBreak } from "./PracticeBreak";
import { lessonSeen, rememberLesson, STOPS, voices } from "./teaching";

const chapters = CHAPTERS.map(chapter => chapter.id);

beforeEach(() => {
  const saved = new Map<string, string>();
  vi.stubGlobal("React", React); // The test transform uses classic JSX.
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value),
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

/** Walk every reachable setting, not just the opening one. */
function settings(id: ChapterId) {
  let all: Settings[] = [opening(id)];
  for (const knob of explorations[id].knobs) {
    all = all.flatMap(now => (knob.options ?? Array.from({ length: ceiling(knob, now) - (knob.min ?? 0) + 1 }, (_, i) => (knob.min ?? 0) + i))
      .map(value => turnKnob(id, now, knob.id, value)));
  }
  return all;
}

describe("chapter explorations", () => {
  it("states a true sentence at every setting of all nine chapters", () => {
    expect(Object.keys(explorations).sort()).toEqual([...chapters].sort());
    const facts: Record<ChapterId, (now: Settings) => string> = {
      pier: n => `${n.lit} lit + ${n.total - n.lit} dark = ${n.total} `,
      keeper: n => `= ${n.seats - (n.people + n.kept)} for sale`,
      bells: n => `= ${Array(n.stems).fill(n.bells).reduce((a, b) => a + b, 0)} bell`,
      wings: n => `of ${n.bands * n.spoons} = ${n.bands * n.spoons * n.filled / n.bands} spoon`,
      crown: n => `= ${5 * n.pouches + n.loose - n.taken}`,
      tides: n => `= ${n.pace * n.seconds} m`,
      stars: n => `= ${n.value}`,
      gears: n => `= ${24 * n.driver / n.follower} rpm`,
      program: n => `→ ${n.swapped ? n.input * n.mul + n.add : (n.input + n.add) * n.mul}`,
    };
    for (const id of chapters) {
      const all = settings(id);
      expect(all.length).toBeGreaterThan(15);
      for (const now of all) {
        const { line, detail } = explorations[id].read(now);
        expect(line + " ").toContain(facts[id](now));
        expect(line + detail).not.toMatch(/NaN|undefined|Infinity|-\d|\b1 (?:lamps|seats|bells|stems|spoons|stones|seconds|joules|watts)\b/);
        for (const knob of explorations[id].knobs) expect(now[knob.id]).toBeLessThanOrEqual(ceiling(knob, now));
      }
    }
  });

  it("checks binary places and program order by another route", () => {
    for (const now of settings("stars")) expect(parseInt(explorations.stars.read(now).line.slice(0, 4), 2)).toBe(now.value);
    expect(runProgram("add 1\nmul 3", 2, 2).output).not.toBe(runProgram("mul 3\nadd 1", 2, 2).output);
  });

  it("keeps dependent counts possible when an earlier one shrinks", () => {
    expect(turnKnob("pier", { total: 9, lit: 9 }, "total", 3)).toEqual({ total: 3, lit: 3 });
    expect(turnKnob("keeper", { seats: 9, people: 8, kept: 1 }, "seats", 4)).toEqual({ seats: 4, people: 4, kept: 0 });
    expect(turnKnob("crown", { pouches: 2, loose: 4, taken: 4 }, "loose", 1)).toEqual({ pouches: 2, loose: 1, taken: 1 });
  });

  it("draws each model with labelled controls and no answer box", () => {
    for (const topic of chapters) {
      const html = renderToStaticMarkup(createElement(ExploreChapter, { topic }));
      expect(html).toContain(explorations[topic].wonder);
      expect(html).not.toMatch(/<input|NaN|undefined/);
      expect(html.match(/<button /g)!.length).toBe(html.match(/<button type="button"/g)!.length);
    }
  });
});

describe("lesson walk", () => {
  const guide = chapterGuide("bells", "foundation")!;
  const walk = (props: object) => renderToStaticMarkup(createElement(ChapterNotes, { topic: "bells", label: "Multiplication and division", start: "explore", ...props }));

  it("opens once on a first visit, then stays folded and within reach", () => {
    const first = walk({ fresh: true, speaker: "pip", onReady: () => {} });
    expect(first).toContain("<details class=\"sf-notes sf-walk\" open=\"\">");
    expect(first).toContain(voices.pip.explore);
    expect(first).toContain("Skip lesson");
    for (const label of ["Explore", "Why", "Example", "Your turn"]) expect(first).toContain(">" + label + "</button>");
    expect(first).toContain(guide.insight);
    expect(first).toContain(guide.scenario);
    rememberLesson("bells");
    expect(lessonSeen("bells")).toBe(true);
    for (const folded of [walk({ fresh: true }), walk({ fresh: false })]) {
      expect(folded).not.toContain("open=\"\"");
      expect(folded).toContain("Learn first · Multiplication and division");
    }
  });

  it("remembers each lesson once and survives a blocked or damaged store", () => {
    rememberLesson("pier"); rememberLesson("pier"); rememberLesson("atlas:x");
    expect(JSON.parse(sessionStorage.getItem("asterweave.lessons.v1")!).folded).toEqual(["pier", "atlas:x"]);
    sessionStorage.setItem("asterweave.lessons.v1", JSON.stringify({ scope: "different-login", folded: ["pier"] }));
    expect(lessonSeen("pier")).toBe(false);
    sessionStorage.setItem("asterweave.lessons.v1", "{");
    expect(lessonSeen("pier")).toBe(false);
    vi.stubGlobal("sessionStorage", { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } });
    expect(() => rememberLesson("pier")).not.toThrow();
    expect(walk({ fresh: true })).toContain("open=\"\"");
  });

  it("holds back the last answer until the learner compares or asks", () => {
    const page = renderToStaticMarkup(createElement(LessonWalk, { id: "x", title: "Test", guide, fresh: true, start: "turn" }));
    expect(page).toContain(guide.steps[2].title);
    expect(page).toContain(guide.steps[0].result);
    expect(page).not.toContain(guide.steps[2].result);
    expect(page).toContain("Give me a clue");
    expect(page).toContain("Show me");
  });

  it("gives every speaker a line at every stop", () => {
    for (const lines of Object.values(voices)) for (const stop of STOPS) expect(lines[stop].length).toBeGreaterThan(10);
  });

  it("asks about two ideas without saying which one holds", () => {
    const html = renderToStaticMarkup(createElement(TwoIdeas, { id: "a", guide, onPick: () => {} }));
    expect(html).not.toContain("This is the one that holds");
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(2);
  });

  it("loads an Atlas lesson only when it is opened", () => {
    const lesson: Lesson = { id: "atlas:tides", title: "Tides", count: 3, needs: [], teaches: [], realm: "Sea", url: "" };
    expect(renderToStaticMarkup(createElement(FieldNotes, { lesson }))).not.toContain("Opening field notes");
    expect(renderToStaticMarkup(createElement(FieldNotes, { lesson, fresh: true }))).toContain("Opening field notes");
  });
});

describe("help beside a live question", () => {
  const profile: StarProfile = { xp: 0, relic: "reed", syllabus: [], skills: {} };
  const trial = {
    topic: "bells", title: "Test", foe: "wisp", enemy: "Wisp", familiar: "pip", hp: 1, vitality: 1, enemyHp: 1, maxEnemyHp: 1, focus: 0, intent: 1,
    turn: 1, timed: false, deadline: null, question: { prompt: "?", choices: [] }, result: null, status: "playing", reward: 0,
  } satisfies Trial;
  const help = (changes: Partial<Trial>) => renderToStaticMarkup(createElement(PracticeBreak, {
    battle: { ...trial, ...changes }, library: [], profile, busy: false, act: async () => true,
  }));

  it("offers the lesson in untimed play and practice sets, and leaves the clock alone", () => {
    expect(help({})).toContain("See how it works · Multiplication and division");
    expect(help({})).toContain("Pause and practise");
    const drill = { size: 3 as const, answered: 0, independent: 0, guided: 0, revisiting: false, recovered: 0, revisits: 0 };
    expect(help({ drill })).toContain("See how it works");
    expect(help({ drill })).not.toContain("Pause and practise");
    expect(help({ timed: true })).toBe("");
    expect(help({ status: "won" })).toBe("");
  });

  it("follows the skill being recalled", () => {
    expect(help({ guardian: { solved: 1, recall: { topic: "wings", title: "A garden in exile" } } })).toContain("See how it works · Fractions and ratios");
  });
});
