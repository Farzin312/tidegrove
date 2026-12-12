import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FACE_HEIGHT, OUTFIT_HEIGHT, portraitCamera, studioWindow } from "./wayfarer-studio";

describe("Wayfarer mirror", () => {
  const sizes = [[320, 568], [390, 844], [568, 320], [844, 390], [768, 1024], [820, 1180], [1024, 768], [1440, 900], [2400, 2401]];

  it("centres the head above a bottom sheet or beside the panel on both sides of the tablet breakpoint", () => {
    expect(studioWindow(390, 844)).toMatchObject({ w: 390, x: 0 });
    expect(studioWindow(768, 1024).h).toBeCloseTo(460.8);
    expect(studioWindow(820, 1180)).toMatchObject({ w: 368, h: 1180, y: 0 });
    expect(studioWindow(568, 320).w).toBeCloseTo(238.56);
  });

  it("keeps the face, boots, staff and companion inside the preview after rotating and releases the frustum on exit", () => {
    const group = new THREE.Group();
    group.position.set(2.7, 0.14, -7.2);
    group.scale.setScalar(0.65);
    const camera = new THREE.PerspectiveCamera();
    const view = portraitCamera(camera, { group, portraitLift: () => 0 });
    const aim = new THREE.Vector3();
    for (const [width, height] of sizes) {
      camera.aspect = width / height;
      camera.fov = width < height ? 60 : 50;
      camera.updateProjectionMatrix();
      view.resize(width, height);
      const { w, h } = studioWindow(width, height);
      const pixel = (x: number, y: number, z: number) => {
        const p = new THREE.Vector3(x, y, z).multiplyScalar(group.scale.y).add(group.position).project(camera);
        return [(1 + p.x) * width / 2, (1 - p.y) * height / 2];
      };
      const check = (x: number, y: number, z: number) => {
        const [u, v] = pixel(x, y, z);
        const label = width + "×" + height + " at " + [x, y, z].join(", ");
        expect(Math.min(u, w - u, v, h - v), label).toBeGreaterThan(0);
      };
      for (const dist of [FACE_HEIGHT, OUTFIT_HEIGHT]) {
        const lens = { dist, yaw: 0, pitch: 0.04, mix: 1 };
        view.update(lens, aim, 1);
        camera.lookAt(aim);
        camera.updateMatrixWorld();
        const centre = pixel(0, dist === FACE_HEIGHT ? 1.48 : 1.03, 0);
        expect(centre[0]).toBeCloseTo(w / 2);
        expect(centre[1]).toBeCloseTo(h / 2);
        for (const side of [-1, 1]) {
          check(side * 0.16, 1.77, 0.1);
          check(side * 0.12, 1.35, 0.1);
          if (dist === OUTFIT_HEIGHT) {
            check(side * 0.1, 0, 0.15);
            check(0, -0.057, 0.626);
            check(side * 0.42, 2.18, 0.47);
            check(side * 0.9, 1.65, 0);
          }
        }
      }
      view.update({ dist: FACE_HEIGHT, yaw: 0, pitch: 0, mix: 0 }, aim, 1);
      expect(camera.view?.enabled).toBe(false);
      expect(camera.aspect).toBeCloseTo(width / height);
    }
  });
});
