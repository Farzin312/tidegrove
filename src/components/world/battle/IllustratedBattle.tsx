import { useEffect, useRef } from "react";
import type { BattleStageProps } from "./battle-types";
import { contact } from "./battle-clock";
import { paintArena } from "./illustrated-arena";

const art = "/art/starfall/arena/";

/** One pool and two small pose sheets. No 3D context or video decoder required. */
export function IllustratedBattle(props: BattleStageProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props);
  const refreshFrame = useRef<(() => void) | null>(null);
  useEffect(() => { latest.current = props; });
  useEffect(() => { refreshFrame.current?.(); }, [props.nonce, props.effect, props.still]);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sheets = [props.wayfarer.tool, props.foe].map(name => {
      const sheet = new Image();
      sheet.src = art + name + ".webp";
      return sheet;
    });
    let raf = 0, last = -Infinity, width = 0, height = 0, start = performance.now();
    let nonce = latest.current.nonce, effect = latest.current.effect, landed = false;
    const draw = (now: number) => {
      if (document.hidden || !width || !height) return;
      const current = latest.current;
      const calm = current.quiet || media.matches;
      if (!calm) raf = requestAnimationFrame(draw);
      if (nonce !== current.nonce || effect !== current.effect) {
        landed = false;
        start = now;
        nonce = current.nonce;
        effect = current.effect;
        last = -Infinity;
      }
      const t = (now - start) / 1000;
      if (now - last < (effect === "idle" || t > 2 ? 100 : 32)) return;
      last = now;
      if (current.still) {
        paintArena(ctx, width, height, sheets, { ...current, effect: current.still }, contact(current.still) + 0.14, 0);
      } else paintArena(ctx, width, height, sheets, current, calm ? 2 : t, calm ? 0 : now / 1000);
      if (!landed && (effect === "bolt" || effect === "ward" || effect === "nova" || effect === "hurt") && t >= contact(effect)) {
        landed = true;
        current.onContact?.();
      }
    };
    const refresh = () => {
      cancelAnimationFrame(raf);
      last = -Infinity;
      draw(performance.now());
    };
    const resize = new ResizeObserver(() => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const scale = Math.min(1.5, devicePixelRatio, Math.sqrt(950000 / Math.max(width * height, 1)));
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      refresh();
    });
    for (const sheet of sheets) sheet.onload = refresh;
    refreshFrame.current = refresh;
    resize.observe(canvas);
    media.addEventListener("change", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      refreshFrame.current = null;
      for (const sheet of sheets) sheet.onload = null;
      cancelAnimationFrame(raf);
      resize.disconnect();
      media.removeEventListener("change", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [props.foe, props.wayfarer.tool, props.quiet]);
  return <canvas ref={ref} aria-hidden="true" style={{ width: "100%", height: "100%", display: "block", background: "url(" + art + "pool.webp) center / cover" }} />;
}
