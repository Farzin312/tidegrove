import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CHAPTERS } from "@/contracts/starfall";
import type { DuelRoundResultView } from "@/contracts/duel";
import { reviewDuel, TIER_TOPICS, topicForTier } from "./duel-review";

const round = (index: number, tier: number, yourCorrect: boolean, yourChoice: number | null = yourCorrect ? 0 : 1): DuelRoundResultView => ({
  index, tier, prompt: `Verse ${index}`, choices: ["4", "5", "6", "7"], answerIndex: 0, explanation: "Because.",
  yourChoice, yourCorrect, yourMs: yourChoice === null ? null : 1200, rivalCorrect: true, rivalMs: 900,
});

describe("duel review", () => {
  it("maps every foundation tier to a real solo chapter in the bank's order", () => {
    for (const topic of TIER_TOPICS) expect(CHAPTERS.some((c) => c.id === topic)).toBe(true);
    const source = readFileSync(path.resolve(__dirname, "../../../domain/learning-turn.ts"), "utf8");
    const bank = source.match(/foundationQuestion\(\[([^\]]+)\]\.indexOf\(topic\)/)?.[1];
    expect(bank?.replace(/[\s"]/g, "").split(",")).toEqual([...TIER_TOPICS]);
    expect(topicForTier(6)).toBeNull();
  });

  it("reviews only the viewer's misses and ranks the weakest chapter first", () => {
    const review = reviewDuel([round(0, 1, true), round(1, 2, false), round(2, 3, false, null), round(3, 3, false), round(4, 4, true)]);
    expect(review.total).toBe(5);
    expect(review.missed).toEqual([1, 2, 3]);
    expect(review.unanswered).toBe(1);
    expect(review.practice.map((p) => p.topic)).toEqual(["crown", "wings"]);
    expect(review.practice[0]).toMatchObject({ misses: 2, skill: "Linear equations" });
  });

  it("breaks ties toward the more basic tier and caps suggestions", () => {
    const review = reviewDuel([round(0, 4, false), round(1, 0, false), round(2, 2, false)]);
    expect(review.practice.map((p) => p.topic)).toEqual(["pier", "wings"]);
  });

  it("offers nothing when every verse was correct or none were played", () => {
    expect(reviewDuel([round(0, 1, true)])).toMatchObject({ missed: [], practice: [] });
    expect(reviewDuel([])).toMatchObject({ total: 0, practice: [] });
  });
});
