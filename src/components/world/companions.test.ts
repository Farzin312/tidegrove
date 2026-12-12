import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { CRITTER_SPECIES, REPERTOIRES, createBrain, neutralPose, type CritterPose } from "./companion-brain";
import { buildCritter, speciesFromArt } from "./companion-rigs";
import { createStationCompanion } from "./sanctuary-companions";
import { FAMILIAR_SPECS, createFamiliar } from "./sanctuary-familiar";
import { groundY } from "./sanctuary-kit";

beforeAll(() => {
  // Canvas-painted textures (toon ramp, gingham, compass) need a DOM; a null 2D context keeps them inert in Node.
  const canvas = () => ({ width: 0, height: 0, getContext: () => null });
  vi.stubGlobal("document", { createElement: canvas, createElementNS: canvas });
});

const DT = 1 / 60;
const run = (seconds: number, fn: (t: number) => void, start = 0) => { for (let t = start; t < start + seconds; t += DT) fn(t); };

function meshBounds(root: THREE.Object3D, filter: (o: THREE.Mesh) => boolean = () => true): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3(), part = new THREE.Box3();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !filter(o)) return;
    o.geometry.computeBoundingBox();
    box.union(part.copy(o.geometry.boundingBox!).applyMatrix4(o.matrixWorld));
  });
  return box;
}

describe("companion brain", () => {
  it("is deterministic for a seed", () => {
    const a = createBrain("bramble", 4), b = createBrain("bramble", 4), seqA: string[] = [], seqB: string[] = [];
    run(90, (t) => {
      a.update({ dt: DT, subject: null, calm: false }, t); b.update({ dt: DT, subject: null, calm: false }, t);
      if (seqA.at(-1) !== a.act.id) seqA.push(a.act.id);
      if (seqB.at(-1) !== b.act.id) seqB.push(b.act.id);
    });
    expect(seqA).toEqual(seqB);
    expect(seqA.length).toBeGreaterThan(8);
  });

  it.each(CRITTER_SPECIES)("keeps %s varied while alone, never repeating an act back to back, and eventually settles", (species) => {
    const brain = createBrain(species, 7), acts: string[] = [];
    let lastProgress = 1, frame = 0;
    run(240, (t) => {
      const pose = brain.update({ dt: DT, subject: null, calm: false }, t);
      if (brain.progress < lastProgress) acts.push(brain.act.id); // every act start, even a repeat of the same id
      lastProgress = brain.progress;
      if (frame++ % 30 === 0) for (const v of Object.values(pose)) expect(Number.isFinite(v)).toBe(true);
    });
    expect(acts.length).toBeGreaterThan(30);
    const occupations = new Set(acts.filter((id) => REPERTOIRES[species].occupy.some((x) => x.id === id)));
    expect(occupations.size).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < acts.length; i += 1) expect(acts[i]).not.toBe(acts[i - 1]);
    expect(acts.some((id) => REPERTOIRES[species].settle.some((x) => x.id === id))).toBe(true);
  });

  it("greets an approaching subject at once, attends while it stays, and returns to its occupations after it leaves", () => {
    const brain = createBrain("barnaby", 3, { notice: 5.5, forget: 8.5 });
    run(10, (t) => brain.update({ dt: DT, subject: 20, calm: false }, t));
    brain.update({ dt: DT, subject: 4, calm: false }, 10);
    expect(brain.act.kind).toBe("greet");
    run(1, (t) => brain.update({ dt: DT, subject: 4, calm: false }, t), 10);
    expect(brain.look).toBeGreaterThan(0.6);
    const kinds = new Set<string>();
    run(20, (t) => { brain.update({ dt: DT, subject: 3, calm: false }, t); kinds.add(brain.act.kind); }, 11);
    expect([...kinds].every((k) => k === "greet" || k === "attend")).toBe(true);
    expect(kinds.has("attend")).toBe(true);
    run(12, (t) => brain.update({ dt: DT, subject: 30, calm: false }, t), 31);
    expect(brain.greeted).toBe(false);
    expect(["rest", "occupy", "flourish", "settle"]).toContain(brain.act.kind);
    expect(brain.look).toBeLessThan(0.1);
    brain.update({ dt: DT, subject: 4, calm: false }, 43);
    expect(brain.act.kind).toBe("greet");
  });

  it("wakes from settling to greet, pauses acts while travelling, and reacts to an arrival cue", () => {
    const brain = createBrain("sproutling", 9);
    run(240, (t) => brain.update({ dt: DT, subject: null, calm: false }, t));
    brain.update({ dt: DT, subject: null, calm: false, travelling: true }, 240);
    expect(brain.act.id).toBe("travel");
    run(1, (t) => brain.update({ dt: DT, subject: null, calm: false, travelling: true }, t), 240);
    expect(brain.look).toBeLessThan(0.05);
    brain.update({ dt: DT, subject: null, calm: false, arrive: true }, 241);
    expect(["greet", "attend"]).toContain(brain.act.kind);
  });

  it("stays gentle when calm: no flourishes and smaller idle motion", () => {
    const loud = createBrain("pip", 2), calm = createBrain("pip", 2);
    let flourish = false, loudSwing = 0, calmSwing = 0;
    run(400, (t) => {
      const a = loud.update({ dt: DT, subject: null, calm: false }, t);
      if (loud.act.kind === "rest") loudSwing = Math.max(loudSwing, Math.abs(a.roll));
      const b = calm.update({ dt: DT, subject: null, calm: true }, t);
      if (calm.act.kind === "flourish") flourish = true;
      if (calm.act.kind === "rest") calmSwing = Math.max(calmSwing, Math.abs(b.roll));
    });
    expect(flourish).toBe(false);
    expect(calmSwing).toBeLessThan(loudSwing);
    calm.update({ dt: DT, subject: 2, calm: true }, 400);
    expect(calm.act.kind).toBe("greet");
  });
});

describe("companion rigs", () => {
  it("maps storybook art to species", () => {
    expect(speciesFromArt("/art/companion-pip.webp")).toBe("pip");
    expect(speciesFromArt("/art/companion-bramble.webp")).toBe("bramble");
    expect(speciesFromArt("/art/companion-barnaby.webp")).toBe("barnaby");
    expect(speciesFromArt("/art/ai-gardener-sproutling.webp")).toBe("sproutling");
    expect(speciesFromArt("/art/lantern.webp")).toBeNull();
  });

  it.each(CRITTER_SPECIES)("builds %s one unit tall with feet on the ground, within a draw budget and organic primitives", (species) => {
    const rig = buildCritter(species);
    rig.apply(neutralPose(), 0, 0);
    const box = meshBounds(rig.root);
    expect(box.min.y).toBeCloseTo(0, 1);
    expect(box.max.y).toBeGreaterThan(0.9);
    expect(box.max.y).toBeLessThan(1.12);
    let meshes = 0;
    rig.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      meshes += 1;
      expect(o.geometry.type).not.toMatch(/Icosahedron|Cone/);
      expect((o.material as THREE.Material & { flatShading?: boolean }).flatShading ?? false).toBe(false);
    });
    expect(meshes).toBeLessThan(90);
  });

  it.each(["sproutling", "bramble", "barnaby"] as const)("keeps %s's feet planted while the body leans, sways and squashes", (species) => {
    const rig = buildCritter(species), pose = neutralPose();
    const legs = (o: THREE.Mesh) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.name === "leg") return true; return false; };
    rig.apply(pose, 0, 0);
    const before = meshBounds(rig.root, legs);
    expect(before.isEmpty()).toBe(false);
    Object.assign(pose, { pitch: 0.4, roll: 0.15, squash: 0.12, headYaw: 0.8, armL: 1, reachR: 1 } satisfies Partial<CritterPose>);
    rig.apply(pose, DT, 0.1);
    expect(meshBounds(rig.root, legs).min.y).toBeCloseTo(before.min.y, 2);
  });

  it.each(CRITTER_SPECIES)("animates %s through every act without NaNs", (species) => {
    const rig = buildCritter(species), brain = createBrain(species, 5);
    run(60, (t) => rig.apply(brain.update({ dt: DT, subject: t > 30 ? 3 : null, calm: false }, t), DT, t));
    rig.root.updateMatrixWorld(true);
    rig.root.traverse((o) => { for (const v of o.matrixWorld.elements) expect(Number.isFinite(v)).toBe(true); });
  });
});

describe("station keepers", () => {
  it("keep their pick payload on an invisible proxy and face the realm when alone", () => {
    const station = new THREE.Group();
    const keeper = createStationCompanion(station, { species: "barnaby", height: 0.92, home: [1.66, 0, 1.32], ground: () => 0, pick: { kind: "station", index: 4 } });
    expect(keeper.hit.userData).toEqual({ kind: "station", index: 4 });
    expect((keeper.hit.material as THREE.Material).visible).toBe(false);
    run(20, (t) => { station.updateMatrixWorld(true); keeper.update(DT, t); });
    expect(Math.abs(keeper.rig.root.rotation.y)).toBeLessThan(0.2);
  });

  it("turn toward an approaching Wayfarer, track them, and walk on the terrain", () => {
    const station = new THREE.Group();
    station.position.set(5, 0, 3);
    station.rotation.y = 0.7;
    const ground = (x: number, z: number) => 0.05 * x - 0.03 * z;
    const keeper = createStationCompanion(station, { species: "barnaby", height: 0.92, home: [1.66, ground(1.66, 1.32), 1.32], ground, seed: 2 });
    const player = new THREE.Vector3();
    run(30, (t) => {
      station.updateMatrixWorld(true);
      player.copy(new THREE.Vector3(1.66 + 3, 0, 1.32)).applyMatrix4(station.matrixWorld);
      keeper.update(DT, t, player, false);
      const { x, y, z } = keeper.holder.position;
      expect(y).toBeCloseTo(ground(x, z), 5);
    });
    const yawTo = Math.atan2(1.66 + 3 - keeper.holder.position.x, 1.32 - keeper.holder.position.z);
    expect(Math.abs(Math.atan2(Math.sin(yawTo - keeper.rig.root.rotation.y), Math.cos(yawTo - keeper.rig.root.rotation.y)))).toBeLessThan(0.35);
  });

  it("let Pip hover and drift around her post while Bramble stays on his perch", () => {
    const station = new THREE.Group();
    const pip = createStationCompanion(station, { species: "pip", height: 0.68, home: [0, 0.72, -0.98] });
    const bramble = createStationCompanion(station, { species: "bramble", height: 0.86, home: [1.46, 1.2, 0.54] });
    let pipTravel = 0, brambleOff = 0;
    run(60, (t) => {
      station.updateMatrixWorld(true);
      pip.update(DT, t, null, false); bramble.update(DT, t, undefined, true);
      pipTravel = Math.max(pipTravel, Math.hypot(pip.holder.position.x, pip.holder.position.z + 0.98));
      brambleOff = Math.max(brambleOff, Math.hypot(bramble.holder.position.x - 1.46, bramble.holder.position.z - 0.54));
      expect(pip.holder.position.y).toBeGreaterThan(0.4);
    });
    expect(pipTravel).toBeGreaterThan(0.15);
    expect(brambleOff).toBeLessThan(0.05);
  });
});

describe("familiar", () => {
  const wayfarerAt = (x: number, z: number) => {
    const w = new THREE.Group();
    w.scale.setScalar(0.648);
    w.position.set(x, groundY(x, z), z);
    return w;
  };
  const slotDist = (f: ReturnType<typeof createFamiliar>, w: THREE.Object3D) => {
    const spec = FAMILIAR_SPECS[f.current], s = w.scale.y, c = Math.cos(w.rotation.y), n = Math.sin(w.rotation.y);
    const ox = spec.side * s, oz = spec.back * s;
    return Math.hypot(f.object.position.x - (w.position.x + ox * c + oz * n), f.object.position.z - (w.position.z - ox * n + oz * c));
  };

  it("settles beside a still Wayfarer with its feet on the ground (legacy four-argument update)", () => {
    const scene = new THREE.Group(), f = createFamiliar(scene), w = wayfarerAt(2.7, -7.2);
    run(4, (t) => f.update(DT, t, w, true));
    expect(slotDist(f, w)).toBeLessThan(0.15);
    expect(f.object.position.y).toBeCloseTo(groundY(f.object.position.x, f.object.position.z), 5);
  });

  it("trails a running Wayfarer and catches up when they stop", () => {
    const scene = new THREE.Group(), f = createFamiliar(scene), w = wayfarerAt(0, 4);
    run(2, (t) => f.update(DT, t, w, true, false, null));
    let lag = 0;
    run(2.5, (t) => {
      w.position.x += 5.1 * DT;
      w.position.y = groundY(w.position.x, w.position.z);
      w.rotation.y = Math.PI / 2;
      f.update(DT, t, w, true, false, null);
      lag = Math.max(lag, slotDist(f, w));
      expect(f.object.position.y).toBeCloseTo(groundY(f.object.position.x, f.object.position.z), 5);
    }, 2);
    expect(lag).toBeGreaterThan(0.4);
    expect(lag).toBeLessThan(3.5);
    run(3, (t) => f.update(DT, t, w, true, false, null), 4.5);
    expect(slotDist(f, w)).toBeLessThan(0.2);
  });

  it("hovers Pip at shoulder height and teleports after a long jump", () => {
    const scene = new THREE.Group(), f = createFamiliar(scene), w = wayfarerAt(-3, 6);
    f.setFamiliar("pip");
    run(3, (t) => f.update(DT, t, w, true, false, null));
    expect(f.object.position.y - groundY(f.object.position.x, f.object.position.z)).toBeGreaterThan(0.45);
    w.position.set(8, groundY(8, -5), -5);
    f.update(DT, 3, w, true, false, null);
    expect(slotDist(f, w)).toBeLessThan(0.05);
  });

  it("swaps to the chosen companion, ignores unknown ids, pops in unless calm, and hides on request", () => {
    const scene = new THREE.Group(), f = createFamiliar(scene), w = wayfarerAt(2, 2);
    run(1, (t) => f.update(DT, t, w, true));
    f.setFamiliar("barnaby");
    expect(f.current).toBe("barnaby");
    f.setFamiliar("dragon" as never);
    expect(f.current).toBe("barnaby");
    const visible = f.object.children.filter((c) => c.visible).map((c) => c.name);
    expect(visible).toEqual(["companion-barnaby"]);
    f.update(DT, 1, w, true, false, null);
    const rig = f.object.children.find((c) => c.visible)!;
    expect(rig.scale.y).toBeLessThan(0.648 * FAMILIAR_SPECS.barnaby.height * 0.5);
    f.setFamiliar("bramble");
    f.update(DT, 1.02, w, true, true, null);
    expect(f.object.children.find((c) => c.visible)!.scale.y).toBeCloseTo(0.648 * FAMILIAR_SPECS.bramble.height, 5);
    f.update(DT, 1.04, w, false, true, null);
    expect(f.object.visible).toBe(false);
  });

  it("turns to greet a close camera from the camera's side of the Wayfarer", () => {
    const scene = new THREE.Group(), f = createFamiliar(scene), w = wayfarerAt(1, -2);
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(w.position.x - 2.4, w.position.y + 1, w.position.z + 1.2);
    camera.updateMatrixWorld(true);
    run(5, (t) => f.update(DT, t, w, true, false, camera));
    const p = f.object.position, rig = f.object.children.find((c) => c.visible)!;
    expect(p.x).toBeLessThan(w.position.x);
    const yawTo = Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
    expect(Math.abs(Math.atan2(Math.sin(yawTo - rig.rotation.y), Math.cos(yawTo - rig.rotation.y)))).toBeLessThan(0.4);
  });
});
