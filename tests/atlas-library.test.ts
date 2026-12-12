import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { atlasLessons, atlasProvenance, atlasQuestion } from "@/domain/atlas-library";
import { assess } from "@/domain/starfall";

const FORBIDDEN_DASH_RE = /[\u2013\u2014]/;
const NUMERIC_ANSWER_RE = /^-?\d+(?:\.\d+)?$/;
const LESSON_URL_RE = /^https:\/\/learning-atlas-kappa\.vercel\.app\/learn\/[a-z0-9-]+\/[a-z0-9-]+$/;

describe("Learning Atlas server content adapter (src/domain/atlas-library.ts)", () => {
  it("ships complete lesson metadata with accurate canonical links and unique IDs", () => {
    expect(atlasLessons.length).toBe(339);
    expect(atlasLessons.length).toBe(atlasProvenance.totalExportedLessons);

    const ids = new Set<string>();
    const urls = new Set<string>();
    const realms = new Set<string>();
    let totalCount = 0;

    for (const lesson of atlasLessons) {
      expect(lesson.id.trim().length).toBeGreaterThan(0);
      expect(lesson.title.trim().length).toBeGreaterThan(0);
      expect(lesson.realm.trim().length).toBeGreaterThan(0);
      expect(lesson.url).toMatch(LESSON_URL_RE);
      expect(lesson.url.length).toBeLessThanOrEqual(240);
      expect(Number.isInteger(lesson.count)).toBe(true);
      expect(lesson.count).toBeGreaterThanOrEqual(6);
      expect(FORBIDDEN_DASH_RE.test(lesson.title)).toBe(false);
      expect(FORBIDDEN_DASH_RE.test(lesson.realm)).toBe(false);

      expect(ids.has(lesson.id)).toBe(false);
      expect(urls.has(lesson.url)).toBe(false);
      ids.add(lesson.id);
      urls.add(lesson.url);
      realms.add(lesson.realm);
      totalCount += lesson.count;
    }

    expect(realms.size).toBeGreaterThanOrEqual(30);
    expect(totalCount).toBe(atlasProvenance.totalExportedQuestions);
    expect(totalCount).toBeGreaterThan(3000);
  });

  it("accepts the reference solution across every shipped question format", () => {
    let interactiveCount = 0;
    let mcqCount = 0;
    let numericCount = 0;

    for (const lesson of atlasLessons) {
      for (let i = 0; i < lesson.count; i += 1) {
        const q = atlasQuestion(lesson.id, i);
        expect(q.prompt.trim().length).toBeGreaterThan(0);
        expect(q.answer.trim().length).toBeGreaterThan(0);
        expect(q.explanation.trim().length).toBeGreaterThan(0);
        expect(q.hint.trim().length).toBeGreaterThanOrEqual(25);
        expect(q.hint).toMatch(/[.?!)"']$/);

        expect(FORBIDDEN_DASH_RE.test(q.prompt)).toBe(false);
        expect(FORBIDDEN_DASH_RE.test(q.answer)).toBe(false);
        expect(FORBIDDEN_DASH_RE.test(q.explanation)).toBe(false);
        expect(FORBIDDEN_DASH_RE.test(q.hint)).toBe(false);

        expect(assess(q, q.answer)).toBe(true);
        if (q.interaction) {
          interactiveCount++;
          if (q.interaction.kind === "estimate") {
            expect(assess(q, String(Number(q.answer) * 2))).toBe(false);
          } else if (q.interaction.kind === "classify" || q.interaction.kind === "order") {
            expect(() => assess(q, "[]")).toThrow();
            const reversed = JSON.stringify(JSON.parse(q.answer).reverse());
            expect(assess(q, reversed)).toBe(reversed === q.answer);
          }
        } else if (q.choices.length > 0) {
          mcqCount += 1;
          expect(q.choices.length).toBeGreaterThanOrEqual(2);
          const unique = new Set(q.choices);
          expect(unique.size).toBe(q.choices.length);
          for (const choice of q.choices) {
            expect(choice.trim().length).toBeGreaterThan(0);
            expect(FORBIDDEN_DASH_RE.test(choice)).toBe(false);
          }
          expect(q.choices).toContain(q.answer);
        } else {
          numericCount += 1;
          expect(q.answer).toMatch(NUMERIC_ANSWER_RE);
          expect(Number.isFinite(Number(q.answer))).toBe(true);
        }
      }
    }

    expect(mcqCount).toBeGreaterThan(2000);
    expect(numericCount).toBeGreaterThan(1000);
    expect(interactiveCount).toBeGreaterThan(1400);
    expect(mcqCount + numericCount + interactiveCount).toBe(atlasProvenance.totalExportedQuestions);
  });

  it("is deterministic, wraps nonnegative indices modulo count, and isolates caller mutations", () => {
    const sampleLessons = [
      atlasLessons[0],
      atlasLessons[Math.floor(atlasLessons.length / 2)],
      atlasLessons[atlasLessons.length - 1],
    ];

    for (const lesson of sampleLessons) {
      for (let i = 0; i < lesson.count; i += 1) {
        const first = atlasQuestion(lesson.id, i);
        const repeated = atlasQuestion(lesson.id, i);
        const wrappedOnce = atlasQuestion(lesson.id, i + lesson.count);
        const wrappedMany = atlasQuestion(lesson.id, i + 17 * lesson.count);

        expect(repeated).toEqual(first);
        expect(wrappedOnce).toEqual(first);
        expect(wrappedMany).toEqual(first);

        // Mutating the returned object must not affect module data.
        first.choices.push("mutated-distractor");
        expect(atlasQuestion(lesson.id, i).choices).toEqual(repeated.choices);
      }
    }
  });

  it("rejects unknown lesson IDs and non-finite indices cleanly", () => {
    expect(() => atlasQuestion("nonexistent-lesson-id", 0)).toThrow(/Unknown Learning Atlas lesson/);
    expect(() => atlasQuestion(atlasLessons[0].id, Number.NaN)).toThrow(RangeError);
    expect(() => atlasQuestion(atlasLessons[0].id, Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });

  it("records complete provenance, review coverage, and zero sibling runtime dependency", () => {
    expect(atlasProvenance.sourceRepo).toBe("learning-atlas");
    expect(atlasProvenance.sourceCommit).toMatch(/^[0-9a-f]{40}$/);
    expect(atlasProvenance.releaseId.length).toBeGreaterThan(0);
    expect(atlasProvenance.contentSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(atlasProvenance.reviewedDossiers + atlasProvenance.verifiedFoundational).toBe(
      atlasProvenance.totalSourceLessons,
    );
    expect(atlasProvenance.exclusions.hazardousItems).toBe(0);
    expect(atlasProvenance.exclusions.hazardousLessons).toBe(0);

    const adapterSource = readFileSync(resolve(process.cwd(), "src/domain/atlas-library.ts"), "utf8");
    expect(adapterSource).not.toContain("learning-atlas");
    expect(adapterSource).not.toContain("node:fs");
    expect(adapterSource).not.toContain("process.env");
    expect(adapterSource).not.toContain("@/storage");
  });
});
