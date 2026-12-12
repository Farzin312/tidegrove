import * as THREE from "three";
import { limb, mesh, pivot, rnd, swell, waterMat, type Vec3Tuple } from "./sanctuary-kit";
import { fernClusterGeo, fuse, paintGeo, stonePillowGeo, tinted, TAU } from "./sanctuary-geom";
import { gothicStoneArchGeo, type StationMats } from "./sanctuary-station-craft";
import { addOrchardTree } from "./sanctuary-orchard";

/** The little suspended orchards carry the same fruit, springs and fallen stonework as the island. */
export function hangingGardens(spire: THREE.Group, mats: StationMats) {
  const spring = waterMat("#45A3AD", "#D5FFF9", -0.78, 0, 1);
  const arch = gothicStoneArchGeo(0.28, 0.36);
  return [0, 1, 2].map(k => {
    const g = pivot(spire);
    g.scale.setScalar(0.84 + 0.17 * k);
    const crag = swell(new THREE.SphereGeometry(1, 18, 10), 0.16, 3.7, k + 42).scale(0.9, 0.54, 0.81).translate(0, -0.33, 0);
    const light = new THREE.Color("#A38D73"), shale = new THREE.Color("#4B4648");
    const parts = [tinted<THREE.BufferGeometry>(crag, (_x, y, _z, c) => c.copy(shale).lerp(light, Math.max(0, y + 0.94)))];
    const cap = stonePillowGeo().scale(0.99, 0.28, 1);
    parts.push(tinted(cap, (_x, y, _z, c) => c.set(y < 0 ? "#587038" : y > 0.13 ? "#98BC64" : "#84A642")));
    for (let j = 0; j < 10; j++) {
      const seed = 101 * k + j + 15, a = j * TAU / 10, x = Math.cos(a), z = Math.sin(a);
      const depth = 0.2 + 0.5 * rnd(seed + 21);
      const spur = stonePillowGeo().scale(0.38, depth, 0.31).rotateY(-a).translate(x * 0.6, -0.3, z * 0.57);
      parts.push(paintGeo(spur, ["#7D715D", "#857364", "#5A5449", "#675D4B"][j % 4]));
      const foot = 0.52 + rnd(seed + 7) * 0.59;
      const path: Vec3Tuple[] = [[0.48 * x, 0.1, 0.48 * z], [0.91 * x, -0.02, 0.82 * z],
        [0.87 * x + 0.05 * z, -0.36, 0.77 * z], [x * 0.77 - z * 0.1, -foot, z * 0.65]];
      parts.push(paintGeo(limb(path, u => (1 - u) * 0.05 + 0.004, 9, 5), j % 2 ? "#6F7433" : "#6B4932"));
      if (j % 3 === 0) {
        const fern = fernClusterGeo().scale(0.52, 0.52, 0.52).rotateY(-a).translate(x * 0.73, 0.09, z * 0.68);
        parts.push(paintGeo(fern, "#739C46"));
      }
    }
    mesh(g, fuse(parts, false), mats.stoneMix, [0, 0, 0], false);
    addOrchardTree(g, mats, [-0.28, 0.17, 0.09], 0.44, k === 1 ? "#F2B23A" : "#FF9EBB");
    const marker = mesh(g, arch, mats.stoneMix, [0.36, 0.16, -0.14], false);
    marker.scale.setScalar(0.63);
    marker.rotation.y = k * 1.2 - 0.85;
    if (k !== 1) {
      const stream = limb([[0.31, 0.2, 0.21], [0.78, 0.12, 0.42], [0.92, -0.1, 0.46],
        [0.95, -0.62, 0.48], [0.96, -1.38, 0.49]], u => Math.max(0.003, 0.12 * (1 - u) ** 1.35), 22, 8);
      mesh(g, stream, spring, [0, 0, 0], false);
    }
    return g;
  });
}
