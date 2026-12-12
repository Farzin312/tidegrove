import * as THREE from "three";
import { graphics } from "../../graphics";
import { disposeTree } from "../../sanctuary-kit";
import type { ExpeditionStageProps } from "./ExpeditionStage";
import { createCompany } from "./company";

function release(scene: THREE.Scene) {
  // Some of the existing rigs share kit textures across canvases. Release the
  // renderer bindings but leave the cache and its source images intact.
  const textures = new Set<THREE.Texture>();
  const shared = new Set<THREE.BufferGeometry>();
  const collect = (value: unknown) => {
    if (value instanceof THREE.Texture && !value.isRenderTargetTexture) textures.add(value);
  };
  scene.traverse((part) => {
    const { material, geometry } = part as Partial<THREE.Mesh>;
    if (geometry?.userData.shared) shared.add(geometry);
    for (const item of Array.isArray(material) ? material : material ? [material] : []) {
      Object.values(item).forEach(collect);
      if (item instanceof THREE.ShaderMaterial) Object.values(item.uniforms).forEach((u) => collect(u.value));
    }
  });
  textures.forEach((t) => t.dispose());
  shared.forEach((g) => g.dispose());
  disposeTree(scene);
}

export function mountStage(host: HTMLElement, read: () => ExpeditionStageProps, fallback: () => void) {
  const coarse = graphics() === "light";
  const canvas = document.createElement("canvas");
  let renderer: THREE.WebGLRenderer;
  try {
    const context = canvas.getContext("webgl2", { alpha: false, antialias: !coarse, stencil: false });
    if (!context) return fallback();
    renderer = new THREE.WebGLRenderer({ canvas, context });
  } catch {
    return fallback();
  }
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.96;
  Object.assign(canvas.style, { width: "100%", height: "100%", display: "block", touchAction: "manipulation" });
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);

  const scene = new THREE.Scene();
  const company = createCompany(scene, read());
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = true, disposed = false, raf = 0, last = 0;
  let width = 0, height = 0, hover: string | null = null;
  let dprLimit = coarse ? 1.1 : 2, slow = 0;

  function requestFrame() {
    if (!raf && !disposed && visible && !document.hidden) raf = requestAnimationFrame(draw);
  }
  function sleep() {
    cancelAnimationFrame(raf);
    raf = last = 0;
  }
  function visibility() {
    if (!visible || document.hidden) sleep();
    else requestFrame();
  }

  function draw(now: number) {
    raf = 0;
    const props = read();
    const still = calm.matches;
    const raw = last ? (now - last) / 1000 : 0;
    if (!still && raw && raw < (props.quiet ? 0.045 : 0.015)) return requestFrame();
    last = now;
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    if (!still && !props.quiet && dprLimit > 1) {
      slow = raw > 0.04 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 55) { dprLimit = 1; width = 0; }
    }
    if (hover && (props.expedition.phase !== "find" || props.expedition.you.ready || props.expedition.status !== "active"
      || !props.expedition.targets.some((t) => t.id === hover && t.hp))) highlight(null);
    if (width !== w || height !== h) {
      width = w;
      height = h;
      const dpr = Math.min(window.devicePixelRatio || 1, dprLimit, Math.sqrt(1_250_000 / (w * h)));
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      company.resize(w, h, dpr);
    }
    company.animate(props, still ? 0 : Math.min(raw, 0.12), still, hover);
    renderer.render(scene, company.camera);
    // A static composition still redraws on prop, preference, pointer and size changes.
    if (!still) requestFrame();
  }

  function pick(e: MouseEvent) {
    const rect = canvas.getBoundingClientRect();
    return company.pick(read().expedition, e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
  }
  function highlight(id: string | null) {
    if (hover === id) return;
    hover = id;
    canvas.style.cursor = id ? "pointer" : "";
    requestFrame();
  }
  function move(e: PointerEvent) { if (e.pointerType !== "touch") highlight(pick(e)); }
  function leave() { highlight(null); }
  function select(e: MouseEvent) {
    const id = pick(e);
    if (id) read().onSelect(id);
  }
  function lost() { sleep(); fallback(); }
  const resizer = new ResizeObserver(requestFrame);
  const watcher = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    visibility();
  });
  resizer.observe(host);
  watcher.observe(host);
  canvas.addEventListener("click", select);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerleave", leave);
  canvas.addEventListener("webglcontextlost", lost);
  document.addEventListener("visibilitychange", visibility);
  calm.addEventListener("change", requestFrame);
  requestFrame();

  return {
    requestFrame,
    dispose() {
      disposed = true;
      sleep();
      resizer.disconnect();
      watcher.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      calm.removeEventListener("change", requestFrame);
      canvas.removeEventListener("click", select);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("webglcontextlost", lost);
      release(scene);
      company.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
