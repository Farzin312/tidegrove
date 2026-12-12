import * as THREE from "three";
import type { TreeCanopy } from "./great-tree-canopy";
import { COTTAGE, groundY, rnd, scatter, toon } from "./sanctuary-kit";
import { leafGeo } from "./companion-rig-kit";

const TAU = Math.PI * 2;
const { smoothstep, lerp } = THREE.MathUtils;

/** Acceleration is strongest on release. Drag flattens the fall to a steady glide.
 * Finish turning before touchdown so a resting leaf never digs into a path. */
export function leafFlight(age: number, duration: number) {
  const t = Math.min(Math.max(age / duration, 0), 1);
  const down = (t - 0.08 * (1 - Math.exp(-t / 0.08))) / (1 - 0.08 * (1 - Math.exp(-1 / 0.08)));
  return {
    down, drift: t + 0.022 * smoothstep(age, duration, duration + 0.22),
    flutter: smoothstep(t, 0, 0.08) * (1 - smoothstep(t, 0.85, 1)),
    scale: smoothstep(age, 0, 0.35) * (1 - smoothstep(age, duration + 1.1, duration + 2.5)),
  };
}

export function leafFall(root: THREE.Group, tree: Pick<TreeCanopy, "perch">, lowPower: boolean) {
  const leaves = Array.from({ length: lowPower ? 23 : 42 }, (_, i) => {
    const { at } = tree.perch(i * 7 + 11, true);
    const duration = Math.max(3, at.y * (0.82 + rnd(i) * 0.46));
    const phase = rnd(i + 44) * TAU;
    const dx = 0.35 + rnd(i + 102) * 1.6, dz = Math.sin(phase) * 1.1 + 0.45;
    const x = at.x + dx, z = at.z + dz;
    const clear = Math.hypot(x - COTTAGE.x, z - COTTAGE.z) > 2.05 && Math.hypot(x, z) > 1.82;
    return { at, phase, duration, dx, dz, floor: groundY(x, z) + 0.045, size: clear ? 0.1 + 0.08 * rnd(i + 97) : 0 };
  });
  const pigment = toon("#ffffff", { side: THREE.DoubleSide });
  const blades = scatter(root, leafGeo(0.57, 1, 0.5, 0.24).translate(0, -0.5, 0), pigment, leaves.length, (i, _, colour) => {
    colour.set(["#EAB853", "#95BE4E", "#D98940", "#BBCE57", "#FFD977", "#7CB269"][i % 6]);
  });
  blades.name = "great-tree-falling-leaves";
  blades.frustumCulled = false;
  const dummy = new THREE.Object3D();
  return (time: number, motion: number, wind: number, tint: THREE.Color, eye: THREE.Vector3) => {
    blades.visible = motion >= 0.5;
    if (!blades.visible) return;
    pigment.color.setScalar(1).lerp(tint, 0.43);
    const gust = (0.32 + 0.13 * Math.sin(time * 0.87)) * (0.63 + wind * 0.5);
    leaves.forEach(({ at, dx, dz, phase, duration, floor, size }, i) => {
      const age = (time + phase / TAU * (duration + 2.5)) % (duration + 2.5);
      const { down, drift, flutter, scale } = leafFlight(age, duration);
      const sway = phase + age * (2.4 + 0.48 * Math.cos(phase));
      dummy.position.set(at.x + dx * drift + gust * Math.sin(sway) * flutter,
        lerp(at.y, floor, down) + flutter * 0.07 * Math.sin(sway * 2),
        at.z + dz * drift + flutter * 0.23 * Math.cos(sway));
      dummy.rotation.set(-Math.PI / 2 + flutter * Math.cos(sway) * 0.88,
        phase + drift * TAU * Math.sin(phase), flutter * Math.sin(sway * 1.4) * 0.8, "YXZ");
      dummy.scale.setScalar(size * scale * smoothstep(dummy.position.distanceTo(eye), 0.84, 2));
      dummy.updateMatrix(); blades.setMatrixAt(i, dummy.matrix);
    });
    blades.instanceMatrix.needsUpdate = true;
  };
}

/** Each butterfly banks into its circular path. Each pair of wings hinges at the thorax. */
export function butterflyFlight(parent: THREE.Group) {
  const count = 8, dummy = new THREE.Object3D(), body = new THREE.Object3D();
  const bodies = scatter(parent, new THREE.SphereGeometry(1, 8, 5), toon("#49323A"), count, () => {});
  const wing = leafGeo(0.132, 0.19, 0.25, 0.16).rotateZ(-Math.PI / 2).rotateX(Math.PI / 2);
  const wings = scatter(parent, wing, toon("#FFFFFF", { side: THREE.DoubleSide }), count * 4,
    (i, _, c) => c.set(["#E9A947", "#8CDACF", "#F48D86", "#B6ADE2"][Math.floor(i / 4) % 4]).multiplyScalar(i % 2 ? 0.72 : 1));
  bodies.frustumCulled = wings.frustumCulled = false;
  return (time: number, motion: number, camera: THREE.Vector3) => {
    if (!parent.visible) return;
    for (let i = 0; i < count; i++) {
      const dir = i % 2 ? 1 : -1;
      const a = i * TAU / count + time * (0.12 + rnd(i) * 0.14) * dir, r = 3.4 + rnd(i + 1) * 6.4;
      body.position.set(Math.cos(a) * r, 1.3 + rnd(i + 2) * 1.5 + Math.sin(time * 1.9 + i * 2) * 0.3, Math.sin(a) * r);
      body.rotation.set(-0.32 * Math.cos(time * 1.9 + i * 2), -a + (dir < 0 ? Math.PI : 0), dir * 0.32, "YXZ");
      body.scale.setScalar(smoothstep(body.position.distanceTo(camera), 1, 2));
      body.updateMatrix();
      dummy.rotation.set(0, 0, 0); dummy.scale.set(0.016, 0.018, 0.09); dummy.updateMatrix();
      bodies.setMatrixAt(i, dummy.matrix.premultiply(body.matrix));
      for (let k = 0; k < 4; k++) {
        const side = k < 2 ? -1 : 1;
        const flap = 0.4 + (motion > 0.5 ? Math.sin(time * 22 + i) * 0.82 : 0.04);
        dummy.rotation.set(0, side * (k % 2 ? 0.55 : -0.32) + (side < 0 ? Math.PI : 0), flap, "YZX");
        dummy.scale.setScalar(k % 2 ? 0.72 : 1); dummy.updateMatrix();
        wings.setMatrixAt(i * 4 + k, dummy.matrix.premultiply(body.matrix));
      }
    }
    bodies.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
  };
}
