import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ATLAS_QUESTS } from "@/contracts/atlas-quests";
import { SHORES } from "@/contracts/far-shores";
import { REALM_ARCS } from "@/contracts/realm-arcs";
import { LETTERS } from "@/contracts/shore-tales";
import type { StarProfile } from "@/contracts/starfall";
import { TrialContext } from "./TrialContext";

const photon = {
  id: "atlas:lesson-photon-energy", realm: "Matter & light",
  title: "Why can ultraviolet light kick out an electron when brighter red light cannot?",
  teaches: ["Energy in one photon"],
};
const profile: StarProfile = { xp: 0, relic: "reed", syllabus: [], skills: {} };
const render = (lesson?: typeof photon, player = profile) =>
  renderToStaticMarkup(createElement(TrialContext, { lesson, profile: player }));

describe("Atlas trial feedback", () => {
  it("keeps the scenario optional and separate from the review, even for a long lesson title", () => {
    const html = render(photon);
    const arc = REALM_ARCS[photon.realm];
    expect(html).toContain(`<summary>In the story · ${arc.title}</summary>`);
    expect(html).toContain("Lesson · Energy in one photon");
    expect(html).not.toContain(photon.title);
    expect(html).not.toContain(arc.outcome);
    expect(html).not.toContain(arc.question);

    const multi = render({ ...photon, teaches: ["One possible topic", "Another possible topic"] });
    expect(multi).toContain("Lesson · " + photon.title);
    expect(multi).not.toContain("possible topic");
    expect(multi).not.toMatch(/<details[^>]*\sopen\b/);
    expect(multi).not.toContain("sf-question");
  });

  it("shows only the task for each of the 339 direct visits", () => {
    const entries = Object.entries(ATLAS_QUESTS);
    expect(entries).toHaveLength(339);
    for (const [id, quest] of entries) {
      const html = render({ ...photon, id });
      expect(html, id).toContain(`<p>${quest.task}</p>`);
      expect(html, id).not.toContain(quest.outcome);
    }
  });

  it("follows unlocked shore and letter openings without revealing the ending", () => {
    for (const entry of [...SHORES, ...LETTERS]) {
      const lesson = { ...photon, id: entry.id };
      expect(render(lesson)).not.toContain(entry.story);
      const win = { attempts: 1, solved: 1, wins: 1, interval: 0, due: 0 };
      const html = render(lesson, { ...profile, skills: { [entry.after]: win } });
      expect(html).toContain(entry.title);
      expect(html).toContain(entry.story);
      expect(html).not.toContain(ATLAS_QUESTS[entry.id].task);
      if ("choices" in entry) {
        expect(html).not.toContain(entry.question);
        for (const choice of entry.choices) expect(html).not.toContain(choice.outcome);
      } else expect(html).not.toContain(entry.outcome);
    }
  });

  it("omits empty, chapter and retired lessons", () => {
    expect(render()).toBe("");
    expect(render({ ...photon, id: "pier" })).toBe("");
    expect(render({ ...photon, id: "atlas:retired" })).toBe("");
  });
});
