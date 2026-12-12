import { describe, expect, it } from "vitest";
import { CaptureIdeasInputSchema } from "@/contracts/schemas";
import { REFLECTION_QUESTIONS, REFLECTION_TAG, isReflection, reflectionPayload } from "./reflection";

describe("private reflections", () => {
  it("are always planted under the full greenhouse cloche", () => {
    const body = CaptureIdeasInputSchema.parse({ ...reflectionPayload("  A thought about tidepools  ", REFLECTION_QUESTIONS[0]), idempotencyKey: "reflect-1" });
    const closed = { clientReadable: false, embeddable: false, resurfaceable: false };
    expect(body.privacy).toEqual(closed);
    expect(body.items?.[0]).toMatchObject({ verbatimText: "A thought about tidepools", tags: [REFLECTION_TAG], openQuestions: [REFLECTION_QUESTIONS[0]], privacy: closed });
    expect(body.autoSplit).toBe(false);
  });

  it("are found by tag alone", () => {
    expect(isReflection({ tags: ["story", REFLECTION_TAG] })).toBe(true);
    expect(isReflection({ tags: ["story"] })).toBe(false);
  });

  it("ask open questions without health, food, metric or pressure language", () => {
    for (const question of REFLECTION_QUESTIONS) {
      expect(question).toMatch(/\?$/);
      expect(question.length).toBeLessThanOrEqual(400);
      expect(question).not.toMatch(/\b(mood|anxi|depress|stress|sleep|weight|calorie|meal|eat|workout|exercise|score|streak|should|must|every day|daily)\b/i);
    }
  });
});
