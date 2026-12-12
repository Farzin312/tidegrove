import { describe, expect, it } from "vitest";
import { DEFAULT_WAYFARER_PROFILE, WAYFARER_TOOLS } from "@/contracts/avatar";
import { workshopContact, contact, counterFor, exchangeTimeline } from "./battle-clock";
import { arenaMarks, illustratedPose } from "./illustrated-arena";
import { FOE_NAMES, type BattleStageProps } from "./battle-types";
import tips from "./arena-tips.json";

const props: BattleStageProps = {
  wayfarer: DEFAULT_WAYFARER_PROFILE, foe: "wisp", palette: "tide", effect: "bolt", nonce: 1,
};

describe("A settled turn in both renderers", () => {
  it.each(["bolt", "ward", "nova"] as const)("holds HP until %s lands, then recovers before feedback", effect => {
    const clock = exchangeTimeline(effect, false, "playing");
    const at = contact(effect);
    expect(clock.at(at - 0.001)).toMatchObject({ effect, impact: false, enemyHit: false });
    expect(clock.at(at)).toMatchObject({ effect, impact: true, enemyHit: true });
    const hit = illustratedPose({ ...props, effect }, at + 0.14, 0);
    expect(hit.foeX).toBeGreaterThan(0.075);
    expect(hit.foe).toBeGreaterThanOrEqual(12);
    const end = clock.marks.at(-1)!;
    expect(illustratedPose({ ...props, effect }, end, 0).foeX).toBe(0);
    expect(clock.at(end)).toMatchObject({ done: true, impact: false, effect: "idle" });
  });
  it("shows a surviving enemy hitting the ward without losing HP or staging a post-win attack", () => {
    expect(counterFor("ward", 0, 1)).toBe(true);
    expect(counterFor("ward", 0, 0)).toBe(false);
    expect(counterFor("hurt", 3, 1)).toBe(false);
    const clock = exchangeTimeline("ward", true, "playing");
    expect(clock.at(1.6)).toMatchObject({ effect: "hurt", playerHit: false, impact: false });
    expect(clock.at(clock.marks[2])).toMatchObject({ effect: "hurt", playerHit: true, impact: true });
    const incoming = { ...props, effect: "hurt" as const };
    const hit = illustratedPose(incoming, 0.97, 0);
    expect(hit.heroX).toBeLessThan(-0.13);
    expect(Math.abs(illustratedPose({ ...incoming, blocked: true }, 0.97, 0).heroX)).toBeLessThan(0.04);
    expect(illustratedPose({ ...props, effect: "ward", palette: undefined, foe: "rival" }, 1.1, 0).foeX).toBe(0);
  });
  it("waits for the workshop output to reach the meter before scoring it", () => {
    for (const action of ["bolt", "ward", "nova", "hurt"] as const) {
      const timeline = exchangeTimeline(action, action === "ward", "playing", true);
      expect(timeline.at(1.4).impact).toBe(false);
      expect(timeline.at(workshopContact)).toMatchObject({ effect: action, impact: true });
      expect(timeline.at(Infinity).done).toBe(true);
    }
  });

  it("leaves room for both actors at maximum recoil across the hand, folio and exchange", () => {
    for (const [width,height] of [[320,219],[320,568],[521,640],[820,167],[820,380],[1440,900]]) {
      for (const phase of ["idle","bolt","ward","nova","hurt"] as const) {
        if (height < 300 && phase !== "idle") continue;
        const { ground, far, size, scale, gap } = arenaMarks(width, height, phase);
        expect(size).toBeGreaterThan(96);
        expect(ground).toBeLessThan(height * .84);
        expect(far - .56 * scale).toBeGreaterThan(20);
        expect(width / 2 - gap - .4 * size).toBeGreaterThan(0);
        expect(gap * 2).toBeGreaterThan(.36 * (size + scale));
      }
    }
  });

  it("settles a terminal turn once, including when skipping", () => {
    for (const ending of ["lost", "won"] as const) {
      const clock = exchangeTimeline("nova", ending === "lost", ending);
      expect(clock.at(clock.marks.at(-2)!)).toMatchObject({ effect: ending, done: false });
      expect(clock.at(Infinity)).toEqual(clock.at(clock.marks.at(-1)!));
      expect(clock.at(Infinity)).toMatchObject({ done: true, effect: ending, impact: false });
    }
  });
  it("covers every tool and opponent and holds still in quiet mode", () => {
    for (const id of [...WAYFARER_TOOLS.map(t => t.id), ...Object.keys(FOE_NAMES)]) {
      const tip = tips[id as keyof typeof tips];
      expect(tip).toHaveLength(2);
      for (const coordinate of tip) expect(coordinate > 0 && coordinate < 1).toBe(true);
    }
    const resting = { ...props, effect: "idle" as const, quiet: true };
    expect(illustratedPose(resting, 0, 0)).toEqual(illustratedPose(resting, 1, 1));
  });
});
