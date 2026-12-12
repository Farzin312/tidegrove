import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { inquiries, lastSlate } from "@/contracts/far-shores";
import { assess } from "@/domain/grade-turn";
import { questProblem } from "@/domain/quest-problems";
import { buildStoryMap } from "../scripts/story-map-data";
import { storyHtml } from "../scripts/story-map-html";

const map = buildStoryMap(fileURLToPath(new URL("..", import.meta.url)));
const [quay, rill, greybank] = inquiries;
describe("Night school", () => {
  it("keeps the opening separate from the slate", () => {
    const html = storyHtml(map);
    const article = html.split('<article class="entry finale"')[1].split("</article>")[0];
    const [opening, continuation] = article.split('<details class="spoil">');
    expect(opening).toContain(lastSlate.opening);
    for (const text of [lastSlate.reveal, lastSlate.ending, lastSlate.question]) {
      expect(opening).not.toContain(text);
      expect(continuation).toContain(text);
    }
  });

  it("links each unlocking chapter and Atlas side story to the same finale and back to its shores", () => {
    expect(map.nightSchool.prerequisites).toContainEqual(expect.objectContaining({
      kind: "choice", ids: inquiries.map(item => item.id),
    }));
    for (const item of inquiries) {
      const chapter = map.chapters.find(ch => ch.id === item.after)!;
      const side = map.realms.flatMap(realm => realm.lessons).find(lesson => lesson.id === item.id)!.sideStory!;
      for (const entry of [chapter, side]) {
        expect(entry.storyLinks).toContainEqual(expect.objectContaining({ id: map.nightSchool.id }));
      }
      expect(map.nightSchool.storyLinks).toContainEqual(expect.objectContaining({ id: item.id, kind: "side-story" }));
      expect(side.storyLinks).toContainEqual(expect.objectContaining({ id: item.clue.skill, kind: "chapter" }));
    }
  });

  it("keeps the solutions and hints out of the storybook", () => {
    const reader = storyHtml(map);
    for (const { clue } of inquiries) {
      expect(reader).not.toContain(clue.reminder);
      expect(reader).not.toContain(clue.hint);
    }
  });

  it("checks all four variants of each applied problem against independent solutions and common mistakes", () => {
    for (const seed of [0, 1, 2, 3]) {
      const principal = [200, 300, 400, 500][seed];
      const debt = questProblem(quay.id, seed)!;
      expect(debt.prompt).toContain(`${principal} coins`);
      expect(assess(debt, String(principal * 121 / 100))).toBe(true);
      expect(assess(debt, String(principal * 120 / 100))).toBe(false);

      const signal = questProblem(rill.id, seed)!;
      const gap = [4, 5, 6, 7][seed];
      expect(signal.prompt).toContain(`0, ${gap}, ${2 * gap} and ${3 * gap}`);
      expect(signal.prompt).toContain(`second 1 to second ${gap - 1} and from second ${gap + 1} to second ${2 * gap + 1}`);
      expect(assess(signal, "1")).toBe(true); // Only the third reading lands during a flash.
      expect(assess(signal, "2")).toBe(false);

      const photo = questProblem(greybank.id, seed)!;
      const noise = [12, 18, 24, 30][seed];
      expect(photo.prompt).toContain(`${noise} brightness units`);
      expect(assess(photo, String(noise / Math.sqrt(4)))).toBe(true);
      expect(assess(photo, String(noise / 4))).toBe(false);
    }
  });

});
