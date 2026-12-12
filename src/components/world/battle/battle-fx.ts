/**
 * Tidegrove Battle Stage — spell light: one pooled spark field, comet bolts, impact blooms,
 * the leaded-glass ward and the nova pillar. Everything here is additive light, never geometry with weight.
 */
import * as THREE from "three";
import { glowMat, glowSprite, mesh } from "../sanctuary-kit";

export const TAU = Math.PI * 2;
export const WATER_Y = 0.05;
export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
export const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
export const easeOut = (x: number): number => 1 - (1 - clamp01(x)) ** 3;
export const easeOutBack = (x: number): number => { const t = clamp01(x) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };
export const smooth = (x: number): number => { const t = clamp01(x); return t * t * (3 - 2 * t); };

/** Canvas texture owned by one battle stage (never cached; the stage frees it on unmount). */
export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, data = false): THREE.CanvasTexture {
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  return tex;
}

const radial = (c: CanvasRenderingContext2D, r: number, stops: Array<[number, number]>) => {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  for (const [at, a] of stops) g.addColorStop(at, `rgba(255,255,255,${a})`);
  return g;
};

/** Four-point star glint for bolt heads, impacts and the freed star. */
const glintTexture = () => paint(128, 128, (c) => {
  c.translate(64, 64);
  c.fillStyle = radial(c, 64, [[0, 1], [0.1, 0.75], [0.36, 0.12], [1, 0]]);
  c.fillRect(-64, -64, 128, 128);
  c.globalCompositeOperation = "lighter";
  for (const turn of [0, Math.PI / 2]) {
    c.save(); c.rotate(turn); c.scale(1, 0.075);
    c.fillStyle = radial(c, 64, [[0, 1], [0.5, 0.35], [1, 0]]);
    c.beginPath(); c.arc(0, 0, 64, 0, TAU); c.fill(); c.restore();
  }
});

/** Soft expanding ring for shock blooms. */
const ringTexture = () => paint(128, 128, (c) => {
  c.strokeStyle = "#fff"; c.shadowColor = "#fff"; c.shadowBlur = 9; c.lineWidth = 5;
  c.beginPath(); c.arc(64, 64, 50, 0, TAU); c.stroke();
  c.shadowBlur = 0; c.lineWidth = 1.5; c.globalAlpha = 0.6;
  c.beginPath(); c.arc(64, 64, 40, 0, TAU); c.stroke();
});

/** Ward sigil: twin rings, an eight-point compass star and little moons, drawn like an astrolabe plate. */
const sigilTexture = () => paint(256, 256, (c) => {
  c.translate(128, 128);
  c.strokeStyle = c.fillStyle = c.shadowColor = "#fff"; c.shadowBlur = 7; c.lineCap = "round"; c.lineJoin = "round";
  for (const [r, w] of [[118, 4], [104, 1.6], [62, 2.4]]) { c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
  c.lineWidth = 2.2; c.beginPath();
  for (let k = 0; k <= 16; k += 1) { const a = (k / 16) * TAU, r = k % 2 ? 30 : k % 4 ? 62 : 100; if (k) c.lineTo(Math.cos(a) * r, Math.sin(a) * r); else c.moveTo(r, 0); }
  c.stroke();
  for (let k = 0; k < 8; k += 1) {
    const a = ((k + 0.5) / 8) * TAU, x = Math.cos(a) * 84, y = Math.sin(a) * 84;
    c.beginPath(); c.arc(x, y, k % 2 ? 4 : 7, 0, TAU);
    if (k % 2) c.fill(); else c.stroke();
  }
  c.lineWidth = 1.4;
  for (let k = 0; k < 48; k += 1) { const a = (k / 48) * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 104, Math.sin(a) * 104); c.lineTo(Math.cos(a) * (k % 4 ? 110 : 116), Math.sin(a) * (k % 4 ? 110 : 116)); c.stroke(); }
});

/** Pillar light: a soft-edged shaft, bright at the water and feathering out toward the sky, with faint streaks. */
const pillarTexture = () => paint(128, 128, (c) => {
  const across = c.createLinearGradient(0, 0, 128, 0);
  for (const [at, a] of [[0, 0], [0.26, 0.2], [0.42, 0.7], [0.5, 1], [0.58, 0.7], [0.74, 0.2], [1, 0]]) across.addColorStop(at, `rgba(255,255,255,${a})`);
  c.fillStyle = across; c.fillRect(0, 0, 128, 128);
  c.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 9; i += 1) { c.fillStyle = `rgba(0,0,0,${0.1 + ((i * 37) % 10) * 0.025})`; c.fillRect(22 + ((i * 29) % 84), 0, 2 + (i % 3) * 2, 128); }
  c.globalCompositeOperation = "destination-in";
  const up = c.createLinearGradient(0, 0, 0, 128);
  up.addColorStop(0, "rgba(255,255,255,0)"); up.addColorStop(0.5, "rgba(255,255,255,0.5)"); up.addColorStop(1, "rgba(255,255,255,1)");
  c.fillStyle = up; c.fillRect(0, 0, 128, 128);
});

export interface FxTextures { glint: THREE.Texture; ring: THREE.Texture; sigil: THREE.Texture; pillar: THREE.Texture }
export const createFxTextures = (): FxTextures => ({ glint: glintTexture(), ring: ringTexture(), sigil: sigilTexture(), pillar: pillarTexture() });

// ───────────────────────── Sparks: one draw call for every mote, ember, petal of light and comet tail ─────────────────────────
const SPARK_VERTEX = `attribute float aSize; attribute vec4 aColor; uniform float uPx; varying vec4 vColor;
void main() { vColor = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uPx / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }`;
/** Ambient lights: the same dots, drifting and twinkling on the GPU (fireflies, canopy spores, lantern fruit). */
const AMBIENT_VERTEX = `attribute float aSize; attribute vec4 aColor; attribute vec2 aSeed; uniform float uPx; uniform float uTime; varying vec4 vColor;
void main() {
  vec3 p = position + vec3(sin(uTime * 0.6 + aSeed.x * 6.283), sin(uTime * 0.83 + aSeed.x * 11.0) * 0.6, cos(uTime * 0.5 + aSeed.x * 17.0)) * aSeed.y;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float twinkle = 0.55 + 0.45 * sin(uTime * (1.1 + aSeed.x * 2.2) + aSeed.x * 40.0);
  vColor = vec4(aColor.rgb, aColor.a * twinkle * clamp(1.4 + mv.z / 70.0, 0.3, 1.0));
  gl_PointSize = aSize * uPx / max(0.1, -mv.z); gl_Position = projectionMatrix * mv;
}`;
const SPARK_FRAGMENT = `varying vec4 vColor;
void main() {
  vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0;
  float a = smoothstep(1.0, 0.0, d); a = a * a + 0.7 * smoothstep(0.3, 0.0, d);
  float ray = max(0.0, 1.0 - abs(q.x) * 16.0) * max(0.0, 1.0 - abs(q.y) * 2.3) + max(0.0, 1.0 - abs(q.y) * 16.0) * max(0.0, 1.0 - abs(q.x) * 2.3);
  gl_FragColor = vec4(vColor.rgb * (a + ray * 0.45) * vColor.a, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const sparkMaterial = (ambient: boolean): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms: { uPx: { value: 400 }, uTime: { value: 0 } }, vertexShader: ambient ? AMBIENT_VERTEX : SPARK_VERTEX, fragmentShader: SPARK_FRAGMENT,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});

export interface BurstOptions { life?: number; size?: number; grav?: number; drag?: number; /** Upward bias added to every spark. */ lift?: number; /** Keep the burst in the water plane (a ring of spray). */ flat?: boolean; alt?: THREE.Color }
export interface Sparks {
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, color: THREE.Color, grav?: number, drag?: number): void;
  burst(at: THREE.Vector3, count: number, speed: number, color: THREE.Color, o?: BurstOptions): void;
  update(dt: number, px: number): void;
  clear(): void;
}

export function createSparks(parent: THREE.Object3D, capacity = 460): Sparks {
  const pos = new Float32Array(capacity * 3), col = new Float32Array(capacity * 4), size = new Float32Array(capacity), vel = new Float32Array(capacity * 3);
  const life = new Float32Array(capacity), span = new Float32Array(capacity), girth = new Float32Array(capacity), grav = new Float32Array(capacity), drag = new Float32Array(capacity);
  const aPos = new THREE.BufferAttribute(pos, 3), aCol = new THREE.BufferAttribute(col, 4), aSize = new THREE.BufferAttribute(size, 1);
  const geo = new THREE.BufferGeometry(), mat = sparkMaterial(false);
  for (const a of [aPos, aCol, aSize]) a.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", aPos); geo.setAttribute("aColor", aCol); geo.setAttribute("aSize", aSize);
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; points.renderOrder = 6;
  parent.add(points);
  let cursor = 0, live = 0;
  const api: Sparks = {
    emit(x, y, z, vx, vy, vz, seconds, girthOf, color, gravity = 0, dragOf = 0) {
      const i = cursor, j = i * 3;
      cursor = (cursor + 1) % capacity;
      pos[j] = x; pos[j + 1] = y; pos[j + 2] = z; vel[j] = vx; vel[j + 1] = vy; vel[j + 2] = vz;
      col[i * 4] = color.r; col[i * 4 + 1] = color.g; col[i * 4 + 2] = color.b; col[i * 4 + 3] = 0;
      life[i] = span[i] = seconds; girth[i] = girthOf; grav[i] = gravity; drag[i] = dragOf; size[i] = 0;
      live = Math.max(live, 1);
    },
    burst(at, count, speed, color, o = {}) {
      for (let n = 0; n < count; n += 1) {
        const a = Math.random() * TAU, up = o.flat ? 0.08 : Math.random() * 2 - 1, ring = Math.sqrt(Math.max(0, 1 - up * up)), s = speed * (0.35 + Math.random() * 0.75);
        api.emit(at.x, at.y, at.z, Math.cos(a) * ring * s, up * s + (o.lift ?? 0), Math.sin(a) * ring * s, (o.life ?? 0.7) * (0.6 + Math.random() * 0.7), (o.size ?? 0.16) * (0.6 + Math.random() * 0.8), o.alt && n % 3 === 0 ? o.alt : color, o.grav ?? 0, o.drag ?? 2.2);
      }
    },
    update(dt, px) {
      mat.uniforms.uPx.value = px;
      if (!live) return;
      live = 0;
      for (let i = 0; i < capacity; i += 1) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0) { size[i] = 0; col[i * 4 + 3] = 0; continue; }
        const k = life[i] / span[i], f = Math.exp(-drag[i] * dt), j = i * 3;
        vel[j] *= f; vel[j + 1] = vel[j + 1] * f - grav[i] * dt; vel[j + 2] *= f;
        pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
        col[i * 4 + 3] = Math.min(1, (1 - k) * 12) * Math.min(1, k * 2.4);
        size[i] = girth[i] * (0.45 + 0.55 * k);
        live += 1;
      }
      aPos.needsUpdate = aCol.needsUpdate = aSize.needsUpdate = true;
    },
    clear() { life.fill(0); size.fill(0); aSize.needsUpdate = true; live = 0; },
  };
  return api;
}

const glintSprite = (parent: THREE.Object3D, map: THREE.Texture, color: THREE.ColorRepresentation): THREE.Sprite => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, opacity: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.visible = false; s.renderOrder = 7;
  return parent.add(s), s;
};

// ───────────────────────── Comets: homing bolts with a spark tail ─────────────────────────
export interface CometShot {
  from: THREE.Vector3;
  to: () => THREE.Vector3;
  arc: number;
  seconds: number;
  color: THREE.Color;
  size: number;
  /** Optional secondary harmonic hue for alternating trail motes and orb satellites. */
  accent?: THREE.Color;
  /** Optional soft heart glint hue. */
  core?: THREE.Color;
  /** Sideways bow of the flight path (fans of several shots or orb curves). */
  sway?: number;
  /** Skims the water instead of arcing. */
  ground?: boolean;
  /** Optional per-tool gravity and lift for tail sparks. */
  tailGrav?: number;
  tailLift?: number;
  /** Scales trail spark density for quiet/reduced/low-power modes (default 1). */
  tailRate?: number;
  /** Subtle orbiting satellite glint radius around the bolt head (used by suspended orbs). */
  orbitRadius?: number;
  /** Number of orbital revolutions over the flight duration. */
  orbitTurns?: number;
  onHit?: () => void;
}
export interface Comets { fire(shot: CometShot): void; update(dt: number, time: number): void; clear(): void }

export function createComets(parent: THREE.Object3D, sparks: Sparks, tex: FxTextures): Comets {
  const white = new THREE.Color("#FFFFFF"), a = new THREE.Vector3(), mid = new THREE.Vector3(), at = new THREE.Vector3(), pale = new THREE.Color();
  const dir = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), worldUp = new THREE.Vector3(0, 1, 0), orbAt = new THREE.Vector3();
  const pool = [0, 1, 2].map(() => {
    const head = glowSprite(parent, "#FFFFFF", 1, [0, 0, 0], 0.84), core = glowSprite(parent, "#FFFFFF", 1, [0, 0, 0], 0.92), glint = glintSprite(parent, tex.glint, "#FFFFFF");
    const sat = glintSprite(parent, tex.glint, "#FFFFFF");
    head.visible = core.visible = false; head.renderOrder = core.renderOrder = 7;
    return { head, core, glint, sat, t: 0, shot: null as CometShot | null, from: new THREE.Vector3(), prev: new THREE.Vector3() };
  });
  const hide = (c: (typeof pool)[number]) => { c.shot = null; c.head.visible = c.core.visible = c.glint.visible = c.sat.visible = false; };
  return {
    fire(shot) {
      const c = pool.find((p) => !p.shot) ?? pool[0];
      c.shot = shot; c.t = 0; c.from.copy(shot.from); c.prev.copy(shot.from);
      c.head.material.color.copy(shot.color);
      if (shot.core) c.glint.material.color.copy(shot.core);
      else c.glint.material.color.copy(shot.color).lerp(white, 0.45);
      c.sat.material.color.copy(shot.accent ?? shot.color);
      c.head.visible = c.core.visible = c.glint.visible = true;
      c.sat.visible = (shot.orbitRadius ?? 0) > 0.001;
    },
    update(dt, time) {
      for (const c of pool) {
        const shot = c.shot;
        if (!shot) continue;
        c.t += dt / shot.seconds;
        const u = Math.min(1, c.t) ** 1.35, to = shot.to();
        mid.copy(c.from).lerp(to, 0.5); mid.y += shot.arc; mid.z += shot.sway ?? 0;
        a.copy(c.from).lerp(mid, u); at.copy(mid).lerp(to, u); at.lerpVectors(a, at, u);
        if (shot.ground) at.y = WATER_Y + 0.2 + Math.sin(u * Math.PI) * 0.12;
        const pulse = 1 + Math.sin(time * 32) * 0.07, s = shot.size;
        for (const sprite of [c.head, c.core, c.glint]) sprite.position.copy(at);
        c.head.scale.setScalar(s * 1.42 * pulse); c.core.scale.setScalar(s * 0.44); c.glint.scale.setScalar(s * 2.05 * pulse);
        c.glint.material.rotation = time * 4.6; c.glint.material.opacity = 0.86;
        const rate = clamp01(shot.tailRate ?? 1);
        const orbitR = shot.orbitRadius ?? 0;
        if (orbitR > 0.001) {
          dir.subVectors(at, c.prev);
          if (dir.lengthSq() < 1e-6) dir.subVectors(to, c.from);
          if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
          else dir.normalize();
          right.crossVectors(dir, worldUp);
          if (right.lengthSq() < 1e-4) right.set(0, 0, 1);
          else right.normalize();
          up.crossVectors(right, dir).normalize();
          const theta = u * TAU * (shot.orbitTurns ?? 2) + time * 2.5;
          const r = orbitR * (0.75 + 0.25 * Math.sin(u * Math.PI));
          orbAt.copy(at).addScaledVector(right, Math.cos(theta) * r).addScaledVector(up, Math.sin(theta) * r);
          c.sat.position.copy(orbAt);
          c.sat.scale.setScalar(s * 0.92 * (0.85 + 0.15 * Math.cos(theta * 2)));
          c.sat.material.rotation = -time * 6;
          c.sat.material.opacity = 0.78 * (1 - u * 0.25);
          c.sat.visible = true;
          if (rate >= 0.5) {
            sparks.emit(orbAt.x, orbAt.y, orbAt.z, (Math.random() - 0.5) * 0.25, (shot.tailLift ?? 0) * 0.6, (Math.random() - 0.5) * 0.25, 0.2 + Math.random() * 0.18, s * 0.22, shot.accent ?? shot.color, shot.tailGrav ?? 0.2, 1.8);
          }
        } else {
          c.sat.visible = false;
        }
        const rawTail = THREE.MathUtils.clamp(Math.ceil(c.prev.distanceTo(at) / 0.045), 2, 30); // spaced by distance, so the tail stays unbroken at any frame rate
        const tail = Math.max(1, Math.round(rawTail * Math.max(0.28, rate)));
        if (shot.accent) pale.copy(shot.accent);
        else pale.copy(shot.color).lerp(white, 0.35);
        const grav = shot.ground ? 2.4 : (shot.tailGrav ?? 0.4);
        const lift = shot.ground ? 0.55 : (shot.tailLift ?? 0);
        for (let n = 0; n < tail; n += 1) {
          const k = n / tail, j = 0.065 * s;
          sparks.emit(THREE.MathUtils.lerp(c.prev.x, at.x, k) + (Math.random() - 0.5) * j, THREE.MathUtils.lerp(c.prev.y, at.y, k) + (Math.random() - 0.5) * j, THREE.MathUtils.lerp(c.prev.z, at.z, k) + (Math.random() - 0.5) * j,
            (Math.random() - 0.5) * 0.45, lift + (shot.ground ? Math.random() * 0.65 : (Math.random() - 0.5) * 0.42), (Math.random() - 0.5) * 0.45, 0.2 + Math.random() * 0.28, s * (0.2 + Math.random() * 0.24), n % 2 ? shot.color : pale, grav, 1.5);
        }
        c.prev.copy(at);
        if (c.t >= 1) { const hit = shot.onHit; hide(c); hit?.(); }
      }
    },
    clear() { pool.forEach(hide); },
  };
}

// ───────────────────────── Impacts: a star flash, a billowing ring and a wave across the water ─────────────────────────
export interface Impacts { pop(at: THREE.Vector3, color: THREE.Color, scale: number, flat?: boolean, accent?: THREE.Color, intensity?: number): void; update(dt: number): void; clear(): void }

export function createImpacts(parent: THREE.Object3D, tex: FxTextures): Impacts {
  const waveGeo = new THREE.RingGeometry(0.8, 1, 56).rotateX(-Math.PI / 2);
  const pool = [0, 1, 2, 3, 4, 5].map(() => {
    const flash = glintSprite(parent, tex.glint, "#FFFFFF"), ring = glintSprite(parent, tex.ring, "#FFFFFF");
    const wave = mesh(parent, waveGeo, glowMat("#FFFFFF", 0), [0, 0, 0], false) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    wave.visible = false; wave.renderOrder = 5;
    return { flash, ring, wave, age: 9, scale: 1, flat: false, intensity: 1 };
  });
  let next = 0;
  return {
    pop(at, color, scale, flat = false, accent, intensity = 1) {
      const p = pool[next];
      next = (next + 1) % pool.length;
      p.age = 0; p.scale = scale; p.flat = flat; p.intensity = clamp01(intensity);
      const ringHue = accent ?? color;
      p.flash.position.copy(at); p.flash.material.color.copy(color);
      p.ring.position.copy(at); p.ring.material.color.copy(ringHue);
      p.wave.position.copy(at); p.wave.material.color.copy(ringHue);
      p.flash.material.rotation = Math.random() * TAU;
    },
    update(dt) {
      for (const p of pool) {
        if (p.age > 0.8) { p.flash.visible = p.ring.visible = p.wave.visible = false; continue; }
        p.age += dt;
        const u = clamp01(p.age / 0.62), out = easeOut(u), fade = (1 - u) ** 1.6, gain = p.intensity;
        p.flash.visible = p.ring.visible = !p.flat; p.wave.visible = p.flat;
        p.flash.scale.setScalar(p.scale * (0.48 + out * 2.3)); p.flash.material.opacity = (1 - u) ** 2.4 * 0.84 * gain;
        p.ring.scale.setScalar(p.scale * (0.3 + out * 2.35)); p.ring.material.opacity = fade * 0.72 * gain;
        p.wave.scale.setScalar(p.scale * (0.35 + out * 2.75)); p.wave.material.opacity = fade * 0.46 * gain;
      }
    },
    clear() { for (const p of pool) { p.age = 9; p.flash.visible = p.ring.visible = p.wave.visible = false; } },
  };
}

// ───────────────────────── Ward: a leaded-glass cloche of light that rises from the water ─────────────────────────
const WARD_VERTEX = `varying vec3 vP; varying vec3 vN; varying vec3 vView;
void main() { vP = position; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vView = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const WARD_FRAGMENT = `uniform float uTime; uniform float uLevel; uniform float uGrow; uniform float uFlare; uniform vec3 uColor; uniform vec3 uEdge;
varying vec3 vP; varying vec3 vN; varying vec3 vView;
void main() {
  float lat = vP.y, lon = atan(vP.z, vP.x) / 6.2831853;
  float a = abs(fract(lon * 10.0 + lat * 1.9 + uTime * 0.035) - 0.5), b = abs(fract(lon * 10.0 - lat * 1.9 - uTime * 0.035) - 0.5);
  float lead = smoothstep(0.07, 0.0, a) + smoothstep(0.07, 0.0, b), knot = smoothstep(0.11, 0.0, a) * smoothstep(0.11, 0.0, b);
  float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vView))), 2.2);
  float front = uGrow * 1.3, mask = smoothstep(front, front - 0.24, lat);
  float hem = smoothstep(0.1, 0.0, abs(lat - front + 0.08)) * (1.0 - smoothstep(0.9, 1.0, uGrow));
  float pane = 0.05 + 0.05 * sin(uTime * 1.7 + lon * 40.0 + lat * 9.0);
  vec3 col = uColor * (rim * 0.9 + lead * 0.34 + pane) + uEdge * (knot * 1.3 + hem * 0.8 + uFlare * (0.3 + rim));
  gl_FragColor = vec4(col * mask * uLevel, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export interface WardTheme { pane: THREE.Color; edge: THREE.Color }
export interface Ward {
  readonly up: boolean;
  readonly paneColor: THREE.Color;
  raise(theme?: WardTheme): void;
  /** Quiet shimmer that waits for the next strike. */
  settle(): void;
  drop(): void;
  /** The ward takes a blow, flares and breaks into shards of light. */
  shatter(shards?: number): void;
  update(dt: number, time: number, at: THREE.Vector3, motion: number): void;
}

export function createWard(parent: THREE.Object3D, sparks: Sparks, tex: FxTextures): Ward {
  const group = new THREE.Group();
  const uniforms = { uTime: { value: 0 }, uLevel: { value: 0 }, uGrow: { value: 0 }, uFlare: { value: 0 }, uColor: { value: new THREE.Color("#8FE9FF") }, uEdge: { value: new THREE.Color("#FFE9A6") } };
  const dome = mesh(group, new THREE.SphereGeometry(1, 48, 20, 0, TAU, 0, Math.PI / 2), new THREE.ShaderMaterial({ uniforms, vertexShader: WARD_VERTEX, fragmentShader: WARD_FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), [0, 0, 0], false);
  dome.scale.set(1.12, 1.95, 1.12); dome.renderOrder = 4;
  const sigil = mesh(group, new THREE.PlaneGeometry(3.1, 3.1).rotateX(-Math.PI / 2), glowMat("#BFF3FF", 0, tex.sigil), [0, 0.03, 0], false) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  sigil.renderOrder = 3;
  const edge = new THREE.Color("#FFE9A6"), pane = new THREE.Color("#9FEFFF"), shard = new THREE.Vector3();
  group.visible = false;
  parent.add(group);
  let goal = 0, level = 0, grow = 0, flare = 0, shed = 0;
  return {
    get up() { return goal > 0; },
    get paneColor() { return pane; },
    raise(theme) {
      if (theme) {
        pane.copy(theme.pane);
        edge.copy(theme.edge);
        uniforms.uColor.value.copy(theme.pane);
        uniforms.uEdge.value.copy(theme.edge);
        sigil.material.color.copy(theme.pane).lerp(theme.edge, 0.35);
      }
      if (level < 0.05) grow = 0;
      goal = 1;
      flare = 0.25;
    },
    settle() { if (goal > 0) goal = 0.48; },
    drop() { goal = 0; },
    shatter(shards = 28) {
      if (goal <= 0) return;
      goal = 0; flare = 1.15;
      for (let n = 0; n < shards; n += 1) {
        const a = Math.random() * TAU, up = Math.random();
        shard.set(Math.cos(a) * Math.sqrt(1 - up * up) * 1.12, up * 1.95, Math.sin(a) * Math.sqrt(1 - up * up) * 1.12);
        sparks.emit(group.position.x + shard.x, group.position.y + shard.y, group.position.z + shard.z, shard.x * 2.1, 0.55 + Math.random() * 1.4, shard.z * 2.1, 0.48 + Math.random() * 0.45, 0.18 + Math.random() * 0.14, n % 2 ? edge : pane, 4.2, 1.4);
      }
    },
    update(dt, time, at, motion) {
      level += (goal - level) * damp(goal > level ? 7 : 5, dt);
      grow = Math.min(1, grow + dt * (goal > 0 ? 1.9 : 0));
      flare *= Math.exp(-dt * 4.5);
      group.visible = level > 0.01 || flare > 0.02;
      if (!group.visible) return;
      group.position.set(at.x, WATER_Y, at.z);
      uniforms.uTime.value = time; uniforms.uLevel.value = Math.min(1.05, level + flare * 0.42); uniforms.uGrow.value = grow; uniforms.uFlare.value = flare;
      sigil.rotation.y = time * 0.35; sigil.material.opacity = level * 0.48 + flare * 0.14; sigil.scale.setScalar(0.6 + easeOutBack(grow) * 0.4);
      shed += dt * level * 8 * motion;
      while (shed > 1) {
        shed -= 1;
        const a = Math.random() * TAU, r = 0.5 + Math.random() * 0.75;
        sparks.emit(at.x + Math.cos(a) * r, WATER_Y + 0.05, at.z + Math.sin(a) * r, 0, 0.5 + Math.random() * 0.7, 0, 1 + Math.random() * 0.6, 0.08 + Math.random() * 0.07, Math.random() > 0.5 ? edge : pane, -0.1, 0.4);
      }
    },
  };
}

// ───────────────────────── Nova: a pillar of gathered starlight ─────────────────────────
export interface Nova { strike(at: THREE.Vector3, color: THREE.Color, gentle: boolean, accent?: THREE.Color, intensity?: number): void; update(dt: number, lens: THREE.Vector3): void; clear(): void }

export function createNova(parent: THREE.Object3D, tex: FxTextures): Nova {
  const group = new THREE.Group();
  const shaft = (width: number) => { // an upright sheet that always turns its face to the lens, so the pillar keeps soft edges
    const m = mesh(group, new THREE.PlaneGeometry(width, 14).translate(0, 7, 0), glowMat("#FFFFFF", 0, tex.pillar), [0, 0, 0], false) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    m.renderOrder = 5;
    return m;
  };
  const halos = [0, 1, 2].map((i) => {
    const mat = glowMat(i === 1 ? "#8BD5FF" : "#FFD182", 0, i === 1 ? tex.ring : tex.sigil);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat);
    halo.renderOrder = 4;
    group.add(halo);
    return halo;
  });
  const outer = shaft(3.2), inner = shaft(1.2), flare = glintSprite(group, tex.glint, "#FFFFFF"), bloom = glowSprite(group, "#FFFFFF", 1, [0, 0.4, 0], 0);
  const white = new THREE.Color("#FFFFFF"), defaultAccent = new THREE.Color("#8BD5FF");
  group.visible = false;
  parent.add(group);
  let age = 9, calm = false, gain = 1;
  return {
    strike(at, color, gentle, accent, intensity = 1) {
      age = 0; calm = gentle; gain = clamp01(intensity);
      const secondary = accent ?? defaultAccent;
      group.position.set(at.x, WATER_Y, at.z);
      outer.material.color.copy(color);
      bloom.material.color.copy(color);
      inner.material.color.copy(color).lerp(white, 0.58);
      flare.material.color.copy(secondary).lerp(white, 0.42);
      halos.forEach((halo, i) => halo.material.color.copy(i === 1 ? secondary : color));
      flare.position.set(0, 0.5, 0);
    },
    update(dt, lens) {
      if (age > 1.2) { group.visible = false; return; }
      age += dt;
      group.visible = true;
      group.rotation.y = Math.atan2(lens.x - group.position.x, lens.z - group.position.z);
      const u = clamp01(age / (calm ? 1.1 : 0.85)), swell = calm ? smooth(u * 3) : easeOutBack(u * 5), fade = (1 - u) ** 1.5, width = swell * (0.35 + 0.65 * (1 - u));
      outer.scale.x = inner.scale.x = Math.max(0.01, width);
      outer.material.opacity = fade * 0.42 * gain; inner.material.opacity = fade * 0.62 * gain;
      halos.forEach((halo, i) => {
        halo.material.opacity = fade * (calm ? 0.28 : 0.72) * gain;
        halo.position.y = 0.025 + i * (0.58 + u * (calm ? 0.2 : 1.3));
        halo.rotation.y = (i % 2 ? -1 : 1) * u * (calm ? 0.38 : 2.65);
        halo.scale.setScalar((3.35 - i * 0.45) * swell);
      });
      flare.visible = true; flare.scale.setScalar(1.1 + swell * 2.15); flare.material.opacity = fade * 0.6 * gain; flare.material.rotation += dt * (calm ? 0.2 : 1.3);
      bloom.scale.setScalar(1.45 + swell * 2.3); bloom.material.opacity = fade * 0.35 * gain;
    },
    clear() { age = 9; group.visible = false; },
  };
}

export interface CastingOptions {
  accent?: THREE.Color;
  core?: THREE.Color;
  spin?: number;
  scale?: number;
  forwardOffset?: number;
  orbTilt?: number;
  calm?: boolean;
}

/** A double seal opens directly from the physical tool tip. The core star sits at the exact tip
 * while the floor echo remains horizontal, so even a staff aimed at the lens reads spatially. */
export function createCasting(parent: THREE.Object3D, tex: FxTextures) {
  const source = new THREE.Group();
  parent.add(source);
  const plane = new THREE.PlaneGeometry(1, 1);
  const disc = (root: THREE.Object3D, map: THREE.Texture) => {
    const m = new THREE.Mesh(plane, glowMat("#FFFFFF", 0, map));
    m.visible = false;
    m.renderOrder = 5;
    root.add(m);
    return m;
  };
  const face = disc(source, tex.sigil), border = disc(source, tex.ring), foot = disc(parent, tex.sigil);
  const star = glintSprite(source, tex.glint, "#FFF3CC");
  foot.rotation.order = "YXZ";
  return {
    update(time: number, from: THREE.Vector3, to: THREE.Vector3, ground: THREE.Vector3, color: THREE.Color, charge: number, nova: boolean, portrait: number, opts?: CastingOptions) {
      face.visible = border.visible = foot.visible = star.visible = charge > 0.02;
      if (!face.visible) return;
      const spin = (opts?.spin ?? 1) * (opts?.calm ? 0.45 : 1);
      const scaleMul = (opts?.scale ?? 1) * (opts?.calm ? 0.88 : 1);
      const offset = opts?.forwardOffset ?? 0.18;
      const orbTilt = opts?.orbTilt ?? 0;
      const borderHue = opts?.accent ?? color;
      const gain = opts?.calm ? 0.72 : 0.9;
      source.position.copy(from);
      source.lookAt(to);
      const radius = (nova ? 1.62 : 1.32) * scaleMul * easeOut(charge) * (1 - portrait * 0.28);
      face.position.set(0, 0, offset);
      face.scale.setScalar(radius);
      face.rotation.set(0, 0, time * 1.65 * spin);
      face.material.color.copy(color);
      face.material.opacity = charge * 0.86 * gain;
      border.position.set(0, 0, orbTilt ? offset * 0.45 : offset + 0.08);
      border.scale.setScalar(radius * (orbTilt ? 1.24 : 1.32));
      border.rotation.set(orbTilt, orbTilt ? Math.sin(time * 2.1 * spin) * 0.28 : 0, -time * 1.35 * spin);
      border.material.color.copy(borderHue);
      border.material.opacity = charge * (orbTilt ? 0.68 : 0.54) * gain;
      foot.position.set(ground.x, WATER_Y + 0.025, ground.z);
      foot.rotation.set(-Math.PI / 2, -time * 1.55 * spin, 0);
      foot.scale.setScalar(radius * (1.58 + 0.38 * portrait));
      foot.material.color.copy(color);
      foot.material.opacity = charge * 0.88 * gain;
      // Anchored right at [0, 0, 0] in source space = the exact physical staff/wand/orb tip.
      star.position.set(0, 0, 0);
      star.scale.setScalar(radius * 1.05);
      star.material.color.copy(opts?.core ?? color);
      star.material.rotation = time * 1.1 * spin;
      star.material.opacity = charge * 0.88 * gain;
    },
  };
}
