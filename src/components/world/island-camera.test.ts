import { afterEach, expect, it, vi } from "vitest";
import * as THREE from "three";
import { cameraClearance, nextView, slidePast, views, walkInput, type IslandView } from "./island-camera";
import { butterflyFlight, leafFall, leafFlight } from "./island-wildlife";
import { clearFooting } from "./sanctuary-familiar";

it("keeps the player close, with room above the head, and cycles all three views", () => {
  expect(nextView("follow")).toBe("free");
  expect(nextView("free")).toBe("high");
  expect(nextView("high")).toBe("follow");
  const { pitch, distance } = views.follow;
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 100);
  camera.position.set(0, 0.7 + distance * Math.sin(pitch), distance * Math.cos(pitch));
  camera.lookAt(0, 0.7, 0);
  camera.updateMatrixWorld();
  const head = new THREE.Vector3(0, 1.15, 0).project(camera);
  const feet = new THREE.Vector3().project(camera);
  expect((head.y - feet.y) / 2).toBeGreaterThan(0.25);
  expect((head.y - feet.y) / 2).toBeLessThan(0.4);
  expect(head.y).toBeLessThan(0.8);
  expect(feet.y).toBeGreaterThan(-0.8);
});

it("separates keyboard turning from strafing and preserves analogue steering", () => {
  const input = (mode: IslandView, ...codes: string[]) => walkInput(mode, new Set(codes), { x: 0, y: 0 });
  expect(input("follow", "KeyS", "KeyA")).toMatchObject({ x: 0, y: -1, turn: -1, reverse: true });
  expect(input("follow", "ArrowUp", "ArrowRight")).toMatchObject({ x: 0, y: 1, turn: 1, reverse: false });
  expect(input("high", "KeyD")).toMatchObject({ x: 1, turn: 0 });
  const diagonal = input("free", "ArrowLeft", "KeyW");
  expect(diagonal.turn).toBe(0);
  expect(Math.hypot(diagonal.x, diagonal.y)).toBeCloseTo(1);
  expect(walkInput("follow", new Set(), { x: 0.05, y: 0 }).x).toBe(0);
  expect(walkInput("follow", new Set(), { x: 1, y: 0 })).toMatchObject({ x: 1, turn: 0 });
});

it("keeps the lens this side of obstructions and allows a grazing step", () => {
  const check = (z: number, top = 4) => cameraClearance([{ x: 0, z, radius: 1, top }], { x: 0, y: 1, z: 0 }, 0, 0.22, 6);
  expect(check(-2).reach).toBe(6);
  expect(check(2, 0.8).reach).toBe(6);
  for (const z of [2, 3, 5]) {
    const { reach, pitch } = check(z);
    expect(reach * Math.cos(pitch)).toBeLessThan(z - 1);
  }
  const obstacles = [{ at: { x: 0, z: 0 }, r: 1 }];
  expect(Math.abs(slidePast({ x: 1, z: 0 }, obstacles, -1, 0).dx)).toBe(0);
  expect(slidePast({ x: 1, z: 0 }, obstacles, -1, 1).dz).toBeGreaterThan(0);
  const foot = new THREE.Vector3();
  clearFooting(foot, new THREE.Vector3(2, 0, 0), { obstacles, confine: p => { p.z = Math.min(0, p.z); } });
  expect(foot.x).toBeCloseTo(1);
});

afterEach(() => { vi.unstubAllGlobals(); });

it("settles leaves on the ground, suppresses drift in quiet mode and keeps wing transforms finite", () => {
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) });
  const heights = Array.from({ length: 51 }, (_, i) => leafFlight(i / 10, 5).down);
  expect(heights).toEqual([...heights].sort((a, b) => a - b));
  expect(leafFlight(5, 5)).toMatchObject({ down: 1, flutter: 0, scale: 1 });
  expect(leafFlight(8, 5).scale).toBe(0);
  const root = new THREE.Group(), eye = new THREE.Vector3(2, 1, 2);
  const update = leafFall(root, { perch: () => ({ at: new THREE.Vector3(3, 4, 3), out: new THREE.Vector3() }) }, true);
  update(4, 0, 1, new THREE.Color(), eye);
  expect(root.children[0].visible).toBe(false);
  update(4, 1, 1, new THREE.Color(), eye);
  expect(root.children[0].visible).toBe(true);
  butterflyFlight(root)(2, 1, eye);
  for (const mesh of root.children) expect((mesh as THREE.InstancedMesh).instanceMatrix.array.every(Number.isFinite)).toBe(true);
});
