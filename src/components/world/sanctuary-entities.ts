/**
 * Tidegrove Sanctuary — living entities facade:
 * - 12 varied wildflower/perennial garden beds (`sanctuary-plots.ts`)
 * - 5 upgraded Garden Realms + Daily Crossroads (`sanctuary-stations.ts` + `sanctuary-station-craft.ts`)
 * - Footstep petal puffs & 5 spell animations (here)
 * - Wayfarer rig (`sanctuary-wayfarer.ts`) and Drift Spirits (`sanctuary-spirits.ts`)
 */
import * as THREE from "three";
import { disposeTree, glowMat, mesh, pivot, rnd, softDotTexture, toon } from "./sanctuary-kit";
import { TAU, clamp01, easeOut, easeOutBack, runeRingTexture } from "./sanctuary-geom";
import { SANCTUARY_STATIONS, type ActiveSpellCast } from "./world-types";

export { SANCTUARY_STATIONS };
export { createFamiliar, createWayfarer, type WayfarerPose, type WayfarerRig } from "./sanctuary-wayfarer";
export { createEncounterField, type EncounterField } from "./sanctuary-spirits";
export { PLOT_POSITIONS, createPlotField, type PlotField } from "./sanctuary-plots";
export { STATION_SOLIDS, createStations, type StationFrame } from "./sanctuary-stations";

type GlowMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

/** Pooled petal / dust puffs under the Wayfarer's boots; golden sparkles while breeze-sprinting. Zero allocation per step. */
export function createFootsteps(parent: THREE.Object3D): {
  emit(x: number, y: number, z: number, sparkle: boolean): void;
  update(dt: number): void;
} {
  const N = 40;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 4);
  const age = new Float32Array(N).fill(9);
  const geo = new THREE.BufferGeometry();
  const tones = [
    [1, 0.72, 0.82],
    [1, 0.95, 0.85],
    [0.86, 0.78, 0.6],
    [1, 0.84, 0.4],
  ];
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 4));
  const pts = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      map: softDotTexture(),
      size: 0.16,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    }),
  );
  pts.frustumCulled = false;
  pts.visible = false;
  parent.add(pts);
  let next = 0;
  let live = 0;
  return {
    emit(x, y, z, sparkle) {
      const i = next;
      const tone = tones[sparkle ? 3 : Math.floor(Math.random() * 3)];
      next = (next + 1) % N;
      pos[i * 3] = x + (Math.random() - 0.5) * 0.24;
      pos[i * 3 + 1] = y + 0.05;
      pos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.24;
      col[i * 4] = tone[0];
      col[i * 4 + 1] = tone[1];
      col[i * 4 + 2] = tone[2];
      age[i] = 0;
      live = 1.1;
      pts.visible = true;
    },
    update(dt) {
      if (!pts.visible) return;
      for (let i = 0; i < N; i += 1) {
        age[i] += dt;
        pos[i * 3 + 1] += dt * 0.28;
        col[i * 4 + 3] = Math.max(0, 1 - age[i] / 0.95) * 0.82;
      }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
      live -= dt;
      pts.visible = live > 0;
    },
  };
}

// ───────────────────────── 5 Spell Animations ─────────────────────────
export interface SpellContext {
  target: THREE.Vector3;
  wizard: THREE.Vector3;
  staff: THREE.Vector3;
  hearth: THREE.Vector3;
}
type FxTick = (age: number, k: number) => void;
interface Effect {
  root: THREE.Group;
  age: number;
  life: number;
  ticks: FxTick[];
}

export function createSpellSystem(parent: THREE.Object3D): {
  cast(spell: ActiveSpellCast, ctx: SpellContext): void;
  update(dt: number): void;
} {
  const active: Effect[] = [];
  const v = new THREE.Vector3();
  const dot = softDotTexture();
  const rune = runeRingTexture();
  const fade = (k: number) => clamp01((1 - k) * 5);

  /** CPU-driven glow motes: `place` writes each particle's position, or returns false to hide it. */
  const motes = (
    fx: Effect,
    n: number,
    color: string,
    size: number,
    place: (i: number, age: number, out: THREE.Vector3) => boolean | void,
    blending: THREE.Blending = THREE.AdditiveBlending,
  ) => {
    const geo = new THREE.BufferGeometry();
    const attr = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    geo.setAttribute("position", attr);
    const mat = new THREE.PointsMaterial({
      map: dot,
      color,
      size,
      transparent: true,
      depthWrite: false,
      blending,
      fog: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    fx.root.add(pts);
    fx.ticks.push((age, k) => {
      for (let i = 0; i < n; i += 1) {
        if (place(i, age, v) === false) v.set(0, -999, 0);
        attr.setXYZ(i, v.x, v.y, v.z);
      }
      attr.needsUpdate = true;
      mat.opacity = fade(k);
    });
  };
  const flat = (
    fx: Effect,
    geo: THREE.BufferGeometry,
    color: string,
    at: THREE.Vector3,
    y: number,
    map: THREE.Texture | null = null,
  ) => mesh(fx.root, geo, glowMat(color, 0, map), [at.x, at.y + y, at.z], false) as GlowMesh;

  const ripple = (
    fx: Effect,
    color: string,
    at: THREE.Vector3,
    delay: number,
    dur: number,
    r0: number,
    r1: number,
  ) => {
    const ring = flat(fx, new THREE.RingGeometry(0.9, 1, 56).rotateX(-Math.PI / 2), color, at, 0.09 + delay * 0.02);
    fx.ticks.push((age) => {
      const u = clamp01((age - delay) / dur);
      ring.scale.setScalar(r0 + (r1 - r0) * easeOut(u));
      ring.material.opacity = u > 0 && u < 1 ? (1 - u) * 0.85 : 0;
    });
  };
  const runeDisc = (fx: Effect, color: string, at: THREE.Vector3, size: number, delay: number, spin: number) => {
    const disc = flat(fx, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), color, at, 0.1, rune);
    fx.ticks.push((age, k) => {
      disc.scale.setScalar(Math.max(0.001, size * easeOutBack((age - delay) / 0.7)));
      disc.rotation.y = age * spin;
      disc.material.opacity = age > delay ? 0.88 * fade(k) : 0;
    });
    return disc;
  };
  const vine = (
    fx: Effect,
    curve: THREE.Curve<THREE.Vector3>,
    color: string,
    radius: number,
    delay: number,
    dur: number,
  ) => {
    const geo = new THREE.TubeGeometry(curve, 30, radius, 6);
    const tube = mesh(fx.root, geo, glowMat(color, 0.9), [0, 0, 0], false) as GlowMesh;
    fx.ticks.push((age, k) => {
      geo.setDrawRange(0, Math.floor(easeOut((age - delay) / dur) * 30) * 36);
      tube.material.opacity = 0.9 * fade(k);
    });
  };
  const arc = (from: THREE.Vector3, to: THREE.Vector3, lift: number) =>
    new THREE.QuadraticBezierCurve3(
      from.clone(),
      from.clone().lerp(to, 0.5).setY(Math.max(from.y, to.y) + lift),
      to.clone(),
    );
  const cloud = (
    fx: Effect,
    at: THREE.Vector3,
    y: number,
    n: number,
    colors: string[],
    emissive: string,
    spin: number,
  ) => {
    const g = pivot(fx.root, [at.x, at.y + y, at.z]);
    const geo = new THREE.SphereGeometry(0.45, 18, 12);
    const mats = colors.map((c) => new THREE.MeshLambertMaterial({ color: c, emissive, emissiveIntensity: 0.4 }));
    for (let j = 0; j < n; j += 1) {
      const a = j * 2.4;
      const r = 0.22 + (j / n) * 0.82;
      mesh(g, geo, mats[j % mats.length], [Math.cos(a) * r, (j % 3) * 0.14, Math.sin(a) * r], false).scale.setScalar(
        1.15 - (j / n) * 0.46,
      );
    }
    fx.ticks.push((age, k) => {
      g.scale.setScalar(Math.max(0.001, easeOutBack(age / 0.55) * fade(k)));
      g.rotation.y = age * spin;
    });
  };

  const build: Record<ActiveSpellCast["kind"], (fx: Effect, spell: ActiveSpellCast, c: SpellContext) => void> = {
    water(fx, spell, { target: t }) {
      cloud(fx, t, 2.8, 8, ["#D6ECFC", "#A9D4F5", "#8FC3EE"], "#3F8FE0", 1.3);
      motes(
        fx,
        30,
        "#2F7FE0",
        0.24,
        (i, age, o) => {
          if (age < 0.45) return false;
          o.set(
            t.x + (rnd(i + 1) - 0.5) * 1.2,
            t.y + 2.6 - ((age * 1.5 + rnd(i)) % 1) * 2.45,
            t.z + (rnd(i + 2) - 0.5) * 1.2,
          );
        },
        THREE.NormalBlending,
      );
      for (let j = 0; j < 3; j += 1) ripple(fx, "#8CCBF7", t, 0.65 + j * 0.5, 1.2, 0.25, 1.65);
      motes(fx, 7, "#FFD466", 0.32, (i, age, o) => {
        const u = age - 1.2 - i * 0.12;
        if (u < 0) return false;
        o.set(t.x + Math.cos(i * 0.9) * 0.65, t.y + 0.25 + u * 1.4, t.z + Math.sin(i * 0.9) * 0.65);
      });
      if (spell.brassTier) {
        motes(fx, 26, "#FFC94D", 0.24, (i, age, o) => {
          const a = i * 0.7 + age * 2;
          o.set(
            t.x + Math.cos(a) * (0.45 + (i % 3) * 0.35),
            t.y + 0.35 + ((age * 0.5 + rnd(i)) % 1) * 2.8,
            t.z + Math.sin(a) * (0.45 + (i % 3) * 0.35),
          );
        });
      }
      if (!spell.leveledUp) return;
      fx.life = 4.4;
      const pillar = flat(fx, new THREE.CylinderGeometry(0.46, 0.72, 6.8, 24, 1, true), "#FFD466", t, 3.4);
      fx.ticks.push((age) => {
        const u = clamp01((age - 1) / 3);
        pillar.material.opacity = Math.sin(Math.PI * u) * 0.48;
        pillar.scale.set(1 + Math.sin(age * 9) * 0.06, 1, 1 + Math.sin(age * 9) * 0.06);
        pillar.rotation.y = age * 2;
      });
      motes(fx, 44, "#FFE08A", 0.22, (i, age, o) => {
        const u = (age - 1) * 0.8 - i * 0.022;
        if (u < 0 || u > 1.2) return false;
        const a = i * 0.5 + age * 5;
        o.set(t.x + Math.cos(a) * 0.82, t.y + u * 5.6, t.z + Math.sin(a) * 0.82);
      });
      motes(fx, 36, "#FFB7D5", 0.24, (i, age, o) => {
        const u = age - 1.6;
        if (u < 0) return false;
        const a = rnd(i) * TAU;
        const s = 0.6 + rnd(i + 1) * 1.4;
        o.set(t.x + Math.cos(a) * s * u, t.y + 1.0 + u * (3.2 + rnd(i + 2) * 1.8) - u * u * 2.4, t.z + Math.sin(a) * s * u);
      });
    },
    plant(fx, _spell, { target: t, staff }) {
      const beam = arc(staff, v.copy(t).setY(t.y + 0.3), 2.1);
      vine(fx, beam, "#4FD68A", 0.044, 0, 0.5);
      motes(fx, 18, "#FFD466", 0.22, (i, age, o) => {
        const u = age * 1.9 - i * 0.045;
        if (u < 0 || u > 1) return false;
        o.copy(beam.getPoint(u));
      });
      runeDisc(fx, "#7BE39A", t, 2.2, 0.45, 2.8);
      ripple(fx, "#FFD466", t, 0.55, 0.9, 0.2, 1.45);
      const sprout = pivot(fx.root, [t.x, t.y + 0.22, t.z]);
      const green = toon("#5CCB6B", { emissive: "#2E8B57", emissiveIntensity: 0.6 });
      const leafGeo = new THREE.SphereGeometry(0.14, 14, 10);
      mesh(sprout, new THREE.CapsuleGeometry(0.032, 0.32, 3, 8), green, [0, 0.18, 0]);
      for (const sx of [-1, 1]) {
        const l = mesh(sprout, leafGeo, green, [sx * 0.12, 0.4, 0]);
        l.scale.set(1, 0.3, 0.6);
        l.rotation.z = sx * 0.5;
      }
      fx.ticks.push((age, k) =>
        sprout.scale.setScalar(Math.max(0.001, easeOutBack((age - 0.75) / 0.5) * fade(k) * 1.3)),
      );
    },
    branch(fx, spell, { target: t }) {
      const from = t.clone().setY(t.y + 0.4);
      const arcs = [0, 1, 2].map((j) => {
        const a = j * 2.094 + rnd(spell.id + j) * 1.3;
        return arc(
          from,
          new THREE.Vector3(t.x + Math.cos(a) * 2.5, t.y + 0.14, t.z + Math.sin(a) * 2.5),
          2.1 + j * 0.28,
        );
      });
      arcs.forEach((curve, j) => vine(fx, curve, j === 1 ? "#F2C14E" : "#3FD6C6", 0.04, j * 0.14, 0.75));
      motes(fx, 3, "#FFE08A", 0.38, (i, age, o) => {
        o.copy(arcs[i].getPoint(easeOut((age - i * 0.14) / 0.75)));
      });
      motes(fx, 14, "#7CF0E0", 0.22, (i, age, o) => {
        const a = i * 0.449 + age * 2.6;
        o.set(
          t.x + Math.cos(a) * 1.05,
          t.y + 0.45 + (i % 3) * 0.4 + Math.sin(age * 2 + i) * 0.14,
          t.z + Math.sin(a) * 1.05,
        );
      });
      runeDisc(fx, "#3FD6C6", t, 2.2, 0, -2);
    },
    storm(fx, _spell, { target: t }) {
      cloud(fx, t, 3.9, 13, ["#5B3F8C", "#3F3C80", "#7A5BA8"], "#2A1F5C", -2.4);
      const sunbeam = flat(fx, new THREE.CylinderGeometry(0.1, 0.65, 8.2, 24, 1, true), "#FFD466", t, 4.1);
      fx.ticks.push((age, k) => {
        sunbeam.material.opacity = clamp01((age - 0.9) / 0.4) * fade(k) * 0.55;
        sunbeam.rotation.y = age;
      });
      const compass = runeDisc(fx, "#FFD466", t, 2.4, 0.9, 1.1);
      for (const turn of [0, Math.PI / 2]) {
        mesh(compass, new THREE.CapsuleGeometry(0.012, 1, 2, 6).rotateZ(Math.PI / 2), compass.material, [0, 0, 0], false)
          .rotation.y = turn + Math.PI / 4;
      }
      motes(fx, 22, "#C9A6F0", 0.2, (i, age, o) => {
        const u = (age * 0.7 + rnd(i)) % 1;
        const a = i * 0.6 + age * 4;
        o.set(t.x + Math.cos(a) * (0.28 + u * 1.15), t.y + 3.8 - u * 3.5, t.z + Math.sin(a) * (0.28 + u * 1.15));
      });
    },
    vitality(fx, _spell, { wizard: w, hearth }) {
      for (const [j, at] of [w, hearth].entries()) {
        ripple(fx, "#FFD466", at, 0.1 + j * 0.2, 1.9, 0.4, 11);
        ripple(fx, "#5FDB8E", at, 0.38 + j * 0.2, 1.9, 0.4, 9);
      }
      const dome = flat(fx, new THREE.SphereGeometry(1, 28, 12, 0, TAU, 0, Math.PI / 2), "#FFC94D", w, 0);
      fx.ticks.push((age) => {
        const u = clamp01(age / 1.7);
        dome.scale.setScalar(0.6 + easeOut(u) * 7);
        dome.material.opacity = (1 - u) * 0.3;
      });
      motes(fx, 54, "#FFB347", 0.22, (i, age, o) => {
        const a = rnd(i) * TAU;
        const r = rnd(i + 1) * 9.5 * clamp01(age * 0.9);
        const at = i % 3 ? w : hearth;
        o.set(at.x + Math.cos(a) * r, at.y + 0.2 + ((age * 0.8 + rnd(i + 2)) % 1) * 3.2, at.z + Math.sin(a) * r);
      });
    },
  };

  return {
    cast(spell, ctx) {
      const fx: Effect = { root: new THREE.Group(), age: 0, life: spell.kind === "plant" ? 2.6 : 3.1, ticks: [] };
      build[spell.kind](fx, spell, ctx);
      parent.add(fx.root);
      active.push(fx);
    },
    update(dt) {
      for (let i = active.length - 1; i >= 0; i -= 1) {
        const fx = active[i];
        fx.age += dt;
        for (const tick of fx.ticks) tick(fx.age, fx.age / fx.life);
        if (fx.age < fx.life) continue;
        parent.remove(fx.root);
        disposeTree(fx.root);
        active.splice(i, 1);
      }
    },
  };
}
