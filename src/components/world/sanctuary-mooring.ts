import * as THREE from "three";
import { limb, mesh, OCEAN_Y, PIER, rnd, type Vec3Tuple } from "./sanctuary-kit";
import { flatTorus, fuse, paintGeo, timberPlankGeo } from "./sanctuary-geom";
import type { StationMats } from "./sanctuary-station-craft";

/** Positions on the water in the rotated gate frame. Leave the foot of the ladder clear. */
export const MOORINGS = [[-2.05, -3.1], [2.05, -3.9], [-2.9, -5.2], [2.7, -6.1], [0.55, -8.25]] as const;

/** The main walkway sits four metres above the small boats. The second landing is at water level. */
export function buildMooring(gate: THREE.Group, mats: Pick<StationMats, "woodMix">) {
  const parts: THREE.BufferGeometry[] = [];
  const timber = "#805035", dark = "#523227", hemp = "#D2B37B", bronze = "#AF7E3C";
  const beam = (a: Vec3Tuple, b: Vec3Tuple, width: number, tint = timber) => {
    parts.push(paintGeo(limb([a, b], () => width, 2, 8), tint));
  };
  const deck = PIER.y - gate.position.y, low = OCEAN_Y + 0.32 - gate.position.y;
  const end = gate.position.z - PIER.z0 - 4.95;
  // Two toggles at the top, two stout rope sides and eleven oiled rungs.
  const side = (sign: number, f: number): Vec3Tuple =>
    [sign * 0.245 - 0.28, deck + 0.07 - f * (deck - low + 0.07), end - 0.22 - f * 0.35];
  for (const sign of [-1, 1]) {
    const [x, y, z] = side(sign, 0);
    beam([x, y, z + 0.12], [x, y + 0.29, z + 0.12], 0.045, dark);
    parts.push(paintGeo(limb([[x, y + 0.18, z + 0.3], [x, y + 0.22, z + 0.12], [x, y, z], side(sign, 0.3),
      side(sign, 1)], () => 0.027, 24, 6), hemp));
    for (let bay = 0; bay < 2; bay++) {
      const a = end + bay * 1.55;
      for (const dir of [0, 1]) {
        const edge = sign * (0.94 + dir * 0.085);
        beam([edge, deck - 0.36, a + dir * 1.55], [edge, low + 0.52, a + (1 - dir) * 1.55], 0.064);
      }
    }
    // Braced knees shelter the boarding ladder without crossing the rungs.
    beam([sign * 0.95, deck - 1.24, end], [sign * 0.2, deck - 0.21, end], 0.087);
    for (let k = 0; k < 3; k++) {
      const z = end + k * 1.55;
      if (sign > 0) beam([-1.08, deck - 0.29, z], [1.08, deck - 0.29, z], 0.084, dark);
      for (const rise of [0.05, 1, 3]) {
        parts.push(paintGeo(flatTorus(0.122, 0.024, 16).translate(sign * 0.95, low + rise, z), rise === 0.05 ? bronze : hemp));
      }
    }
    const postX = sign * 0.92;
    beam([postX, low - 0.62, end - 1.19], [postX, low + 0.36, end - 1.19], 0.083, timber);
    beam([postX, low - 0.12, end + 0.07], [postX, low - 0.12, end - 1.28], 0.09, dark);
    parts.push(paintGeo(flatTorus(0.094, 0.025, 14).translate(postX, low + 0.24, end - 1.19), hemp));
  }
  for (let i = 0; i < 11; i++) {
    const [x, y, z] = side(1, (i + 0.66) / 11.5);
    parts.push(paintGeo(timberPlankGeo(0.61, 0.048, 0.125).translate(x - 0.245, y, z), "#C89056"));
  }
  for (let i = 0; i < 8; i++) {
    const plank = timberPlankGeo(1.84, 0.075, 0.15).translate(0, low, end - 0.09 - 0.158 * i);
    parts.push(paintGeo(plank, new THREE.Color("#AD7852").multiplyScalar(0.7 + rnd(375 + i) * 0.5)));
  }
  mesh(gate, fuse(parts, false), mats.woodMix);
}
