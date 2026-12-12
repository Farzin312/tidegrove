/**
 * Tidegrove Sanctuary — the Wayfarer's living familiar (Sproutling, Pip, Bramble or Barnaby) as an articulated companion.
 *
 * It trails the Wayfarer on its own feet (or wings): a speed-capped spring toward a slot beside them gives natural lag
 * when they set off and a jog to catch up when they stop, with gait driven by real ground distance so feet plant. Ground
 * walkers stay on the terrain, Bramble hops and takes wing to catch up, and Pip hovers at shoulder height. When still it
 * occupies itself, cheers the Wayfarer's arrival after a journey, settles down if left idle, and turns to greet a close
 * camera, sliding to the camera's side of the Wayfarer so it is never hidden behind them. Calm mode removes pops,
 * flourishes and bouncy hops while keeping the follow behaviour.
 */
import * as THREE from "three";
import { WAYFARER_FAMILIARS, type WayfarerFamiliar } from "@/contracts/avatar";
import { groundY, pivot } from "./sanctuary-kit";
import { createBrain, neutralPose, type Brain, type CritterPose, type CritterSpecies } from "./companion-brain";
import { buildCritter, type CritterRig } from "./companion-rigs";

type Gait = "walk" | "hop" | "fly";
/** Size and placement in Wayfarer rig units (the Wayfarer stands 1.76 of them). */
export const FAMILIAR_SPECS: Record<WayfarerFamiliar, { species: CritterSpecies; height: number; gait: Gait; side: number; back: number; hover: number }> = {
  sproutling: { species: "sproutling", height: 0.7, gait: "walk", side: 0.78, back: -0.34, hover: 0 },
  pip: { species: "pip", height: 0.56, gait: "fly", side: 0.72, back: -0.12, hover: 0.95 },
  bramble: { species: "bramble", height: 0.66, gait: "hop", side: 0.8, back: -0.38, hover: 0 },
  barnaby: { species: "barnaby", height: 0.72, gait: "walk", side: 0.82, back: -0.34, hover: 0 },
};

type Bounds = {
  obstacles: readonly { at: { x: number; z: number }; r: number }[];
  confine: (p: THREE.Vector3) => void;
};

/** Keep the trailing slot and the actual steps out of the same solids as the player. */
export function clearFooting(p: THREE.Vector3, home: THREE.Vector3, bounds: Bounds) {
  for (const { at, r } of bounds.obstacles) {
    let x = p.x - at.x, z = p.z - at.z;
    if (x * x + z * z >= r * r) continue;
    if (Math.abs(x) + Math.abs(z) < 1e-5) { x = home.x - at.x; z = home.z - at.z; }
    const factor = r / (Math.hypot(x, z) || 1);
    p.x = at.x + x * factor;
    p.z = at.z + z * factor;
  }
  bounds.confine(p);
}

export interface Familiar {
  update(dt: number, time: number, wayfarer: THREE.Object3D, visible?: boolean, calm?: boolean, camera?: THREE.Camera | null, bounds?: Bounds): void;
  setFamiliar(id: WayfarerFamiliar): void;
  /** World-space holder of the current familiar (position = feet / hover base). */
  readonly object: THREE.Group;
  readonly current: WayfarerFamiliar;
}

const clamp = THREE.MathUtils.clamp, clamp01 = (x: number) => clamp(x, 0, 1);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const easeOutBack = (x: number) => { const t = clamp01(x) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };
const MAX_SPEED = 8.6, GAIN = 3.1, TELEPORT = 9, CAMERA_NEAR = 4.2, CAMERA_SIDE = 6;

export function createFamiliar(parent: THREE.Object3D): Familiar {
  const object = pivot(parent);
  object.name = "wayfarer-familiar";
  const rigs = new Map<WayfarerFamiliar, { rig: CritterRig; brain: Brain }>();
  const pose: CritterPose = neutralPose();
  const pos = new THREE.Vector3(), slot = new THREE.Vector3(), vel = new THREE.Vector2(), cam = new THREE.Vector3(), aim = new THREE.Vector3();
  let current: WayfarerFamiliar = "sproutling", primed = false, pop = 1, yaw = 0, stride = 0, fly = 0, travel = 0, side = 1;

  const entry = (id: WayfarerFamiliar) => {
    let e = rigs.get(id);
    if (!e) {
      const spec = FAMILIAR_SPECS[id];
      e = { rig: buildCritter(spec.species), brain: createBrain(spec.species, 11 + rigs.size * 5, { notice: CAMERA_NEAR - 0.6, forget: CAMERA_NEAR + 0.6, settleAfter: 12 }) };
      object.add(e.rig.root);
      rigs.set(id, e);
    }
    for (const [key, other] of rigs) other.rig.root.visible = key === id;
    return e;
  };
  entry(current);

  return {
    object,
    get current() { return current; },
    setFamiliar(id) {
      if (id === current || !WAYFARER_FAMILIARS.some((f) => f.id === id)) return;
      current = id;
      entry(id);
      pop = 0;
    },
    update(dtIn, time, wayfarer, visible = true, calm = false, camera = null, bounds) {
      const dt = clamp(dtIn, 0, 0.1), spec = FAMILIAR_SPECS[current], { rig, brain } = entry(current);
      const size = wayfarer.scale.y, h = size * spec.height, home = wayfarer.position, facing = wayfarer.rotation.y;
      const fc = Math.cos(facing), fs = Math.sin(facing);

      // Slide to whichever side of the Wayfarer a close camera is on, so the familiar stays in view.
      let camDist = Infinity;
      if (camera) {
        camera.getWorldPosition(cam);
        camDist = Math.hypot(cam.x - home.x, cam.z - home.z);
        if (camDist < CAMERA_SIDE) {
          const lateral = (cam.x - home.x) * fc - (cam.z - home.z) * fs;
          if (Math.abs(lateral) > 0.45 * size) side = Math.sign(lateral);
        }
      }
      const ox = side * spec.side * size, oz = spec.back * size;
      slot.set(home.x + ox * fc + oz * fs, 0, home.z - ox * fs + oz * fc);

      if (bounds) clearFooting(slot, home, bounds);
      const lastX = pos.x, lastZ = pos.z;
      // Speed-capped spring toward the slot: trails on departure, catches up on arrival.
      const tx = slot.x - pos.x, tz = slot.z - pos.z, d = Math.hypot(tx, tz);
      if (!primed || d > TELEPORT) {
        pos.set(slot.x, groundY(slot.x, slot.z), slot.z);
        vel.set(0, 0);
        yaw = facing;
        if (primed && !calm) pop = 0;
        primed = true;
      } else {
        const settle = 0.1 * size * 1.6, want = d > settle ? Math.min(MAX_SPEED, (d - settle * 0.5) * GAIN) : 0;
        const ax = (d > 1e-4 ? (tx / d) * want : 0) - vel.x, az = (d > 1e-4 ? (tz / d) * want : 0) - vel.y;
        const room = (calm ? 11 : 15) * dt, len = Math.hypot(ax, az), k = len > room ? room / len : 1;
        vel.x += ax * k; vel.y += az * k;
        pos.x += vel.x * dt; pos.z += vel.y * dt;
      }
      if (bounds) clearFooting(pos, home, bounds);
      const speed = dt > 0 && d <= TELEPORT && vel.lengthSq() > 0
        ? Math.min(MAX_SPEED, Math.hypot(pos.x - lastX, pos.z - lastZ) / dt) : 0;
      const travelling = speed > 0.35;

      // Height: walkers on the ground, Pip at shoulder height, Bramble takes wing to catch up.
      const ground = groundY(pos.x, pos.z);
      if (spec.gait === "hop") fly += ((d > 2.2 || speed > 3.6 ? 1 : 0) - fly) * (1 - Math.exp(-dt * 4));
      const lift = spec.gait === "fly" ? Math.max(ground, home.y) + spec.hover * size : ground + fly * 0.62 * size;
      pos.y = spec.gait === "walk" ? ground : pos.y + (lift - pos.y) * (1 - Math.exp(-dt * 8));
      if (spec.gait !== "walk" && pos.y < ground) pos.y = ground;

      // Facing: along the path while moving, toward a close camera, else beside the Wayfarer angled toward them.
      const near = camDist < CAMERA_NEAR;
      const wantYaw = travelling ? Math.atan2(vel.x, vel.y) : near ? Math.atan2(cam.x - pos.x, cam.z - pos.z) : facing - side * 0.55;
      yaw = wrap(yaw + wrap(wantYaw - yaw) * (1 - Math.exp(-dt * (travelling ? 9 : calm ? 2 : 3.5))));

      let arrive = false;
      if (travelling) travel += dt;
      else { arrive = travel > 2.5; travel = 0; }
      Object.assign(pose, brain.update({ dt, subject: near ? camDist : null, calm, travelling, arrive }, time));

      // Gait from real ground distance.
      const pace = speed / Math.max(0.05, h);
      stride += (speed * dt) / (h * (spec.gait === "walk" ? 0.42 : 0.6)) * Math.PI;
      pose.stride = stride;
      if (spec.gait === "walk") {
        pose.step = clamp01(pace / 2.4);
        pose.pitch += 0.2 * clamp01(pace / 9);
        if (!calm) pose.lift += Math.abs(Math.sin(stride)) * 0.05 * clamp01(pace / 6);
      } else if (spec.gait === "hop") {
        const hopping = clamp01(pace / 2) * (1 - fly);
        pose.step = 0;
        pose.lift += Math.abs(Math.sin(stride)) * (calm ? 0.025 : 0.12) * hopping;
        pose.pitch += 0.25 * fly + 0.12 * hopping;
        pose.wingSpread = Math.max(pose.wingSpread, fly, hopping * 0.25);
        pose.wingRate += fly * 0.8;
        pose.sit = Math.max(pose.sit * (1 - fly), fly * 0.6);
      } else {
        pose.step = 0;
        pose.pitch += 0.38 * clamp01(pace / 10);
        pose.wingRate = (pose.wingRate + clamp01(pace / 8) * 0.6) * (calm ? 0.5 : 1);
      }

      // Gestures face whoever they are for: the close camera, or the Wayfarer after an arrival.
      if (near) aim.copy(cam);
      else aim.set(home.x, home.y + 1.5 * size, home.z);
      const look = brain.look;
      if (look > 0.01) {
        const dist = Math.max(0.3, Math.hypot(aim.x - pos.x, aim.z - pos.z));
        pose.headYaw += clamp(wrap(Math.atan2(aim.x - pos.x, aim.z - pos.z) - yaw - pose.turn), -1.2, 1.2) * look;
        pose.headPitch -= clamp(Math.atan2(aim.y - (pos.y + h * 0.82), dist), -0.5, 0.75) * look * 0.85;
      }

      pop = calm ? 1 : Math.min(1, pop + dt * 2.4);
      object.visible = visible;
      object.position.copy(pos);
      rig.root.rotation.y = yaw;
      rig.root.scale.setScalar(h * Math.max(0.01, easeOutBack(pop)));
      if (visible) rig.apply(pose, dt, time);
    },
  };
}
