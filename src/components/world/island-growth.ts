/**
 * Tidegrove Sanctuary — meaningful Wayfarer starting place (Hearthstone Arrival Court &
 * Cottage Threshold Nook) and spatial garden growth that visibly responds where you plant,
 * water, and connect ideas.
 *
 * Strictly privacy-safe: sealed ideas (`!idea.privacy.clientReadable`) contribute zero
 * progression signals and render with fixed, uniform neutral visuals so stage, watering,
 * dormancy, authorship, and connections never leak.
 *
 * Zero geometry/material allocation during `sync()` or `update()`; all resources attach
 * under `parent` so `disposeTree(scene)` cleans up completely on unmount.
 */

import * as THREE from "three";
import { COTTAGE, mesh, pivot, rnd, scatter, softDotTexture, terrainY, toon } from "./sanctuary-kit";
import { TAU, clamp01 } from "./sanctuary-geom";
import { PLOT_POSITIONS } from "./sanctuary-beds";
import { PLOT_COUNT, TOTAL_ROUTES, SEGMENTS_PER_ROUTE, BLOSSOMS_PER_ROUTE, MEADOW_BLOOMS_PER_PLOT, DEW_MOTES_PER_PLOT, STARTING_COURT, type IslandGrowthSnapshot, type IslandGrowthSystem, computeIslandGrowth } from "./island-growth-profile";
import { buildHearthstoneCourtGeo, buildThresholdNooks, buildVineSegmentGeo, buildVineBlossomGeo, buildPathLanternBodyGeo, buildMeadowBloomClusterGeo } from "./island-growth-geometry";
import { precomputeAllRoutes } from "./island-growth-paths";
export * from "./island-growth-profile";

// ───────────────────────── Main 3D Island Growth System ─────────────────────────

interface MeadowBloomSlot {
  plotIndex: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  baseScale: number;
  tint: THREE.Color;
}

interface LanternSlot {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export function createIslandGrowth(parent: THREE.Object3D): IslandGrowthSystem {
  const root = pivot(parent);
  root.name = "sanctuary-island-growth";

  // ── 1. Meaningful Starting Place (Hearthstone Court + Cottage Threshold Nooks) ──
  const startingGroup = pivot(root);
  startingGroup.name = "wayfarer-starting-place";
  const court = buildHearthstoneCourtGeo();
  mesh(startingGroup, court.stone, toon("#FFFFFF", { vertexColors: true }), [0, 0, 0], false);
  const courtBrassMat = toon("#DEB04E", { emissive: "#784C0E", emissiveIntensity: 0.32 });
  mesh(startingGroup, court.brass, courtBrassMat, [0, 0, 0], false);
  const { starterSeedlings, thresholdLampGlow, thresholdLampMat } = buildThresholdNooks(startingGroup);

  // ── 2. Spatial Meadow Wildflower Drifts Around Planted Plots (1 instanced draw call) ──
  const bloomSlots: MeadowBloomSlot[] = [];
  const MEADOW_PALETTE = ["#FFF7DF", "#FFD6E2", "#FFE694", "#CFE4FF", "#E2CCFF"];
  for (let pIdx = 0; pIdx < PLOT_COUNT; pIdx += 1) {
    const p = PLOT_POSITIONS[pIdx];
    const outward = Math.atan2(p.z, p.x);
    for (let j = 0; j < MEADOW_BLOOMS_PER_PLOT; j += 1) {
      const seed = pIdx * 53 + j * 19 + 7;
      const a = outward + (j - (MEADOW_BLOOMS_PER_PLOT - 1) * 0.5) * 0.72 + (rnd(seed) - 0.5) * 0.28;
      const r = 1.08 + rnd(seed + 1) * 0.52;
      let wx = p.x + Math.cos(a) * r;
      let wz = p.z + Math.sin(a) * r;
      // Keep South avenue walking lane & cottage porch crisp and unobstructed
      if (Math.abs(wx) < 1.1 && wz > 3.4) {
        wx = wx < 0 ? -1.22 : 1.22;
      }
      const cdx = wx - COTTAGE.x;
      const cdz = wz - COTTAGE.z;
      const cdist = Math.hypot(cdx, cdz);
      if (cdist < COTTAGE.r + 0.35 && cdist > 1e-4) {
        const push = (COTTAGE.r + 0.35) / cdist;
        wx = COTTAGE.x + cdx * push;
        wz = COTTAGE.z + cdz * push;
      }
      bloomSlots.push({
        plotIndex: pIdx,
        x: wx,
        y: terrainY(wx, wz),
        z: wz,
        yaw: rnd(seed + 3) * TAU,
        baseScale: 0.68 + rnd(seed + 5) * 0.44,
        tint: new THREE.Color(MEADOW_PALETTE[(pIdx + j) % MEADOW_PALETTE.length]),
      });
    }
  }
  const meadowBloomMat = toon("#FFFFFF", { vertexColors: true, side: THREE.DoubleSide });
  const meadowBlooms = scatter(
    root,
    buildMeadowBloomClusterGeo(),
    meadowBloomMat,
    bloomSlots.length,
    (_i, o) => {
      o.scale.setScalar(0);
    },
  );
  meadowBlooms.name = "island-growth-meadow-blooms";
  meadowBlooms.frustumCulled = false;
  meadowBlooms.count = 0;
  meadowBlooms.visible = false;

  // ── 3. Mossy Garden Lantern Bollards Beside Watered/Thriving Plots (2 instanced draw calls) ──
  const lanternSlots: LanternSlot[] = PLOT_POSITIONS.map((p, i) => {
    const out = Math.atan2(p.z, p.x);
    const side = i % 2 === 0 ? 0.55 : -0.55;
    const a = out + side;
    const wx = p.x + Math.cos(a) * 0.78;
    const wz = p.z + Math.sin(a) * 0.78;
    return {
      x: wx,
      y: terrainY(wx, wz) - 0.01,
      z: wz,
      yaw: Math.atan2(-wx, -wz),
    };
  });
  const pathLanternBody = scatter(
    root,
    buildPathLanternBodyGeo(),
    toon("#FFFFFF", { vertexColors: true }),
    PLOT_COUNT,
    (_i, o) => {
      o.scale.setScalar(0);
    },
    true,
  );
  pathLanternBody.name = "island-growth-lantern-bodies";
  pathLanternBody.frustumCulled = false;
  pathLanternBody.count = 0;
  pathLanternBody.visible = false;

  const pathLanternCoreMat = new THREE.MeshBasicMaterial({ color: "#FFE090", fog: false });
  const pathLanternCoreGeo = new THREE.SphereGeometry(0.055, 10, 8).scale(1, 1.2, 1).translate(0, 0.305, 0);
  const pathLanternCores = scatter(root, pathLanternCoreGeo, pathLanternCoreMat, PLOT_COUNT, (_i, o) => {
    o.scale.setScalar(0);
  });
  pathLanternCores.name = "island-growth-lantern-cores";
  pathLanternCores.frustumCulled = false;
  pathLanternCores.count = 0;
  pathLanternCores.visible = false;

  // ── 4. Living Connection Vines & Blossoms (2 instanced draw calls total) ──
  const precomputedRoutes = precomputeAllRoutes();
  const vineMat = toon("#FFFFFF", { vertexColors: true, side: THREE.DoubleSide });
  const vineMesh = scatter(
    root,
    buildVineSegmentGeo(),
    vineMat,
    TOTAL_ROUTES * SEGMENTS_PER_ROUTE,
    (_i, o) => {
      o.scale.setScalar(0);
    },
  );
  vineMesh.name = "island-growth-connection-vines";
  vineMesh.frustumCulled = false;
  vineMesh.count = 0;
  vineMesh.visible = false;

  const blossomMat = toon("#FFFFFF", {
    vertexColors: true,
    side: THREE.DoubleSide,
    emissive: "#5E4A1E",
    emissiveIntensity: 0.25,
  });
  const blossomMesh = scatter(
    root,
    buildVineBlossomGeo(),
    blossomMat,
    TOTAL_ROUTES * BLOSSOMS_PER_ROUTE,
    (_i, o) => {
      o.scale.setScalar(0);
    },
  );
  blossomMesh.name = "island-growth-connection-blossoms";
  blossomMesh.frustumCulled = false;
  blossomMesh.count = 0;
  blossomMesh.visible = false;

  // ── 5. Pooled Dewdrop & Vitality Shimmer Motes Over Watered/Connected Plots (1 draw call) ──
  const TOTAL_MOTES = PLOT_COUNT * DEW_MOTES_PER_PLOT;
  const motePos = new Float32Array(TOTAL_MOTES * 3);
  const moteCol = new Float32Array(TOTAL_MOTES * 3);
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3).setUsage(THREE.DynamicDrawUsage));
  moteGeo.setAttribute("color", new THREE.BufferAttribute(moteCol, 3).setUsage(THREE.DynamicDrawUsage));
  const moteMat = new THREE.PointsMaterial({
    map: softDotTexture(),
    size: 0.16,
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const dewMotes = new THREE.Points(moteGeo, moteMat);
  dewMotes.name = "island-growth-dew-motes";
  dewMotes.frustumCulled = false;
  dewMotes.visible = false;
  root.add(dewMotes);

  // ── Runtime State (zero per-frame allocations) ──
  let snapshot: IslandGrowthSnapshot = computeIslandGrowth([], null, STARTING_COURT);
  const plotGrowCurrent = new Float32Array(PLOT_COUNT);
  const plotGrowTarget = new Float32Array(PLOT_COUNT);
  const plotLanternCurrent = new Float32Array(PLOT_COUNT);
  const plotLanternTarget = new Float32Array(PLOT_COUNT);
  const plotPulse = new Float32Array(PLOT_COUNT);
  const routeCurrent = new Float32Array(TOTAL_ROUTES);
  const routeTarget = new Float32Array(TOTAL_ROUTES);
  const routeColors: THREE.Color[] = Array.from({ length: TOTAL_ROUTES }, () => new THREE.Color("#FFE08A"));
  let hearthCurrent = 0;
  let syncedOnce = false;

  const dummy = new THREE.Object3D();
  const scratchColor = new THREE.Color();
  const baseLampColor = new THREE.Color("#FFD584");
  const dewBlue = new THREE.Color("#9CE6FF");
  const warmGold = new THREE.Color("#FFE088");
  const white = new THREE.Color("#FFFFFF");

  const applyTargetsFromSnapshot = (snap: IslandGrowthSnapshot, snapImmediate: boolean) => {
    routeTarget.fill(0);
    for (let i = 0; i < PLOT_COUNT; i += 1) {
      const p = snap.plots[i];
      // Sealed & empty plots keep meadow halo at 0 so sealed state never leaks outward
      const targetBloom =
        p.occupied && !p.sealed
          ? clamp01(0.36 + p.watered * 0.44 + p.connected * 0.2) * (p.dormant ? 0.35 : 1)
          : 0;
      plotGrowTarget[i] = targetBloom;

      const targetLantern =
        p.occupied && !p.sealed && !p.dormant && (p.watered >= 0.44 || p.connected > 0)
          ? clamp01(0.65 + p.watered * 0.35)
          : 0;
      plotLanternTarget[i] = targetLantern;

      if (snapImmediate) {
        plotGrowCurrent[i] = targetBloom;
        plotLanternCurrent[i] = targetLantern;
      }
    }

    for (const r of snap.routes) {
      routeTarget[r.routeSlot] = r.strength;
      routeColors[r.routeSlot].set(r.accentHex);
      if (snapImmediate) routeCurrent[r.routeSlot] = r.strength;
    }
    if (snapImmediate) hearthCurrent = snap.hearthWarmth;
  };

  return {
    root,
    sync(plotIdeas, wallet, focusPos = STARTING_COURT) {
      snapshot = computeIslandGrowth(plotIdeas, wallet, focusPos);
      // Snap existing state cleanly on initial load so returning players see their grown garden immediately
      applyTargetsFromSnapshot(snapshot, !syncedOnce);
      syncedOnce = true;
      return snapshot;
    },
    triggerSpell(spell, plotIndex) {
      if (plotIndex < 0 || plotIndex >= PLOT_COUNT) return;
      const profile = snapshot.plots[plotIndex];
      if (!profile || profile.sealed) return;
      if (spell.kind === "water" || spell.kind === "plant" || spell.kind === "branch") {
        plotPulse[plotIndex] = 1;
      }
    },
    update(dt, time, _playerPos, warmth, calm = false) {
      const safeDt = Math.max(0, Math.min(0.1, dt));
      const rate = calm ? 1 : 1 - Math.exp(-2.6 * safeDt);
      const fastRate = calm ? 1 : 1 - Math.exp(-4.2 * safeDt);

      hearthCurrent += (snapshot.hearthWarmth - hearthCurrent) * rate;

      // Update starting place warmth & potting-stool starter seedlings
      const flicker = calm ? 1 : 0.94 + 0.04 * Math.sin(time * 5.8) + 0.02 * Math.sin(time * 11.3);
      const lampStrength = (0.72 + warmth * 0.48 + hearthCurrent * 0.35) * flicker;
      thresholdLampMat.color.copy(baseLampColor).multiplyScalar(lampStrength);
      thresholdLampGlow.material.opacity = clamp01((0.28 + warmth * 0.38 + hearthCurrent * 0.24) * flicker);
      courtBrassMat.emissiveIntensity = 0.22 + warmth * 0.2 + hearthCurrent * 0.28;

      const seedlingScale = hearthCurrent > 0.04 ? 0.45 + hearthCurrent * 0.72 : 0;
      starterSeedlings.visible = seedlingScale > 0.01;
      if (starterSeedlings.visible) {
        starterSeedlings.scale.setScalar(seedlingScale);
      }

      // 1. Update per-plot meadow wildflower drifts & mossy path lanterns
      let bloomCount = 0;
      let lanternCount = 0;
      for (let i = 0; i < PLOT_COUNT; i += 1) {
        if (plotPulse[i] > 0) {
          plotPulse[i] = calm ? 0 : Math.max(0, plotPulse[i] - safeDt * 0.55);
        }
        plotGrowCurrent[i] += (plotGrowTarget[i] - plotGrowCurrent[i]) * rate;
        plotLanternCurrent[i] += (plotLanternTarget[i] - plotLanternCurrent[i]) * fastRate;

        const g = plotGrowCurrent[i];
        const pulseLift = calm ? 0 : Math.sin(plotPulse[i] * Math.PI) * 0.14;
        if (g > 0.015) {
          const p = snapshot.plots[i];
          const baseIdx = i * MEADOW_BLOOMS_PER_PLOT;
          const visibleHere = Math.max(2, Math.ceil(g * MEADOW_BLOOMS_PER_PLOT));
          for (let j = 0; j < visibleHere; j += 1) {
            const slot = bloomSlots[baseIdx + j];
            const reveal = clamp01((g * MEADOW_BLOOMS_PER_PLOT - j) * 0.85 + 0.25);
            const sc = slot.baseScale * (0.45 + 0.65 * reveal) * (1 + pulseLift);
            dummy.position.set(slot.x, slot.y, slot.z);
            dummy.rotation.set(0, slot.yaw, 0);
            dummy.scale.setScalar(sc);
            dummy.updateMatrix();
            meadowBlooms.setMatrixAt(bloomCount, dummy.matrix);
            scratchColor.copy(slot.tint).lerp(white, p.hydrated ? 0.14 : 0);
            meadowBlooms.setColorAt(bloomCount, scratchColor);
            bloomCount += 1;
          }
        }

        const lg = plotLanternCurrent[i];
        if (lg > 0.02) {
          const ls = lanternSlots[i];
          dummy.position.set(ls.x, ls.y, ls.z);
          dummy.rotation.set(0, ls.yaw, 0);
          dummy.scale.setScalar(lg * (1 + pulseLift * 0.5));
          dummy.updateMatrix();
          pathLanternBody.setMatrixAt(lanternCount, dummy.matrix);
          pathLanternCores.setMatrixAt(lanternCount, dummy.matrix);
          lanternCount += 1;
        }
      }

      meadowBlooms.count = bloomCount;
      meadowBlooms.visible = bloomCount > 0;
      if (bloomCount > 0) {
        meadowBlooms.instanceMatrix.needsUpdate = true;
        if (meadowBlooms.instanceColor) meadowBlooms.instanceColor.needsUpdate = true;
      }

      pathLanternBody.count = lanternCount;
      pathLanternCores.count = lanternCount;
      pathLanternBody.visible = lanternCount > 0;
      pathLanternCores.visible = lanternCount > 0;
      if (lanternCount > 0) {
        pathLanternCoreMat.color
          .copy(warmGold)
          .multiplyScalar((0.78 + warmth * 0.45) * flicker);
        pathLanternBody.instanceMatrix.needsUpdate = true;
        pathLanternCores.instanceMatrix.needsUpdate = true;
      }

      // 2. Update living connection vines & blossoms
      let vineCount = 0;
      let blossomCount = 0;
      for (let slot = 0; slot < TOTAL_ROUTES; slot += 1) {
        routeCurrent[slot] += (routeTarget[slot] - routeCurrent[slot]) * rate;
        const rg = routeCurrent[slot];
        if (rg <= 0.015) continue;

        const pre = precomputedRoutes[slot];
        const reach = clamp01(0.28 + rg * 0.72);
        for (let k = 0; k < pre.segments.length; k += 1) {
          const seg = pre.segments[k];
          const unfurl = clamp01((reach - seg.t + 0.14) / 0.18);
          if (unfurl <= 0.02) continue;
          const girth = (0.72 + rg * 0.36) * unfurl;
          dummy.position.set(seg.x, seg.y, seg.z);
          dummy.rotation.set(seg.pitch, seg.yaw, 0, "YXZ");
          dummy.scale.set(girth, girth, seg.scaleLen * unfurl);
          dummy.updateMatrix();
          vineMesh.setMatrixAt(vineCount, dummy.matrix);
          vineCount += 1;
        }

        const routeTint = routeColors[slot];
        for (let b = 0; b < pre.blossoms.length; b += 1) {
          const bl = pre.blossoms[b];
          const unfurl = clamp01((reach - bl.t + 0.08) / 0.16);
          if (unfurl <= 0.04) continue;
          const pulse = calm ? 1 : 0.92 + 0.12 * Math.sin(time * 2.1 - bl.t * 6.0 + slot);
          const bs = (0.7 + rg * 0.45) * unfurl * pulse;
          dummy.position.set(bl.x, bl.y, bl.z);
          dummy.rotation.set(0, bl.yaw, 0);
          dummy.scale.setScalar(bs);
          dummy.updateMatrix();
          blossomMesh.setMatrixAt(blossomCount, dummy.matrix);
          scratchColor.copy(routeTint).lerp(warmGold, 0.24);
          blossomMesh.setColorAt(blossomCount, scratchColor);
          blossomCount += 1;
        }
      }

      vineMesh.count = vineCount;
      vineMesh.visible = vineCount > 0;
      if (vineCount > 0) {
        vineMesh.instanceMatrix.needsUpdate = true;
      }

      blossomMesh.count = blossomCount;
      blossomMesh.visible = blossomCount > 0;
      if (blossomCount > 0) {
        blossomMesh.instanceMatrix.needsUpdate = true;
        if (blossomMesh.instanceColor) blossomMesh.instanceColor.needsUpdate = true;
      }

      // 3. Update hydration & connection dew motes (strictly readable plots, calm-safe)
      let activeMotes = 0;
      for (let i = 0; i < PLOT_COUNT; i += 1) {
        const p = snapshot.plots[i];
        if (!p.occupied || p.sealed || p.dormant) continue;
        const showMotes = p.hydrated || p.connected >= 0.45 || plotPulse[i] > 0.05;
        if (!showMotes) continue;

        const base = PLOT_POSITIONS[i];
        const baseY = terrainY(base.x, base.z);
        const col = p.hydrated || plotPulse[i] > 0.05 ? dewBlue : warmGold;

        for (let m = 0; m < DEW_MOTES_PER_PLOT; m += 1) {
          const seed = i * 29 + m * 11;
          const phase = calm ? rnd(seed) : (time * (0.28 + rnd(seed) * 0.14) + rnd(seed + 1)) % 1;
          const ang = rnd(seed + 2) * TAU + (calm ? 0 : time * 0.45);
          const rad = 0.34 + rnd(seed + 3) * 0.46;
          const mx = base.x + Math.cos(ang) * rad;
          const mz = base.z + Math.sin(ang) * rad;
          const my = baseY + 0.22 + phase * 1.15;

          const o = activeMotes * 3;
          motePos[o] = mx;
          motePos[o + 1] = my;
          motePos[o + 2] = mz;
          const fade = calm ? 0.55 : Math.sin(phase * Math.PI);
          moteCol[o] = col.r * fade;
          moteCol[o + 1] = col.g * fade;
          moteCol[o + 2] = col.b * fade;
          activeMotes += 1;
        }
      }

      dewMotes.visible = activeMotes > 0;
      if (activeMotes > 0) {
        moteGeo.setDrawRange(0, activeMotes);
        (moteGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        (moteGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
        moteMat.opacity = calm ? 0.45 : 0.76;
      }
    },
    getSnapshot: () => snapshot,
  };
}
