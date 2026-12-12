import { describe, expect, it } from "vitest";
import { CHAPTERS, type Trial } from "@/contracts/starfall";
import { chooseCue, cueTitle } from "./score-cue";
import { placeBeat } from "./score-player";

function trial(topic: string, changes: Partial<Trial> = {}): Trial {
  return {
    topic, title: "Test", enemy: "Spirit", foe: "wisp", familiar: "sproutling",
    hp: 12, vitality: 12, enemyHp: 12, maxEnemyHp: 12, focus: 0, intent: 2,
    turn: 1, timed: false, deadline: null, question: null, result: null,
    status: "playing", reward: 0, ...changes,
  };
}

describe("Starfall music", () => {
  it("keeps the original pier movements and assigns a distinct piece to each later chapter", () => {
    expect(chooseCue({})).toBe("shore");
    expect(chooseCue({ topic: "keeper", studying: true })).toBe("study");
    expect(chooseCue({ battle: trial("pier") })).toBe("battle");
    expect(chooseCue({ battle: trial("keeper", { guardian: { solved: 0 } }) })).toBe("guardian");
    expect(chooseCue({ battle: trial("keeper", { status: "won" }) })).toBe("return");
    const titles = new Set<string>();
    for (const { id } of CHAPTERS.slice(2)) {
      const cue = chooseCue({ topic: id, page: "Story" });
      titles.add(cueTitle(cue));
      expect(cue).toBe(id + ":calm");
      expect(chooseCue({ battle: trial(id, { status: "lost" }) })).toBe(id + ":study");
      expect(chooseCue({ battle: trial(id, { guardian: { solved: 1 } }) })).toBe(id + ":guardian");
    }
    expect(titles.size).toBe(7);
  });

  it("carries themes to related stories, independent of the page that launched a trial", () => {
    expect(chooseCue({ topic: "atlas:lesson-bridge-load-path" })).toBe("wings:calm");
    expect(chooseCue({ topic: "atlas:lesson-garbage-collection" })).toBe("stars:calm");
    expect(chooseCue({ topic: "atlas:other" })).toBe("atlas:calm");
    expect(chooseCue({ topic: "stars", page: "Tree", battle: trial("tides") })).toBe("tides:battle");
    expect(chooseCue({ page: "Atlas", studying: true })).toBe("atlas:study");
    expect(chooseCue({ page: "Tree", studying: true })).toBe("tree:calm");
    expect(chooseCue({ page: "Cottage", complete: true })).toBe("cottage:calm");
  });

  it("keeps the reunion off the vault and works victory screens", () => {
    const win = trial("program", { status: "won" });
    const complete = { page: "story", complete: true };
    expect(chooseCue({ ...complete, battle: win })).toBe("reunion:calm");
    expect(chooseCue({ ...complete, battle: { ...win, practice: { solved: 3, target: 3 } } })).toBe("program:return");
    expect(chooseCue({ ...complete, battle: { ...win, works: { room: 3, attempts: 3, assisted: false } } })).toBe("works:return");
    expect(chooseCue({ ...complete, battle: { ...win, passage: {
      id: "lens", step: 5, path: "rise", assisted: false, attempts: 5, readings: [], skills: [],
    } } })).toBe("works:return");
    expect(chooseCue({ ...complete, page: "Dungeons" })).toBe("works:calm");
    expect(chooseCue({ ...complete, topic: "program" })).toBe("reunion:calm");
    expect(chooseCue({ ...complete, topic: "wings" })).toBe("wings:calm");
  });

  it("responds to both players without carrying over another room’s mood", () => {
    for (const pairedMood of ["calm", "battle", "study", "return"] as const) {
      expect(chooseCue({ page: "Together", pairedMood })).toBe("together:" + pairedMood);
      expect(chooseCue({ page: "Duels", pairedMood })).toBe("duel:" + pairedMood);
      expect(chooseCue({ page: "Tree", pairedMood })).toBe("tree:calm");
    }
    for (const place of ["duel", "together"] as const) {
      expect(placeBeat(`${place}:battle`, 0)).toBeLessThan(placeBeat(`${place}:calm`, 0));
      expect(placeBeat(`${place}:study`, 0)).toBeGreaterThan(placeBeat(`${place}:calm`, 0));
    }
  });
});
