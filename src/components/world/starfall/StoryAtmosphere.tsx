"use client";

import React, { useRef, type CSSProperties } from "react";
import { ripple } from "./story-water";
import { useStoryMotion } from "./story-motion";
import {
  adaptLayersForPower,
  resolveAtmosphereSpec,
  seededUnit,
  type AtmosphereLayerSpec,
} from "./story-atmosphere-catalog";

export interface StoryAtmosphereProps {
  /** Scene plate key such as 'realms/kiln', 'places/greenhouse', 'pier', 'shores/dawn', or bare 'greenhouse'. */
  scene?: string | null;
  /** Optional quiet-mode override (also honors GardenShell quietMode and `[data-quiet-mode="true"]`). */
  quiet?: boolean;
  /** Suppresses kinetic drift while keeping whisper-soft static light accents (e.g. during focused questions). */
  calm?: boolean;
  /** Optional additional class name on the outer atmospheric wrapper. */
  className?: string;
}

const VIEW_W = 600;
const VIEW_H = 400;

const px = (pct: number) => Math.round((pct / 100) * VIEW_W);
const py = (pct: number) => Math.round((pct / 100) * VIEW_H);

function renderLayer(sceneKey: string, layer: AtmosphereLayerSpec, layerIndex: number) {
  const seed = `${sceneKey}:${layer.kind}:${layerIndex}`;
  const colorClass = `sf-atmo-c--${layer.token}`;
  const xMin = layer.xMin ?? 10;
  const xMax = layer.xMax ?? 90;
  const yMin = layer.yMin ?? 10;
  const yMax = layer.yMax ?? 82;
  const baseDur = layer.durationSec ?? 8;

  switch (layer.kind) {
    case "hearthGlow": {
      const cx = px(layer.x ?? 50);
      const cy = py(layer.y ?? 50);
      const s = layer.scale ?? 1;
      return (
        <g
          key={seed}
          className={`sf-atmo-glow ${colorClass}`}
          style={{ "--atmo-dur": `${baseDur}s`, "--atmo-delay": `${-(layerIndex * 1.1)}s` } as CSSProperties}
        >
          <circle className="sf-atmo-glow-outer" cx={cx} cy={cy} r={Math.round(74 * s)} opacity={0.14} />
          <circle cx={cx} cy={cy} r={Math.round(40 * s)} opacity={0.16} />
          <circle cx={cx} cy={cy} r={Math.round(18 * s)} opacity={0.22} />
        </g>
      );
    }

    case "embers":
      return (
        <g key={seed} className={colorClass}>
          {Array.from({ length: layer.count }, (_, i) => {
            const cx = px(xMin + seededUnit(seed, i, 1) * (xMax - xMin));
            const cy = py(yMin + seededUnit(seed, i, 2) * (yMax - yMin));
            const r = 1.6 + seededUnit(seed, i, 3) * 1.8;
            const dx = Math.round((seededUnit(seed, i, 4) - 0.35) * 28);
            const dur = (baseDur * (0.78 + seededUnit(seed, i, 5) * 0.48)).toFixed(2);
            const delay = (-seededUnit(seed, i, 6) * baseDur).toFixed(2);
            return (
              <circle
                key={i}
                className="sf-atmo-ember"
                cx={cx}
                cy={cy}
                r={r}
                style={{ "--atmo-dx": `${dx}px`, "--atmo-dur": `${dur}s`, "--atmo-delay": `${delay}s` } as CSSProperties}
              />
            );
          })}
        </g>
      );

    case "steam":
      return (
        <g key={seed} className={colorClass}>
          {Array.from({ length: layer.count }, (_, i) => {
            const x = px(xMin + seededUnit(seed, i, 11) * (xMax - xMin));
            const y = py(yMin + seededUnit(seed, i, 12) * (yMax - yMin));
            const h = 24 + Math.round(seededUnit(seed, i, 13) * 20);
            const bend = 6 + Math.round(seededUnit(seed, i, 14) * 8);
            const dx = Math.round((seededUnit(seed, i, 15) - 0.5) * 18);
            const dur = (baseDur * (0.85 + seededUnit(seed, i, 16) * 0.35)).toFixed(2);
            const delay = (-seededUnit(seed, i, 17) * baseDur).toFixed(2);
            return (
              <path
                key={i}
                className="sf-atmo-steam"
                d={`M ${x} ${y} C ${x - bend} ${y - Math.round(h * 0.35)}, ${x + bend} ${y - Math.round(h * 0.7)}, ${x} ${y - h}`}
                style={{ "--atmo-dx": `${dx}px`, "--atmo-dur": `${dur}s`, "--atmo-delay": `${delay}s` } as CSSProperties}
              />
            );
          })}
        </g>
      );

    case "waterShimmer":
      return <g key={seed} className={colorClass}>
        {Array.from({ length: layer.count }, (_, i) => {
          const wave = ripple(sceneKey, i);
          const unit = wave.length / 10;
          return <path key={i} className="sf-atmo-water" d={wave.path}
            strokeDasharray={[4 * unit, unit, 2 * unit, unit, 2 * unit].join(" ")}
            style={{ "--atmo-dx": wave.dx + "px", "--atmo-dy": wave.dy + "px",
              "--atmo-dur": (baseDur * wave.speed).toFixed(2) + "s",
              "--atmo-delay": (-baseDur * wave.delay).toFixed(2) + "s" } as CSSProperties} />;
        })}
      </g>;

    case "mistDrift":
      return (
        <g key={seed} className={colorClass}>
          {Array.from({ length: layer.count }, (_, i) => {
            const cx = px(xMin + ((i + 0.5) / layer.count) * (xMax - xMin));
            const cy = py(yMin + seededUnit(seed, i, 31) * (yMax - yMin));
            const rx = 86 + Math.round(seededUnit(seed, i, 32) * 64);
            const ry = 14 + Math.round(seededUnit(seed, i, 33) * 12);
            const dx = 22 + Math.round(seededUnit(seed, i, 34) * 22);
            const dur = (baseDur * (0.85 + seededUnit(seed, i, 35) * 0.35)).toFixed(2);
            const delay = (-seededUnit(seed, i, 36) * baseDur).toFixed(2);
            return (
              <ellipse
                key={i}
                className="sf-atmo-mist"
                cx={cx}
                cy={cy}
                rx={rx}
                ry={ry}
                style={{ "--atmo-dx": `${dx}px`, "--atmo-dur": `${dur}s`, "--atmo-delay": `${delay}s` } as CSSProperties}
              />
            );
          })}
        </g>
      );

    case "botanicalDrift":
      return (
        <g key={seed} className={colorClass}>
          {Array.from({ length: layer.count }, (_, i) => {
            const cx = px(xMin + seededUnit(seed, i, 41) * (xMax - xMin));
            const cy = py(yMin + seededUnit(seed, i, 42) * (yMax - yMin));
            const rx = 2.2 + seededUnit(seed, i, 43) * 2.2;
            const ry = 1.2 + seededUnit(seed, i, 44) * 1.4;
            const dx = Math.round((seededUnit(seed, i, 45) - 0.3) * 36);
            const dur = (baseDur * (0.78 + seededUnit(seed, i, 46) * 0.45)).toFixed(2);
            const delay = (-seededUnit(seed, i, 47) * baseDur).toFixed(2);
            return (
              <ellipse
                key={i}
                className="sf-atmo-botanical"
                cx={cx}
                cy={cy}
                rx={rx}
                ry={ry}
                style={{ "--atmo-dx": `${dx}px`, "--atmo-dur": `${dur}s`, "--atmo-delay": `${delay}s` } as CSSProperties}
              />
            );
          })}
        </g>
      );

    case "starfield":
      return (
        <g key={seed} className={colorClass}>
          {layer.x !== undefined && layer.y !== undefined && (
            <g
              className="sf-atmo-star-cross"
              style={{ "--atmo-dur": `${(baseDur * 1.15).toFixed(2)}s`, "--atmo-delay": "-0.6s" } as CSSProperties}
            >
              <line x1={px(layer.x) - 11} y1={py(layer.y)} x2={px(layer.x) + 11} y2={py(layer.y)} />
              <line x1={px(layer.x)} y1={py(layer.y) - 11} x2={px(layer.x)} y2={py(layer.y) + 11} />
              <circle cx={px(layer.x)} cy={py(layer.y)} r={2.2} fill="currentColor" stroke="none" />
            </g>
          )}
          {Array.from({ length: layer.count }, (_, i) => {
            const cx = px(xMin + seededUnit(seed, i, 51) * (xMax - xMin));
            const cy = py(yMin + seededUnit(seed, i, 52) * (yMax - yMin));
            const r = 1.1 + seededUnit(seed, i, 53) * 1.4;
            const dur = (baseDur * (0.7 + seededUnit(seed, i, 54) * 0.65)).toFixed(2);
            const delay = (-seededUnit(seed, i, 55) * baseDur).toFixed(2);
            return (
              <circle
                key={i}
                className="sf-atmo-star"
                cx={cx}
                cy={cy}
                r={r}
                style={{ "--atmo-dur": `${dur}s`, "--atmo-delay": `${delay}s` } as CSSProperties}
              />
            );
          })}
        </g>
      );

    case "beaconWave": {
      const cx = px(layer.x ?? 50);
      const cy = py(layer.y ?? 36);
      return (
        <g key={seed} className={colorClass}>
          {Array.from({ length: layer.count }, (_, i) => {
            const delay = (-(i / Math.max(1, layer.count)) * baseDur).toFixed(2);
            return (
              <circle
                key={i}
                className="sf-atmo-beacon"
                cx={cx}
                cy={cy}
                r={26}
                style={{ "--atmo-dur": `${baseDur}s`, "--atmo-delay": `${delay}s` } as CSSProperties}
              />
            );
          })}
        </g>
      );
    }

    case "snowDrift":
      return (
        <g key={seed} className={colorClass}>
          {Array.from({ length: layer.count }, (_, i) => {
            const cx = px(xMin + seededUnit(seed, i, 61) * (xMax - xMin));
            const cy = py(yMin + seededUnit(seed, i, 62) * (yMax - yMin));
            const r = 1.3 + seededUnit(seed, i, 63) * 1.6;
            const dx = Math.round(10 + seededUnit(seed, i, 64) * 20);
            const dur = (baseDur * (0.78 + seededUnit(seed, i, 65) * 0.48)).toFixed(2);
            const delay = (-seededUnit(seed, i, 66) * baseDur).toFixed(2);
            return (
              <circle
                key={i}
                className="sf-atmo-snow"
                cx={cx}
                cy={cy}
                r={r}
                style={{ "--atmo-dx": `${dx}px`, "--atmo-dur": `${dur}s`, "--atmo-delay": `${delay}s` } as CSSProperties}
              />
            );
          })}
        </g>
      );

    case "rainDrift":
      return (
        <g key={seed} className={colorClass}>
          {Array.from({ length: layer.count }, (_, i) => {
            const x = px(xMin + seededUnit(seed, i, 71) * (xMax - xMin));
            const y = py(yMin + seededUnit(seed, i, 72) * (yMax - yMin));
            const len = 14 + Math.round(seededUnit(seed, i, 73) * 10);
            const dur = (baseDur * (0.75 + seededUnit(seed, i, 74) * 0.45)).toFixed(2);
            const delay = (-seededUnit(seed, i, 75) * baseDur).toFixed(2);
            return (
              <line
                key={i}
                className="sf-atmo-rain"
                x1={x}
                y1={y}
                x2={x - 4}
                y2={y + len}
                style={{ "--atmo-dur": `${dur}s`, "--atmo-delay": `${delay}s` } as CSSProperties}
              />
            );
          })}
        </g>
      );

    case "sunDust":
      return (
        <g key={seed} className={colorClass}>
          {Array.from({ length: layer.count }, (_, i) => {
            const cx = px(xMin + seededUnit(seed, i, 81) * (xMax - xMin));
            const cy = py(yMin + seededUnit(seed, i, 82) * (yMax - yMin));
            const r = 1.3 + seededUnit(seed, i, 83) * 1.4;
            const dx = Math.round((seededUnit(seed, i, 84) - 0.4) * 24);
            const dy = -Math.round(8 + seededUnit(seed, i, 85) * 18);
            const dur = (baseDur * (0.8 + seededUnit(seed, i, 86) * 0.45)).toFixed(2);
            const delay = (-seededUnit(seed, i, 87) * baseDur).toFixed(2);
            return (
              <circle
                key={i}
                className="sf-atmo-dust"
                cx={cx}
                cy={cy}
                r={r}
                style={
                  {
                    "--atmo-dx": `${dx}px`,
                    "--atmo-dy": `${dy}px`,
                    "--atmo-dur": `${dur}s`,
                    "--atmo-delay": `${delay}s`,
                  } as CSSProperties
                }
              />
            );
          })}
        </g>
      );
  }
}

/**
 * Reusable layered ambient atmosphere for Starfall campaign, Story Studio, and Atlas realm plates.
 * Safe to mount directly inside `.sf-plate` (emits zero `<span>` or `<img>` elements).
 */
export function StoryAtmosphere({ scene, quiet, calm, className }: StoryAtmosphereProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const motion = useStoryMotion({ quiet, calm, ref: rootRef });
  const spec = resolveAtmosphereSpec(scene);

  if (!spec) return null;

  const height = spec.key === "places/island" ? VIEW_W : spec.key === "tree" ? 750 : VIEW_H;
  const layers = adaptLayersForPower(spec.layers, motion.lowPower);
  const rootClass = className ? `sf-atmosphere ${className}` : "sf-atmosphere";

  return (
    <div
      ref={rootRef}
      className={rootClass}
      aria-hidden="true"
      data-scene={spec.key}
      data-palette={spec.palette}
      data-motion={motion.mode}
      data-paused={motion.paused ? "true" : "false"}
      data-low-power={motion.lowPower ? "true" : "false"}
      data-calm={motion.calm ? "true" : "false"}
    >
      <svg
        className="sf-atmosphere__svg"
        viewBox={`0 0 ${VIEW_W} ${height}`}
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
      >
        <g transform={height === VIEW_H ? undefined : "scale(1 " + height / VIEW_H + ")"}>
          {layers.map((layer, index) => renderLayer(spec.key, layer, index))}
        </g>
      </svg>
    </div>
  );
}
