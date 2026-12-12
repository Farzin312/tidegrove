import * as THREE from "three";
import type { WayfarerRig } from "../sanctuary-wayfarer";
import { RIG } from "../wayfarer-drape";
import { beat } from "../wayfarer-posture";
import { novaStrike, shots, wardRaise } from "./battle-clock";
import { clamp01, smooth } from "./battle-fx";
import type { BattleEffect } from "./battle-types";

/** A frame can straddle release. Only the part after release belongs to the projectile. */
export function flightStep(previous: number, now: number, release: number) {
  return Math.max(0, now - Math.max(previous, release));
}

// A short compression, a slower displacement, then the weight comes back over
// the feet. Sampling the same clock as the projectile keeps slow frames in phase.
export function battleMotion(fx: BattleEffect, t: number, calm: boolean, guarded: boolean, solo: boolean) {
  const amount = calm ? 0.24 : 1;
  const bolt = fx === "bolt", ward = fx === "ward", nova = fx === "nova", hurt = fx === "hurt";
  const release = nova ? 0.86 : ward ? wardRaise : shots.bolt.release;
  const wind = (bolt || ward || nova) ? beat(t, 0, release - 0.18, release - 0.14, release + 0.01) : 0;
  const thrust = (bolt || nova) ? beat(t, release - 0.15, release, release + 0.1, release + 0.67) : 0;
  const guard = ward ? beat(t, 0.22, wardRaise, 0.82, 1.38) : 0;
  const brace = hurt ? beat(t, 0.31, 0.74, 0.8, 1.04) : 0;
  const attack = hurt ? beat(t, 0, 0.29, 0.32, 0.54) : 0;
  const swing = hurt ? beat(t, 0.3, shots.hurt.release, 0.56, 0.99) : 0;
  const hitAge = bolt ? t - shots.bolt.contact : nova ? t - novaStrike : ward && solo ? t - shots.ward.contact : -1;
  const force = (nova ? 1.35 : ward ? 0.72 : 1) * amount;
  const flinch = beat(hitAge, 0, 0.055, 0.115, 0.46) * force;
  const recoil = (beat(hitAge, 0.025, 0.2, 0.245, 0.64) - 0.09 * beat(hitAge, 0.42, 0.56, 0.58, 0.67)) * force;
  const stagger = hurt ? t - shots.hurt.contact : -1;
  const shock = beat(stagger, 0, 0.065, 0.12, 0.4) * amount * (guarded ? 0.27 : 1);
  const slide = beat(stagger, 0.02, 0.21, 0.26, 0.73) * amount * (guarded ? 0.18 : 1);
  const catchStep = beat(stagger, 0.14, 0.29, 0.33, 0.65) * amount;
  const bow = fx === "lost" ? beat(t, 0, 0.33, 0.41, 0.91) : 0;
  const launch = nova ? clamp01((t - 0.32) / 0.65) : 0;
  return {
    wind, thrust, guard, brace, attack: attack * amount, swing: swing * amount, flinch, recoil, shock, bow,
    drive: ((nova ? 0.34 : 0.45) * thrust - 0.14 * wind + 0.13 * guard) * amount - slide * 0.58,
    hop: calm ? 0 : 1.76 * launch * (1 - launch) + (guarded ? 0 : 0.12 * beat(stagger, 0.02, 0.12, 0.13, 0.26)),
    crouch: Math.max((wind * (nova ? 0.9 : 0.58) * (1 - smooth(launch * 4)) + guard * 0.5 + brace * 0.38) * amount, catchStep * (guarded ? 0.38 : 0.86)),
    lean: (0.31 * thrust - 0.24 * wind + 0.16 * guard + 0.15 * brace + 0.44 * bow) * amount - shock * 0.52 + catchStep * 0.29,
  };
}

/** The shared island rig poses the feet, cloth and gaze first. Work from the
 * actual grip, so changing build or equipment never leaves a stale joint. */
export function battleGesture(rig: WayfarerRig, wind: number, thrust: number, guard: number, shock: number, lean: number, overhead: boolean) {
  const reach = Math.max(wind, thrust, guard, shock);
  if (!reach && !lean) return;
  const elbow = rig.carried.parent?.parent?.parent, arm = elbow?.parent, shoulders = arm?.parent, spine = shoulders?.parent;
  if (!elbow || !arm || !shoulders || !spine || spine.parent?.parent !== rig.group) return;
  spine.rotation.x += lean;
  spine.rotation.y += 0.24 * thrust - 0.32 * wind - 0.18 * shock;
  const balance = shoulders.children.find(joint => joint.position.x === -arm.position.x && joint.position.y === RIG.shoulderY);
  if (balance) {
    balance.rotation.x += -wind * 0.92 + thrust * 0.62 - guard * 1.24 - shock * 0.55;
    balance.rotation.z += wind * 0.32 + thrust * 0.55 + guard * 0.34 + shock * 0.9;
  }
  // Cast overhand, sweep the tool down the sightline and keep the off
  // shoulder open. A ward holds the shaft upright between the two actors.
  const grip = toolTilt.copy(arm.quaternion).multiply(elbow.quaternion).multiply(rig.carried.quaternion);
  const raise = overhead ? -2.28 : -1.38;
  arm.rotation.x += (raise - arm.rotation.x) * wind + (-1.38 - arm.rotation.x) * thrust - 0.68 * guard + 0.38 * shock;
  arm.rotation.z -= 0.34 * wind + 0.22 * shock;
  elbow.rotation.x += (overhead ? 0.57 : -0.33) * wind + 0.89 * thrust + 0.14 * guard - 0.34 * shock;
  const pitch = -wind * (overhead ? 0.14 : 0.47) + thrust * (overhead ? 1.34 : 1.18) + guard * 0.18 - shock * 0.58;
  // Undo the new shoulder and elbow rotation before setting tool pitch.
  rig.carried.quaternion.copy(arm.quaternion).multiply(elbow.quaternion).invert();
  rig.carried.quaternion.multiply(grip).multiply(sweep.setFromEuler(toolAngles.set(pitch - lean, 0, guard * 0.52)));
}
const toolAngles = new THREE.Euler(), toolTilt = new THREE.Quaternion(), sweep = new THREE.Quaternion();
