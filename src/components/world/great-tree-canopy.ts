/**
 * The Great Tree's canopy — separate clouds of brushed leaves over a dark, sculpted heart, so every bough keeps its own silhouette and sky shows between.
 * Each leaf dab is a lens-facing sprig lit as one soft stroke of a round form. Where the lens would lose the Wayfarer, only the leaves along that
 * sightline fold away; the rest of the crown stays whole and keeps casting its shade.
 */
import * as THREE from "three";
import { fromLens, LEAF_CLOUDS, LENS, type Bough } from "./great-tree";
import { BALL, canvasTexture, glowMat, mesh, pivot, rnd, scatter, softDotTexture, swell, toon } from "./sanctuary-kit";

const TAU = Math.PI * 2, { clamp, lerp, smoothstep } = THREE.MathUtils;

/** A place on the outside of the canopy where something can grow. */
export interface Perch { at: THREE.Vector3; out: THREE.Vector3 }
export interface TreeCanopy {
  foliage: THREE.MeshToonMaterial;
  /** The i-th of an endless, well-spread series of places on the leaf clouds' faces (`hem` = along their undersides). */
  perch(i: number, hem?: boolean): Perch;
  update(f: { time: number; motion: number; warmth: number; wind: number; flicker: number; px: number; focus: THREE.Vector3; remembered: number }): void;
}

/** A sprig of rounded leaves, packed so mip-mapping stays clean: red = brush tone, green = coverage. */
const sprigTexture = () => {
  const tex = canvasTexture("fx:sprig", 256, 256, (c) => {
    c.shadowBlur = 0; c.fillStyle = "rgb(120,0,0)"; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 64; i += 1) {
      const ring = 1 - i / 64, a = i * 2.39996, r = 12 + 82 * ring ** 0.6 * (0.86 + rnd(i) * 0.2), tone = Math.round(lerp(96, 236, rnd(i + 4) * 0.55 + (1 - ring) * 0.3 + (Math.sin(a) < 0 ? 0.15 : 0))), w = 11 + rnd(i + 7) * 7, l = 18 + rnd(i + 2) * 10;
      c.save(); c.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r * 0.92); c.rotate(a + (rnd(i + 9) - 0.5) * 1.5);
      c.beginPath(); c.moveTo(-l * 0.8, 0); c.quadraticCurveTo(-l * 0.1, -w * 1.25, l, 0); c.quadraticCurveTo(-l * 0.1, w * 1.25, -l * 0.8, 0); c.closePath();
      c.fillStyle = `rgb(${tone},255,0)`; c.fill(); c.strokeStyle = `rgba(${Math.round(tone * 0.6)},255,0,0.7)`; c.lineWidth = 1.6; c.stroke(); c.restore();
    }
  });
  tex.colorSpace = THREE.NoColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4;
  return tex;
};

/** Shared by leaves and hearts: how open the canopy is around the line from the lens to the Wayfarer. */
const PARTING = `uniform vec3 uFocus;
float parting(vec3 p) { vec3 d = uFocus - cameraPosition; float t = clamp(dot(p - cameraPosition, d) / max(dot(d, d), 0.01), 0.0, 0.94); return length(p - cameraPosition - d * t); }`;

const MOTE_VERTEX = `
attribute float aSeed; uniform float uTime; uniform float uPx; uniform float uCount; varying float vAlpha;
void main() {
  float t = uTime * (0.05 + aSeed * 0.05) + aSeed * 60.0;
  vec3 p = position; float turn = t * 0.5, c = cos(turn), s = sin(turn);
  p.xz = mat2(c, -s, s, c) * p.xz; p.y += sin(t * 2.1 + aSeed * 9.0) * 0.8; p.xz += vec2(sin(t * 3.1), cos(t * 2.7)) * 0.35;
  vAlpha = (0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * 9.0 + aSeed * 30.0), 2.0)) * step(fract(aSeed * 13.7), uCount);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = (0.2 + aSeed * 0.26) * uPx / -mv.z; gl_Position = projectionMatrix * mv;
}`;
const MOTE_FRAGMENT = `
uniform float uGlow; varying float vAlpha;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0, a = max(0.0, 1.0 - d); gl_FragColor = vec4((vec3(1.0, 0.74, 0.3) * a * a * 0.6 + vec3(1.0, 0.95, 0.75) * smoothstep(0.26, 0.1, d)) * vAlpha * uGlow, 1.0); }`;

interface Lump { at: THREE.Vector3; size: THREE.Vector3; cloud: number }

/** Every cloud is a cumulus: a broad flat heart, a scalloped skirt and a few crowns on top. */
function lumpsOf(): Lump[] {
  return LEAF_CLOUDS.flatMap(({ at, wide, tall }, cloud) => {
    const c = new THREE.Vector3(...fromLens(...at)), skirt = wide > 2 ? 7 : 5, out: Lump[] = [{ at: c.clone(), size: new THREE.Vector3(wide * 0.66, tall * 0.72, wide * 0.66), cloud }];
    for (let k = 0; k < skirt; k += 1) {
      const a = (k / skirt) * TAU + rnd(cloud * 5 + k) * 0.5, r = wide * (0.56 + rnd(cloud + k * 3) * 0.12), s = wide * (0.32 + rnd(cloud * 3 + k) * 0.12);
      out.push({ at: new THREE.Vector3(c.x + Math.sin(a) * r, c.y - tall * (0.12 + rnd(k + cloud) * 0.22), c.z + Math.cos(a) * r), size: new THREE.Vector3(s, s * 0.62, s), cloud });
    }
    for (let k = 0; k < 3; k += 1) {
      const a = k * 2.1 + cloud, s = wide * (0.3 + rnd(cloud + k * 7) * 0.12);
      out.push({ at: new THREE.Vector3(c.x + Math.sin(a) * wide * 0.3, c.y + tall * 0.46, c.z + Math.cos(a) * wide * 0.3), size: new THREE.Vector3(s, s * 0.72, s), cloud });
    }
    return out;
  });
}

const DEEP = new THREE.Color("#2E7358"), MID = new THREE.Color("#5FA457"), SUN = new THREE.Color("#BFD96A"), SUNWARD = new THREE.Vector3(-9, 22, 8).normalize();

/** @param cord shared dark wood for threads and garlands; @param glass shared lantern glass, lit by the scene */
export function createTreeCanopy(root: THREE.Object3D, high: Bough[], cord: THREE.Material, glass: THREE.Material, lowPower: boolean): TreeCanopy {
  const canopy = pivot(root), lumps = lumpsOf(), focus = { value: new THREE.Vector3() }, clock = { value: 0 }, sway = { value: 0 };
  canopy.name = "great-tree-canopy";
  const v = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Vector3();
  const within = (p: THREE.Vector3, l: Lump) => q.copy(p).sub(l.at).divide(l.size).length();

  /** A point on a cloud's outer skin: never buried inside a neighbouring lump. */
  const skin = (seed: number, l: Lump, low: number, high_: number): Perch => {
    for (let tryAt = 0; tryAt < 10; tryAt += 1) {
      const a = rnd(seed + tryAt * 17.3) * TAU, y = lerp(low, high_, rnd(seed * 1.7 + tryAt * 5.1 + 2)), r = Math.sqrt(1 - y * y);
      n.set(Math.sin(a) * r, y, Math.cos(a) * r); v.copy(n).multiply(l.size).add(l.at);
      if (tryAt === 9 || !lumps.some((o) => o !== l && o.cloud === l.cloud && within(v, o) < 0.9)) break;
    }
    n.divide(l.size).normalize();
    return { at: v.clone(), out: n.clone() };
  };

  // ── Hearts: the shaded mass inside each cloud; they alone cast the canopy's shadow ──
  const heart = toon("#FFFFFF");
  heart.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uFocus: focus, uSprig: { value: sprigTexture() } });
    shader.vertexShader = `varying vec3 vHeart;\n${shader.vertexShader}`.replace("#include <project_vertex>", "#include <project_vertex>\n  vHeart = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = `uniform sampler2D uSprig; varying vec3 vHeart;\n${PARTING}\n${shader.fragmentShader}`.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\n  if (parting(vHeart) < 3.0) discard;")
      .replace("#include <color_fragment>", "#include <color_fragment>\n  vec2 a = texture2D(uSprig, vHeart.xz * 0.5 + vHeart.y * vec2(0.46, 0.38)).rg, b = texture2D(uSprig, vHeart.zx * 0.41 - vHeart.y * vec2(0.35, 0.5) + 0.4).rg; diffuseColor.rgb *= mix(vec3(0.62, 0.66, 0.78), vec3(1.5, 1.6, 1.2), max(a.r * a.g, b.r * b.g * 0.8));");
  };
  scatter(canopy, swell(new THREE.SphereGeometry(0.7, 14, 10), 0.08, 2.6, 1), heart, lumps.length, (i, o, c) => { o.position.copy(lumps[i].at); o.scale.copy(lumps[i].size); o.rotation.y = 0; c.copy(DEEP).multiplyScalar(0.78); }, true);

  // ── Leaves: coverage softens their edges, while the frame itself stays opaque ──
  const weights = lumps.map((l) => l.size.x * (l.size.y + l.size.x * 0.4)), total = weights.reduce((a, b) => a + b, 0), count = lowPower ? 2300 : 3800;
  const owners = weights.flatMap((w, i) => Array.from({ length: Math.round((w / total) * count) }, () => i));
  const normals = new Float32Array(owners.length * 3), seeds = new Float32Array(owners.length), sprig = new THREE.PlaneGeometry(1, 1), foliage = toon("#FFFFFF", { alphaTest: 0.42, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  foliage.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uFocus: focus, uClock: clock, uSway: sway, uSprig: { value: sprigTexture() } });
    shader.vertexShader = `attribute vec3 aOut; attribute float aSeed; uniform float uClock; uniform float uSway; varying vec2 vSprig;\n${PARTING}\n${shader.vertexShader}`
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = aOut;")
      .replace("#include <begin_vertex>", "vec3 transformed = vec3(0.0);")
      .replace("#include <project_vertex>", `
        vec4 root_ = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float gust = sin(uClock * 0.9 + root_.x * 0.35 + root_.z * 0.28) + 0.5 * sin(uClock * 2.1 + aSeed * 40.0);
        root_.xyz += vec3(0.05, 0.03, 0.04) * gust * uSway;
        float open = smoothstep(1.5, 3.3, parting(root_.xyz)), turn = aSeed * 6.2832 + gust * 0.06 * uSway;
        vec2 reach = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy;
        vec4 mvPosition = viewMatrix * root_;
        mvPosition.xy += reach * length(instanceMatrix[0].xyz) * open;
        vNormal = normalize(vNormal + vec3(reach * 0.75, 0.0)); vSprig = uv;
        gl_Position = projectionMatrix * mvPosition;`);
    shader.fragmentShader = `uniform sampler2D uSprig; varying vec2 vSprig;\n${shader.fragmentShader}`
      .replace("#include <color_fragment>", "#include <color_fragment>\n  vec2 dab = texture2D(uSprig, vSprig).rg; diffuseColor.a = dab.g; diffuseColor.rgb *= mix(vec3(0.5, 0.64, 0.7), vec3(1.34, 1.26, 1.04), dab.r);");
  };
  const leaves = scatter(canopy, sprig, foliage, owners.length, (i, o, c) => {
    const l = lumps[owners[i]], cloud = LEAF_CLOUDS[l.cloud], { at, out } = skin(i + 0.37, l, i % 3 ? -0.35 : -1, i % 3 ? 1 : -0.3), mid = fromLens(...cloud.at);
    const lift = clamp((at.y - mid[1]) / cloud.tall, -1, 1);
    n.copy(out).multiplyScalar(0.62).add(q.set((at.x - mid[0]) / cloud.wide, lift * 0.8 + 0.12, (at.z - mid[2]) / cloud.wide).multiplyScalar(0.6)).normalize().toArray(normals, i * 3);
    seeds[i] = rnd(i + 3.3);
    o.position.copy(at); o.scale.setScalar((0.78 + rnd(i + 5) * 0.5) * lerp(0.74, 1.06, smoothstep(cloud.wide, 1.4, 3)));
    const light = clamp(0.42 + n.fromArray(normals, i * 3).dot(SUNWARD) * 0.36 + lift * 0.18 + (rnd(i + 8) - 0.5) * 0.34, 0, 1);
    c.copy(DEEP).lerp(MID, smoothstep(light, 0.05, 0.55)).lerp(SUN, smoothstep(light, 0.5, 1) * 0.8);
  });
  sprig.setAttribute("aOut", new THREE.InstancedBufferAttribute(normals, 3)); sprig.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
  leaves.name = "great-tree-leaves";

  const order = lumps.map((_, i) => i).filter((i) => lumps[i].size.x > 0.4);
  const perch = (i: number, hem = false): Perch => {
    const l = lumps[order[(i * 53 + 7) % order.length]], spot = skin(i * 3.1 + 900, l, hem ? -0.95 : -0.25, hem ? -0.55 : 0.6);
    return { at: spot.at.addScaledVector(spot.out, 0.3), out: spot.out };
  };

  // ── Trailing blossom under the clouds, strings of lanterns between boughs, and gold motes turning slowly about the crown ──
  const TRAILS = 30, BUDS = 8, petals = ["#FFC6DA", "#FFEFCF", "#DDC8FA"], trails = Array.from({ length: TRAILS }, (_, i) => ({ ...perch(i * 5 + 2, true), drop: 0.5 + rnd(i + 2) * 0.8 }));
  scatter(canopy, new THREE.CylinderGeometry(0.006, 0.008, 1, 4).translate(0, -0.5, 0), cord, TRAILS, (i, o) => { o.position.copy(trails[i].at); o.position.y += 0.2; o.scale.y = trails[i].drop + 0.2; });
  scatter(canopy, new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: "#F4ECEC" }), TRAILS * BUDS, (i, o, c) => {
    const k = Math.floor(i / BUDS), u = (i % BUDS) / (BUDS - 1), a = i * 2.4, r = 0.085 * (1 - u) + 0.012, s = lerp(0.07, 0.028, u) * (0.85 + rnd(i) * 0.3);
    o.position.copy(trails[k].at); o.position.x += Math.sin(a) * r; o.position.z += Math.cos(a) * r; o.position.y -= trails[k].drop * (0.25 + 0.75 * u); o.scale.set(s, s * 0.8, s); c.set(petals[k % 3]).multiplyScalar(0.92 + u * 0.08);
  });
  const bellGlow = glowMat("#FFD3E4", 0.5, softDotTexture());
  scatter(canopy, new THREE.PlaneGeometry(0.6, 0.9), bellGlow, TRAILS, (i, o) => { o.position.copy(trails[i].at); o.position.y -= trails[i].drop * 0.6; o.rotation.y = LENS + (i % 3 - 1) * 0.8; });

  const garland = pivot(canopy), ends = [[3, 0.84], [9, 0.82], [10, 0.82], [4, 0.84], [8, 0.8], [11, 0.8], [7, 0.8]].map(([k, u]) => high[k].curve.getPointAt(u)), bulbs: THREE.Vector3[] = [];
  ends.forEach((a, k) => {
    const b = ends[(k + 1) % ends.length], sag = a.distanceTo(b) * 0.26, mid = a.clone().lerp(b, 0.5), line = new THREE.QuadraticBezierCurve3(a, mid.setY(Math.min(a.y, b.y) - sag), b);
    mesh(garland, new THREE.TubeGeometry(line, 22, 0.018, 5), cord, [0, 0, 0], false);
    for (let j = 0; j < 7; j += 1) bulbs.push(line.getPointAt((j + 0.7) / 7.4).add(new THREE.Vector3(0, -0.17, 0)));
  });
  scatter(garland, BALL, glass, bulbs.length, (i, o) => { o.position.copy(bulbs[i]); o.scale.set(0.1, 0.14, 0.1); });
  const bulbGlow = glowMat("#FFB84D", 0.6, softDotTexture());
  scatter(garland, new THREE.PlaneGeometry(0.9, 0.9), bulbGlow, bulbs.length, (i, o) => { o.position.copy(bulbs[i]); o.rotation.y = LENS + (i % 3 - 1) * 0.9; });

  const MOTES = 150, motes = new THREE.BufferGeometry(), place = new Float32Array(MOTES * 3);
  for (let i = 0; i < MOTES; i += 1) { const a = i * 2.39996, r = 1.8 + rnd(i) * 8; place.set([Math.sin(a) * r, 3.4 + rnd(i + 4) * 12, Math.cos(a) * r], i * 3); }
  motes.setAttribute("position", new THREE.BufferAttribute(place, 3)); motes.setAttribute("aSeed", new THREE.BufferAttribute(Float32Array.from({ length: MOTES }, (_, i) => rnd(i + 6.1)), 1));
  const moteMat = new THREE.ShaderMaterial({ vertexShader: MOTE_VERTEX, fragmentShader: MOTE_FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uPx: { value: 800 }, uCount: { value: 0.3 }, uGlow: { value: 1 } } });
  root.add(Object.assign(new THREE.Points(motes, moteMat), { frustumCulled: false, name: "great-tree-motes" }));

  return {
    foliage, perch,
    update: ({ time, motion, warmth, wind, flicker, px, focus: at, remembered }) => {
      const still = motion < 0.5, t = still ? 0 : time;
      clock.value = t; sway.value = still ? 0 : 0.6 + wind * 0.8; focus.value.copy(at);
      heart.color.copy(foliage.color);
      garland.rotation.z = Math.sin(t * 0.9) * 0.004;
      bulbGlow.opacity = (0.16 + warmth * 0.62) * flicker; bellGlow.opacity = 0.1 + 0.05 * Math.sin(t * 1.3) + warmth * 0.2;
      moteMat.uniforms.uTime.value = t; moteMat.uniforms.uPx.value = px;
      moteMat.uniforms.uCount.value = 0.3 + 0.7 * (1 - Math.exp(-remembered / 60)); moteMat.uniforms.uGlow.value = 0.65 + warmth * 0.6;
    },
  };
}
