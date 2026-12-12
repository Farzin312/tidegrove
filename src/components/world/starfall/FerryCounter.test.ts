import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { FerryBoard } from "@/contracts/lantern-pier";
import { FerryCounter, MARKABLE_LAMPS, markNote, nextLamp, toggleMark } from "./FerryCounter";

const board: FerryBoard = { kind: "ferry", mode: "lanterns", total: 5, occupied: 2, reserved: 0 };
const html = (changes: Partial<FerryBoard> = {}, answer = "") =>
  renderToStaticMarkup(createElement(FerryCounter, { board: { ...board, ...changes }, answer, onChange: () => {} }));

beforeAll(() => { vi.stubGlobal("React", React); });
afterAll(() => { vi.unstubAllGlobals(); });

describe("Marking lamps on the pier", () => {
  it("distinguishes marks from a typed answer without grading them", () => {
    expect(markNote([0], "1")).toEqual(markNote([3], "1"));
    expect(markNote([0], "2")).toBe("1 marked · your number is 2");
    expect(markNote([], "")).toMatch(/^Cleared/);
    expect(toggleMark([2], 2)).toEqual([]);
  });

  it("moves one tab stop along the pier and stops at both ends", () => {
    expect(html().match(/tabindex="0"/g)).toHaveLength(1);
    expect(["ArrowRight", "ArrowLeft", "Home", "End"].map(key => nextLamp(key, 2, 5))).toEqual([3, 1, 0, 4]);
    expect([nextLamp("ArrowLeft", 0, 5), nextLamp("ArrowDown", 4, 5)]).toEqual([0, 4]);
    expect([nextLamp("Enter", 2, 5), nextLamp(" ", 2, 5), nextLamp("Tab", 2, 5)]).toEqual([null, null, null]);
  });

  it("numbers the marks in the order they were made", () => {
    expect(toggleMark([4, 2], 3)).toEqual([4, 2, 3]);
    expect(toggleMark([4, 2, 3], 2)).toEqual([4, 3]);
  });
});

describe("What the counter shows", () => {
  it("names each lamp for a screen reader and never states the solution", () => {
    const first = html();
    expect(first.match(/aria-label="Lamp \d+, lit"/g)).toHaveLength(2);
    expect(first.match(/aria-label="Lamp \d+, dark"/g)).toHaveLength(3);
    expect(first).toContain("2 already lit · 5 in all");
    expect(first).toContain('aria-labelledby="sf-question"');
    expect(first).not.toContain('aria-pressed="true"');
    expect(first.replace(/<[^>]+>/g, " ")).not.toMatch(/\b3\b/);
    expect(markNote(null, "")).not.toMatch(/\d|dark|unlit/);
  });

  it("stays markable up to the largest intermediate pier, 8 lit and 7 dark", () => {
    const largest = html({ total: 15, occupied: 8 });
    expect(largest.match(/aria-label="Lamp \d+, (lit|dark)"/g)).toHaveLength(15);
    expect(MARKABLE_LAMPS).toBe(15);
  });

  it("keeps joins, seats, the signal and crowded piers as they were", () => {
    for (const changes of [{ mode: "join" }, { mode: "seats", reserved: 1 }, { total: MARKABLE_LAMPS + 1 }] as Partial<FerryBoard>[]) {
      const other = html(changes);
      expect(other).toContain('class="sf-tally" aria-hidden="true"');
      expect(other).not.toContain("sf-lamp");
      expect(other).toContain("Use + and − or type the count.");
    }
    const signal = html({ mode: "signal" }, "3");
    expect(signal).toContain("sf-tester");
    expect(signal).toContain("Turn the dial to test both boats.");
    expect(signal).not.toContain("sf-lamp");
  });
});
