import * as THREE from "three";
import { createBrain, neutralPose, type CritterSpecies } from "./companion-brain";
import { buildCritter } from "./companion-rigs";
import type { ArcPalette } from "./starfall/story-performance";
import { mesh, softDotTexture, disposeTree } from "./sanctuary-kit";

export type Acting = { palette?: ArcPalette; plinth?: boolean; pet: CritterSpecies; beat?: string | number; mood?: "attentive" | "think" | "care" | "listen" | "joy"; still?: boolean };

/** A small transparent set. The same actor has a different eyeline at the desk and on the island. */
export function mountSpeaker(host: HTMLElement, initial: Acting, lost: () => void) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setSize(256, 256, false);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(29, 1, 0.1, 10);
  camera.position.set(0, 0.74, 2.55);
  camera.lookAt(0, 0.54, 0);
  const key = new THREE.DirectionalLight("#fff3db", 2.04);
  const rim = new THREE.DirectionalLight("#ffd898", 1.85);
  key.position.set(-3, 4, 5);
  rim.position.set(3, 2, -3);
  let props = initial, actor = buildCritter(props.pet), brain = createBrain(props.pet);
  const sky = new THREE.HemisphereLight("#f6faff", "#efc69b", 1.45);
  scene.add(key, rim, sky, actor.root);
  const stand = mesh(scene, new THREE.CylinderGeometry(0.46, 0.43, 0.045, 48),
    new THREE.MeshLambertMaterial({ color: "#785438" }), [0, -0.024, 0], false);
  mesh(stand, new THREE.TorusGeometry(0.453, 0.01, 6, 48).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: "#E0B568" }), [0, 0.024, 0], false);
  const shade = new THREE.MeshBasicMaterial({ map: softDotTexture(), color: "#120E21", transparent: true, depthWrite: false });
  mesh(scene, new THREE.PlaneGeometry(1.02, 0.65).rotateX(-Math.PI / 2), shade, [0, 0.004, 0], false);
  function light() {
    stand.visible = !!props.plinth;
    const cool = ["tide", "starlight", "frost"].includes(props.palette ?? "");
    key.color.set(cool ? "#CACFEF" : "#FFF0D6");
    key.intensity = cool ? 1.32 : 1.88;
    rim.color.set(props.palette === "botanical" ? "#C9EA99" : "#FFD898");
    sky.groundColor.set(cool ? "#9D8D9F" : "#E1BD98");
  }
  light();
  const pose = neutralPose();
  let raf = 0, visible = false, last = 0, time = 0, age = 0;
  const stop = () => { cancelAnimationFrame(raf); last = raf = 0; };
  const play = (now: number) => {
    if (document.hidden || !visible) { stop(); return; }
    if (last && now - last < 1000 / 30) { raf = requestAnimationFrame(play); return; }
    const still = props.still || reduced.matches, dt = still ? 0 : Math.min(0.07, last ? (now - last) / 1000 : 1 / 30);
    last = now;
    time += dt; age += dt;
    if (still) neutralPose(pose);
    else Object.assign(pose, brain.update({ dt, subject: 1, calm: false }, time));
    const phrase = !still && age < 2.1 ? Math.sin(Math.PI * age / 2.1) : 0;
    pose.headYaw -= 0.16;
    if (props.mood === "attentive") {
      pose.mouth = 0;
      pose.headPitch += 0.15 + phrase * 0.09;
      pose.headYaw += 0.12;
      pose.headRoll -= 0.09;
    } else if (props.mood === "think") { pose.headRoll += 0.17; pose.headPitch -= 0.14; pose.mouth = 0; }
    else if (props.mood === "care") { pose.headPitch += 0.16; pose.headRoll -= 0.12; pose.armL *= 0.25; }
    else {
      pose.mouth = Math.max(pose.mouth, phrase * (0.42 + 0.36 * Math.sin(age * 15)));
      if (props.mood === "joy") { pose.armR += 0.36 * phrase; pose.lift += 0.052 * phrase; }
    }
    shade.opacity = Math.max(0.15, 0.88 - pose.lift * 2);
    actor.root.rotation.y = 0.28;
    actor.apply(pose, dt, time);
    renderer.render(scene, camera);
    raf = still ? 0 : requestAnimationFrame(play);
  };
  const wake = () => { stop(); if (visible && !document.hidden) play(performance.now()); };
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); });
  const onLost = () => { stop(); lost(); };
  canvas.addEventListener("webglcontextlost", onLost);
  document.addEventListener("visibilitychange", wake);
  host.appendChild(canvas);
  reduced.addEventListener("change", wake);
  observer.observe(host);
  return {
    update(next: Acting) {
      if (props.pet !== next.pet) {
        scene.remove(actor.root);
        disposeTree(actor.root);
        actor = buildCritter(next.pet);
        brain = createBrain(next.pet);
        scene.add(actor.root);
        time = 0;
      }
      age = 0;
      props = next; light();
      wake();
    },
    dispose() {
      stop(); observer.disconnect(); reduced.removeEventListener("change", wake);
      document.removeEventListener("visibilitychange", wake);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.remove();
      disposeTree(scene); renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
