import { describe, expect, it } from "vitest";
import { createIslandPath } from "../src/contracts/island-path";

// Mirror SanctuaryCanvas, world-types, sanctuary-plots and sanctuary-stations without loading Three.
const point = (x: number, z: number) => ({ x, z });
type Point = ReturnType<typeof point>;
const circle = (x: number, z: number, r: number) => ({ at: point(x, z), r });
const bounds = { radius: 12, pierHalf: 0.85, pierEnd: 16.6 };
const plots = Array.from({ length: 12 }, (_, i) => {
  const a = (120 + i * 300 / 11) * Math.PI / 180;
  return circle(5.8 * Math.cos(a), 5.8 * Math.sin(a), 0.87);
});
const obstacles = [
  circle(0, 0, 1.75), circle(0, 2.15, 1.62), ...plots,
  circle(-9.75, -6.05, 2.05), circle(-7.43, -6.69, 0.62), circle(8.2, 5.2, 0.9),
  circle(9.4, -4.4, 0.9), circle(-9.88, 5.27, 1.15), circle(-1.25, 11.2, 0.42),
  circle(1.25, 11.2, 0.42), circle(-2.05, 10.85, 0.7),
  ...[-1, 1].flatMap(side => [-0.9, -0.45, 0, 0.45, 0.9].map(dz => circle(side * 0.96, 9 + dz, 0.24))),
];
const spawn = point(-0.35, 5.65), pier = point(0, 15.4);
const landings = [
  [-9.2, -5.6, 2.7], [8.2, 5.2, 1.75], [9.4, -4.4, 1.85], [-9, 4.8, 2.35], [0, 11.2, 1.5],
].map(([x, z, gap]) => {
  const scale = 1 - gap / Math.hypot(x, z);
  return point(x * scale, z * scale);
});
const plan = createIslandPath(obstacles, bounds);
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

function checkRoute(from: Point, path: Point[], clearance = 0.2) {
  expect(path.length).toBeGreaterThan(0);
  let length = 0;
  for (const to of path) {
    const d = distance(from, to);
    expect(d).toBeGreaterThan(1e-6);
    length += d;
    const dx = (to.x - from.x) / d, dz = (to.z - from.z) / d;
    // Check the closest approach along each segment, including between waypoints.
    for (const { at, r } of obstacles) {
      const along = Math.min(d, Math.max(0, (at.x - from.x) * dx + (at.z - from.z) * dz));
      const nearest = point(from.x + dx * along, from.z + dz * along);
      expect(distance(nearest, at) - r).toBeGreaterThanOrEqual(clearance - 1e-8);
    }
    for (let i = 0; i <= Math.ceil(d * 40); i++) {
      const step = Math.min(i / 40, d);
      const x = from.x + dx * step, z = from.z + dz * step;
      if (Math.hypot(x, z) > 12 + 1e-8) {
        expect(Math.abs(x) < 0.73 && z > 11.4 && z < 16.35).toBe(true);
      }
    }
    from = to;
  }
  return length;
}

describe("island walking", () => {
  it("walks directly along the open avenue through the bridge and gate", () => {
    expect(plan(spawn, pier)).toEqual([pier]);
    expect(plan(pier, spawn)).toEqual([spawn]);
    expect(plan(spawn, spawn)).toEqual([]);
  });

  it("turns at the pier entrance even without a gate to block a shortcut across water", () => {
    const emptyIsland = createIslandPath([], bounds);
    const meadow = point(8, 8);
    for (const [from, to] of [[pier, meadow], [meadow, pier]]) {
      const route = emptyIsland(from, to);
      expect(route).toHaveLength(2);
      expect(route[1]).toEqual(to);
      expect(Math.abs(route[0].x)).toBeLessThan(0.73);
      expect(Math.hypot(route[0].x, route[0].z)).toBeLessThanOrEqual(12);
    }
  });

  it("reaches every station, hearth and pier from every other landing without a long detour", () => {
    const stops = [spawn, pier, ...landings];
    for (const from of stops) for (const to of stops) {
      if (from === to) continue;
      const route = plan(from, to);
      expect(route.at(-1)).toEqual(to);
      expect(checkRoute(from, route)).toBeLessThan(distance(from, to) * 1.35 + 1);
    }
  });

  it("leaves a tangent start safely even when asked to cross the solid", () => {
    for (const from of [point(1.75, 0), point(0.72, 9), point(0.72, 15.4)]) {
      const to = point(-5, -5);
      const path = plan(from, to);
      expect(path.at(-1)).toEqual(to);
      checkRoute(from, path, 0);
    }
  });

  it("escapes the notch between neighboring bridge parapet circles without backtracking", () => {
    const from = point(1.052, 9.672);
    const path = plan(from, spawn);
    expect(path.at(-1)).toEqual(spawn);
    expect(checkRoute(from, path, 0)).toBeLessThan(6);
  });

  it("can turn around a station at the shoreline instead of crossing the island first", () => {
    const from = point(-10.958, 4.869), to = point(-2.4, 9.5);
    const path = plan(from, to);
    expect(path.at(-1)).toEqual(to);
    expect(checkRoute(from, path, 0)).toBeLessThan(14);
  });

  it("resolves solid centers and overlapping footprints locally, including beside the rim", () => {
    for (const { at, r } of [...obstacles, circle(0, 1.1, 1.9)]) {
      const path = plan(spawn, at);
      checkRoute(spawn, path);
      expect(distance(path.at(-1)!, at)).toBeLessThan(r + 0.6);
    }
  });

  it("clips outside clicks to dry ground and declines impossible requests", () => {
    for (const click of [point(0, 1000), point(-1000, 20), point(11, 16), point(0, -1000)]) {
      const path = plan(spawn, click);
      checkRoute(spawn, path);
      expect(distance(path.at(-1)!, point(0, 0))).toBeGreaterThan(11);
    }
    expect(plan(spawn, point(0, 1000)).at(-1)?.z).toBeGreaterThan(16);
    expect(plan(spawn, point(NaN, 5))).toEqual([]);
    const wall = Array.from({ length: 13 }, (_, i) => circle(0, 2 * i - 12, 1.1));
    expect(createIslandPath(wall, bounds)(point(-4, 0), point(4, 0))).toEqual([]);
  });

  it("does not alias the caller's vectors or expose reusable graph nodes", () => {
    const a = landings[0], b = landings[1], expected = plan(a, b);
    const route = plan(a, b);
    expect(route.length).toBeGreaterThan(1);
    route[0].x = 900;
    route.at(-1)!.z = -900;
    expect(plan(a, b)).toEqual(expected);
  });
});
