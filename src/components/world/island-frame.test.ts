import { describe, expect, it } from "vitest";
import { islandFrame, islandResolution } from "./island-frame";

describe("Island frame timing", () => {
  it("moves at the same speed from five to 144 frames per second in collision-safe steps", () => {
    for (const hz of [5, 8, 10, 15, 19, 20, 25, 30, 60, 120, 144]) {
      const { dt, steps, step } = islandFrame(1 / hz);
      expect(steps).toBeLessThanOrEqual(4);
      expect(steps).toBeGreaterThanOrEqual(1);
      expect(step).toBeLessThanOrEqual(0.05);
      expect(steps * step).toBeCloseTo(dt);
      expect(dt * hz).toBeCloseTo(1);
    }
    expect(islandFrame(30)).toEqual({ dt: 0.2, steps: 4, step: 0.05 });
    expect(islandFrame(-1)).toEqual({ dt: 0, steps: 1, step: 0 });
  });

  it("leaves normal 24, 30 and 60 Hz displays alone despite occasional stalls", () => {
    for (const hz of [24, 30, 60]) {
      const budget = islandResolution(false);
      for (let frame = 0; frame < 480; frame++) {
        const span = frame < 3 || frame % 70 === 0 ? 1.8 : 1 / hz;
        expect(budget.sample(span)).toBe(false);
      }
      expect(budget.size(1280, 720, 3)).toBe(2);
    }
    expect(islandResolution(true).size(390, 844, 3)).toBe(1.5);
    const density = islandResolution(false).size(3840, 2160, 2);
    expect(3840 * 2160 * density ** 2).toBeLessThanOrEqual(4_200_001);
  });

  it("steps down twice under prolonged load and only restores detail after sustained headroom", () => {
    const budget = islandResolution(false);
    const changes = (hz: number, seconds: number) => {
      const sizes: number[] = [];
      for (let frame = 0; frame < hz * seconds; frame++) {
        if (budget.sample(1 / hz)) sizes.push(budget.size(1280, 720, 2));
      }
      return sizes;
    };
    expect(changes(10, 6)).toEqual([1.35, 1]);
    expect(budget.size(1070, 730, 1)).toBe(0.7);
    expect(changes(60, 2)).toEqual([]);
    expect(changes(30, 3)).toEqual([]);
    expect(changes(60, 19)).toEqual([1.35, 2]);
  });

  it("reduces actual drawing work at fractional desktop scaling and near the light pixel cap", () => {
    for (const lowPower of [false, true]) {
      const budget = islandResolution(lowPower);
      const density = () => budget.size(1920, 1080, 1.25);
      const sizes = [density()];
      for (let i = 0; i < 90; i++) {
        if (budget.sample(1 / 15)) sizes.push(density());
      }
      expect(sizes).toHaveLength(3);
      expect(sizes[1]).toBeLessThan(sizes[0]);
      expect(sizes[2]).toBeLessThan(sizes[1]);
      expect(sizes[2]).toBeGreaterThanOrEqual(0.7);
    }
  });

  it("backs off at an uneven 20 fps and recovers at an uneven 48 fps", () => {
    const budget = islandResolution(true);
    const density = () => budget.size(390, 844, 3);
    for (let i = 0; i < 20 * 6; i++) budget.sample(i % 2 ? 1 / 15 : 1 / 30);
    expect(density()).toBe(1);
    for (let i = 0; i < 48 * 20; i++) budget.sample(i % 4 ? 1 / 60 : 1 / 30);
    expect(density()).toBe(1.5);
  });

  it("responds within two seconds when every frame stalls at 5 fps", () => {
    const budget = islandResolution(true);
    for (let i = 0; i < 10; i++) budget.sample(0.2);
    expect(budget.size(390, 844, 3)).toBeLessThan(1.5);
  });
});
