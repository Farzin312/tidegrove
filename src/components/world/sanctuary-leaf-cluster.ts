import * as THREE from "three";
import { rnd, swell } from "./sanctuary-kit";
import { fuse, tinted } from "./sanctuary-geom";

/** A scalloped mass with folded individual leaves on its silhouette. One draw for the entire hedge. */
function leafCluster() {
  const bulk = swell(new THREE.SphereGeometry(0.9, 15, 9), 0.2, 4.4, 0.3);
  tinted(bulk, (x, y, z, c) => {
    const v = 0.54 + y * 0.29 + 0.07 * Math.sin(9 * x + 4 * z);
    c.setRGB(v * 0.85, v * 1.02, v * 0.85 + 0.12);
  });
  const positions: number[] = [], colours: number[] = [], triangles: number[] = [];
  const leafCount = 148;
  for (let i = 0; i < leafCount; i++) {
    const h = THREE.MathUtils.lerp(-0.72, 1, (i + 0.5) / leafCount);
    const a = i * 2.39996, dx = Math.cos(a), dz = Math.sin(a);
    const r = Math.sqrt(1 - h * h) * (0.82 + 0.11 * rnd(i + 7));
    const length = 0.24 + 0.18 * rnd(i + 41);
    const x = r * dx, y = h * 0.9 + (rnd(i + 901) - 0.5) * 0.1, z = r * dz;
    const v = 0.83 + y * 0.32 + (rnd(i + 313) - 0.5) * 0.46;
    const point = (u: number, w: number, lift: number, value: number) => {
      positions.push(x + (dx * u - dz * w) * length, y + (lift + u * (0.2 + h * 0.67)) * length, z + (dz * u + dx * w) * length);
      colours.push(value * v * (1 + 0.38 * h), value * v, value * v * (0.87 - 0.28 * h));
    };
    const j = positions.length / 3;
    point(-0.43, 0, -0.11, 0.56);
    point(0.08, 0.33, 0.15, 0.9);
    point(0.59, 0, 0, 1.15);
    point(0.08, -0.33, 0.12, 0.94);
    point(0.07, 0, 0.03, 0.77);
    for (let n = 0; n < 4; n++) triangles.push(j + n, j + (n + 1) % 4, j + 4);
  }
  const leaves = new THREE.BufferGeometry();
  leaves.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  leaves.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  leaves.setIndex(triangles);
  leaves.computeVertexNormals();
  const tuft = fuse([bulk, leaves], false);
  tuft.userData.shared = true;
  return tuft;
}

export const LEAF_CLUSTER = leafCluster();
