import * as THREE from "three";
import { buildCritter, type CritterRig } from "./companion-rigs";
import { createBrain, neutralPose } from "./companion-brain";
import type { WayfarerFamiliar } from "@/contracts/avatar";
import { disposeTree, loadArt } from "./sanctuary-kit";
import { studioStand } from "./studio-stand";
import type { WayfarerRig } from "./sanctuary-wayfarer";

export const FACE_HEIGHT = 0.8;
export const OUTFIT_HEIGHT = 2.7;

export type StudioLens = { yaw: number; pitch: number; dist: number; mix: number };

/** Follow the drawer breakpoints. A shifted frustum keeps the portrait centred
 * in the clear space even on a tablet with a drawer to the right. */
export function studioWindow(width: number, height: number) {
  const bottom = width < 820 && width <= height;
  const panel = width < 820 ? Math.min(440, width * 0.58) : 452;
  const w = bottom ? width : Math.max(1, width - panel);
  const h = bottom ? height * 0.45 : height;
  return { w, h, x: (width - w) / 2, y: (height - h) / 2 };
}

export function portraitCamera(camera: THREE.PerspectiveCamera, rig: Pick<WayfarerRig, "group" | "portraitLift">) {
  const centre = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3();
  let width = 1, height = 1, frame = studioWindow(width, height);
  const resize = (w: number, h: number) => { width = w; height = h; frame = studioWindow(w, h); };
  const update = (lens: StudioLens, target: THREE.Vector3, follow: number) => {
    const blend = THREE.MathUtils.smootherstep(lens.mix, 0, 1);
    if (blend < 0.00001) {
      if (camera.view?.enabled) camera.clearViewOffset();
      centre.copy(rig.group.position);
      centre.y += 1.47 * rig.group.scale.y;
      return;
    }
    const zoom = THREE.MathUtils.smoothstep(lens.dist, FACE_HEIGHT, OUTFIT_HEIGHT);
    const size = rig.group.scale.y;
    // The front of the stand sits 0.626 m nearer the lens than the boots.
    // Keep its lower rim in frame even through a wide landscape lens.
    const tangent = Math.tan(camera.fov * Math.PI / 360) * frame.h / height;
    const clearance = zoom * Math.max(0, 2.32 + 1.26 * tangent - OUTFIT_HEIGHT);
    const span = Math.max(lens.dist + clearance, lens.dist * (0.64 + 0.15 * zoom) * frame.h / frame.w);
    const d = size * span / (2 * tangent);
    aim.copy(rig.group.position);
    aim.y += size * (1.48 - zoom * 0.45 + rig.portraitLift() * (1 - 0.45 * zoom));
    centre.lerp(aim, follow);
    eye.set(Math.sin(lens.yaw) * Math.cos(lens.pitch), Math.sin(lens.pitch), Math.cos(lens.yaw) * Math.cos(lens.pitch));
    camera.position.lerp(eye.multiplyScalar(d).add(centre), blend);
    target.lerp(centre, blend);
    const x = frame.x * blend, y = frame.y * blend;
    const view = camera.view;
    if (!view?.enabled || view.offsetX !== x || view.offsetY !== y || view.width !== width || view.height !== height) {
      camera.setViewOffset(width, height, x, y, width, height);
    }
  };
  return { resize, update };
}

/** The registration mirror and the island editor share their light and pose.
 * Stow the tool in close-ups so it cannot pass across the eyes during a turn. */
export function portraitStage() {
  const stage = new THREE.Scene();
  const stand = studioStand(stage);
  const key = new THREE.DirectionalLight("#FFF0DF", 2.35);
  const rim = new THREE.DirectionalLight("#ADD8FF", 3.6);
  let pet: CritterRig | undefined, brain: ReturnType<typeof createBrain> | undefined, last = 0;
  stage.add(key, rim, new THREE.HemisphereLight("#F1F6FF", "#D9C4E3", 1.38));
  const present = (camera: THREE.Camera, rig: WayfarerRig, familiar: WayfarerFamiliar, wide: boolean, time: number) => {
    key.position.set(-4, 3, 4).applyQuaternion(camera.quaternion);
    rim.position.set(4, 2, -3).applyQuaternion(camera.quaternion);
    stand(rig.group, rig.portraitLift(), wide);
    rig.carried.visible = wide;
    if (pet) pet.root.visible = wide;
    if (!wide) return;
    if (!pet || !brain || pet.species !== familiar) {
      if (pet) { stage.remove(pet.root); disposeTree(pet.root); }
      pet = buildCritter(familiar);
      brain = createBrain(familiar);
      stage.add(pet.root);
    }
    const dt = Math.min(0.07, Math.max(0, time - last));
    last = time;
    pet.apply(time ? brain.update({ dt, subject: 1, calm: false }, time) : neutralPose(), dt, time);
    const scale = rig.group.scale.y;
    pet.root.scale.setScalar(0.54 * scale);
    pet.root.position.set(0.45, 0, 0.12).applyQuaternion(camera.quaternion).multiplyScalar(scale).add(rig.group.position);
    pet.root.position.y += (familiar === "pip" ? 1.14 + Math.sin(time * 2.8) * 0.04 : 0.02) * scale;
    pet.root.rotation.y = Math.atan2(camera.position.x - pet.root.position.x, camera.position.z - pet.root.position.z) - 0.16;
  };
  return { stage, present };
}

export function studioLens(world: THREE.Scene, rig: WayfarerRig) {
  const { stage, present } = portraitStage();
  let backdrop: THREE.Texture | undefined;
  const sceneFor = (open: boolean, camera: THREE.PerspectiveCamera, familiar?: WayfarerFamiliar, wide = false, time = 0) => {
    if (!open) {
      if (rig.group.parent !== world) world.add(rig.group);
      rig.carried.visible = true;
      return world;
    }
    if (rig.group.parent !== stage) stage.add(rig.group);
    backdrop ??= loadArt("/art/asterweave/studio.webp");
    const aspect = camera.aspect / 1.5;
    backdrop.repeat.set(Math.min(1, aspect), Math.min(1, 1 / aspect));
    backdrop.offset.set((1 - backdrop.repeat.x) / 2, (1 - backdrop.repeat.y) / 2);
    stage.background = backdrop;
    present(camera, rig, familiar ?? "sproutling", wide, time);
    return stage;
  };
  const dispose = () => {
    if (rig.group.parent === stage) world.add(rig.group);
    disposeTree(stage);
  };
  return { sceneFor, dispose };
}
