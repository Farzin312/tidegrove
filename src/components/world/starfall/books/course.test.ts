import { expect, it } from "vitest";
import { midnightGarden } from "@/contracts/storybook-example";
import { courseFile, keepLesson, priorLesson, resumeCourse, selectedText, startCourse, toggleSkip } from "./course";

const source = [1,2,3].map(index => ({ title: "PRIVATE heading " + index, text: "PRIVATE section " + index }));

it("retains edits only within the current session and leaves restored excerpts empty", async () => {
  const original = await startCourse(source);
  const changed = { ...original, excerpts: new Map([[0, "REDACTED"]]) };
  const next = keepLesson(changed, midnightGarden);
  expect(selectedText({ ...next, index: 0 })).toBe("REDACTED");
  const file = courseFile(next);
  expect(file).not.toMatch(/PRIVATE|REDACTED/);
  const resumed = resumeCourse(original, file);
  expect(selectedText(resumed)).toBe("");
  expect(resumed.index).toBe(1);
  expect(priorLesson(resumed)).toEqual(midnightGarden);
  expect(() => resumeCourse(original, file.replace(original.source, "different"))).toThrow();
});

it("keeps the narrative thread across skips and never overwrites a reviewed section by advancing", async () => {
  const original = await startCourse(source);
  const next = toggleSkip(keepLesson(original, midnightGarden));
  expect(next.index).toBe(2);
  expect(priorLesson(next)).toEqual(midnightGarden);
  const restored = resumeCourse(original, courseFile(next));
  expect([...restored.skipped]).toEqual([1]);
  expect(toggleSkip({ ...restored, index: 0 }).reviewed.size).toBe(1);
  expect(keepLesson(restored, midnightGarden).index).toBe(2);
  const parsed = JSON.parse(courseFile(next));
  for (const bad of [{ skipped: [0] }, { index: 3 }, { reviewed: [[0, {}]] }, { reviewed: [...parsed.reviewed, ...parsed.reviewed] }]) {
    expect(() => resumeCourse(original, JSON.stringify({ ...parsed, ...bad }))).toThrow();
  }
});
