import * as THREE from "three";
import { COTTAGE, rnd, terrainY } from "./sanctuary-kit";
import { TAU } from "./sanctuary-geom";
import { PLOT_POSITIONS } from "./sanctuary-beds";
import { RING_ROUTE_COUNT, TOTAL_ROUTES, SEGMENTS_PER_ROUTE, BLOSSOMS_PER_ROUTE } from "./island-growth-profile";

// ───────────────────────── Precomputed Terrain-Hugging Route Splines ─────────────────────────

interface SampledTransform {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  scaleLen: number;
  t: number;
}

interface PrecomputedRoute {
  segments: SampledTransform[];
  blossoms: Array<{ x: number; y: number; z: number; yaw: number; t: number }>;
}

function buildRouteCurve(slot: number): THREE.CatmullRomCurve3 {
  if (slot < RING_ROUTE_COUNT) {
    const a = PLOT_POSITIONS[slot];
    const b = PLOT_POSITIONS[slot + 1];
    const angA = Math.atan2(a.z, a.x);
    let angB = Math.atan2(b.z, b.x);
    let diff = angB - angA;
    while (diff > Math.PI) diff -= TAU;
    while (diff < -Math.PI) diff += TAU;
    angB = angA + diff;

    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 6; k += 1) {
      const u = k / 6;
      const ang = angA + diff * u;
      const r = 5.82 + Math.sin(u * Math.PI) * 0.34 + Math.sin(u * Math.PI * 2 + slot) * 0.12;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      pts.push(new THREE.Vector3(x, terrainY(x, z) + 0.032, z));
    }
    return new THREE.CatmullRomCurve3(pts);
  }

  const plotIdx = slot - RING_ROUTE_COUNT;
  const p = PLOT_POSITIONS[plotIdx];
  const ang = Math.atan2(p.z, p.x);
  const startR = 5.15;
  const endR = 1.98;
  const pts: THREE.Vector3[] = [];

  for (let k = 0; k <= 5; k += 1) {
    const u = k / 5;
    let x = Math.cos(ang) * THREE.MathUtils.lerp(startR, endR, u);
    let z = Math.sin(ang) * THREE.MathUtils.lerp(startR, endR, u);

    // Plots 0 (SW) and 11 (SE) curve gracefully around the Root Cottage flanks instead of through it
    if (plotIdx === 0 || plotIdx === 11) {
      const side = plotIdx === 0 ? -1 : 1;
      const bend = Math.sin(u * Math.PI);
      x += side * bend * 1.15;
      z -= bend * 0.45;
    } else {
      const wave = Math.sin(u * Math.PI * 1.5 + plotIdx * 1.7) * 0.22 * Math.sin(u * Math.PI);
      x += -Math.sin(ang) * wave;
      z += Math.cos(ang) * wave;
    }

    // Ensure no point ever dips inside the cottage radius
    const cdx = x - COTTAGE.x;
    const cdz = z - COTTAGE.z;
    const cdist = Math.hypot(cdx, cdz);
    if (cdist < COTTAGE.r + 0.28 && cdist > 1e-4) {
      const push = (COTTAGE.r + 0.28) / cdist;
      x = COTTAGE.x + cdx * push;
      z = COTTAGE.z + cdz * push;
    }

    pts.push(new THREE.Vector3(x, terrainY(x, z) + 0.032, z));
  }
  return new THREE.CatmullRomCurve3(pts);
}

export function precomputeAllRoutes(): PrecomputedRoute[] {
  const tangent = new THREE.Vector3();
  const out: PrecomputedRoute[] = [];

  for (let slot = 0; slot < TOTAL_ROUTES; slot += 1) {
    const curve = buildRouteCurve(slot);
    const totalLen = Math.max(0.6, curve.getLength());
    const stepLen = totalLen / SEGMENTS_PER_ROUTE;
    const segments: SampledTransform[] = [];
    for (let k = 0; k < SEGMENTS_PER_ROUTE; k += 1) {
      const t = (k + 0.5) / SEGMENTS_PER_ROUTE;
      const pt = curve.getPointAt(t);
      curve.getTangentAt(t, tangent).normalize();
      const yaw = Math.atan2(tangent.x, tangent.z);
      const horiz = Math.max(1e-4, Math.hypot(tangent.x, tangent.z));
      const pitch = -Math.atan2(tangent.y, horiz);
      segments.push({
        x: pt.x,
        y: pt.y,
        z: pt.z,
        yaw,
        pitch,
        scaleLen: (stepLen / 0.46) * 1.08,
        t,
      });
    }

    const blossoms: Array<{ x: number; y: number; z: number; yaw: number; t: number }> = [];
    for (let b = 0; b < BLOSSOMS_PER_ROUTE; b += 1) {
      const t = (b + 0.65) / (BLOSSOMS_PER_ROUTE + 0.35);
      const pt = curve.getPointAt(t);
      blossoms.push({
        x: pt.x,
        y: pt.y + 0.015,
        z: pt.z,
        yaw: rnd(slot * 31 + b * 7) * TAU,
        t,
      });
    }
    out.push({ segments, blossoms });
  }
  return out;
}
