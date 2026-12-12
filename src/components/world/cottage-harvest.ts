import * as THREE from "three";
import type { CrownMap } from "@/contracts/remembering-tree";
import { BALL, glowMat, glowSprite, groundY, mesh, rnd, scatter, toon } from "./sanctuary-kit";
import { harvestBasketGeo } from "./sanctuary-orchard";

const { clamp, smoothstep } = THREE.MathUtils;
const capacity = 36;
const empty = () => new THREE.Matrix4();
function slots(instances: THREE.InstancedMesh, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const m = empty();
    instances.getMatrixAt(i, m);
    return m;
  });
}

/** Reorder instance transforms only when a save changes. Keep growth order separate from where it grows. */
export function cottageHarvest(parent: THREE.Group, fruit: THREE.InstancedMesh, bloom: THREE.InstancedMesh) {
  const pearSlots = slots(fruit, capacity), flowerSlots = slots(bloom, bloom.instanceMatrix.count);
  const stop = new THREE.Vector3(1.27, groundY(1.27, 3.65), 3.65);
  const basket = mesh(parent, harvestBasketGeo(), toon("#FFFFFF", { vertexColors: true }));
  basket.position.copy(stop);
  basket.name = "cottage-basket";
  basket.rotation.y = 0.84;
  const landing = stop.clone().add(new THREE.Vector3(0, 0.43, 0));
  const drops = scatter(parent, fruit.geometry, toon("#FFFFFF", { vertexColors: true }), capacity, () => {});
  const trail = scatter(parent, BALL, glowMat("#FFDC81", 0.8), 16, () => {});
  const petal = scatter(parent, bloom.geometry, toon("#FFFFFF", { vertexColors: true, side: THREE.DoubleSide }), capacity, (i, obj) => {
    // A line of flowers surrounds the doorstep as the guest's seeds mature.
    const a = 0.63 + (i % 2 ? 1 : -1) * (0.37 + Math.floor(i / 2) * 0.072);
    const r = 1.82 + rnd(71 + i) * 0.45, x = Math.sin(a) * r, z = 2.15 + Math.cos(a) * r;
    obj.position.set(x, groundY(x, z) + 0.19 + rnd(i) * 0.1, z);
    obj.scale.setScalar(0.18 + 0.06 * rnd(i * 5));
    obj.rotation.set(-0.38, a, i * 0.84);
  });
  trail.frustumCulled = drops.frustumCulled = false;
  const shimmer = glowSprite(parent, "#FFB647", 1.45, [landing.x, landing.y, landing.z], 0);
  let previous: CrownMap | undefined;
  let falling: THREE.Vector3[] = [];
  let elapsed = 0;
  const tracer = new THREE.Object3D();
  const sweep = (origin: THREE.Vector3, progress: number) => {
    const end = smoothstep(progress, 0.48, 1);
    const arc = Math.sin(progress * Math.PI);
    // Clear the eaves first, then tumble through the curved arc of light at the door.
    tracer.position.lerpVectors(origin, landing, end);
    tracer.position.y = THREE.MathUtils.lerp(origin.y, landing.y + 0.09, progress ** 2) + 0.13 * arc;
    tracer.position.z += arc * Math.max(0.25, landing.z - origin.z + 0.4);
    tracer.position.x += arc * (origin.x < 0 ? -0.19 : 0.35);
  };
  return (map: CrownMap | undefined, dt: number, still: boolean) => {
    if (map && map !== previous) {
      if (previous && !still) {
        const lost = previous.pears.filter(old => !map.pears.some(pear => pear.id === old.id));
        if (lost.length && map.leaves.length) {
          falling = lost.flatMap(({ site }) => pearSlots[site] ? [new THREE.Vector3().setFromMatrixPosition(pearSlots[site])] : []);
          elapsed = 0;
        }
      }
      map.pears.forEach(({ site }, i) => { if (pearSlots[site]) fruit.setMatrixAt(i, pearSlots[site]); });
      map.blossoms.forEach((site, i) => { if (flowerSlots[site]) bloom.setMatrixAt(i, flowerSlots[site]); });
      fruit.instanceMatrix.needsUpdate = bloom.instanceMatrix.needsUpdate = true;
      previous = map;
    }
    if (still || elapsed > 1.8 + falling.length * 0.09) falling.length = 0;
    const active = falling.length > 0;
    basket.visible = active || !!map?.basket;
    petal.count = Math.min(capacity, map?.flowers ?? 0);
    petal.visible = petal.count > 0;
    drops.visible = trail.visible = active;
    shimmer.visible = basket.visible;
    shimmer.material.opacity = active ? 0.4 + 0.34 * Math.sin(elapsed * Math.PI) ** 2 : 0.24;
    basket.scale.setScalar(1.36 + (active ? 0.11 * Math.sin(smoothstep(elapsed, 1.04, 1.6) * Math.PI) : 0));
    if (!active) return;
    elapsed += dt;
    let count = 0;
    falling.forEach((from, i) => {
      const u = clamp((elapsed - i * 0.09) / 1.28, 0, 1);
      if (u >= 1) return;
      sweep(from, u);
      tracer.rotation.set(u * 1.7, u * 3.5, 0.55 * Math.sin(u * 5));
      tracer.scale.setScalar(0.55 - 0.43 * u ** 3);
      tracer.updateMatrix(); drops.setMatrixAt(count++, tracer.matrix);
    });
    drops.count = count; drops.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 16; i++) {
      const u = (elapsed - 0.021 * i) / 1.28;
      sweep(falling[0], clamp(u, 0, 1));
      tracer.position.x += 0.13 * Math.cos(i * 2.3);
      tracer.position.z += 0.14 * Math.sin(i * 2.9);
      tracer.scale.setScalar(0.045 * (1 - i / 16) * Math.sin(clamp(u, 0, 1) * Math.PI));
      tracer.updateMatrix(); trail.setMatrixAt(i, tracer.matrix);
    }
    trail.instanceMatrix.needsUpdate = true;
  };
}
