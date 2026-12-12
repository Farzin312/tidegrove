/**
 * Tidegrove Sanctuary — the four living companions as articulated 3D rigs, sculpted after their storybook art:
 *  - Sproutling: a round leaf-bud sprite with a petal skirt, straw hat with gingham band and bow, a two-leaf sprout, and an oil lantern.
 *  - Pip the Bee: a plush striped bumblebee with a brown fuzzy crown, curled antennae, glassy wings and a leather satchel.
 *  - Bramble the Crow: slate feathers, brass flying goggles, a red-and-gold knitted scarf and a brass compass held in the wing.
 *  - Barnaby the Mole: velvet fur, round gold spectacles, a green plaid waistcoat, a paper-wrapped bulb and an oil lantern.
 * Every rig stands exactly 1 unit tall with its lowest point on y = 0, faces +Z, and is driven by a `CritterPose`.
 */
import * as THREE from "three";
import { limb, mesh, pivot, toon, type Vec3Tuple } from "./sanctuary-kit";
import { compassTexture } from "./sanctuary-geom";
import type { CritterPose, CritterSpecies } from "./companion-brain";
import {
  Spring, TAU, beeStripeTexture, nub, blush, eye, faceMats, ginghamTexture, hanger, lantern, leafGeo, normalise, onBall, plaidTexture,
  plush, poseSkeleton, scarfTexture, skeleton, smile, type Skeleton, type SkeletonTuning,
} from "./companion-rig-kit";

export interface CritterRig {
  species: CritterSpecies;
  /** Place / face this group; the rig is 1 unit tall, so scale it to the wanted height. */
  root: THREE.Group;
  /** Apply a pose; `dt` drives wings, springs and pendulums. */
  apply(p: CritterPose, dt: number, t: number): void;
}

const side2 = [1, -1] as const;
const ds = THREE.DoubleSide;

function finish(species: CritterSpecies, sk: Skeleton, tuning: SkeletonTuning, extra: (p: CritterPose, dt: number, t: number) => void): CritterRig {
  normalise(sk);
  sk.root.name = `companion-${species}`;
  for (const leg of sk.legs) leg.name = "leg";
  return {
    species, root: sk.root,
    apply(p, dt, t) { poseSkeleton(sk, p, tuning); extra(p, dt, t); },
  };
}

function limbArm(sk: Skeleton, i: 0 | 1, at: Vec3Tuple, mat: THREE.Material, upper: Vec3Tuple, hand: { mat: THREE.Material; r: Vec3Tuple; y: number }): THREE.Group {
  const arm = pivot(sk.hips, at);
  nub(arm, mat, [0, -upper[1] * 0.7, 0], upper, false);
  nub(arm, hand.mat, [0, hand.y, 0.01], hand.r, false);
  sk.arms[i] = arm;
  return pivot(arm, [0, hand.y - hand.r[1] * 0.6, 0.012]);
}

// ───────────────────────── Sproutling ─────────────────────────
function buildSproutling(): CritterRig {
  const green = toon("#86B84E"), deep = toon("#5F9A3C", { side: ds }), light = toon("#A6CF63", { side: ds });
  const straw = toon("#DDB46C"), strawDeep = toon("#BA8D4E"), band = toon("#FFFFFF", { map: ginghamTexture(), side: ds }), iron = toon("#4A3A30");
  const face = faceMats("#5B3219");
  const sk = skeleton(0.17, 0.17);
  sk.legs = side2.map((s) => {
    const leg = pivot(sk.body, [s * 0.1, 0.17, 0]);
    nub(leg, green, [0, -0.07, 0], [0.07, 0.09, 0.075]);
    nub(leg, green, [0, -0.125, 0.026], [0.075, 0.045, 0.1], false);
    return leg;
  }) as [THREE.Group, THREE.Group];
  mesh(sk.hips, plush(0.03, 6, 1), green, [0, 0.13, 0]).scale.set(0.25, 0.19, 0.23);
  const petal = leafGeo(0.19, 0.3, 0.5, 0.06);
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * TAU + 0.22, lp = pivot(sk.hips, [Math.sin(a) * 0.235, -0.03, Math.cos(a) * 0.215]);
    lp.rotation.set(0, a, 0);
    mesh(lp, petal, i % 2 ? deep : light, [0, 0, 0], false).rotation.x = -0.12;
  }
  sk.head = pivot(sk.hips, [0, 0.2, 0]);
  const hc: Vec3Tuple = [0, 0.15, 0.01], hr: Vec3Tuple = [0.27, 0.24, 0.245];
  mesh(sk.head, plush(0.025, 5, 2), toon("#D0D77C"), hc).scale.set(...hr);
  sk.eyes = side2.map((s) => eye(sk.head, hc, hr, s * 0.36, 0.02, 0.052, face));
  for (const s of side2) blush(sk.head, hc, hr, s * 0.56, -0.22, 0.05, face);
  const m = onBall(hc, hr, 0, -0.32, 0.004);
  sk.mouth = smile(sk.head, m.at, m.n, 0.034, face);
  // Folded leaf collar frames the pale face just as it does in the ink portrait.
  for (const side of side2) {
    const collar = pivot(sk.hips, [side * 0.024, 0.115, 0.232]);
    collar.rotation.set(-0.32, side * 0.4, -side * 0.88);
    mesh(collar, leafGeo(0.155, 0.31, 0.42, 0.08), deep, [0, 0, 0], false);
  }
  // Straw hat with a gingham band and bow, sprout poking through the crown.
  const hat = pivot(sk.head, [0, 0.33, -0.01]);
  hat.rotation.set(-0.08, 0, 0.14);
  mesh(hat, new THREE.LatheGeometry([[0.1, 0.012], [0.22, 0.008], [0.31, -0.006], [0.352, -0.024], [0.348, -0.032], [0.3, -0.018], [0.2, -0.008], [0.1, -0.004], [0.1, 0.012]].map(([x, y]) => new THREE.Vector2(x, y)), 40), straw);
  mesh(hat, new THREE.LatheGeometry([[0.166, 0], [0.158, 0.06], [0.135, 0.108], [0.08, 0.128], [0.001, 0.132]].map(([x, y]) => new THREE.Vector2(x, y)), 32), strawDeep, [0, 0, 0], false);
  mesh(hat, new THREE.CylinderGeometry(0.162, 0.17, 0.042, 28, 1, true), band, [0, 0.022, 0], false);
  const bow = pivot(hat, [-0.165, 0.025, 0.02]);
  for (const s of side2) nub(bow, band, [0, s * 0.026, s * 0.012], [0.014, 0.03, 0.042], false).rotation.x = s * 0.5;
  nub(bow, band, [0, 0, 0], 0.016, false);
  const sprout = pivot(hat, [0, 0.12, 0]);
  mesh(sprout, limb([[0, 0, 0], [0.012, 0.05, 0], [0, 0.1, 0.01]], (u) => 0.013 * (1 - 0.4 * u), 8, 6), green, [0, 0, 0], false);
  const sproutLeaves = side2.map((s) => {
    const lf = pivot(sprout, [0, 0.098, 0.01]);
    lf.rotation.z = -s * 1.0;
    mesh(lf, leafGeo(0.11, 0.18, 0.45, 0.1), light, [0, 0, 0], false);
    return lf;
  });
  // Stubby arms; the right hand carries the lantern.
  limbArm(sk, 0, [0.22, 0.17, 0.03], green, [0.055, 0.1, 0.055], { mat: green, r: [0.05, 0.05, 0.05], y: -0.15 });
  const handR = limbArm(sk, 1, [-0.22, 0.17, 0.03], green, [0.055, 0.1, 0.055], { mat: green, r: [0.05, 0.05, 0.05], y: -0.15 });
  const lamp = lantern(handR, iron, 1.35);
  const swing = hanger(lamp.root, [sk.hips, sk.arms[1]]);
  const leafSpring = new Spring(), headPrev = { yaw: 0, pitch: 0 };
  return finish("sproutling", sk, { armRest: 0.4, armSpan: 2.3, armSwing: 0.55, legSwing: 0.75, footLift: 0.02, sitDrop: 0.13, sitLeg: 1.25, bob: 0.025, walkLean: 0.12, waddle: 0.07 }, (p, dt, t) => {
    if (dt > 0) leafSpring.kick(-((p.headYaw - headPrev.yaw) + (p.headPitch - headPrev.pitch)) * 1.6);
    headPrev.yaw = p.headYaw; headPrev.pitch = p.headPitch;
    const flutter = leafSpring.step(Math.sin(t * 2.1) * 0.06 - p.lift * 1.5, dt);
    sproutLeaves.forEach((lf, i) => { lf.rotation.z = -side2[i] * (1.0 + flutter * (i ? 1 : 0.8)); });
    swing(dt, Math.sin(p.stride) * p.step);
    lamp.light(p.prop, t);
  });
}

// ───────────────────────── Pip the Bee ─────────────────────────
function buildPip(): CritterRig {
  const yellow = toon("#F6D36A"), brown = toon("#6A4A2E"), stripes = toon("#FFFFFF", { map: beeStripeTexture() });
  const leather = toon("#9A633A"), leatherDeep = toon("#6E4226"), gold = toon("#E7B652", { emissive: "#6B4500", emissiveIntensity: 0.25 });
  const wingMat = new THREE.MeshLambertMaterial({ color: "#E4F3FB", emissive: "#BFDDF0", emissiveIntensity: 0.35, transparent: true, opacity: 0.55, side: ds, depthWrite: false });
  const bloom = toon("#6E8FE0"), stem = toon("#6FA85A"), face = faceMats("#5A3017");
  const sk = skeleton(0.2, 0.12);
  sk.legs = side2.map((s) => {
    const leg = pivot(sk.body, [s * 0.06, 0.12, 0.03]);
    nub(leg, brown, [0, -0.05, 0], [0.024, 0.062, 0.024], false);
    return leg;
  }) as [THREE.Group, THREE.Group];
  const abdomen = mesh(sk.hips, plush(0.04, 9, 3), stripes, [0, 0.1, -0.04]);
  abdomen.scale.set(0.23, 0.25, 0.23);
  abdomen.rotation.x = 0.28;
  mesh(sk.hips, plush(0.06, 11, 4), brown, [0, 0.27, 0], false).scale.set(0.175, 0.09, 0.165);
  sk.head = pivot(sk.hips, [0, 0.3, 0.02]);
  const hc: Vec3Tuple = [0, 0.15, 0.02], hr: Vec3Tuple = [0.24, 0.215, 0.22];
  mesh(sk.head, plush(0.02, 6, 5), yellow, hc).scale.set(...hr);
  mesh(sk.head, plush(0.06, 10, 6), brown, [0, 0.185, -0.035], false).scale.set(0.25, 0.215, 0.215);
  sk.eyes = side2.map((s) => eye(sk.head, hc, hr, s * 0.34, 0.02, 0.05, face));
  for (const s of side2) blush(sk.head, hc, hr, s * 0.58, -0.2, 0.05, face);
  const m = onBall(hc, hr, 0, -0.32, 0.004);
  sk.mouth = smile(sk.head, m.at, m.n, 0.032, face);
  const antennae = side2.map((s) => {
    const ap = pivot(sk.head, [s * 0.07, 0.35, 0.03]);
    mesh(ap, limb([[0, 0, 0], [s * 0.02, 0.06, 0.01], [s * 0.05, 0.12, 0], [s * 0.09, 0.15, -0.005], [s * 0.118, 0.13, 0], [s * 0.1, 0.108, 0.005]], (u) => 0.011 * (1 - 0.25 * u), 18, 6), brown, [0, 0, 0], false);
    return ap;
  });
  // Arms out like the art; wings at the back of the thorax.
  limbArm(sk, 0, [0.19, 0.22, 0.07], brown, [0.04, 0.07, 0.04], { mat: brown, r: [0.034, 0.03, 0.034], y: -0.1 });
  limbArm(sk, 1, [-0.19, 0.22, 0.07], brown, [0.04, 0.07, 0.04], { mat: brown, r: [0.034, 0.03, 0.034], y: -0.1 });
  const upperWing = leafGeo(0.25, 0.42, 0.08, 0.05), lowerWing = leafGeo(0.17, 0.27, 0.08, 0.05);
  const wings = side2.flatMap((s) => [[upperWing, 0.85, 0], [lowerWing, 1.7, 0.45]].map(([geo, out, lag]) => {
    const w = pivot(sk.hips, [s * 0.085, 0.3, -0.13]);
    const blade = mesh(w, geo as THREE.BufferGeometry, wingMat, [0, 0, 0], false);
    blade.rotation.z = -s * (out as number);
    blade.renderOrder = 3;
    return { w, s, lag: lag as number };
  }));
  // Leather satchel on the left hip with a strap across the chest and a sprig of forget-me-nots.
  const strapTilt = pivot(sk.hips, [0, 0.16, 0]);
  strapTilt.rotation.z = 0.95;
  mesh(strapTilt, new THREE.TorusGeometry(0.245, 0.011, 6, 40), leatherDeep, [0, 0, 0], false).rotation.x = Math.PI / 2;
  const bag = pivot(sk.hips, [0.18, 0.02, 0.1]);
  bag.rotation.y = 0.65;
  nub(bag, leather, [0, 0, 0], [0.1, 0.075, 0.05], false);
  const flap = pivot(bag, [0, 0.06, 0.012]);
  nub(flap, leatherDeep, [0, -0.025, 0.04], [0.1, 0.04, 0.02], false);
  nub(flap, gold, [0, -0.05, 0.06], [0.016, 0.014, 0.008], false);
  for (const [x, h] of [[-0.03, 0.09], [0.0, 0.11]] as const) {
    mesh(bag, limb([[x, 0.03, -0.01], [x - 0.01, 0.03 + h * 0.6, -0.01], [x - 0.02, 0.03 + h, -0.005]], () => 0.005, 6, 5), stem, [0, 0, 0], false);
    nub(bag, bloom, [x - 0.02, 0.03 + h, -0.005], 0.017, false);
  }
  const antSpring = new Spring();
  let wingClock = 0, liftPrev = 0;
  return finish("pip", sk, { armRest: 0.62, armSpan: 1.8, armSwing: 0.15, legSwing: 0.3, footLift: 0, sitDrop: 0, sitLeg: 0.4, bob: 0, walkLean: 0.2, waddle: 0 }, (p, dt, t) => {
    wingClock += dt * TAU * 8.5 * Math.max(0.15, p.wingRate);
    const amp = 0.35 + 0.3 * Math.min(1.5, p.wingRate);
    for (const { w, s, lag } of wings) { w.rotation.set(-0.35, s * (0.25 + Math.sin(wingClock - lag) * amp), 0); }
    if (dt > 0) antSpring.kick(-(p.lift - liftPrev) * 9);
    liftPrev = p.lift;
    const bob = antSpring.step(p.headPitch * 0.4 + Math.sin(t * 2.7) * 0.05, dt);
    antennae.forEach((a, i) => { a.rotation.set(-0.15 + bob, 0, side2[i] * (0.1 + bob * 0.4)); });
    sk.legs.forEach((l, i) => { l.rotation.x = 0.35 + Math.sin(t * 3 + i) * 0.12 + p.step * 0.5; });
    flap.rotation.x = -p.prop * 0.9;
  });
}

// ───────────────────────── Bramble the Crow ─────────────────────────
function buildBramble(): CritterRig {
  const slate = toon("#3D434C"), slateDeep = toon("#2C3038"), belly = toon("#566070"), beak = toon("#2F3137"), shin = toon("#857B73");
  const brass = toon("#D8A84E", { emissive: "#6B4500", emissiveIntensity: 0.3 }), strapMat = toon("#6B3F24"), knit = toon("#FFFFFF", { map: scarfTexture() });
  const lens = toon("#BFE3EE", { emissive: "#5F8FA8", emissiveIntensity: 0.4 }), needle = new THREE.MeshBasicMaterial({ color: "#C0392B" });
  const dial = new THREE.MeshBasicMaterial({ map: compassTexture() }), face = faceMats("#7A4316");
  const sk = skeleton(0.16, 0.15);
  sk.legs = side2.map((s) => {
    const leg = pivot(sk.body, [s * 0.065, 0.15, 0]);
    mesh(leg, limb([[0, 0.02, 0], [0, -0.07, 0.005], [0, -0.136, 0.012]], () => 0.014, 6, 6), shin, [0, 0, 0], false);
    for (const [dx, dz] of [[-0.03, 0.055], [0, 0.065], [0.03, 0.055], [0, -0.035]] as const) {
      mesh(leg, limb([[0, -0.138, 0.012], [dx * 0.6, -0.143, 0.012 + dz * 0.6], [dx, -0.143, 0.012 + dz]], (u) => 0.008 * (1 - 0.5 * u), 5, 5), shin, [0, 0, 0], false);
    }
    return leg;
  }) as [THREE.Group, THREE.Group];
  mesh(sk.hips, plush(0.05, 5, 7), slate, [0, 0.16, -0.02]).scale.set(0.21, 0.24, 0.23);
  mesh(sk.hips, plush(0.04, 7, 8), belly, [0, 0.13, 0.1], false).scale.set(0.16, 0.19, 0.12);
  const tail = pivot(sk.hips, [0, 0.07, -0.2]);
  tail.rotation.x = 0.55;
  for (const a of [-0.28, 0, 0.28]) { const f = nub(tail, slateDeep, [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12], [0.045, 0.012, 0.15], false); f.rotation.y = a; }
  // Folded wings; the right one holds the brass compass.
  sk.arms = side2.map((s) => {
    const w = pivot(sk.hips, [s * 0.19, 0.29, -0.01]);
    nub(w, slate, [s * 0.015, -0.12, -0.03], [0.06, 0.19, 0.15], false).rotation.x = 0.25;
    nub(w, slateDeep, [s * 0.02, -0.25, -0.09], [0.04, 0.13, 0.07], false).rotation.x = 0.5;
    return w;
  }) as [THREE.Group, THREE.Group];
  const compass = pivot(sk.arms[1], [-0.02, -0.27, 0.08]);
  mesh(compass, new THREE.CylinderGeometry(0.012, 0.015, 0.1, 10), brass, [0, 0.03, 0], false);
  const disc = pivot(compass, [0, 0.13, 0.01]);
  mesh(disc, new THREE.CylinderGeometry(0.075, 0.075, 0.02, 28), brass, [0, 0, 0], false).rotation.x = Math.PI / 2;
  mesh(disc, new THREE.CircleGeometry(0.063, 28), dial, [0, 0, 0.0115], false);
  const spin = pivot(disc, [0, 0, 0.014]);
  nub(spin, needle, [0, 0.022, 0], [0.008, 0.03, 0.003], false);
  mesh(disc, limb([[0, 0.075, 0], [0, 0.12, 0], [0, 0.15, 0]], () => 0.005, 4, 5), brass, [0, 0, 0], false);
  nub(disc, brass, [0, 0.15, 0], [0.05, 0.007, 0.007], false);
  nub(disc, brass, [0.05, 0.15, 0], [0.012, 0.014, 0.004], false);
  // Head with a heavy beak, crest feathers, goggles pushed up on the brow.
  sk.head = pivot(sk.hips, [0, 0.34, 0.03]);
  const hc: Vec3Tuple = [0, 0.14, 0.02], hr: Vec3Tuple = [0.19, 0.18, 0.185];
  mesh(sk.head, plush(0.04, 6, 9), slate, hc).scale.set(...hr);
  for (const [dx, tiltX, tiltZ] of [[-0.04, -0.7, 0.3], [0.01, -0.5, -0.1], [0.05, -0.8, -0.35]] as const) {
    const f = nub(sk.head, slateDeep, [dx, 0.3, -0.06], [0.024, 0.07, 0.02], false); f.rotation.set(tiltX, 0, tiltZ);
  }
  sk.eyes = side2.map((s) => eye(sk.head, hc, hr, s * 0.42, 0.16, 0.05, face));
  for (const s of side2) blush(sk.head, hc, hr, s * 0.6, -0.1, 0.04, face);
  const profile = [[0.0005, 0], [0.06, 0], [0.062, 0.03], [0.05, 0.09], [0.028, 0.15], [0.004, 0.2]].map(([x, y]) => new THREE.Vector2(x, y));
  const beakAt = onBall(hc, hr, 0, -0.08, -0.03);
  const beakRoot = pivot(sk.head, [beakAt.at.x, beakAt.at.y, beakAt.at.z]);
  const upper = mesh(beakRoot, new THREE.LatheGeometry(profile, 16).rotateX(Math.PI / 2), beak, [0, 0.008, 0], false);
  upper.scale.set(1, 0.62, 1);
  const jaw = pivot(beakRoot, [0, -0.012, -0.01]);
  mesh(jaw, new THREE.LatheGeometry(profile, 14).rotateX(Math.PI / 2), beak, [0, 0, 0], false).scale.set(0.82, 0.36, 0.78);
  const goggles = pivot(sk.head, [0, 0.2, 0]);
  mesh(goggles, new THREE.TorusGeometry(0.188, 0.016, 8, 40), strapMat, [0, 0, 0], false).rotation.x = Math.PI / 2 - 0.35;
  for (const s of side2) {
    const g = pivot(sk.head, [s * 0.068, 0.262, 0.14]);
    g.rotation.set(Math.PI / 2 - 0.75, 0, -s * 0.2);
    mesh(g, new THREE.CylinderGeometry(0.05, 0.056, 0.04, 20, 1, true), brass, [0, 0, 0], false);
    mesh(g, new THREE.TorusGeometry(0.05, 0.008, 6, 20), brass, [0, 0.02, 0], false).rotation.x = Math.PI / 2;
    mesh(g, new THREE.CircleGeometry(0.046, 20), lens, [0, 0.018, 0], false).rotation.x = -Math.PI / 2;
  }
  // Knitted scarf with two trailing tails.
  const scarf = pivot(sk.hips, [0, 0.33, 0]);
  mesh(scarf, new THREE.TorusGeometry(0.15, 0.045, 10, 30), knit, [0, 0, 0], false).rotation.x = Math.PI / 2 + 0.12;
  const tails = [[0.07, 0.0, 0.25], [0.11, -0.01, -0.2]].map(([x, z, yaw]) => {
    const tp = pivot(scarf, [x, -0.02, 0.12 + z]);
    tp.rotation.y = yaw;
    mesh(tp, limb([[0, 0, 0], [0.02, -0.06, 0.03], [0.04, -0.14, 0.02]], (u, a) => 0.032 * (1 - 0.15 * u) * (0.4 + 0.6 * Math.abs(Math.cos(a))), 8, 10), knit, [0, 0, 0], false);
    return tp;
  });
  const tailSpring = new Spring();
  let flapClock = 0, needleAngle = 0, prevTurn = 0, prevLift = 0;
  return finish("bramble", sk, { armRest: 0.08, armSpan: 1.9, armSwing: 0.1, legSwing: 0.55, footLift: 0.02, sitDrop: 0.07, sitLeg: 0, bob: 0.015, walkLean: 0.15, waddle: 0.06 }, (p, dt, t) => {
    flapClock += dt * TAU * 3.4 * Math.max(0.3, p.wingRate);
    const flap = Math.max(0, p.wingSpread - 0.35) / 0.65 * 0.85 * Math.sin(flapClock);
    sk.arms.forEach((w, i) => { w.rotation.z += side2[i] * (p.wingSpread * 0.35 + flap); w.rotation.y = side2[i] * p.wingSpread * 0.2; });
    // Like the storybook art, the compass is held up in front of the chest unless the wings open.
    const hold = 1 - Math.min(1, p.wingSpread * 1.5);
    sk.arms[1].rotation.x -= 0.75 * hold;
    sk.arms[1].rotation.z += 0.32 * hold;
    jaw.rotation.x = Math.min(1, p.mouth) * 0.5;
    needleAngle += dt * (p.prop * 7 + 0.2);
    spin.rotation.z = Math.sin(needleAngle) * (0.25 + p.prop * 1.4);
    if (dt > 0) tailSpring.kick(-((p.turn - prevTurn) * 2 + (p.lift - prevLift) * 8));
    prevTurn = p.turn; prevLift = p.lift;
    const sway = tailSpring.step(Math.sin(t * 1.9) * 0.05 + p.step * 0.25, dt);
    tails.forEach((tp, i) => { tp.rotation.x = -sway * (i ? 0.8 : 1); tp.rotation.z = sway * 0.5; });
    tail.rotation.x = 0.55 - p.sit * 0.25 + Math.sin(t * 1.3) * 0.03;
  });
}

// ───────────────────────── Barnaby the Mole ─────────────────────────
function buildBarnaby(): CritterRig {
  const fur = toon("#996B4B"), furLight = toon("#D6AA7C"), pink = toon("#E9A39A"), vest = toon("#FFFFFF", { map: plaidTexture(), side: ds });
  const gold = toon("#E3B556", { emissive: "#6B4500", emissiveIntensity: 0.3 }), iron = toon("#4A3A30"), paper = toon("#EFE1C4", { side: ds });
  const bulbMat = toon("#B58ED0"), sprout = toon("#7DB35C", { side: ds }), glass = new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.16, depthWrite: false });
  const face = faceMats("#3D2414");
  const sk = skeleton(0.1, 0.09);
  sk.legs = side2.map((s) => {
    const leg = pivot(sk.body, [s * 0.1, 0.09, 0.02]);
    nub(leg, fur, [0, -0.02, 0], [0.07, 0.06, 0.07], false);
    nub(leg, pink, [0, -0.062, 0.06], [0.065, 0.028, 0.11], false);
    return leg;
  }) as [THREE.Group, THREE.Group];
  mesh(sk.hips, plush(0.035, 6, 10), fur, [0, 0.2, 0]).scale.set(0.29, 0.3, 0.25);
  mesh(sk.hips, plush(0.03, 7, 11), furLight, [0, 0.17, 0.07], false).scale.set(0.22, 0.24, 0.2);
  const vestGeo = new THREE.SphereGeometry(1, 32, 14, Math.PI / 2 + 0.36, TAU - 0.72, Math.PI * 0.25, Math.PI * 0.42);
  mesh(sk.hips, vestGeo, vest, [0, 0.2, 0], false).scale.set(0.302, 0.312, 0.262);
  for (const th of [0.38, 0.47, 0.56]) {
    const phi = Math.PI / 2 - 0.4, theta = Math.PI * th;
    nub(sk.hips, gold, [-Math.cos(phi) * Math.sin(theta) * 0.31, 0.2 + Math.cos(theta) * 0.32, Math.sin(phi) * Math.sin(theta) * 0.27], 0.014, false);
  }
  nub(sk.hips, fur, [0, 0.04, -0.24], [0.04, 0.035, 0.05], false);
  sk.head = pivot(sk.hips, [0, 0.43, 0.02]);
  const hc: Vec3Tuple = [0, 0.13, 0], hr: Vec3Tuple = [0.22, 0.2, 0.2];
  mesh(sk.head, plush(0.035, 6, 12), fur, hc).scale.set(...hr);
  // The cheek ruff and swept forelock keep Barnaby recognisable at speaking distance.
  for (const s of side2) {
    nub(sk.head, furLight, [s * 0.065, 0.063, 0.126], [0.108, 0.085, 0.072], false);
  }
  for (const offset of [-0.03, 0.01, 0.045]) {
    mesh(sk.head, limb([[offset - 0.04, 0.301, 0.06], [offset, 0.329, 0.034],
      [offset + 0.057, 0.348 - Math.abs(offset) * 0.4, 0]], u => 0.022 * (1 - u) + 0.001, 6, 5), fur, [0, 0, 0], false);
  }
  const snout = nub(sk.head, furLight, [0, 0.07, 0.17], [0.085, 0.07, 0.12], false);
  const nose = nub(sk.head, pink, [0, 0.095, 0.29], [0.04, 0.032, 0.03], false);
  for (const s of side2) nub(sk.head, fur, [s * 0.16, 0.24, -0.05], [0.04, 0.03, 0.025], false);
  sk.eyes = side2.map((s) => eye(sk.head, hc, hr, s * 0.33, 0.27, 0.038, face));
  for (const s of side2) blush(sk.head, hc, hr, s * 0.58, -0.11, 0.046, face);
  sk.mouth = smile(sk.head, new THREE.Vector3(0, 0.025, 0.235), new THREE.Vector3(0, -0.35, 1).normalize(), 0.03, face);
  for (const s of side2) {
    const { at, n } = onBall(hc, hr, s * 0.33, 0.27, 0.02);
    const g = pivot(sk.head, [at.x, at.y, at.z]);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    mesh(g, new THREE.TorusGeometry(0.058, 0.0075, 6, 26), gold, [0, 0, 0], false);
    mesh(g, new THREE.CircleGeometry(0.055, 22), glass, [0, 0, -0.002], false);
    mesh(sk.head, limb([[at.x + s * 0.055, at.y, at.z - 0.01], [s * 0.2, at.y + 0.005, 0.05], [s * 0.19, at.y - 0.01, -0.06]], () => 0.005, 6, 5), gold, [0, 0, 0], false);
  }
  const bridgeAt = onBall(hc, hr, 0, 0.3, 0.035);
  mesh(sk.head, new THREE.TorusGeometry(0.026, 0.006, 5, 10, Math.PI), gold, [bridgeAt.at.x, bridgeAt.at.y - 0.012, bridgeAt.at.z], false);
  // Paws: the left cradles the paper-wrapped bulb, the right carries the lantern.
  const handL = limbArm(sk, 0, [0.26, 0.33, 0.05], fur, [0.065, 0.13, 0.07], { mat: pink, r: [0.05, 0.045, 0.055], y: -0.2 });
  const handR = limbArm(sk, 1, [-0.26, 0.33, 0.05], fur, [0.065, 0.13, 0.07], { mat: pink, r: [0.05, 0.045, 0.055], y: -0.2 });
  const bundle = pivot(handL, [-0.02, 0.0, 0.05]);
  bundle.rotation.set(0.1, 0, 0.5);
  mesh(bundle, new THREE.LatheGeometry([[0.012, -0.05], [0.05, 0], [0.08, 0.06], [0.085, 0.07]].map(([x, y]) => new THREE.Vector2(x, y)), 14), paper, [0, 0, 0], false);
  nub(bundle, bulbMat, [0, 0.045, 0], [0.055, 0.06, 0.055], false);
  mesh(bundle, limb([[0, 0.09, 0], [0.004, 0.12, 0], [0, 0.14, 0.004]], (u) => 0.018 * (1 - u) + 0.002, 6, 6), bulbMat, [0, 0, 0], false);
  for (const s of side2) { const lf = pivot(bundle, [0, 0.13, 0]); lf.rotation.z = -s * 0.5; mesh(lf, leafGeo(0.035, 0.07, 0.4, 0.08), sprout, [0, 0, 0], false); }
  const lamp = lantern(handR, iron, 1.3);
  const swing = hanger(lamp.root, [sk.hips, sk.arms[1]]);
  return finish("barnaby", sk, { armRest: 0.3, armSpan: 2.0, armSwing: 0.4, legSwing: 0.55, footLift: 0.02, sitDrop: 0.08, sitLeg: 0.9, bob: 0.02, walkLean: 0.08, waddle: 0.1 }, (p, dt, t) => {
    // The bulb is cradled against the chest, as in the art.
    sk.arms[0].rotation.x -= 0.55;
    sk.arms[0].rotation.z -= 0.42;
    swing(dt, Math.sin(p.stride) * p.step);
    lamp.light(p.prop, t);
    const sniff = 1 + Math.max(0, Math.sin(t * 11)) * 0.08 * (0.3 + Math.max(0, p.headPitch) * 2);
    nose.scale.set(0.04 * sniff, 0.032 * sniff, 0.03);
    snout.rotation.x = Math.sin(t * 11) * 0.02;
  });
}

const BUILDERS: Record<CritterSpecies, () => CritterRig> = { sproutling: buildSproutling, pip: buildPip, bramble: buildBramble, barnaby: buildBarnaby };

/** Builds a fresh articulated companion rig (1 unit tall, feet on y = 0, facing +Z). */
export function buildCritter(species: CritterSpecies): CritterRig {
  return BUILDERS[species]();
}

/** Companion species from a storybook art path (`/art/companion-pip.webp` → `pip`), or null if none matches. */
export function speciesFromArt(path: string): CritterSpecies | null {
  const m = /(sproutling|pip|bramble|barnaby)/i.exec(path);
  return m ? (m[1].toLowerCase() as CritterSpecies) : null;
}
