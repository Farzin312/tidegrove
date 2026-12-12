import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ATLAS_QUESTS, atlasQuest } from "@/contracts/atlas-quests";
import { SHORES } from "@/contracts/far-shores";
import { REALM_ARCS } from "@/contracts/realm-arcs";
import { LETTERS } from "@/contracts/shore-tales";
import { CHAPTERS } from "@/contracts/starfall";
import { atlasGuide, atlasLessons, atlasQuestion } from "@/domain/atlas-library";

const sentences = (text: string) => text.trim().split(/(?<=[.!?][’”]?)\s+(?=[A-Z‘“])/);
const wordsOf = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);

const ngrams = (text: string, n: number) => {
  const words = wordsOf(text);
  const out: string[] = [];
  for (let i = 0; i <= words.length - n; i++) out.push(words.slice(i, i + n).join(" "));
  return out;
};

const expectedIds = atlasLessons.map(lesson => "atlas:" + lesson.id);

describe("Learning Atlas lesson micro-stories (src/contracts/atlas-quests.ts)", () => {
  it("covers all 339 shipped atlas lessons keyed by exact atlas:-prefixed IDs", () => {
    expect(expectedIds).toHaveLength(339);
    expect(Object.keys(ATLAS_QUESTS).sort()).toEqual([...expectedIds].sort());

    for (const id of expectedIds) {
      const quest = atlasQuest(id);
      expect(quest, id).toBeDefined();
      expect(typeof quest?.task).toBe("string");
      expect(typeof quest?.outcome).toBe("string");
    }
  });

  it("rejects unprefixed, unknown, and prototype keys and isolates caller mutations", () => {
    expect(atlasQuest("")).toBeUndefined();
    expect(atlasQuest("why-electrons-dont-collapse")).toBeUndefined();
    expect(atlasQuest("atlas:nonexistent-lesson")).toBeUndefined();
    expect(atlasQuest("toString")).toBeUndefined();
    expect(atlasQuest("constructor")).toBeUndefined();
    expect(atlasQuest("__proto__")).toBeUndefined();
    expect(atlasQuest("valueOf")).toBeUndefined();

    const id = expectedIds[0];
    const first = atlasQuest(id)!;
    const originalTask = first.task;
    first.task = "mutated";
    expect(atlasQuest(id)?.task).toBe(originalTask);
  });

  it("keeps every task and outcome unique and free of templated phrasing", () => {
    const tasks = new Set<string>();
    const outcomes = new Set<string>();
    const seenNgrams = new Map<string, string>();

    for (const id of expectedIds) {
      const { task, outcome } = atlasQuest(id)!;
      const normTask = task.trim().toLowerCase();
      const normOutcome = outcome.trim().toLowerCase();
      expect(tasks.has(normTask), `duplicate task on ${id}`).toBe(false);
      expect(outcomes.has(normOutcome), `duplicate outcome on ${id}`).toBe(false);
      expect(normTask, `task equals outcome on ${id}`).not.toBe(normOutcome);
      tasks.add(normTask);
      outcomes.add(normOutcome);

      for (const field of [task, outcome]) {
        for (const gram of ngrams(field, 6)) {
          const prior = seenNgrams.get(gram);
          expect(prior && prior !== id ? `${prior} vs ${id}: ${gram}` : null).toBeNull();
          seenNgrams.set(gram, id);
        }
      }
    }

    for (const task of tasks) expect(outcomes.has(task)).toBe(false);
  });

  it("keeps every task and outcome to one concise, polished English sentence under 155 chars", () => {
    for (const id of expectedIds) {
      const quest = atlasQuest(id)!;
      for (const [field, text] of [["task", quest.task], ["outcome", quest.outcome]] as const) {
        expect(text, `${id} ${field}`).toBe(text.trim());
        expect(text.length, `${id} ${field} too short`).toBeGreaterThanOrEqual(40);
        expect(text.length, `${id} ${field} too long (${text.length})`).toBeLessThan(155);
        expect(sentences(text), `${id} ${field} sentence count`).toHaveLength(1);
        expect(text, `${id} ${field} capitalization`).toMatch(/^[A-Z‘“]/);
        expect(text, `${id} ${field} ending`).toMatch(/[.?!][’”]?$/);
        expect(text, `${id} ${field} banned punctuation`).not.toMatch(/[;:\u2013\u2014]/);
        expect(text, `${id} ${field} straight quotes`).not.toMatch(/['"]/);
        expect(text, `${id} ${field} not-but cliché`).not.toMatch(/(\bnot\b|n’t\b|\bnever\b)[^.!?]*\bbut\b/i);
        expect(text, `${id} ${field} UI verbs`).not.toMatch(/\b(click|tap|scroll|swipe|select|menu|hover)\b/i);
        expect(text, `${id} ${field} filler`).not.toMatch(/\b(journey|unlock|unlocks|unlocked|little did|at the end of the day|stardust)\b/i);
      }
    }
  });

  it("does not leak lesson answers, guide prose, or copy existing story beats", () => {
    const existingStoryCorpus = [
      ...Object.values(REALM_ARCS).flatMap(arc => [arc.title, arc.opening, arc.middle, arc.finale, arc.outcome, arc.question]),
      ...LETTERS.flatMap(letter => [letter.title, letter.story, letter.outcome]),
      ...SHORES.flatMap(shore => [shore.title, shore.task, shore.story, shore.question, ...shore.choices.map(c => c.outcome)]),
      ...CHAPTERS.flatMap(chapter => [chapter.title, chapter.story, chapter.outcome, chapter.lesson]),
    ];
    const storyNgrams = new Set(existingStoryCorpus.flatMap(text => ngrams(text, 6)));

    for (const lesson of atlasLessons) {
      const id = "atlas:" + lesson.id;
      const quest = atlasQuest(id)!;
      const guide = atlasGuide(lesson.id);
      const lessonCorpus: string[] = [
        guide?.insight ?? "",
        guide?.misconception ?? "",
        guide?.reality ?? "",
        guide?.scenario ?? "",
        ...(guide?.steps.flatMap(step => [step.explanation, step.result]) ?? []),
      ];
      for (let i = 0; i < lesson.count; i++) {
        const q = atlasQuestion(lesson.id, i);
        lessonCorpus.push(q.prompt, q.answer, q.explanation, q.hint);
      }
      const lessonNgrams = new Set(lessonCorpus.flatMap(text => ngrams(text, 6)));

      for (const [field, text] of [["task", quest.task], ["outcome", quest.outcome]] as const) {
        for (const gram of ngrams(text, 6)) {
          expect(lessonNgrams.has(gram), `atlas leak in ${id} ${field}: ${gram}`).toBe(false);
          expect(storyNgrams.has(gram), `story copy in ${id} ${field}: ${gram}`).toBe(false);
        }
      }
    }
  });

  it("respects contracts-layer isolation and keeps every owned file under 700 lines", () => {
    const contractsDir = resolve(process.cwd(), "src/contracts");
    const questFiles = readdirSync(contractsDir)
      .filter(name => /^atlas-quests(?:-[a-z0-9-]+)?\.ts$/.test(name))
      .sort();

    expect(questFiles).toContain("atlas-quests.ts");

    for (const file of questFiles) {
      const source = readFileSync(resolve(contractsDir, file), "utf8");
      const lines = source.split("\n").length;
      expect(lines, `${file} exceeds 700 lines`).toBeLessThanOrEqual(700);
      expect(source, `${file} imports UI`).not.toMatch(/from\s+["'](?:@\/components|@\/app|@\/styles|react|next)/);
      expect(source, `${file} crosses Waypost contracts boundary`).not.toMatch(/from\s+["'](?:@\/domain|@\/storage|@\/mcp|node:)/);
    }

    const testSource = readFileSync(resolve(process.cwd(), "tests/atlas-quests.test.ts"), "utf8");
    expect(testSource.split("\n").length, "tests/atlas-quests.test.ts exceeds 700 lines").toBeLessThanOrEqual(700);
  });
});
