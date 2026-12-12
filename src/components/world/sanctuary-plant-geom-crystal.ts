import * as THREE from "three";
import { soften } from "./sanctuary-kit";
import { clamp01, fuse, lathe, tinted } from "./sanctuary-geom";
import {
  heightFlex,
  tagBotanical,
} from "./sanctuary-plant-geom-primitives";

const { smoothstep } = THREE.MathUtils;

/** Sculpted hexagonal tapered quartz prism with crisp faceted crown. */
export function crystalPrismGeo(baseR: number, height: number, tipRatio = 0.28): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(baseR * 0.76, baseR, height * (1 - tipRatio), 6, 1, false);
  geo.translate(0, height * (1 - tipRatio) * 0.5, 0);
  const tip = new THREE.ConeGeometry(baseR * 0.76, height * tipRatio, 6, 1, false);
  tip.translate(0, height * (1 - tipRatio) + height * tipRatio * 0.5, 0);
  const prism = fuse([geo, tip], false);
  // Crisp faceted normals for clear crystalline glint
  prism.computeVertexNormals();
  tinted(prism, (_x, y, _z, c) => {
    const u = clamp01(y / Math.max(0.01, height));
    c.setRGB(0.62, 0.82, 0.92)
      .lerp(new THREE.Color(0.92, 0.98, 1.06), smoothstep(u, 0.12, 0.78))
      .lerp(new THREE.Color(1.22, 1.28, 1.32), smoothstep(u, 0.74, 1.0));
  });
  tagBotanical(prism, 1.0, heightFlex(0, height, 0.08, 1.0));
  return prism;
}

/**
 * Strictly generic frosted sanctuary crystal cluster for unreadable (`!clientReadable`) ideas.
 * Zero stage variation, zero species variation, zero personal variation.
 */
export function buildSealedCrystalGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Smooth carved frost-stone plinth
  const plinth = lathe(
    [
      [0, -0.03],
      [0.26, 0.0],
      [0.24, 0.07],
      [0.19, 0.11],
      [0, 0.12],
    ],
    18,
  );
  soften(plinth);
  tinted(plinth, (_x, y, _z, c) => {
    c.setRGB(0.56, 0.68, 0.76).lerp(new THREE.Color(0.84, 0.92, 0.96), clamp01(y / 0.12));
  });
  tagBotanical(plinth, 0.0, 0.04);
  parts.push(plinth);

  // Central quartz spire (~0.98u tall — fits jewel-like inside the bell cloche)
  const main = crystalPrismGeo(0.115, 0.88, 0.27);
  main.translate(0, 0.08, 0);
  parts.push(main);

  // 5 harmonious surrounding crystal shards
  const shards: Array<[number, number, number, number, number]> = [
    [0.0, 0.072, 0.56, 0.24, 0.11],
    [1.26, 0.064, 0.48, 0.3, 0.12],
    [2.51, 0.075, 0.6, 0.22, 0.1],
    [3.77, 0.06, 0.44, 0.32, 0.12],
    [5.03, 0.068, 0.52, 0.27, 0.11],
  ];
  for (const [angle, radius, height, tilt, offset] of shards) {
    const shard = crystalPrismGeo(radius, height, 0.3);
    shard.rotateX(tilt).rotateY(angle).translate(Math.sin(angle) * offset, 0.06, Math.cos(angle) * offset);
    parts.push(shard);
  }

  return fuse(parts, true);
}
