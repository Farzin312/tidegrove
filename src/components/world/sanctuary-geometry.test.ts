import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { bloomGeometry, leafGeometry, pearGeometry } from "./remembering-tree";
import { LEAF_CLUSTER } from "./sanctuary-leaf-cluster";
import { lanternSkiffGeo } from "./sanctuary-station-craft";
import { buildMooring, MOORINGS } from "./sanctuary-mooring";
import { OCEAN_Y, PIER } from "./sanctuary-kit";

function checkGeometry(shape: THREE.BufferGeometry) {
  for (const key of ["position", "normal", "color"]) {
    const attribute = shape.getAttribute(key);
    expect(attribute.count).toBe(shape.getAttribute("position").count);
    expect(attribute.array.every(Number.isFinite), key + " must stay finite for shading and picking").toBe(true);
  }
  shape.computeBoundingSphere();
  expect(shape.boundingSphere!.radius).toBeGreaterThan(0);
  expect(Number.isFinite(shape.boundingSphere!.radius)).toBe(true);
}

describe("Island geometry", () => {
  it("keeps every point in the shared hedges and orchard canopies inside a valid bounding sphere", () => {
    checkGeometry(LEAF_CLUSTER);
    expect(LEAF_CLUSTER.boundingSphere!.radius).toBeLessThan(1.5);
  });

  it("keeps each harvest model finite and the fruit within reach of its original stem", () => {
    for (const build of [leafGeometry, bloomGeometry, pearGeometry]) {
      const shape = build();
      checkGeometry(shape);
      expect(shape.getIndex()!.count / 3).toBeLessThan(build === pearGeometry ? 1100 : 320);
      if (build === pearGeometry) {
        shape.computeBoundingBox();
        expect(shape.boundingBox!.max.y).toBeGreaterThanOrEqual(0);
        expect(shape.boundingBox!.min.y).toBeCloseTo(-1.16, 1);
      }
      shape.dispose();
    }
  });

  it("braces the pier from deck to sea and leaves room for the skiffs", () => {
    const gate = new THREE.Group();
    gate.position.set(0, 0.1, 11.2);
    gate.rotation.y = Math.PI;
    const woodMix = new THREE.MeshToonMaterial();
    buildMooring(gate, { woodMix });
    const mooring = gate.children[0] as THREE.Mesh;
    const hull = lanternSkiffGeo();
    checkGeometry(mooring.geometry);
    checkGeometry(hull);
    const bounds = new THREE.Box3().setFromObject(gate);
    expect(bounds.max.y).toBeGreaterThan(PIER.y);
    expect(bounds.min.y).toBeLessThan(OCEAN_Y);
    for (const [x, z] of MOORINGS) {
      const boat = new THREE.Vector3(-x, OCEAN_Y + 0.16, PIER.z0 - z - 0.4);
      expect(bounds.distanceToPoint(boat)).toBeGreaterThan(0.7);
    }
    mooring.geometry.dispose();
    hull.dispose();
    woodMix.dispose();
  });
});
