import * as THREE from "three";
import { rnd, scatter, terrainY, toon } from "./sanctuary-kit";
import {
  TAU,
  daisySprayGeo,
  fernClusterGeo,
  fuse,
  grassTuftGeo,
  lathe,
  paintGeo,
  spireSprayGeo,
  stonePillowGeo,
} from "./sanctuary-geom";

/** 12 plots on a 300° ring (radius 5.8) that leaves the South avenue open. */
export const PLOT_POSITIONS: THREE.Vector3[] = Array.from({ length: 12 }, (_, i) => {
  const a = ((120 + (i * 300) / 11) * Math.PI) / 180;
  return new THREE.Vector3(Math.cos(a) * 5.8, 0, Math.sin(a) * 5.8);
});

/** 12 curated botanical border palettes so adjacent empty beds feel like a natural perennial garden. */
const BED_THEMES: Array<{
  daisy: string;
  spire: string;
  daisyBias: number;
  spireBias: number;
  fernBias: number;
  arcShift: number;
}> = [
  { daisy: "#FFF7DF", spire: "#98A6E8", daisyBias: 1.05, spireBias: 0.85, fernBias: 1.0, arcShift: 0.25 },
  { daisy: "#FFD6E2", spire: "#B89AE6", daisyBias: 0.9, spireBias: 1.12, fernBias: 0.85, arcShift: -0.35 },
  { daisy: "#FFE694", spire: "#8AC4E8", daisyBias: 1.12, spireBias: 0.78, fernBias: 1.1, arcShift: 0.5 },
  { daisy: "#FFE2C4", spire: "#A696E0", daisyBias: 0.85, spireBias: 1.05, fernBias: 0.95, arcShift: -0.2 },
  { daisy: "#FFF4D4", spire: "#88B5E2", daisyBias: 1.0, spireBias: 0.95, fernBias: 1.12, arcShift: 0.42 },
  { daisy: "#FFCADC", spire: "#C5A0EA", daisyBias: 1.1, spireBias: 0.9, fernBias: 0.88, arcShift: -0.45 },
  { daisy: "#FFEEA6", spire: "#94A8E6", daisyBias: 0.95, spireBias: 1.08, fernBias: 1.02, arcShift: 0.15 },
  { daisy: "#FFF6E4", spire: "#9EC8E4", daisyBias: 1.08, spireBias: 0.82, fernBias: 1.06, arcShift: -0.3 },
  { daisy: "#FFD8C2", spire: "#B296E4", daisyBias: 0.92, spireBias: 1.1, fernBias: 0.9, arcShift: 0.38 },
  { daisy: "#FFE89E", spire: "#8EB4E6", daisyBias: 1.04, spireBias: 0.92, fernBias: 1.08, arcShift: -0.18 },
  { daisy: "#FFD0DF", spire: "#A89CE8", daisyBias: 1.0, spireBias: 1.02, fernBias: 0.94, arcShift: 0.46 },
  { daisy: "#FFF3D2", spire: "#90C0E0", daisyBias: 1.06, spireBias: 0.88, fernBias: 1.04, arcShift: -0.4 },
];

interface GrassSlot {
  plotIndex: number;
  inner: boolean;
  x: number;
  y: number;
  z: number;
  rotY: number;
  sx: number;
  sy: number;
  sz: number;
}

interface FloraSlot {
  x: number;
  y: number;
  z: number;
  rotY: number;
  sx: number;
  sy: number;
  sz: number;
}

/** Sculpted carved mossy garden boundary marker (~0.44u tall, clearly readable against meadow flowers). */
function carvedMarkerStoneGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape()
    .moveTo(-0.108, 0)
    .lineTo(-0.095, 0.29)
    .quadraticCurveTo(-0.08, 0.395, 0, 0.435)
    .quadraticCurveTo(0.08, 0.395, 0.095, 0.29)
    .lineTo(0.108, 0)
    .closePath();
  const body = new THREE.ExtrudeGeometry(s, {
    depth: 0.06,
    bevelEnabled: true,
    bevelSize: 0.018,
    bevelThickness: 0.018,
    bevelSegments: 3,
    curveSegments: 10,
  }).translate(0, 0.02, -0.03);
  paintGeo(body, "#CFC2AC");

  const inset = new THREE.CylinderGeometry(0.064, 0.064, 0.018, 16)
    .rotateX(Math.PI / 2)
    .translate(0, 0.265, 0.044);
  paintGeo(inset, "#5B4A3A");

  const plinth = lathe(
    [
      [0.15, 0],
      [0.142, 0.045],
      [0.116, 0.075],
      [0, 0.078],
    ],
    14,
  ).scale(1, 1, 0.74);
  paintGeo(plinth, "#9B9180");

  const mossCap = new THREE.SphereGeometry(0.082, 10, 8)
    .scale(1.18, 0.36, 0.74)
    .translate(0.014, 0.425, -0.005);
  paintGeo(mossCap, "#5E9652");

  return fuse([body, inset, plinth, mossCap], false);
}

/** Engraved brass botanical leaf/seed crest inlaid onto the carved garden marker face. */
function markerMedallionGeo(): THREE.BufferGeometry {
  const ring = new THREE.TorusGeometry(0.052, 0.011, 6, 18).translate(0, 0.265, 0.055);
  const seed = new THREE.SphereGeometry(0.03, 10, 8).scale(0.72, 1.3, 0.42).translate(0, 0.265, 0.056);
  return fuse([ring, seed], false);
}

/** Build the persistent borders and markers once. Plant changes only affect the inner grass. */
export function createGardenBeds(parent: THREE.Object3D, brassOpenTone: THREE.Color) {
  const dummy = new THREE.Object3D();
  const bedY = PLOT_POSITIONS.map((p) => terrainY(p.x, p.z));
  /** Bearing from each plot toward the Great Tree center, so borders frame the back/sides cleanly. */
  const inwardAngle = PLOT_POSITIONS.map((p) => Math.atan2(-p.z, -p.x));

  // Shared materials
  const grassWindTime = { value: 0 };
  const plotGrassMat = new THREE.MeshLambertMaterial({
    color: "#FFFFFF",
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  plotGrassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassWindTime;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 gp = instanceMatrix[3].xz;
        float sway = sin(uTime * 1.65 + gp.x * 0.85 + gp.y * 0.65) + 0.4 * sin(uTime * 2.7 + gp.y * 1.5);
        float tip = clamp(position.y / 0.34, 0.0, 1.0);
        transformed.x += sway * 0.045 * tip * tip;
      #endif`,
    );
  };

  const fernMat = toon("#FFFFFF", { vertexColors: true, side: THREE.DoubleSide });
  const flowerMat = toon("#FFFFFF", { vertexColors: true, side: THREE.DoubleSide });
  const stoneMat = toon("#FFFFFF");
  const markerStoneMat = toon("#FFFFFF", { vertexColors: true });
  const markerBrassMat = toon("#FFFFFF", { emissive: "#7A5210", emissiveIntensity: 0.42 });
  const mossPadMat = toon("#86AD65");
  // ── 1. Natural grassy lawn & sedge tufts bridging sanctuary-scene's 1.05 clearing (1 draw call) ──
  const GRASS_PER_PLOT = 16;
  const grassSlots: GrassSlot[] = [];
  for (let pIdx = 0; pIdx < 12; pIdx += 1) {
    const p = PLOT_POSITIONS[pIdx];
    const theme = BED_THEMES[pIdx];
    for (let j = 0; j < GRASS_PER_PLOT; j += 1) {
      const seed = pIdx * 37 + j * 13 + 5;
      const inner = j < 5;
      const a = inner
        ? (j / 5) * TAU + rnd(seed) * 0.9
        : (j / (GRASS_PER_PLOT - 5)) * TAU + theme.arcShift + rnd(seed + 1) * 0.45;
      const r = inner ? 0.16 + rnd(seed + 2) * 0.34 : 0.58 + rnd(seed + 2) * 0.45;
      const wx = p.x + Math.cos(a) * r;
      const wz = p.z + Math.sin(a) * r;
      const wy = terrainY(wx, wz);
      const scaleH = inner ? 0.62 + rnd(seed + 3) * 0.38 : 0.78 + rnd(seed + 3) * 0.55;
      const scaleW = 0.85 + rnd(seed + 4) * 0.4;
      grassSlots.push({
        plotIndex: pIdx,
        inner,
        x: wx,
        y: wy - 0.01,
        z: wz,
        rotY: rnd(seed + 5) * TAU,
        sx: scaleW,
        sy: scaleH,
        sz: scaleW,
      });
    }
  }
  const plotGrassMesh = scatter(parent, grassTuftGeo(), plotGrassMat, grassSlots.length, (i, o, c) => {
    const s = grassSlots[i];
    o.position.set(s.x, s.y, s.z);
    o.rotation.y = s.rotY;
    o.scale.set(s.sx, s.sy, s.sz);
    c.setHSL(0.26 + rnd(i + 17) * 0.06, 0.48, 0.44 + rnd(i + 23) * 0.14);
  });

  // ── 2. Varied perennial & wildflower border clusters across all 12 beds (3 instanced draw calls) ──
  // Stored per-plot so empty plots stay quiet & uncluttered at start and borders bloom as each bed grows.
  const FERNS_PER_PLOT = 5;
  const fernSlots: FloraSlot[] = [];
  const fernMesh = scatter(parent, fernClusterGeo(), fernMat, 12 * FERNS_PER_PLOT, (i, o, c) => {
    const pIdx = Math.floor(i / FERNS_PER_PLOT);
    const k = i % FERNS_PER_PLOT;
    const p = PLOT_POSITIONS[pIdx];
    const theme = BED_THEMES[pIdx];
    const back = inwardAngle[pIdx] + Math.PI + theme.arcShift;
    const a = back + (k - 2) * 0.68 + (rnd(i + 3) - 0.5) * 0.28;
    const r = 0.72 + rnd(i + 7) * 0.28;
    const wx = p.x + Math.cos(a) * r;
    const wz = p.z + Math.sin(a) * r;
    const wy = terrainY(wx, wz) + 0.01;
    const rotY = a + rnd(i + 11) * 1.4;
    const sc = (0.72 + rnd(i + 13) * 0.45) * theme.fernBias;
    const sy = sc * (0.85 + rnd(i + 19) * 0.3);
    fernSlots.push({ x: wx, y: wy, z: wz, rotY, sx: sc, sy, sz: sc });
    o.position.set(wx, wy, wz);
    o.rotation.y = rotY;
    o.scale.setScalar(0);
    c.setHSL(0.28 + rnd(i + 29) * 0.06, 0.48, 0.42 + rnd(i + 31) * 0.14);
  });

  const DAISIES_PER_PLOT = 6;
  const daisySlots: FloraSlot[] = [];
  const daisyMesh = scatter(parent, daisySprayGeo(), flowerMat, 12 * DAISIES_PER_PLOT, (i, o, c) => {
    const pIdx = Math.floor(i / DAISIES_PER_PLOT);
    const k = i % DAISIES_PER_PLOT;
    const p = PLOT_POSITIONS[pIdx];
    const theme = BED_THEMES[pIdx];
    const spread = inwardAngle[pIdx] + Math.PI + theme.arcShift + (k - 2.5) * 0.62 + (rnd(i + 5) - 0.5) * 0.36;
    const r = 0.68 + rnd(i + 9) * 0.32;
    const wx = p.x + Math.cos(spread) * r;
    const wz = p.z + Math.sin(spread) * r;
    const wy = terrainY(wx, wz);
    const rotY = rnd(i + 15) * TAU;
    const sc = (0.76 + rnd(i + 21) * 0.44) * theme.daisyBias;
    daisySlots.push({ x: wx, y: wy, z: wz, rotY, sx: sc, sy: sc, sz: sc });
    o.position.set(wx, wy, wz);
    o.rotation.y = rotY;
    o.scale.setScalar(0);
    c.set(theme.daisy);
  });

  const SPIRES_PER_PLOT = 5;
  const spireSlots: FloraSlot[] = [];
  const spireMesh = scatter(parent, spireSprayGeo(), flowerMat, 12 * SPIRES_PER_PLOT, (i, o, c) => {
    const pIdx = Math.floor(i / SPIRES_PER_PLOT);
    const k = i % SPIRES_PER_PLOT;
    const p = PLOT_POSITIONS[pIdx];
    const theme = BED_THEMES[pIdx];
    const back = inwardAngle[pIdx] + Math.PI - theme.arcShift * 0.7;
    const a = back + (k - 2) * 0.54 + (rnd(i + 41) - 0.5) * 0.3;
    const r = 0.76 + rnd(i + 43) * 0.25;
    const wx = p.x + Math.cos(a) * r;
    const wz = p.z + Math.sin(a) * r;
    const wy = terrainY(wx, wz);
    const rotY = rnd(i + 47) * TAU;
    const sc = (0.78 + rnd(i + 53) * 0.42) * theme.spireBias;
    spireSlots.push({ x: wx, y: wy, z: wz, rotY, sx: sc, sy: sc, sz: sc });
    o.position.set(wx, wy, wz);
    o.rotation.y = rotY;
    o.scale.setScalar(0);
    c.set(theme.spire);
  });

  // ── 3. Subtle mossy clover-turf base & asymmetrical warm stepping pebbles (2 draw calls) ──
  const mossPadGeo = new THREE.SphereGeometry(0.47, 22, 10, 0, TAU, 0, Math.PI / 2).scale(1, 0.13, 1);
  scatter(parent, mossPadGeo, mossPadMat, 12, (i, o, c) => {
    o.position.set(PLOT_POSITIONS[i].x, bedY[i] + 0.005, PLOT_POSITIONS[i].z);
    o.scale.set(0.95 + rnd(i) * 0.16, 1, 0.92 + rnd(i + 2) * 0.18);
    o.rotation.y = rnd(i + 4) * TAU;
    c.setHSL(0.25 + rnd(i + 6) * 0.04, 0.36, 0.56 + rnd(i + 8) * 0.08);
  });

  const STONES_PER_PLOT = 5;
  scatter(
    parent,
    stonePillowGeo(),
    stoneMat,
    12 * STONES_PER_PLOT,
    (i, o, c) => {
      const pIdx = Math.floor(i / STONES_PER_PLOT);
      const k = i % STONES_PER_PLOT;
      const p = PLOT_POSITIONS[pIdx];
      const arcStart = inwardAngle[pIdx] - 1.15 + BED_THEMES[pIdx].arcShift * 0.6;
      const a = arcStart + k * 0.56 + (rnd(i + 1) - 0.5) * 0.22;
      const r = 0.58 + rnd(i + 2) * 0.2;
      const wx = p.x + Math.cos(a) * r;
      const wz = p.z + Math.sin(a) * r;
      o.position.set(wx, terrainY(wx, wz) + 0.02, wz);
      o.scale.set(0.11 + rnd(i + 3) * 0.06, 0.055 + rnd(i + 4) * 0.025, 0.09 + rnd(i + 5) * 0.05);
      o.rotation.y = -a + rnd(i + 6) * 0.6;
      c.setHSL(0.09, 0.12 + rnd(i + 7) * 0.08, 0.72 + rnd(i + 8) * 0.12);
    },
    true,
  );

  // ── 4. Modest carved garden markers at the edge of each plot (2 draw calls total) ──
  const markerPos = PLOT_POSITIONS.map((p, i) => {
    const a = inwardAngle[i] + Math.PI * 0.72 + BED_THEMES[i].arcShift * 0.35;
    const wx = p.x + Math.cos(a) * 0.66;
    const wz = p.z + Math.sin(a) * 0.66;
    const wy = terrainY(wx, wz);
    const yaw = Math.atan2(p.x - wx, p.z - wz) + (rnd(i + 81) - 0.5) * 0.25;
    return { x: wx, y: wy, z: wz, yaw };
  });
  scatter(
    parent,
    carvedMarkerStoneGeo(),
    markerStoneMat,
    12,
    (i, o) => {
      const m = markerPos[i];
      o.position.set(m.x, m.y - 0.015, m.z);
      o.rotation.set((rnd(i + 91) - 0.5) * 0.07, m.yaw, (rnd(i + 97) - 0.5) * 0.06);
      o.scale.setScalar(0.94 + rnd(i + 101) * 0.14);
    },
    true,
  );
  const markerCrests = scatter(parent, markerMedallionGeo(), markerBrassMat, 12, (i, o, c) => {
    const m = markerPos[i];
    o.position.set(m.x, m.y - 0.015, m.z);
    o.rotation.set((rnd(i + 91) - 0.5) * 0.07, m.yaw, (rnd(i + 97) - 0.5) * 0.06);
    o.scale.setScalar(0.94 + rnd(i + 101) * 0.14);
    c.copy(brassOpenTone);
  });

  const setPlotGrassState = (plotIndex: number, cultivated: boolean) => {
    const start = plotIndex * GRASS_PER_PLOT;
    for (let j = 0; j < GRASS_PER_PLOT; j += 1) {
      const idx = start + j;
      const s = grassSlots[idx];
      if (!s.inner) continue;
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      if (cultivated) dummy.scale.setScalar(0);
      else dummy.scale.set(s.sx, s.sy, s.sz);
      dummy.updateMatrix();
      plotGrassMesh.setMatrixAt(idx, dummy.matrix);
    }
    plotGrassMesh.instanceMatrix.needsUpdate = true;
  };

  /**
   * Scales border perennials per plot (`0.14` = quiet uncluttered empty nook,
   * `0.42` = fixed neutral sealed bed, `0.5..1.24` = freshly planted → watered bloom).
   */
  const setPlotBorderLushness = (plotIndex: number, lushness: number) => {
    const level = Math.max(0, Math.min(1.25, lushness));
    const quiet = level <= 0.22;

    const fernCount = quiet ? 2 : Math.max(2, Math.min(FERNS_PER_PLOT, Math.round(2 + level * 2.8)));
    const fernScale = quiet ? 0.44 : 0.52 + level * 0.56;
    const fStart = plotIndex * FERNS_PER_PLOT;
    for (let k = 0; k < FERNS_PER_PLOT; k += 1) {
      const idx = fStart + k;
      const s = fernSlots[idx];
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      if (k < fernCount) dummy.scale.set(s.sx * fernScale, s.sy * fernScale, s.sz * fernScale);
      else dummy.scale.setScalar(0);
      dummy.updateMatrix();
      fernMesh.setMatrixAt(idx, dummy.matrix);
    }
    fernMesh.instanceMatrix.needsUpdate = true;

    const daisyCount = quiet ? 0 : Math.min(DAISIES_PER_PLOT, Math.round(1 + level * 4.4));
    const daisyScale = 0.5 + level * 0.54;
    const dStart = plotIndex * DAISIES_PER_PLOT;
    for (let k = 0; k < DAISIES_PER_PLOT; k += 1) {
      const idx = dStart + k;
      const s = daisySlots[idx];
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      if (k < daisyCount) dummy.scale.set(s.sx * daisyScale, s.sy * daisyScale, s.sz * daisyScale);
      else dummy.scale.setScalar(0);
      dummy.updateMatrix();
      daisyMesh.setMatrixAt(idx, dummy.matrix);
    }
    daisyMesh.instanceMatrix.needsUpdate = true;

    const spireCount = level < 0.56 ? 0 : Math.min(SPIRES_PER_PLOT, Math.round((level - 0.44) * 6.5));
    const spireScale = 0.54 + Math.max(0, level - 0.45) * 0.82;
    const sStart = plotIndex * SPIRES_PER_PLOT;
    for (let k = 0; k < SPIRES_PER_PLOT; k += 1) {
      const idx = sStart + k;
      const s = spireSlots[idx];
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      if (k < spireCount) dummy.scale.set(s.sx * spireScale, s.sy * spireScale, s.sz * spireScale);
      else dummy.scale.setScalar(0);
      dummy.updateMatrix();
      spireMesh.setMatrixAt(idx, dummy.matrix);
    }
    spireMesh.instanceMatrix.needsUpdate = true;
  };

  // Start all 12 empty plots serene and uncluttered until planted
  for (let pIdx = 0; pIdx < 12; pIdx += 1) {
    setPlotBorderLushness(pIdx, 0.14);
  }

  return { bedY, markerCrests, markerPos, setPlotGrassState, setPlotBorderLushness, grassWindTime };
}
