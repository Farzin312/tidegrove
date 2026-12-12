import * as THREE from "three";
import { ball, glowSprite, groundY, mesh, pivot, toon } from "./sanctuary-kit";
import type { SanctuaryStationInfo } from "./world-types";

export function createStarling(scene: THREE.Scene) {
  const root = pivot(scene);
  root.scale.setScalar(0.68);
  const brass = toon("#FFD77A", { emissive: "#AE5322", emissiveIntensity: 0.42 });
  const enamel = toon("#214659");
  const core = new THREE.MeshBasicMaterial({ color: "#FFF2B1" });
  const hoop = new THREE.TorusGeometry(0.18, 0.029, 8, 28);
  const pendant = pivot(root);
  mesh(pendant, hoop, brass, [0, 0.12, 0], false);
  ball(pendant, brass, [0, -0.22, 0], [0.035, 0.22, 0.035], false);
  for (const height of [-0.31, -0.4]) ball(pendant, brass, [0.056, height, 0], [0.085, 0.026, 0.03], false);
  const gem = ball(pendant, core, [0, 0.12, 0], [0.064, 0.12, 0.064], false);
  const halo = glowSprite(pendant, "#FFCB56", 1.25, [0, 0.12, 0], 0.66);
  const wings = [-1, 1].map(side => {
    const wing = pivot(pendant, [side * 0.16, 0.12, 0]);
    for (let index = 0; index < 3; index++) {
      const feather = pivot(wing);
      feather.rotation.z = side * (0.66 - 0.4 * index);
      const length = 0.19 - index * 0.035;
      ball(feather, brass, [side * length, 0, 0], [length, 0.057, 0.027], false);
      ball(feather, enamel, [side * length, 0, 0], [length * 0.83, 0.038, 0.032], false);
    }
    return { wing, side };
  });
  const hit = mesh(root, new THREE.SphereGeometry(0.56, 8, 6), new THREE.MeshBasicMaterial({ visible: false }), [0, 0, 0], false);
  hit.userData.kind = "starling";
  const destination = new THREE.Vector3();
  const tail = Array.from({ length: 6 }, () => glowSprite(scene, "#FFDC73", 0.15));
  root.visible = false;

  return {
    hit,
    update(time: number, dt: number, player: THREE.Vector3, camera: THREE.Camera, guide?: SanctuaryStationInfo) {
      const visible = !!guide;
      for (const mote of tail) mote.visible = visible;
      if (!guide) {
        root.visible = false;
        return;
      }
      const [east, , south] = guide.worldPos;
      const distance = Math.hypot(east - player.x, south - player.z);
      const progress = Math.min(1, 2.45 / Math.max(0.1, distance));
      const ahead = THREE.MathUtils.lerp(player.x, east, progress);
      const across = THREE.MathUtils.lerp(player.z, south, progress);
      destination.set(ahead, groundY(ahead, across) + (distance < 3 ? 2.75 : 1.27), across);
      if (!root.visible) root.position.copy(destination);
      root.visible = true;
      root.position.lerp(destination, 1 - Math.exp(-3.8 * dt));
      // The guide can pass between the player and a close lens. Fold it away
      // before it blocks the view, including its trailing lights and pick proxy.
      const near = THREE.MathUtils.smoothstep(root.position.distanceTo(camera.position), 1.6, 3.7);
      root.scale.setScalar(0.52 * near);
      hit.visible = near > 0.4;
      pendant.position.y = 0.12 * Math.sin(2.4 * time);
      pendant.quaternion.copy(camera.quaternion);
      pendant.rotateZ(Math.sin(time * 2) * 0.14);
      for (const { wing, side } of wings) wing.rotation.y = side * Math.sin(time * 10) * 0.88;
      gem.rotation.y = 2 * time;
      halo.material.opacity = 0.65 + 0.18 * Math.sin(time * 4);
      tail.forEach((mote, index) => {
        const phase = (time * 0.65 + index / tail.length) % 1;
        mote.position.copy(root.position);
        mote.position.x += (east - root.position.x) * phase * 0.45;
        mote.position.z += (south - root.position.z) * phase * 0.45;
        mote.position.y += Math.sin(phase * Math.PI) * 0.52;
        mote.material.opacity = Math.sin(phase * Math.PI) * 0.92 * near * THREE.MathUtils.smoothstep(mote.position.distanceTo(camera.position), 1, 3);
      });
    },
  };
}
