// Bake the same rigs for devices without a GPU. Columns are successive poses.
// Rows run from idle through cast, contact and surrender. The floor is separate
// so different tools and opponents can be combined without a film per matchup.
import * as THREE from "three";
import { DEFAULT_WAYFARER_PROFILE } from "@/contracts/avatar";
import { createWayfarer } from "@/components/world/sanctuary-wayfarer";
import { battleGesture } from "@/components/world/battle/battle-motion";
import { createBattleSet } from "@/components/world/battle/battle-set";
import { createSparks } from "@/components/world/battle/battle-fx";
import { createFoe } from "@/components/world/battle/battle-foes";
import { FOE_NAMES } from "@/components/world/battle/battle-types";
import { moonRim } from "@/components/world/battle/battle-materials";

window.paint = name => {
  let seed = 101;
  Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  const foe = Object.hasOwn(FOE_NAMES, name);
  const set = createBattleSet(scene, false);
  if (name === "pool") {
    renderer.setSize(1440, 960);
    const camera = new THREE.PerspectiveCamera(36, 1.5, 0.1, 700);
    camera.position.set(0, 3.2, 9);
    camera.lookAt(0, 0.5, 0);
    set.frameSky(Math.atan2(2.7, 9), 0);
    set.resize(1080, 720);
    set.update(0, 1, 1, { aurora: 0.45, gold: 0, dim: 0, pulse: 0, inlay: 0.35, gather: 0 }, 1400,
      new THREE.Vector3(100, 0, 100), null);
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL("image/webp", 0.91);
  }
  const lights = [];
  scene.traverse(part => { if (part.isLight) lights.push(part); });
  scene.clear();
  scene.background = null;
  scene.add(...lights);
  renderer.setSize(320, 320);
  const sheet = document.createElement("canvas");
  sheet.width = 1920;
  sheet.height = 1280;
  const tips = [];
  const ctx = sheet.getContext("2d");
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  const distance = { keeper: 7.6, moth: 6.65, stag: 6.6, wisp: 5.4, rival: 6.3 }[name] ?? 6.1;
  camera.position.set(0, 2.5, distance);
  camera.lookAt(0, 1.26, 0);
  const look = new THREE.Vector3(foe ? -4 : 4, 1.55, foe ? 3 : -3);
  const rig = foe ? createFoe(name, createSparks(scene), DEFAULT_WAYFARER_PROFILE)
    : createWayfarer({ ...DEFAULT_WAYFARER_PROFILE, tool: name });
  moonRim(rig.group);
  scene.add(rig.group);
  for (let row = 0; row < 4; row++) {
    if (foe) rig.cue(["reset", "attack", "reset", "defeat"][row]);
    else {
      rig.cancelEmote();
      if (row === 3) rig.playEmote("reflect");
    }
    for (let col = 0; col < 6; col++) {
      const t = col / 5;
      const hit = row === 2 ? [0.55, 1, 0.86, 0.44, 0.13, 0][col] : 0;
      const wind = row === 1 ? [0.1, 0.6, 1, 0.78, 0.34, 0][col] : 0;
      const push = row === 1 ? [0, 0, 0, 1, 0.55, 0][col] : 0;
      const bow = row === 3 ? t : 0;
      const lean = (hit * 0.29 + wind * 0.1 - push * 0.3 - bow * 0.16) * (foe ? -1 : 1);
      rig.group.rotation.set(0, foe ? -1.13 + rig.turn : 2.26 + wind * 0.22 - push * 0.33, lean, "ZYX");
      const steps = row === 0 ? 8 : row === 3 ? 5 : 3;
      for (let i = 0; i < steps; i++) {
        const time = 1 + (col + i / steps) * steps / 30;
        if (foe) rig.update({ dt: 1/30, time, motion: 1, attack: wind, release: push, flinch: hit, defeat: bow, gloat: 0, look });
        else rig.update(1/30, time, { speed: 0, air: 0, vy: 0, glide: 0, crouch: hit * 0.96 + wind * 0.6, look });
      }
      if (!foe) battleGesture(rig, wind * (1 - push), push * 0.76, 0, hit, 0.08 * push, false);
      rig.group.traverse(part => { if (part.isSprite) part.visible = false; });
      renderer.render(scene, camera);
      const tip = (foe ? rig.muzzle : rig.staffTip).getWorldPosition(new THREE.Vector3()).project(camera);
      if (row === 1 && col === 3) tips.push(...[tip.x, -tip.y].map(v => Math.round(500 * (1 + v)) / 1000));
      ctx.drawImage(renderer.domElement, col * 320, row * 320);
    }
  }
  return { url: sheet.toDataURL("image/webp", 0.87), tips };
};
