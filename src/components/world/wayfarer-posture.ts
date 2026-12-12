import * as THREE from "three";
import type { Joint } from "./wayfarer-attire";
import { RIG } from "./wayfarer-drape";
import { TAU, clamp01, ramp, smooth01 } from "./wayfarer-forms";

export interface IslandMotion {
  /** Ground speed in world units per second, after collisions. */
  strideSpeed?: number;
  reverse?: boolean;
  /** Signed turn rate in radians per second. */
  turn?: number;
  calm?: boolean;
}

export const beat = (t: number, start: number, peak: number, release: number, end: number) =>
  ramp(t, start, peak) * (1 - ramp(t, release, end));

const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const mix = THREE.MathUtils.lerp;

/** A cycle starts at mid-stance on the left boot. During support, z recedes by
 * exactly the distance travelled. Round both ends of the return so the ankle
 * is already travelling backwards at heel strike. */
function boot(cycle: number, stride: number, running: number, weight: number) {
  const reach = 0.31, support = Math.min(0.59, 2 * reach / stride);
  const u = (cycle + support / 2) % 1;
  const swing = clamp01((u - support) / (1 - support));
  const arc = Math.sin(Math.PI * swing);
  const forward = stride * (support / 2 - u + smooth01(swing));
  const z = Math.abs(forward) <= reach ? forward : Math.sign(forward) * (reach + 0.085 * Math.tanh((Math.abs(forward) - reach) / 0.085));
  // The heel lifts before the toe leaves the ground, then the toe clears
  // the path and turns up just before the next heel strike.
  const push = ramp(u, support * (0.7 - 0.12 * running), support + 0.065 * running) * (1 - ramp(swing, 0.1, 0.64));
  const heel = 1 - ramp(u, 0, support * (0.2 + 0.07 * running)) + ramp(swing, 0.72, 1);
  return {
    z: z * weight,
    pitch: ((0.29 + 0.17 * running) * push - 0.14 * heel) * weight,
    lift: arc * arc * (0.115 + running * 0.16) * weight,
  };
}

/** Keep the stride clock local to each actor. Idle beats restart after travel,
 * so stopping never drops the traveller into the middle of a gesture. */
export function islandPosture() {
  let cycle = 0, travel = 0, turn = 0, rest = 0, pace = 0, attention = 0;
  let listen = 0, survey = 0, check = 0, shift = 0, running = 0, stride = 0.56;
  return (dt: number, motion: IslandMotion, scale: number, speed: number, busy: boolean, target: boolean) => {
    const velocity = Math.max(0, (motion.strideSpeed ?? speed * 2.7 * scale) / Math.max(scale, 0.001));
    // A collision can cut speed to zero in one frame. Keep the returning boot
    // and the hand on the staff from jumping straight to the resting pose.
    const response = damp(15, dt);
    const targetStride = Math.min(3.35, 0.56 + velocity * 0.45);
    stride += (targetStride - stride) * response;
    running += (ramp(velocity, 2.65, 5.9) - running) * response;
    travel += (ramp(velocity, 0.02, 0.66) - travel) * damp(16, dt);
    pace += (speed * travel - pace) * damp(13, dt);
    turn += (THREE.MathUtils.clamp((motion.turn ?? 0) / 4, -1, 1) - turn) * damp(9, dt);
    // Pivot one foot at a time when turning to face a nearby visitor.
    const pivot = Math.abs(turn) * (1 - travel);
    cycle = (cycle + 1 + (motion.reverse ? -1 : 1) * dt * Math.min(2.24, velocity / targetStride + 1.55 * pivot)) % 1;
    attention += ((target ? 1 : 0) - attention) * damp(6, dt);
    rest = busy || velocity > 0.16 || pivot > 0.24 ? 0 : rest + dt;
    const quiet = motion.calm ? 0 : 1;
    const t = rest % 19, idle = ramp(rest, 0.18, 1.05) * quiet;
    listen += (beat(t, 1.4, 1.85, 2.65, 3.6) * idle - listen) * response;
    survey += (beat(t, 5, 5.55, 6.85, 7.6) * idle - survey) * response;
    check += (beat(t, 10.1, 10.85, 12, 13.1) * idle - check) * response;
    shift += (idle * (beat(t, 3.6, 4.9, 7.5, 8.9) - beat(t, 9.6, 11, 14, 15.7)) - shift) * response;
    const phase = cycle * TAU, weight = travel * (0.66 + 0.34 * quiet);
    const left = boot(cycle, stride, running, travel), right = boot((cycle + 0.5) % 1, stride, running, travel);
    left.lift += Math.max(0, -Math.cos(phase)) * pivot * 0.072;
    right.lift += Math.max(0, Math.cos(phase)) * pivot * 0.072;
    return {
      phase, travel, pace, running, listen, check, shift, left, right, turn: turn * (0.35 + quiet * 0.65),
      swing: -Math.sin(phase) * weight,
      sway: Math.cos(phase) * (weight + pivot * quiet),
      // At a walk the pelvis rises over the supporting leg. At a run it
      // compresses over that leg and rises during the flight between steps.
      height: -0.012 - travel * (0.046 - 0.022 * Math.cos(phase * 2) * (1 - 2 * running) * quiet),
      glance: (0.29 * survey - 0.43 * check) * (1 - 0.88 * attention),
      pitch: (0.22 * check - 0.095 * survey) * (1 - 0.88 * attention),
    };
  };
}

type Step = ReturnType<ReturnType<typeof islandPosture>>;

/** Solve ankle targets in the body's sagittal plane. Both links are the
 * same length. Compensate for weight transfer and the long riding-boot toe. */
export function plantLeg(leg: Joint, step: Step, side: number, body: THREE.Group, sit: number, airborne: number) {
  const foot = side > 0 ? step.left : step.right;
  const z = mix(foot.z + side * 0.045 * (1 - step.travel), -0.024, sit);
  const pitch = mix(foot.pitch, 2.78, sit);
  const sole = RIG.ankle * Math.cos(pitch) + Math.sin(pitch) * (pitch > 0 ? 0.15 : -0.04);
  const y = RIG.hipY + body.position.y - Math.max(0.065, sole) - foot.lift;
  const roll = -Math.atan2(body.position.x, y);
  // Ease into extension instead of locking the knee when the heel reaches
  // forward at a run. The extra travel comes from lifting the boot.
  const length = RIG.thigh + RIG.shin, begin = length - 0.025;
  const distance = Math.hypot(y, body.position.x, z);
  const reach = distance < begin ? distance : begin + 0.021 * Math.tanh((distance - begin) / 0.021);
  const down = Math.sqrt(reach * reach - z * z);
  const knee = 2 * Math.acos(reach / length);
  const hip = -Math.atan2(z, down) - knee / 2;
  const ground = 1 - airborne;
  leg.root.rotation.set(mix(hip, leg.root.rotation.x, airborne), 0, roll * ground, "ZXY");
  leg.mid.rotation.x = mix(knee, leg.mid.rotation.x, airborne);
  leg.end.rotation.set(mix(pitch - hip - knee, leg.end.rotation.x, airborne), side * (0.055 + 0.09 * (1 - step.travel)) + step.turn * foot.lift, -roll * ground);
}

/** The eye paint and lashes share a single texture. Move only the interior of
 * each eye on this actor's face shell, leaving lids, nose and mouth fixed. */
export function eyeAim(geometry: THREE.BufferGeometry) {
  const uv = geometry.attributes.uv as THREE.BufferAttribute, pos = geometry.attributes.position;
  const iris: { i: number; u: number; v: number; weight: number }[] = [];
  for (let i = 0; i < uv.count; i++) {
    const dx = Math.abs(Math.abs(pos.getX(i)) - 0.04), dy = Math.abs(pos.getY(i) + 0.032);
    const weight = (1 - ramp(dx, 0.007, 0.019)) * (1 - ramp(dy, 0.002, 0.011));
    if (weight) iris.push({ i, u: uv.getX(i), v: uv.getY(i), weight });
  }
  let x = 0, y = 0;
  return (yaw: number, pitch: number, dt: number) => {
    const dx = (THREE.MathUtils.clamp(yaw, -1, 1) * 0.012 - x) * damp(26, dt);
    const dy = (THREE.MathUtils.clamp(pitch, -1, 1) * 0.006 - y) * damp(26, dt);
    if (Math.abs(dx) + Math.abs(dy) < 0.00001) return;
    x += dx; y += dy;
    for (const vertex of iris) uv.setXY(vertex.i, vertex.u - x * vertex.weight, vertex.v + y * vertex.weight);
    uv.needsUpdate = true;
  };
}
