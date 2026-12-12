"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { WayfarerProfile } from "@/contracts/avatar";
import { createWayfarer, type WayfarerRig } from "./sanctuary-wayfarer";
import { OUTFIT_HEIGHT, portraitStage } from "./wayfarer-studio";
import { disposeTree } from "./sanctuary-kit";

/** The same figure, hair and materials used in the world and at the observatory. */
export function WayfarerPortrait({ profile, gear, quiet = false }: { profile: WayfarerProfile; gear: boolean; quiet?: boolean }) {
  const still = useRef(quiet);
  useEffect(() => { still.current = quiet; }, [quiet]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const rig = useRef<WayfarerRig | null>(null);
  const initial = useRef(profile);
  const [unavailable, setUnavailable] = useState(false);
  const [close, setClose] = useState(!gear);
  const closeUp = useRef(!gear);
  const familiar = useRef(profile.familiar);
  const rotation = useRef(-0.3);
  const drag = useRef<number | null>(null);
  useEffect(() => {
    const surface = canvas.current;
    if (!surface || unavailable) return;
    const context = surface.getContext("webgl2", { antialias: true, alpha: true });
    if (!context) { setUnavailable(true); return; }
    const lost = () => setUnavailable(true);
    surface.addEventListener("webglcontextlost", lost);
    const renderer = new THREE.WebGLRenderer({ canvas: surface, context, alpha: true, antialias: true });
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    const { stage: scene, present } = portraitStage();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 10);
    const mage = createWayfarer(initial.current);
    rig.current = mage;
    mage.staffTip.children.forEach(child => { if (child instanceof THREE.PointLight) child.visible = false; });
    scene.add(mage.group);
    const resize = new ResizeObserver(() => {
      camera.aspect = surface.clientWidth / Math.max(1, surface.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(surface.clientWidth, surface.clientHeight, false);
    });
    resize.observe(surface);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pose = { speed: 0, air: 0, vy: 0, glide: 0 };
    let frame = 0, last = 0, visible = true;
    const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    visibility.observe(surface);
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (!visible || now - last < 33) return;
      const dt = Math.min(0.06, (now - last) / 1000);
      last = now;
      const head = closeUp.current;
      const reach = head ? 1.2 : OUTFIT_HEIGHT * Math.max(1, 0.8 / camera.aspect) / (2 * Math.tan(camera.fov * Math.PI / 360));
      camera.position.set(0, head ? 1.52 : 1.16, reach);
      camera.lookAt(0, head ? 1.48 : 1.03, 0);
      mage.group.rotation.y = rotation.current;
      const reduced = calm.matches || still.current;
      mage.update(reduced ? 0 : dt, reduced ? 0 : now / 1000, { ...pose, strideSpeed: 0, calm: reduced });
      present(camera, mage, familiar.current, !head, reduced ? 0 : now / 1000);
      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      surface.removeEventListener("webglcontextlost", lost);
      visibility.disconnect();
      resize.disconnect();
      rig.current = null;
      disposeTree(scene);
      renderer.dispose();
    };
  }, [unavailable]);
  useEffect(() => { rig.current?.setProfile(profile); familiar.current = profile.familiar; }, [profile]);
  useEffect(() => {
    closeUp.current = !gear;
    rotation.current = gear ? 0 : -0.3;
    setClose(!gear);
  }, [gear]);

  if (unavailable) return <p>3D preview needs WebGL. You can still save your choices.</p>;
  return <div className="wf-mirror">
    <canvas ref={canvas} aria-label="Wayfarer preview. Drag to turn or use the arrow keys." tabIndex={0}
      onKeyDown={event => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          rotation.current += event.key === "ArrowLeft" ? -0.24 : 0.24;
        }
      }}
      onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); drag.current = event.clientX; }}
      onPointerMove={event => {
        if (drag.current === null) return;
        rotation.current += (event.clientX - drag.current) * 0.018;
        drag.current = event.clientX;
      }}
      onLostPointerCapture={() => { drag.current = null; }}
    />
    <button type="button" className="wf-chip" onClick={() => {
      closeUp.current = !close;
      rotation.current = close ? 0 : -0.3;
      setClose(!close);
    }}>{close ? "Full outfit" : "Face"}</button>
  </div>;
}
