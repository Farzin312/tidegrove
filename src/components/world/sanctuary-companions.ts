/**
 * Tidegrove Sanctuary — realm-station keepers (Pip at the Seed Stall, Bramble on the Observatory lectern, Barnaby at
 * the Garden Gate) brought to life as articulated companions. Alone, each keeps busy with its own occupations; when the
 * Wayfarer approaches it turns, greets them with a gesture, then keeps attending (nods, head tilts, offered props) and
 * tracks them with its head until they leave. Walkers keep their feet on the terrain, flyers drift around their post.
 */
import * as THREE from "three";
import { mesh, pivot, type Vec3Tuple } from "./sanctuary-kit";
import { createBrain, neutralPose, type CritterPose, type CritterSpecies } from "./companion-brain";
import { buildCritter, type CritterRig } from "./companion-rigs";

export interface StationCompanionOptions {
  species: CritterSpecies;
  /** Standing height in world units (the old storybook card height). */
  height: number;
  /** Home spot in the parent's local space: feet (or hover base / perch top) position. */
  home: Vec3Tuple;
  /** Local ground height for walkers; perched and hovering keepers stay on `home.y`. */
  ground?: (x: number, z: number) => number;
  /** Pick payload copied onto the invisible hit proxy (`{ kind: "station", index }`). */
  pick?: Record<string, unknown>;
  seed?: number;
}

export interface StationCompanion {
  rig: CritterRig;
  /** Moves with the keeper; holds the rig and the hit proxy. */
  holder: THREE.Group;
  /** Invisible, non-recursive-raycast-friendly pick target. */
  hit: THREE.Mesh;
  /**
   * @param player Wayfarer world position, if known.
   * @param calm Quiet mode / prefers-reduced-motion: no flourishes, small oscillations, gentler turns.
   */
  update(dt: number, time: number, player?: THREE.Vector3 | null, calm?: boolean): void;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = THREE.MathUtils.clamp;
const NOTICE = 5.5, FORGET = 8.5;

export function createStationCompanion(parent: THREE.Object3D, o: StationCompanionOptions): StationCompanion {
  const { species, height: h, home } = o;
  const holder = pivot(parent, home);
  const rig = buildCritter(species);
  rig.root.scale.setScalar(h);
  holder.add(rig.root);
  const hitGeo = new THREE.CylinderGeometry(h * 0.42, h * 0.42, h * 1.1, 10).translate(0, h * 0.55, 0);
  const hit = mesh(holder, hitGeo, new THREE.MeshBasicMaterial({ visible: false }), [0, 0, 0], false);
  hit.userData = { ...(o.pick ?? {}) };
  const brain = createBrain(species, o.seed ?? home[0] * 13 + home[2] * 7 + 3, { notice: NOTICE, forget: FORGET });
  const pose: CritterPose = neutralPose();
  const local = new THREE.Vector3(), world = new THREE.Vector3(), last = new THREE.Vector3(...home);
  const flyer = species === "pip", perched = !o.ground;
  let yaw = 0, stride = 0, step = 0, yawVel = 0;

  return {
    rig, holder, hit,
    update(dtIn, time, player, calm = false) {
      const dt = clamp(dtIn, 0, 0.1);
      let subject: number | null = null, yawTo = 0, rise = 0;
      if (player) {
        holder.getWorldPosition(world);
        subject = Math.hypot(player.x - world.x, player.z - world.z);
        local.copy(player);
        parent.worldToLocal(local);
        yawTo = Math.atan2(local.x - holder.position.x, local.z - holder.position.z);
        rise = player.y + 0.95 - (world.y + h * 0.82);
      }
      Object.assign(pose, brain.update({ dt, subject, calm }, time));
      const look = brain.look;

      // Turn the whole body toward an attended Wayfarer; drift home otherwise.
      const want = player && look > 0.3 ? yawTo : 0;
      const before = yaw;
      yaw = wrap(yaw + wrap(want - yaw) * (1 - Math.exp(-dt * (calm ? 1.8 : 3.2) * (look > 0.3 ? 1 : 0.6))));
      yawVel = dt > 0 ? wrap(yaw - before) / dt : 0;
      rig.root.rotation.y = yaw;
      if (player) {
        pose.headYaw += clamp(wrap(yawTo - yaw - pose.turn), -1.15, 1.15) * look;
        pose.headPitch -= clamp(Math.atan2(rise, Math.max(0.5, subject ?? 1)), -0.5, 0.6) * look * 0.85;
      }

      // Occupation drift in the facing frame, settled onto the ground for walkers.
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const dx = pose.driftX * h, dz = pose.driftZ * h;
      const x = home[0] + dx * c + dz * s, z = home[2] - dx * s + dz * c;
      const y = (perched ? home[1] : o.ground!(x, z)) + pose.driftY * h;
      holder.position.set(x, y, z);
      const moved = Math.hypot(x - last.x, z - last.z);
      last.set(x, y, z);

      // Real displacement (and turning in place) drives the gait, so feet plant instead of skating.
      const pace = dt > 0 ? moved / dt / h : 0, turning = Math.abs(yawVel);
      stride += (moved / (h * 0.32) + (perched ? 0 : turning * dt * 0.9)) * Math.PI;
      step += (clamp(pace * 0.9 + (perched ? 0 : turning * 0.35), 0, 1) - step) * (1 - Math.exp(-dt * 10));
      pose.stride = stride;
      pose.step = flyer ? 0 : step;
      if (species === "bramble") pose.lift += Math.min(0.06, turning * 0.035) * (calm ? 0.3 : 1); // little hop-turns on the perch
      if (flyer) { pose.pitch += clamp(pace * 0.25, 0, 0.35); pose.wingRate *= calm ? 0.45 : 1; }
      rig.apply(pose, dt, time);
    },
  };
}
