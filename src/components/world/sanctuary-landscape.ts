/**
 * Tidegrove Sanctuary — the far horizon: the sculpted ranges and castle (sanctuary-landscape-relief.ts), the lighthouse sweeping the sea-gap,
 * the story's crossing lights leading out to it, a wheeling skein of birds, and wind-blown petals.
 * Everything is fog-free and takes its colour from the painted sky each frame, so every weather keeps its mood.
 */
import * as THREE from "three";
import { CHAPTERS } from "@/contracts/starfall";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { glowSprite, mesh, pivot, rnd, scatter } from "./sanctuary-kit";
import { LIGHTHOUSE_A, createRelief, reliefMaterial } from "./sanctuary-landscape-relief";
import type { PaintedSky } from "./sanctuary-sky";

const TAU = Math.PI * 2;
const { clamp } = THREE.MathUtils;

/** Soft additive points: the castle's windows and the halos round the crossing lights, each set in a single draw. */
const GLIMMER_VERTEX = `
attribute float aSize; attribute vec3 aTint; attribute float aGlow; uniform float uPx; varying vec4 vTint;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vTint = vec4(aTint, aGlow);
  gl_PointSize = aGlow > 0.0 ? aSize * uPx / -mv.z : 0.0;
  gl_Position = projectionMatrix * mv;
}`;
const GLIMMER_FRAGMENT = `
varying vec4 vTint;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0, a = max(1.0 - d, 0.0);
  gl_FragColor = vec4(vTint.rgb, (a * a * 0.8 + smoothstep(0.34, 0.0, d) * 0.6) * vTint.a);
  #include <colorspace_fragment>
}`;
/** The lighthouse beam: a shaft of lit air, brightest through its heart and lost at its edges and far end. */
const SHAFT_VERTEX = `
varying float vHeart; varying float vAlong;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 axis = normalize(mat3(modelViewMatrix) * vec3(1.0, 0.0, 0.0)), eye = normalize(-mv.xyz), n = normalize(normalMatrix * normal), side = normalize(cross(axis, eye));
  vHeart = 1.0 - abs(dot(n, side)); vAlong = clamp(position.x / 46.0, 0.0, 1.0);
  gl_Position = projectionMatrix * mv;
}`;
const SHAFT_FRAGMENT = `
uniform float uAlpha; varying float vHeart; varying float vAlong;
void main() {
  gl_FragColor = vec4(1.0, 0.82, 0.53, smoothstep(0.02, 1.0, vHeart) * pow(1.0 - vAlong, 1.3) * uAlpha);
  #include <colorspace_fragment>
}`;
const PETAL_VERTEX = `
attribute float aSeed; attribute vec3 aTint; uniform float uTime; uniform float uWind; uniform float uPx; uniform float uAlpha; varying vec3 vTint; varying float vAlpha; varying float vSpin;
void main() {
  float life = fract(uTime * (0.035 + aSeed * 0.03) + aSeed * 13.0);
  vec3 p = position;
  p.xz += vec2(0.82, 0.48) * (2.4 + uWind * 3.2) * life + vec2(sin(life * 9.0 + aSeed * 20.0), cos(life * 7.0 + aSeed * 11.0)) * 0.8;
  p.y = mix(position.y, 0.05, life) + sin(life * 14.0 + aSeed * 6.0) * 0.22;
  vAlpha = smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.86, 1.0, life)) * uAlpha;
  vSpin = uTime * (1.4 + aSeed * 2.2) + aSeed * 30.0; vTint = aTint;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = (0.13 + aSeed * 0.08) * uPx / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const PETAL_FRAGMENT = `
varying vec3 vTint; varying float vAlpha; varying float vSpin;
void main() {
  vec2 c = gl_PointCoord - 0.5; float s = sin(vSpin), k = cos(vSpin);
  c = mat2(k, -s, s, k) * c;
  float wide = 0.07 + 0.15 * abs(sin(vSpin * 0.7)), d = length(vec2(c.x / wide, c.y / 0.24));
  float a = smoothstep(1.0, 0.72, d) * vAlpha;
  if (a < 0.02) discard;
  gl_FragColor = vec4(vTint * (0.86 + 0.14 * c.y / 0.24), a);
  #include <colorspace_fragment>
}`;

export interface LandscapeFrame {
  storyLights?: number;
  beacon?: import("@/contracts/workshop").Beacon;
  time: number; px: number; day: number; warmth: number; aurora: number; mist: number; rain: number; wind: number;
}
/** A crossing light as the sea sees it. */
export interface Signal { at: THREE.Vector3; color: THREE.Color; lit: boolean }

/** `n` additive glow points whose tint and strength are rewritten each frame. */
function glimmers(parent: THREE.Object3D, position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, size: (i: number) => number) {
  const n = position.count, geo = new THREE.BufferGeometry(), tint = new THREE.BufferAttribute(new Float32Array(n * 3), 3), glow = new THREE.BufferAttribute(new Float32Array(n), 1), px = { value: 800 };
  geo.setAttribute("position", position); geo.setAttribute("aTint", tint); geo.setAttribute("aGlow", glow);
  geo.setAttribute("aSize", new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => size(i)), 1));
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, vertexShader: GLIMMER_VERTEX, fragmentShader: GLIMMER_FRAGMENT, uniforms: { uPx: px } }));
  points.frustumCulled = false;
  parent.add(points);
  return { px, tint, glow, position };
}

export function createLandscape(root: THREE.Object3D, sky: PaintedSky, lowPower: boolean): { signals: Signal[]; update(f: LandscapeFrame): void } {
  const group = pivot(root), relief = createRelief(lowPower);
  mesh(group, relief.geometry, reliefMaterial(sky.shared), [0, 0, 0], false).frustumCulled = false;
  const windows = glimmers(group, relief.windows.attributes.position, (i) => (i % 3 ? 1.8 : 2.4)), amber = new THREE.Color("#FFB653"), candle = new THREE.Color("#FFDA8A");
  for (let i = 0; i < windows.glow.count; i += 1) windows.tint.setXYZ(i, ...((i % 3 ? amber : candle).toArray() as [number, number, number]));

  const lighthouse = pivot(group);
  lighthouse.applyMatrix4(relief.lighthouse);
  const lamp = glowSprite(lighthouse, "#FFE6A8", 2.4, [0, relief.lampHeight, 0], 0);
  const sweep = pivot(lighthouse, [0, relief.lampHeight, 0]), shaft = { value: 0 };
  mesh(sweep, new THREE.CylinderGeometry(0.3, 4.2, 46, 28, 1, true).translate(0, 23, 0).rotateZ(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: SHAFT_VERTEX, fragmentShader: SHAFT_FRAGMENT, uniforms: { uAlpha: shaft },
  }), [0, 0, 0], false);

  // One permanent guiding light per solved chapter, leading from the pier toward the distant headland: glass, brass and halo in three draws.
  const N = CHAPTERS.length, turned = (points: Array<[number, number]>) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 16);
  const cap = new THREE.CylinderGeometry(0.08, 0.15, 0.08, 12), fittings = [cap.clone().translate(0, 0.17, 0), cap.clone().rotateZ(Math.PI).translate(0, -0.17, 0), new THREE.TorusGeometry(0.085, 0.014, 6, 16).translate(0, 0.27, 0)];
  const still = (_: number, o: THREE.Object3D) => { o.scale.setScalar(0); };
  const glass = scatter(root, turned([[0, -0.22], [0.1, -0.16], [0.14, 0.02], [0.09, 0.17], [0, 0.24]]), new THREE.MeshBasicMaterial({ color: "#FFFFFF", fog: false }), N, still);
  const brass = scatter(root, mergeGeometries(fittings) ?? cap, new THREE.MeshBasicMaterial({ color: "#9F672B", fog: false }), N, still);
  glass.frustumCulled = brass.frustumCulled = false;
  const halos = glimmers(root, new THREE.BufferAttribute(new Float32Array(N * 3), 3), (i) => 1.65 * (1.24 + i * 0.16)), buoy = new THREE.Object3D(), pane = new THREE.Color();
  const signals = CHAPTERS.map((_, i): Signal => ({ at: new THREE.Vector3(-2.3 - 0.42 * i * i, 1.48, 18.3 + i * 3.6), color: new THREE.Color(), lit: false }));

  // ── A skein of birds wheeling high over the sea (one dynamic mesh, two triangles a bird) ──
  const BIRDS = 9, birdPos = new Float32Array(BIRDS * 18), birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute("position", new THREE.BufferAttribute(birdPos, 3).setUsage(THREE.DynamicDrawUsage));
  const birdMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false });
  const birds = mesh(group, birdGeo, birdMat, [0, 0, 0], false);
  birds.frustumCulled = false;
  const head = new THREE.Vector3(), side = new THREE.Vector3(), c = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const put = (o: number, v: THREE.Vector3) => { birdPos[o] = v.x; birdPos[o + 1] = v.y; birdPos[o + 2] = v.z; };
  const front = new THREE.Vector3(), back = new THREE.Vector3(), tip = new THREE.Vector3();

  // ── Petals loosed from the Great Tree, carried across the meadow on the wind ──
  const PETALS = lowPower ? 70 : 120, pp = new Float32Array(PETALS * 3), ps = new Float32Array(PETALS), pt = new Float32Array(PETALS * 3), hues = ["#FFC2DA", "#FFF1D6", "#E6CCFF", "#FFD9B8"].map((h) => new THREE.Color(h));
  for (let i = 0; i < PETALS; i += 1) {
    const a = rnd(i + 0.13) * TAU, r = 1.8 + rnd(i + 0.41) * 4.2;
    pp.set([Math.cos(a) * r, 7.4 + rnd(i + 0.7) * 3.2, Math.sin(a) * r], i * 3); ps[i] = rnd(i + 0.93);
    const h = hues[i % 4]; pt.set([h.r, h.g, h.b], i * 3);
  }
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute("position", new THREE.BufferAttribute(pp, 3)); petalGeo.setAttribute("aSeed", new THREE.BufferAttribute(ps, 1)); petalGeo.setAttribute("aTint", new THREE.BufferAttribute(pt, 3));
  const petalMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: PETAL_VERTEX, fragmentShader: PETAL_FRAGMENT, uniforms: { uTime: { value: 0 }, uWind: { value: 1 }, uPx: { value: 800 }, uAlpha: { value: 1 } } });
  root.add(Object.assign(new THREE.Points(petalGeo, petalMat), { frustumCulled: false }));

  const white = new THREE.Color(1, 1, 1);
  return {
    signals,
    update(f) {
      const t = f.time, dusk = clamp(Math.max(f.warmth - 0.25, 0) * 1.4 + f.aurora * 0.8 + f.mist * 0.25, 0, 1);
      windows.px.value = halos.px.value = f.px;
      for (let i = 0; i < windows.glow.count; i += 1) windows.glow.setX(i, (0.2 + dusk * 0.8) * (0.82 + 0.18 * Math.sin(t * (1.3 + i * 0.4) + i)));
      windows.glow.needsUpdate = true;
      const angle = t * 0.24 * (f.beacon?.ratio ?? 1);
      const sweepK = Math.max(Math.cos(angle - LIGHTHOUSE_A), 0) ** 10;
      sweep.rotation.y = angle;
      lamp.material.opacity = 0.2 + dusk * 0.55 + sweepK * 0.35;
      const lit = f.storyLights ?? 0;
      shaft.value = lit >= N ? 0.16 + dusk * 0.18 : (f.beacon?.ratio !== 1 && lit ? 0.1 : 0) + dusk * 0.08;
      glass.visible = brass.visible = lit > 0;
      signals.forEach((signal, i) => {
        signal.lit = i < lit;
        const reading = f.beacon?.readings[i];
        const band = reading === undefined ? 0 : ((reading % 8) + 8) % 8;
        signal.color.setHSL((40 + 40 * band) / 360, 0.88, 0.55);
        signal.at.y = 1.48 + 0.24 * Math.sin(i) + Math.sin(t * 1.35 - i * 0.58) * 0.16;
        buoy.position.copy(signal.at); buoy.scale.setScalar(signal.lit ? 1.24 + i * 0.16 : 0); buoy.updateMatrix();
        glass.setMatrixAt(i, buoy.matrix); brass.setMatrixAt(i, buoy.matrix); glass.setColorAt(i, pane.copy(signal.color).lerp(white, 0.5));
        halos.position.setXYZ(i, signal.at.x, signal.at.y, signal.at.z); halos.tint.setXYZ(i, signal.color.r, signal.color.g, signal.color.b);
        halos.glow.setX(i, signal.lit ? 0.71 + 0.22 * Math.cos(t * 1.8 - i) : 0);
      });
      glass.instanceMatrix.needsUpdate = brass.instanceMatrix.needsUpdate = halos.position.needsUpdate = halos.tint.needsUpdate = halos.glow.needsUpdate = true;
      if (glass.instanceColor) glass.instanceColor.needsUpdate = true;

      birds.visible = f.aurora < 0.5 && f.rain < 0.6;
      if (birds.visible) {
        const ca = t * 0.045, cy = 15 + Math.sin(t * 0.21) * 2.5, cr = 54 + Math.sin(t * 0.13) * 8;
        head.set(-Math.sin(ca), 0.03 * Math.cos(t * 0.21), Math.cos(ca)).normalize(); side.crossVectors(head, up).normalize();
        for (let i = 0; i < BIRDS; i += 1) {
          const rank = Math.ceil(i / 2), wing = i % 2 ? 1 : -1, flap = Math.sin(t * 6.5 + i * 1.7) * 0.32, s = 0.75 + rnd(i + 3) * 0.3;
          c.set(Math.cos(ca) * cr, cy, Math.sin(ca) * cr).addScaledVector(head, -rank * 1.7 + Math.sin(t * 1.1 + i) * 0.25).addScaledVector(side, wing * rank * 1.4).addScaledVector(up, Math.sin(t * 0.9 + i * 2.3) * 0.3);
          front.copy(c).addScaledVector(head, 0.28 * s); back.copy(c).addScaledVector(head, -0.18 * s);
          for (const sx of [-1, 1]) {
            tip.copy(c).addScaledVector(side, sx * 0.85 * s).addScaledVector(up, flap * s).addScaledVector(head, -0.2 * s);
            const o = i * 18 + (sx > 0 ? 9 : 0);
            put(o, front); put(o + 3, back); put(o + 6, tip);
          }
        }
        birdGeo.attributes.position.needsUpdate = true;
        birdMat.color.copy(sky.tone.zenith).multiplyScalar(0.5).lerp(sky.tone.air, 0.2);
        birdMat.opacity = 0.85 * (1 - f.mist * 0.6);
      }

      petalMat.uniforms.uTime.value = t; petalMat.uniforms.uWind.value = f.wind; petalMat.uniforms.uPx.value = f.px;
      petalMat.uniforms.uAlpha.value = (1 - f.rain * 0.7) * (0.55 + 0.45 * Math.max(f.day, 0.35));
    },
  };
}
