/**
 * Tidegrove Sanctuary — the painted sea. Repaints the living ocean's swell with brushed ripples, a turquoise shoal and broken surf, and lets it
 * mirror what really stands over it: the sky, the island's cliff and crown, the pier's pilings and every lantern afloat. The far water
 * closes into the same air as the sky, so there is never a bare edge or an empty foreground beneath the island.
 */
import * as THREE from "three";
import { ISLAND_RADIUS, OCEAN_Y, PIER, mesh } from "./sanctuary-kit";
import { MOORINGS } from "./sanctuary-mooring";
import { SKY_LIB, type PaintedSky } from "./sanctuary-sky";

const POST_X = 0.95;
/** Crossing lights that can mirror at once: the near ones, where the water is still clear enough to hold them. */
const SIGNALS = 5, LAMPS = MOORINGS.length + SIGNALS;

/** Living ocean: slow swell in the vertices, interference shimmer, sun glints, and sunlit lagoon surf. */
const OCEAN_VERTEX = `uniform float uTime; varying vec3 vSea; varying float vSwell;
void main() {
  vec3 p = position;
  float swell = sin(p.x * 0.34 + uTime * 0.9) * 0.5 + sin(p.z * 0.27 - uTime * 0.7 + p.x * 0.11) * 0.35 + sin((p.x + p.z) * 0.71 + uTime * 1.3) * 0.15;
  p.y += swell * 0.17 * (1.0 - smoothstep(60.0, 190.0, length(p.xz)));
  vSwell = swell; vSea = p;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
}`;

const SEA_FRAGMENT = `
#define LAMPS ${LAMPS}
uniform vec3 uTint, uDeep, uShoal, uFoam, uCloudLit, uGrove; uniform float uMurk, uDay, uRain, uSea; uniform vec3 uLampAt[LAMPS]; uniform vec3 uLampTint[LAMPS];
varying vec3 vSea; varying float vSwell;
${SKY_LIB}
void main() {
  vec2 p = vSea.xz; vec3 at = vec3(p.x, vSea.y + uSea, p.y), eye = at - cameraPosition; float reach = length(eye), r = length(p), a = atan(p.y, p.x);
  vec3 d = eye / reach;
  // Three crossing brush fields make the ripple slope; it calms with distance so the far sea stays a quiet wash.
  vec2 drift = vec2(uTime * 0.009, uTime * 0.006);
  vec4 broad = brush(p * vec2(0.021, 0.034) + drift), chop = brush(p.yx * vec2(0.071, 0.052) - drift * 1.7), fine = brush(p * vec2(0.13, 0.37) + drift * 3.1 + broad.rg * 0.12);
  float near = 1.0 - smoothstep(20.0, 120.0, reach);
  vec2 slope = (broad.rg - 0.5) * 0.16 + (chop.rg - 0.5) * 0.2 * (0.35 + 0.65 * near) + (fine.rg - 0.5) * 0.2 * near * (1.0 + uRain);
  vec3 n = normalize(vec3(slope.x, 1.0, slope.y)), m = reflect(d, n); m.y = abs(m.y) + 0.015; m = normalize(m);
  float fresnel = 0.1 + 0.9 * pow(1.0 - clamp(dot(-d, n), 0.0, 1.0), 3.6);

  // Body: deep water, a turquoise shoal hugging the island, and long brushed currents between them.
  float shoal = 1.0 - smoothstep(11.5, 25.0, r + (broad.g - 0.5) * 9.0), current = smoothstep(0.3, 0.72, broad.r * 0.6 + chop.g * 0.4);
  vec3 col = mix(uDeep * 0.82, mix(uDeep, uTint, 0.5), current * 0.62 + vSwell * 0.08);
  col = mix(col, mix(uShoal, uTint, 0.28), shoal * (0.56 + 0.3 * current));
  // Sunlight netted over the sand of the shoal.
  float net = 1.0 - smoothstep(0.02, 0.13, abs(brush(p * 0.085 + drift * 2.0 + chop.rg * 0.12).r - brush(p * 0.078 - drift * 1.6).g));
  col += uShoal * net * shoal * near * (0.1 + 0.16 * uDay);

  // What the water mirrors: the air, then the island's cliff and grove (a true ray against their outlines).
  vec3 mirror = mix(airAt(m), mix(uUpper, uShoal, 0.45), 0.62 * uDay); float held = 0.0; // by day the facets hold more of the blue overhead
  if (r < 70.0) {
    vec2 h = m.xz / length(m.xz); float climb = m.y / length(m.xz), along = -dot(p, h), miss = length(p + h * along);
    float shore = ${(ISLAND_RADIUS - 0.35).toFixed(2)}, hit = along - sqrt(max(shore * shore - miss * miss, 0.0)), rise = hit * climb;
    float cliff = smoothstep(shore, shore - 1.4, miss) * step(0.0, hit) * smoothstep(4.9, 3.6, rise + (fine.r - 0.5) * 1.2);
    mirror = mix(mirror, mix(uGrove * 0.5, uGrove, smoothstep(1.2, 3.9, rise)), cliff);
    float crownY = along * climb - 14.0, crown = smoothstep(1.06, 0.86, length(vec2(miss / 7.8, crownY / 5.2)) + (chop.r - 0.5) * 0.3) * step(0.0, along);
    mirror = mix(mirror, uGrove * 0.82, crown * 0.8);
    held = max(cliff * 0.36, crown * 0.22);
    // Pilings: each post drops a wavering dark stroke toward the eye and wears a collar of broken light.
    if (p.y > ${(PIER.z0 - 1).toFixed(1)} && abs(p.x) < 6.0) {
      float post = 0.0, collar = 0.0;
      for (int i = 0; i < 4; i++) for (int s = 0; s < 2; s++) {
        vec2 q = vec2(s == 0 ? -${POST_X} : ${POST_X}, ${PIER.z0.toFixed(2)} + 0.3 + float(i) * 1.55) - p; float run = dot(q, h), side = abs(q.x * h.y - q.y * h.x), ring = length(q);
        post = max(post, smoothstep(0.19, 0.08, side) * step(0.0, run) * smoothstep(4.6, 3.4, run * climb));
        collar = max(collar, smoothstep(0.09, 0.0, abs(ring - 0.2 - 0.5 * fract(uTime * 0.23 + float(i) * 0.37 + float(s) * 0.5)) + (fine.g - 0.5) * 0.06) * (1.0 - fract(uTime * 0.23 + float(i) * 0.37 + float(s) * 0.5)));
        collar = max(collar, smoothstep(0.24, 0.13, ring) * 0.8);
      }
      mirror = mix(mirror, uDeep * 0.34, post * 0.85); held = max(held, post * 0.5);
      col = mix(col, uFoam, collar * 0.5);
    }
  }
  col = mix(col, mirror, clamp(max(fresnel * (1.0 - 0.36 * uDay), held) * 0.94, 0.0, 0.96));

  // Brushed highlights: short strokes of sky on the facets that tip toward the light, thinning to a glitter road under the sun.
  float crest = brush(vec2(p.x * 0.085 + chop.r * 0.1, p.y * 0.46 + chop.g * 0.22) + drift * vec2(1.4, 4.0)).r, stroke = smoothstep(0.66, 0.73, crest) * smoothstep(0.4, 0.62, broad.g * 0.6 + fine.g * 0.4), road = pow(max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uDawn.x, 0.0, uDawn.z))), 0.0), 60.0);
  col = mix(col, mix(uCloudLit, uGlow, 0.35), stroke * (0.3 + 0.2 * uDay) * near);
  col += uGlow * uBloom * road * smoothstep(0.5, 0.78, chop.g * 0.5 + broad.r * 0.5 + 0.1) * 0.34;

  // Surf: two lace lines breathing in and out against the cliff.
  float shoreline = 11.3 + 0.35 * sin(a * 3.0 + 0.6) + 0.2 * sin(a * 5.0 + 2.0), lap = r - shoreline - 0.3 * sin(uTime * 0.9 + a * 9.0) + (chop.r - 0.5) * 1.5;
  float lace = smoothstep(0.8, 0.0, lap + (fine.r - 0.5) * 1.3) * 0.7 + smoothstep(0.34, 0.0, abs(lap - 1.75 - 0.4 * sin(uTime * 0.5 + a * 4.0))) * smoothstep(0.36, 0.6, fine.g) * 0.7;
  col = mix(col, uFoam, clamp(lace * (0.5 + 0.5 * fine.r), 0.0, 0.86));

  // Lanterns afloat and overhead pour a broken column of their own light down the water.
  if (r < 60.0) for (int i = 0; i < LAMPS; i++) {
    vec3 v = uLampAt[i] - at; float run = max(dot(v, m), 0.0), off = length(v - m * run), pool = length(v.xz);
    col += uLampTint[i] * (exp(-off * off * 5.0) * 0.8 + exp(-pool * pool * 1.5) * 0.3) * (0.55 + 0.9 * fine.r);
  }
  if (uRain > 0.02) { // raindrops pock the near water
    vec2 cell = floor(p * 1.3), q = fract(p * 1.3) - 0.5; float seed = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5), beat = fract(uTime * 0.9 + seed * 7.0);
    col += uCloudLit * smoothstep(0.05, 0.0, abs(length(q) - beat * 0.42)) * (1.0 - beat) * step(0.45, seed) * uRain * 0.3 * (1.0 - smoothstep(14.0, 46.0, reach));
  }
  // The far sea climbs into the horizon's own colour.
  col = mix(col, airAt(normalize(vec3(d.x, 0.012, d.z))), smoothstep(mix(80.0, 34.0, uMurk) + 40.0 * uDay, mix(285.0, 190.0, uMurk), reach) * (0.82 + 0.16 * uMurk));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

export interface SeaFrame { day: number; rain: number; warmth: number; biomeWater: THREE.Color; meadow: THREE.Color; skiffLights?: readonly THREE.Sprite[]; signals: ReadonlyArray<{ at: THREE.Vector3; color: THREE.Color; lit: boolean }> }

/** Build the swell and its painted surface once. Only the shared sky, lights and water tints vary per frame. */
export function createSea(root: THREE.Object3D, sky: PaintedSky): (f: SeaFrame) => void {
  const TAU = Math.PI * 2;
  const OCEAN_RINGS = 46;
  const OCEAN_SPOKES = 96;
  const op: number[] = [];
  const oi: number[] = [];
  for (let i = 0; i <= OCEAN_RINGS; i += 1) {
    for (let j = 0; j < OCEAN_SPOKES; j += 1) {
      const a = (j / OCEAN_SPOKES) * TAU;
      const r = 290 * (i / OCEAN_RINGS) ** 2.3;
      op.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      if (i < OCEAN_RINGS) {
        const q = i * OCEAN_SPOKES + j;
        const q1 = i * OCEAN_SPOKES + ((j + 1) % OCEAN_SPOKES);
        oi.push(q, q1, q + OCEAN_SPOKES, q1, q1 + OCEAN_SPOKES, q + OCEAN_SPOKES);
      }
    }
  }
  const oceanGeo = new THREE.BufferGeometry();
  oceanGeo.setAttribute("position", new THREE.Float32BufferAttribute(op, 3));
  oceanGeo.setIndex(oi);
  const at = Array.from({ length: LAMPS }, () => new THREE.Vector3(0, -99, 0)), tint = at.map(() => new THREE.Color(0, 0, 0));
  const u = {
    uTint: { value: new THREE.Color() }, uFoam: { value: new THREE.Color() }, uGrove: { value: new THREE.Color() }, uDay: { value: 1 }, uRain: { value: 0 }, uSea: { value: OCEAN_Y }, uLampAt: { value: at }, uLampTint: { value: tint },
  };
  const ocean = new THREE.ShaderMaterial({
    vertexShader: OCEAN_VERTEX,
    fragmentShader: SEA_FRAGMENT,
    uniforms: { ...sky.shared, ...u },
  });
  mesh(root, oceanGeo, ocean, [0, OCEAN_Y, 0], false).frustumCulled = false;
  const moss = new THREE.Color("#3E6B45");
  return (f) => {
    const { tone } = sky, glow = 0.2 + f.warmth * 0.6;
    u.uDay.value = f.day; u.uRain.value = f.rain;
    u.uTint.value.copy(f.biomeWater).lerp(tone.deep, 0.6).lerp(tone.shoal, 0.22);
    u.uFoam.value.copy(tone.cloudLit).lerp(tone.band, 0.2);
    u.uGrove.value.copy(moss).multiply(f.meadow).multiplyScalar(0.4 + 0.6 * f.day).lerp(tone.deep, 0.3);
    MOORINGS.forEach((_, i) => {
      const lamp = f.skiffLights?.[i];
      if (!lamp) { tint[i].setRGB(0, 0, 0); return; }
      lamp.getWorldPosition(at[i]);
      tint[i].copy(lamp.material.color).multiplyScalar(glow);
    });
    for (let i = 0; i < SIGNALS; i += 1) {
      const signal = f.signals[i], k = MOORINGS.length + i;
      if (signal?.lit) { at[k].copy(signal.at); tint[k].copy(signal.color).multiplyScalar(0.3 + f.warmth * 0.4); } else tint[k].setRGB(0, 0, 0);
    }
  };
}
