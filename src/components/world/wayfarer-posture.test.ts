import * as THREE from "three";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DEFAULT_WAYFARER_PROFILE } from "@/contracts/avatar";
import { createWayfarer, type WayfarerPose, type WayfarerRig } from "./sanctuary-wayfarer";
import { RIG } from "./wayfarer-drape";
import { faceGeometry } from "./wayfarer-face";
import { eyeAim, islandPosture } from "./wayfarer-posture";
import { OUTFIT_HEIGHT, portraitCamera } from "./wayfarer-studio";

// Exercise the assembled skeleton and real equipment in Node. Only texture
// painting needs a canvas, which is irrelevant to the joint transforms.
beforeAll(() => vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) }));
afterAll(() => vi.unstubAllGlobals());

const stand: Required<WayfarerPose> = { speed: 0, air: 0, vy: 0, glide: 0, crouch: 0, look: null, strideSpeed: 0, turn: 0, calm: false };

function advance(rig: WayfarerRig, pose: WayfarerPose, frames: number) {
  for (let i = 1; i <= frames; i++) rig.update(1 / 60, i / 60, pose);
  rig.group.updateMatrixWorld();
}

function ankles(rig: WayfarerRig) {
  return rig.group.children[0].children.filter(child => child.position.y === RIG.hipY)
    .map(hip => hip.children.find(child => child.position.y === -RIG.thigh)!.children.find(child => child.position.y === -RIG.shin)!);
}

describe("Wayfarer island posture", () => {
  it("keeps the same cadence across frame rates and world scales, and settles after stopping", () => {
    const run = (fps: number, scale: number) => {
      const step = islandPosture();
      for (let i = 0; i < fps; i++) step(1 / fps, { strideSpeed: 1.5 * scale }, scale, 0.6, false, false);
      return step;
    };
    const full = run(120, 1), small = run(30, 0.65);
    const first = full(0, { strideSpeed: 1.5 }, 1, 0.6, false, false);
    const second = small(0, { strideSpeed: 1.5 * 0.65 }, 0.65, 0.6, false, false);
    expect(first.phase).toBeCloseTo(second.phase, 8);
    expect(first.left.z).toBeCloseTo(second.left.z, 8);
    const rest = full(0.5, { strideSpeed: 0 }, 1, 0, false, false);
    expect(rest.travel).toBeLessThan(0.001);
    expect(rest.left.lift + rest.right.lift).toBeLessThan(0.001);
  });

  it("turns into a step and gives a nearby subject priority over idle glances", () => {
    const idle = islandPosture(), watching = islandPosture(), quiet = islandPosture();
    for (let frame = 0; frame < 360; frame++) {
      idle(1 / 60, {}, 1, 0, false, false);
      watching(1 / 60, {}, 1, 0, false, true);
      quiet(1 / 60, { calm: true }, 1, 0, false, false);
    }
    expect(idle(0, {}, 1, 0, false, false).glance).toBeGreaterThan(0.25);
    expect(watching(0, {}, 1, 0, false, true).glance).toBeLessThan(0.05);
    expect(quiet(0, {}, 1, 0, false, false).glance).toBe(0);
    const pivot = idle(0.1, { turn: -4 }, 1, 0, false, false);
    expect(pivot.turn).toBeLessThan(0);
    expect(pivot.right.lift).toBeGreaterThan(0);
    expect(pivot.left.lift).toBe(0);
  });

  it("plants alternating boots without sliding as the scaled actor moves forward", () => {
    const rig = createWayfarer();
    rig.group.scale.setScalar(0.65);
    const boots = ankles(rig);
    expect(boots).toHaveLength(2);
    const speed = 0.96, pose = { ...stand, speed: 0.42, strideSpeed: speed };
    const tracks = boots.map(() => ({ contacts: 0, last: new THREE.Vector3(), lift: 0 }));
    for (let i = 0; i < 135; i++) {
      rig.group.position.z += speed / 60;
      rig.update(1 / 60, i / 60, pose);
      boots.forEach((boot, index) => {
        const track = tracks[index], now = boot.getWorldPosition(new THREE.Vector3());
        const floor = 0.65 * RIG.ankle;
        if (i > 40 && Math.abs(now.y - floor) < 0.00001 && Math.abs(track.last.y - floor) < 0.00001) {
          expect(now.distanceTo(track.last)).toBeLessThan(0.0001);
          track.contacts++;
        }
        track.last.copy(now);
        track.lift = Math.max(track.lift, now.y - floor);
      });
    }
    for (const track of tracks) {
      expect(track.contacts).toBeGreaterThan(16);
      expect(track.lift).toBeGreaterThan(0.06);
    }
  });

  it("avoids knee lock, sole penetration and staff drag during a sprint", () => {
    const rig = createWayfarer();
    const sprint = { ...stand, strideSpeed: 7.13, speed: 1, glide: 1 };
    const ankle = ankles(rig)[0], knee = ankle.parent!, slide = rig.staffTip.parent!;
    const point = new THREE.Vector3();
    advance(rig, sprint, 60);
    let smallestAngle = Infinity, lowest = Infinity, maxChange = 0;
    for (let frame = 0; frame < 90; frame++) {
      const before = knee.rotation.x;
      rig.update(1 / 60, frame / 60, sprint);
      rig.group.updateMatrixWorld();
      maxChange = Math.max(maxChange, Math.abs(knee.rotation.x - before));
      smallestAngle = Math.min(smallestAngle, knee.rotation.x);
      expect(point.set(0, -1, 0).applyMatrix4(slide.matrixWorld).y).toBeGreaterThan(0.07);
      for (const part of ankle.children) {
        const points = (part as THREE.Mesh).geometry.attributes.position;
        for (let i = 0; i < points.count; i++) lowest = Math.min(lowest, point.fromBufferAttribute(points, i).applyMatrix4(part.matrixWorld).y);
      }
    }
    expect(smallestAngle).toBeGreaterThan(0.15);
    expect(maxChange).toBeLessThan(0.45);
    expect(lowest).toBeGreaterThanOrEqual(0);
    expect(lowest).toBeLessThan(0.005);
  });

  it("keeps gaze changes local to both painted eyes across all face shapes", () => {
    for (const jaw of [-1, 0, 1]) {
      const face = faceGeometry(jaw), aim = eyeAim(face);
      const { uv, position } = face.attributes;
      const original = uv.array.slice();
      aim(0.65, 0.23, 0.2);
      const moved = new Set<number>();
      for (let i = 0; i < uv.count; i++) {
        if (original[i * 2] === uv.getX(i)) continue;
        const x = position.getX(i), y = position.getY(i);
        expect(Math.abs(Math.abs(x) - 0.04)).toBeLessThan(0.02);
        expect(Math.abs(y + 0.032)).toBeLessThan(0.012);
        expect(uv.getX(i)).toBeLessThan(original[i * 2]);
        moved.add(Math.sign(x));
      }
      expect(moved.size).toBe(2);
      face.dispose();
    }
  });

  it("plants each long tool through a kneel and keeps the wand and orb cradles in the palm", () => {
    const rig = createWayfarer();
    const point = new THREE.Vector3();
    for (const tool of ["lantern_crook", "oak_staff", "astrolabe_staff", "copper_wand", "tide_orb", "signal_orb"] as const) {
      rig.setProfile({ ...DEFAULT_WAYFARER_PROFILE, tool, presentation: tool === "oak_staff" ? "male" : "female" });
      rig.playEmote("reflect");
      advance(rig, stand, 90);
      const slide = rig.staffTip.parent!;
      if (tool === "copper_wand" || tool.endsWith("_orb")) expect(slide.position.y).toBe(0);
      else expect(point.set(0, -1, 0).applyMatrix4(slide.matrixWorld).y).toBeCloseTo(0.012, 2);
      expect(rig.portraitLift()).toBeLessThan(-0.6);
      advance(rig, { ...stand, speed: 0.7, strideSpeed: 1.6 }, 30);
      expect(rig.emote()).toBeNull();
      expect(rig.portraitLift()).toBeGreaterThan(-0.1);
    }
  });

  it("keeps the light on screen during both raised-tool emotes in the front studio view", () => {
    const rig = createWayfarer();
    rig.group.scale.setScalar(0.65);
    const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 700);
    const studio = portraitCamera(camera, rig), aim = new THREE.Vector3();
    studio.resize(1440, 900);
    for (const tool of ["lantern_crook", "oak_staff", "astrolabe_staff", "copper_wand", "tide_orb", "signal_orb"] as const) {
      rig.setProfile({ ...DEFAULT_WAYFARER_PROFILE, tool });
      for (const emote of ["lantern", "celebrate"] as const) {
        rig.playEmote(emote);
        let peak = 0;
        for (let frame = 0; frame < 90; frame++) {
          rig.update(1 / 30, frame / 30, stand);
          studio.update({ dist: OUTFIT_HEIGHT, yaw: 0, pitch: 0.04, mix: 1 }, aim, 1);
          camera.lookAt(aim);
          camera.updateMatrixWorld();
          peak = Math.max(peak, rig.staffTip.getWorldPosition(new THREE.Vector3()).project(camera).y);
        }
        expect(peak, tool + " " + emote).toBeLessThan(0.96);
      }
    }
  });

  it("keeps the celebration expressive but grounded without spins or bursts in quiet mode", () => {
    const rig = createWayfarer();
    const calm = { ...stand, calm: true };
    advance(rig, calm, 1);
    const handHeight = () => rig.carried.getWorldPosition(new THREE.Vector3()).y;
    const base = handHeight();
    rig.playEmote("celebrate");
    advance(rig, calm, 47);
    expect(handHeight()).toBeGreaterThan(base + 0.2);
    expect(rig.portraitLift()).toBeLessThan(0.01);
    expect(rig.group.children.some(child => child instanceof THREE.Points && child.visible)).toBe(false);
    rig.cast();
    advance(rig, calm, 45);
    expect(rig.group.children[0].rotation.y).toBe(0);
    expect(rig.portraitLift()).toBeLessThan(0.01);
    rig.playEmote("celebrate");
    advance(rig, stand, 47);
    expect(rig.portraitLift()).toBeGreaterThan(0.3);
    rig.playEmote("wave");
    advance(rig, stand, 1);
    expect(rig.portraitLift()).toBeGreaterThan(0.26);
    advance(rig, stand, 30);
    expect(rig.portraitLift()).toBeLessThan(0.01);
  });
});
