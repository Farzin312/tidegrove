import * as THREE from "three";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DEFAULT_WAYFARER_PROFILE, WAYFARER_TOOLS } from "@/contracts/avatar";
import { createWayfarer } from "../sanctuary-wayfarer";
import { disposeTree } from "../sanctuary-kit";
import { createFoe } from "./battle-foes";
import { arenaCamera, arenaLayout, FOV } from "./battle-framing";
import { createSparks } from "./battle-fx";
import { shots } from "./battle-clock";
import { battleGesture, battleMotion, flightStep } from "./battle-motion";

beforeAll(() => vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) }));
afterAll(() => vi.unstubAllGlobals());

describe("Battle acting", () => {
  it("spends only the portion of the release frame in flight, including on slow displays", () => {
    for (const { release, contact } of Object.values(shots)) {
      for (const fps of [8, 30, 60, 120]) {
        let flight = 0;
        const last = Math.ceil(contact * fps);
        for (let frame = 1; frame <= last; frame++) {
          flight += flightStep((frame - 1) / fps, frame / fps, release);
          if (frame < last) expect(flight).toBeLessThan(contact - release);
        }
        expect(flight).toBeGreaterThanOrEqual(contact - release - 1e-10);
      }
    }
  });

  it("compresses before travel, catches the landing, and settles within each exchange", () => {
    for (const [fx, contact, end] of [["bolt", 0.87, 1.6], ["ward", 0.92, 1.6], ["nova", 0.92, 2]] as const) {
      const sample = (t: number) => battleMotion(fx, t, false, false, true);
      expect(sample(contact - 0.01).flinch).toBe(0);
      expect(sample(contact + 0.07).flinch).toBeGreaterThan(0.7);
      expect(sample(contact + 0.21).recoil).toBeGreaterThan(sample(contact + 0.07).recoil);
      expect(sample(end).recoil).toBe(0);
      expect(sample(end).drive).toBe(0);
    }
    expect(battleMotion("ward", 1, false, false, false).flinch).toBe(0);
    const struck = battleMotion("hurt", 1.02, false, false, true);
    expect(struck.drive).toBeLessThan(-0.5);
    expect(battleMotion("hurt", 1.02, false, true, true).drive).toBeGreaterThan(-0.12);
    expect(battleMotion("hurt", 1.09, false, false, true).crouch).toBeGreaterThan(0.8);
    expect(battleMotion("hurt", 1.6, false, false, true).drive).toBe(0);
    expect(battleMotion("nova", 0.64, true, false, true).hop).toBe(0);
    expect(battleMotion("lost", 0.35, false, false, true).bow).toBe(1);
  });

  it("swings all six physical tips forward from the wind-up, including after retailoring", () => {
    const rig = createWayfarer();
    const tip = (wind: number, thrust: number, overhead = false) => {
      rig.update(1 / 60, 0, { speed: 0, air: 0, vy: 0, glide: 0, calm: false });
      battleGesture(rig, wind, thrust, 0, 0, 0.31 * thrust - 0.24 * wind, overhead);
      return rig.staffTip.getWorldPosition(new THREE.Vector3());
    };
    for (const [index, tool] of WAYFARER_TOOLS.entries()) {
      rig.setProfile({ ...DEFAULT_WAYFARER_PROFILE, tool: tool.id, presentation: index % 2 ? "male" : "female" });
      const wind = tip(1, 0), release = tip(0, 1), nova = tip(1, 0, true);
      expect(release.z - wind.z, tool.id).toBeGreaterThan(0.4);
      expect(release.y, tool.id).toBeGreaterThan(0.65);
      expect(nova.y, tool.id).toBeGreaterThan(2);
    }
    disposeTree(rig.group);
  });

  it("keeps the Rival's real staff in front of the body at release", () => {
    const scene = new THREE.Scene();
    const rival = createFoe("rival", createSparks(scene), DEFAULT_WAYFARER_PROFILE);
    scene.add(rival.group);
    rival.cue("attack");
    for (let frame = 0; frame <= 22; frame++) {
      const t = frame / 50, { attack, swing } = battleMotion("hurt", t, false, false, false);
      rival.update({ dt: 0.02, time: t, motion: 1, attack, release: swing, flinch: 0, defeat: 0, gloat: 0, look: new THREE.Vector3(0, 1.5, 4) });
    }
    expect(rival.muzzle.getWorldPosition(new THREE.Vector3()).z).toBeGreaterThan(0.8);
    disposeTree(scene);
  });

  it("holds the camera still during reduced-motion gestures", () => {
    const camera = new THREE.PerspectiveCamera(FOV), frame = arenaCamera(camera);
    const layout = arenaLayout(390, 280), mark = new THREE.Vector3(1, 2, 0);
    const lens = { focus: 0.66, shake: 0.6, punch: 1, drop: 0.6, lift: 0.5 };
    frame(layout, lens, 1, true, mark, mark, mark, mark, 1.2, 2.5);
    const before = mark.clone().project(camera);
    const moved = new THREE.Vector3(2, 3.7, 0.7);
    frame(layout, lens, 2, true, moved, moved, moved, moved, 1.2, 2.5);
    expect(mark.clone().project(camera).distanceTo(before)).toBeLessThan(1e-8);
  });

  it("frames both sides and the overhead tool between the HUD and caption", () => {
    for (const [w, h] of [[320, 220], [390, 295], [320, 568], [390, 844], [539, 688], [768, 1024], [1024, 768], [1440, 900]]) {
      const layout = arenaLayout(w, h);
      for (const focus of [-0.52, 0.66]) {
        const camera = new THREE.PerspectiveCamera(FOV), frame = arenaCamera(camera);
        const hero = new THREE.Vector3(-layout.gap * 0.85, 0, layout.near);
        const tip = hero.clone().add(new THREE.Vector3(0, 3.35, -0.2));
        const foe = new THREE.Vector3(layout.gap + 0.15, 0.15, layout.far);
        const muzzle = foe.clone().add(new THREE.Vector3(-0.45, 2.24, 0.12));
        frame(layout, { focus, shake: 0.55, punch: 0.85, drop: 0, lift: 0.5 }, 1, false, hero, tip, foe, muzzle, 1.32, 2.65);
        for (const p of [hero, tip, muzzle, foe.clone().add(new THREE.Vector3(1.25, 1.6, 0))]) {
          const q = p.clone().project(camera), y = (1 - q.y) * h / 2;
          expect(Math.abs(q.x)).toBeLessThan(1);
          expect(y).toBeGreaterThan(80);
          expect(y).toBeLessThan(h * 0.8);
        }
      }
    }
  });
});
