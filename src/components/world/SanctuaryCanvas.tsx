"use client";

/**
 * Tidegrove Sanctuary — WebGL host: renderer lifecycle, the Wayfarer's movement (camera-relative WASD / arrows / joystick,
 * breeze-sprint, hop, click-to-walk, realm travel), a silky inertial orbit camera with normalized wheel / trackpad / pinch zoom,
 * the Character Studio portrait lens, Sky-Skiff and Cloud-Glider voyages, picking (plants, stations, Drift Spirits), proximity and spells.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { TravelVessel } from "@/contracts/archipelago";
import { DEFAULT_WAYFARER_PROFILE } from "@/contracts/avatar";
import { WEATHER_CATALOG } from "@/contracts/weather";
import { PLOT_POSITIONS, SANCTUARY_STATIONS, STATION_SOLIDS, createEncounterField, createFamiliar, createFootsteps, createPlotField, createSpellSystem, createStations, createWayfarer, type WayfarerPose } from "./sanctuary-entities";
import { BRIDGE, COTTAGE, ISLAND_RADIUS, OAK_RADIUS, PIER, WALK_RADIUS, createSanctuaryEnvironment, createSkyVessels, disposeSharedTextures, disposeTree, glowMat, groundY, mesh, type VoyageFrame } from "./sanctuary-scene";
import { HOTKEY_SPELLS, realmAt, type ActiveSpellCast, type GardenRealmId, type SanctuaryCanvasProps, type SanctuaryTeleportTarget, type VoyageCue } from "./world-types";

const WALK_SPEED = 4.4, SPRINT = 1.55, TRAVEL = 2.5, HOP_SPEED = 5.4, GRAVITY = 15.5, HOP_WINDUP = 0.07;
const CLICK_SLOP_PX = 6, TOUCH_SLOP_PX = 10, NEAR_IDEA = 3.2, NEAR_STATION = 4.2, NEAR_SPIRIT = 2.8;
const PITCH_RANGE: [number, number] = [0.12, 1.2], ZOOM_RANGE: [number, number] = [5.5, 22];
/** After a manual orbit the lens stays exactly where it was put for this long before lazy auto-follow may resume. */
const FOLLOW_COOLDOWN = 4.5;
/** Character Studio portrait lens: distance in front of the Wayfarer, its zoom range, and its orbit pitch limits. */
const LENS_DISTANCE = 3.1, LENS_RANGE: [number, number] = [2.1, 5], LENS_PITCH: [number, number] = [-0.22, 0.95], LENS_HOME_PITCH = 0.1;
/** Voyage: total seconds, the share spent boarding, and when the Wayfarer steps off at the new island's hearth. */
const VOYAGE_SECONDS = 2.4, BOARD = 0.14, ALIGHT = 0.9;
const KEY_VECTORS: Record<string, [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
/** How close the Wayfarer stands to each station (same order as SANCTUARY_STATIONS). */
const STATION_GAP = [2.7, 1.75, 1.85, 2.35, 1.5];
/** Keys belong to the page (not the Wayfarer) only while focus sits in a real text field, a select or a dialog. */
const TYPING_SELECTOR = "input, textarea, select, [contenteditable]:not([contenteditable='false']), dialog[open], [role='dialog']";
/** Pressable controls: Enter always stays theirs; Space only when the user tabbed onto them (a clicked HUD button never swallows the hop). */
const PRESS_SELECTOR = "button, a[href], summary, [role='button'], [role='link'], [role='tab'], [role='switch'], [role='checkbox'], [role='radio'], [role='option'], [role='menuitem']";
/** Composite widgets that steer with the arrow keys — honoured only for keyboard users who tabbed into them. */
const ARROW_WIDGET_SELECTOR = "[role='tablist'], [role='radiogroup'], [role='listbox'], [role='menu']";
const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const { clamp, lerp, smoothstep, smootherstep } = THREE.MathUtils;
interface Voyage { t: number; vessel: TravelVessel; r0: number; a0: number; da: number; swing: number; y0: number }

function startSanctuary(host: HTMLDivElement, getProps: () => SanctuaryCanvasProps): () => void {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  } catch {
    getProps().callbacks.onWebGLUnavailable?.();
    return () => undefined;
  }
  // Mobile WebGL hygiene: coarse pointers and narrow viewports get a lower pixel-ratio cap, a smaller shadow map and less grass.
  const lowPower = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 760, dprCap = lowPower ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", display: "block", touchAction: "none" });
  if (getComputedStyle(host).position === "static") host.style.position = "relative";
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 700);
  const env = createSanctuaryEnvironment(scene, { plots: PLOT_POSITIONS, stations: SANCTUARY_STATIONS.map((s) => s.worldPos), lowPower });
  const plots = createPlotField(scene), stations = createStations(scene), spells = createSpellSystem(scene), familiar = createFamiliar(scene), steps = createFootsteps(scene);
  const spirits = createEncounterField(scene), vessels = createSkyVessels(scene);
  const wayfarer = createWayfarer(getProps().wayfarer ?? DEFAULT_WAYFARER_PROFILE), spawn = new THREE.Vector3(0.5, 0, 5.2);
  wayfarer.group.position.set(spawn.x, groundY(spawn.x, spawn.z), spawn.z);
  scene.add(wayfarer.group);
  familiar.setFamiliar((getProps().wayfarer ?? DEFAULT_WAYFARER_PROFILE).familiar);
  const marker = mesh(scene, new THREE.RingGeometry(0.26, 0.36, 32).rotateX(-Math.PI / 2), glowMat("#FFD95E", 0.9), [0, 0.06, 0], false);
  marker.visible = false;

  const flat = (x: number, z: number) => new THREE.Vector3(x, 0, z);
  const stationPos = SANCTUARY_STATIONS.map((s) => flat(s.worldPos[0], s.worldPos[2]));
  const pickables = [...plots.pickables, ...stations.pickables];
  const obstacles = [
    { at: flat(0, 0), r: OAK_RADIUS }, { at: flat(COTTAGE.x, COTTAGE.z), r: COTTAGE.r }, ...PLOT_POSITIONS.map((at) => ({ at, r: 1.08 })), ...STATION_SOLIDS.map((s) => ({ at: flat(s.x, s.z), r: s.r })),
    ...[-1, 1].flatMap((sx) => [-0.9, -0.45, 0, 0.45, 0.9].map((dz) => ({ at: flat(sx * (BRIDGE.width + 0.16), BRIDGE.z + dz), r: 0.24 }))), // footbridge parapets
  ];
  const pos = wayfarer.group.position, vel = new THREE.Vector2(), focus = new THREE.Vector3(spawn.x, 1.3, spawn.z), scratch = new THREE.Vector3(), flatPos = new THREE.Vector3();
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), keys = new Set<string>();
  const pointers = new Map<number, { x: number; y: number }>(), near = { idea: -1, ideaDist: Infinity, station: 0, stationDist: Infinity };
  const glance = new THREE.Vector3(), pose: Required<WayfarerPose> = { speed: 0, air: 0, vy: 0, glide: 0, crouch: 0, look: null };
  // Over-the-shoulder lens looking across the meadow to the Great Tree; `zoom` is the goal `dist` eases toward. `frameHold` keeps a framing glide (the R reset) alive while walking.
  const cam = { yaw: 0.42, pitch: 0.42, dist: 8.4, zoom: 8.4, reach: 8.4, yawVel: 0, pitchVel: 0, draggedAt: -9, frameYaw: 0, frameUntil: -1, frameRate: 2.4, frameHold: false };
  // Portrait lens (Character Studio): orbits the Wayfarer's face at arm's length; `mix` blends the world lens into it and back.
  const lens = { on: false, mix: 0, yaw: 0.42, pitch: LENS_HOME_PITCH, yawVel: 0, pitchVel: 0, dist: LENS_DISTANCE, zoom: LENS_DISTANCE, home: 0.42, homeUntil: -1 };
  const lensAt = new THREE.Vector3(), lensLook = new THREE.Vector3(), lookAt = new THREE.Vector3(), face = new THREE.Vector3(spawn.x, pos.y + 1.12, spawn.z);
  // Voyage: the vessel's anchor (where it carries the Wayfarer's boots) and the frame handed to the Sky-Skiff / Cloud-Glider rig.
  const anchor = pos.clone(), sail: VoyageFrame = { dt: 0, time: 0, progress: -1, vessel: "sky_skiff", anchor, heading: Math.PI, bank: 0, climb: 0 };
  let voyage: Voyage | null = null, voyageSeen = getProps().voyage?.nonce, emoteSeen = getProps().activeEmote?.nonce;
  let profileSeen = getProps().wayfarer, islandSeen: SanctuaryCanvasProps["activeIsland"] | undefined, encountersSeen: SanctuaryCanvasProps["encounters"] | null = null;
  let heading = Math.PI, floor = pos.y, stride = 0, hopQueued = false, hopIn = 0, travelling = false, walkTo: THREE.Vector3 | null = null, walkAge = 0, faceTo: THREE.Vector3 | null = null, keyboardNav = false, gestureScale = 1;
  let drag: { id: number; x0: number; y0: number; moved: boolean; slop: number; button: number } | null = null, orbitDX = 0, orbitDY = 0, pinch = 0;
  let ambient = 0, motion = 1, aura = 0.35, elapsed = 0, last = performance.now(), raf = 0, px = 800, portrait = false, lost = false;
  let ideasSeen: SanctuaryCanvasProps["ideas"] | null = null, selectedSeen: string | null | undefined, walletSeen: SanctuaryCanvasProps["wallet"] | undefined;
  let spellSeen = getProps().activeSpell?.id ?? -1, plantHint: THREE.Vector3 | null = null, plantHintAt = -9, ideasVersion = 0;
  let proxKey = "", proxDist = "", proxAt = 0, realm: GardenRealmId | null = null, travelSeen: number | undefined;

  const onPier = (x: number, z: number) => Math.abs(x) < PIER.half - 0.12 && z > WALK_RADIUS - 0.6 && z < PIER.z1 - 0.25;
  /** Keeps a point on the meadow disc or the pier deck (sliding along whichever edge it left). */
  const confine = (p: { x: number; z: number }) => {
    const r = Math.hypot(p.x, p.z);
    if (r <= WALK_RADIUS || onPier(p.x, p.z)) return;
    if (p.z > WALK_RADIUS - 0.6 && Math.abs(p.x) < PIER.half + 0.55) { p.x = clamp(p.x, 0.13 - PIER.half, PIER.half - 0.13); p.z = Math.min(p.z, PIER.z1 - 0.26); }
    else { p.x *= WALK_RADIUS / r; p.z *= WALK_RADIUS / r; }
  };
  /** Keeps a walk target on walkable ground and outside every solid thing. */
  const walkable = (p: THREE.Vector3): THREE.Vector3 => {
    p.y = 0;
    for (const o of obstacles) { const d = p.distanceTo(o.at); if (d < o.r + 0.3) p.sub(o.at).setLength(d > 1e-3 ? o.r + 0.3 : 0).add(o.at); }
    if (p.length() < OAK_RADIUS + 0.3) p.set(spawn.x, 0, spawn.z);
    confine(p);
    return p;
  };
  const walkBeside = (center: THREE.Vector3, gap: number) => {
    faceTo = center; travelling = false;
    flatPos.set(pos.x, 0, pos.z);
    if (flatPos.distanceTo(center) < gap + 0.35) { walkTo = null; return; }
    walkTo = walkable(flatPos.clone().sub(center).setLength(gap).add(center));
    walkAge = 0;
  };
  /** Realm travel: glide to the meadow side of the realm and swing the lens round to frame it. */
  const travelTo = (target: SanctuaryTeleportTarget) => {
    const center = flat(target.pos[0], target.pos[2]), home = center.length() < 1.5, index = stationPos.findIndex((s) => s.distanceTo(center) < 1.5);
    walkTo = walkable(home ? spawn.clone() : center.clone().setLength(center.length() - (STATION_GAP[index] ?? 2.2)));
    faceTo = home ? flat(0, 0) : center; walkAge = 0; travelling = true;
    cam.frameYaw = home ? 0.42 : Math.atan2(-center.x, -center.z) + 0.8; cam.frameUntil = elapsed + 3.2; cam.frameRate = 2.4; cam.frameHold = false; cam.zoom = home ? 8.4 : 10.5; cam.yawVel = cam.pitchVel = 0;
  };

  /** Smoothly swings the lens back behind the Wayfarer (R); in the portrait lens it returns to the front view. */
  const resetCamera = () => {
    if (lens.on) { lens.homeUntil = elapsed + 1.4; lens.zoom = LENS_DISTANCE; lens.yawVel = lens.pitchVel = 0; return; }
    cam.frameYaw = heading + Math.PI; cam.frameUntil = elapsed + 1.5; cam.frameRate = 5; cam.frameHold = true;
    cam.zoom = 8.4; cam.yawVel = cam.pitchVel = 0; cam.draggedAt = -9;
  };
  /** Wheel, trackpad and pinch all funnel through one multiplicative, clamped zoom step, so no device can make the lens jump. */
  const zoomBy = (factor: number) => {
    if (lens.on) { lens.zoom = clamp(lens.zoom * factor, LENS_RANGE[0], LENS_RANGE[1]); return; }
    cam.zoom = clamp(cam.zoom * factor, ZOOM_RANGE[0], ZOOM_RANGE[1]);
    cam.frameUntil = Math.min(cam.frameUntil, elapsed);
  };

  /** Launches the ~2.4 s voyage: a sweeping arc out over the sea and back in to the hearth, by Sky-Skiff or Cloud-Glider. */
  const startVoyage = (cue: VoyageCue) => {
    const a0 = Math.atan2(pos.z, pos.x), da = wrapAngle(Math.atan2(spawn.z, spawn.x) - a0);
    voyage = { t: 0, vessel: cue.vessel, r0: Math.hypot(pos.x, pos.z), a0, da, swing: Math.abs(da) < 1.3 ? (da >= 0 ? -1 : 1) * (1.3 - Math.abs(da)) * 0.9 : 0, y0: floor };
    walkTo = null; faceTo = null; travelling = false; hopQueued = false; hopIn = 0; marker.visible = false;
    vel.set(0, 0); pose.vy = 0; pose.crouch = 0; cam.frameUntil = -1; cam.yawVel = cam.pitchVel = 0;
    anchor.copy(pos);
    wayfarer.cancelEmote();
  };
  const stepVoyage = (dt: number, v: Voyage) => {
    v.t += dt;
    const u = Math.min(1, v.t / VOYAGE_SECONDS), w = clamp((u - BOARD) / (ALIGHT - BOARD), 0, 1), s = smootherstep(w, 0, 1), arc = Math.sin(Math.PI * w), glider = v.vessel === "cloud_glider";
    // Polar path: the bearing sweeps round to the hearth while the radius swells out past the rim, so the flight never crosses the Great Tree.
    const r1 = Math.hypot(spawn.x, spawn.z), a = v.a0 + v.da * s + v.swing * arc, r = lerp(v.r0, r1, s) + arc * Math.max(3.5, 15.5 - (v.r0 + r1) / 2);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, base = lerp(v.y0, groundY(spawn.x, spawn.z), s), soar = arc ** 0.7 * 6.2, deck = glider ? 0 : 0.42, wasY = anchor.y;
    const step = Math.sin(Math.PI * clamp(u / BOARD, 0, 1)) + Math.sin(Math.PI * clamp((u - ALIGHT) / (1 - ALIGHT), 0, 1)); // the little hops aboard and ashore
    const mx = x - pos.x, mz = z - pos.z, turn = Math.hypot(mx, mz) > 1e-4 ? wrapAngle(Math.atan2(mx, mz) - heading) : 0;
    anchor.set(x, base + soar + deck, z);
    pos.set(x, base + soar + (glider ? 0 : deck * smoothstep(u, 0.03, BOARD) * (1 - smoothstep(u, ALIGHT, 0.99)) + step * 0.26), z);
    heading += turn * damp(9, dt);
    wayfarer.group.rotation.y = heading; floor = base;
    sail.bank += (clamp(turn * 1.6, -1, 1) - sail.bank) * damp(5, dt); sail.climb += (clamp((anchor.y - wasY) / Math.max(dt, 1e-3) / 9, -1, 1) - sail.climb) * damp(5, dt);
    const aloft = w > 0 && w < 1;
    pose.speed = 0; pose.glide += ((aloft ? (glider ? 1 : 0.5) : 0) - pose.glide) * damp(6, dt);
    pose.air = glider ? soar : step * 0.26; pose.vy = glider ? sail.climb * 3 : 0; pose.crouch = u < 0.06 ? Math.sin((Math.PI * u) / 0.06) : 0;
    if (u < 1) return;
    // Arrival: petals puff from the hearth lane, and the lens settles back over the shoulder toward the Great Tree.
    voyage = null; sail.bank = sail.climb = 0;
    pos.y = floor = groundY(pos.x, pos.z); pose.air = 0; pose.vy = 0;
    for (let i = 0; i < 6; i += 1) steps.emit(pos.x, floor, pos.z, i % 2 === 0);
    cam.frameYaw = 0.42; cam.frameUntil = elapsed + 2.4; cam.frameRate = 2.4; cam.frameHold = false; cam.draggedAt = -9;
  };

  const stepWayfarer = (dt: number, joy: { x: number; y: number }) => {
    let ix = joy.x, iy = joy.y;
    for (const code of keys) { const dir = KEY_VECTORS[code]; if (dir) { ix += dir[0]; iy += dir[1]; } }
    const mag = Math.hypot(ix, iy), sprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
    let dx = 0, dz = 0, pace = 0;
    if (mag > 0.08) {
      const yaw = lens.on ? lens.yaw : cam.yaw, s = Math.sin(yaw), c = Math.cos(yaw), n = Math.max(1, mag); // camera-relative: forward = away from the lens, A / D strafe
      dx = (c * ix - s * iy) / n; dz = (-s * ix - c * iy) / n; pace = sprint ? SPRINT : 1;
      walkTo = null; faceTo = null; travelling = false;
      if (!cam.frameHold) cam.frameUntil = -1;
      if (wayfarer.emote() === "reflect") wayfarer.cancelEmote(); // moving ends the meditation at once
    } else if (walkTo) {
      const tx = walkTo.x - pos.x, tz = walkTo.z - pos.z, d = Math.hypot(tx, tz);
      walkAge += dt;
      if (travelling && walkAge > 6) { pos.x = walkTo.x; pos.z = walkTo.z; vel.set(0, 0); } // never strand a traveller behind an obstacle
      if (d < 0.14 || walkAge > 9) { walkTo = null; travelling = false; }
      else { const ease = Math.min(1, d / (travelling ? 2.6 : 0.9) + 0.25); dx = (tx / d) * ease; dz = (tz / d) * ease; pace = travelling ? TRAVEL : sprint ? SPRINT : 1; }
    }
    for (const o of obstacles) { // steer along the tangent instead of pushing into trunks, beds and realms
      const ox = pos.x - o.at.x, oz = pos.z - o.at.z, d = Math.hypot(ox, oz) || 1e-4;
      if (d > o.r + 0.4) continue;
      const nx = ox / d, nz = oz / d, inward = -(dx * nx + dz * nz);
      if (inward <= 0) continue;
      const side = dz * nx - dx * nz >= 0 ? 1 : -1;
      dx += nx * inward - nz * side * inward * 0.9; dz += nz * inward + nx * side * inward * 0.9;
    }
    const k = damp(pace ? 6.5 : 9, dt); // eased acceleration and a slightly quicker, still soft, stop
    vel.x += (dx * WALK_SPEED * pace - vel.x) * k; vel.y += (dz * WALK_SPEED * pace - vel.y) * k;
    pos.x += vel.x * dt; pos.z += vel.y * dt;
    for (const o of obstacles) { const d = Math.hypot(pos.x - o.at.x, pos.z - o.at.z); if (d < o.r && d > 1e-4) { pos.x = o.at.x + ((pos.x - o.at.x) / d) * o.r; pos.z = o.at.z + ((pos.z - o.at.z) / d) * o.r; } }
    confine(pos);
    const moving = vel.length();
    pose.speed = Math.min(1, moving / WALK_SPEED);
    pose.glide += ((moving > WALK_SPEED * 1.15 ? 1 : 0) - pose.glide) * damp(6, dt);
    // Joyful parabolic hop after a blink of anticipation crouch; the ground height is eased so the bridge arch and terrace steps feel soft underfoot.
    if (hopQueued && pose.air <= 0 && hopIn <= 0) hopIn = HOP_WINDUP;
    hopQueued = false;
    if (hopIn > 0) { hopIn -= dt; pose.crouch = Math.sin((Math.PI / 2) * (1 - Math.max(0, hopIn) / HOP_WINDUP)); if (hopIn <= 0) pose.vy = HOP_SPEED; }
    else pose.crouch = Math.max(0, pose.crouch - dt * 14);
    if (pose.vy !== 0 || pose.air > 0) {
      pose.air += pose.vy * dt; pose.vy -= GRAVITY * dt;
      if (pose.air <= 0) { pose.air = 0; pose.vy = 0; steps.emit(pos.x, floor, pos.z, false); steps.emit(pos.x, floor, pos.z, pose.glide > 0.5); }
    }
    floor += (groundY(pos.x, pos.z) - floor) * damp(16, dt);
    pos.y = floor + pose.air;
    stride += moving * dt;
    if (stride > (pose.glide > 0.5 ? 0.45 : 0.8) && pose.air <= 0 && motion > 0.4) { stride = 0; steps.emit(pos.x - Math.sin(heading) * 0.18, floor, pos.z - Math.cos(heading) * 0.18, pose.glide > 0.5); }
    const goal = pose.speed > 0.08 ? Math.atan2(vel.x, vel.y) : faceTo && !walkTo ? Math.atan2(faceTo.x - pos.x, faceTo.z - pos.z) : heading;
    heading += wrapAngle(goal - heading) * damp(10, dt);
    wayfarer.group.rotation.y = heading;
    marker.visible = !!walkTo && !travelling;
    if (walkTo) { marker.position.set(walkTo.x, groundY(walkTo.x, walkTo.z) + 0.07, walkTo.z); marker.scale.setScalar(1 + Math.sin(elapsed * 6) * 0.14); }
  };

  const stepCamera = (dt: number, wantPortrait: boolean) => {
    // Entering the portrait lens: the Wayfarer turns to face the camera and the lens glides straight in, so nothing swings through the tree.
    if (wantPortrait && !lens.on) {
      lens.yaw = lens.home = cam.yaw; lens.pitch = LENS_HOME_PITCH; lens.dist = lens.zoom = LENS_DISTANCE; lens.yawVel = lens.pitchVel = cam.yawVel = cam.pitchVel = 0; lens.homeUntil = -1;
      if (!walkTo && pose.speed < 0.1) faceTo = flat(pos.x + Math.sin(cam.yaw) * 4, pos.z + Math.cos(cam.yaw) * 4);
    }
    lens.on = wantPortrait;
    lens.mix += ((lens.on ? 1 : 0) - lens.mix) * damp(3.4, dt);
    const orb = lens.on ? lens : cam, range = lens.on ? LENS_PITCH : PITCH_RANGE, pitchClamp = (p: number) => clamp(p, range[0], range[1]);
    if (orbitDX || orbitDY) { // dragging: turn 1:1 and remember the angular velocity for the glide after release
      const yawStep = -orbitDX * 0.0058, pitchStep = orbitDY * 0.0042, inv = 1 / Math.max(dt, 1 / 240);
      orb.yaw += yawStep; orb.pitch = pitchClamp(orb.pitch + pitchStep);
      orb.yawVel = clamp(orb.yawVel + (yawStep * inv - orb.yawVel) * 0.45, -7, 7); orb.pitchVel = clamp(orb.pitchVel + (pitchStep * inv - orb.pitchVel) * 0.45, -4, 4);
      orbitDX = orbitDY = 0;
    } else if (drag?.moved) { orb.yawVel *= 0.55; orb.pitchVel *= 0.55; } else { // released: angular inertia eases out
      orb.yaw += orb.yawVel * dt; orb.pitch = pitchClamp(orb.pitch + orb.pitchVel * dt);
      orb.yawVel *= Math.exp(-4.4 * dt); orb.pitchVel *= Math.exp(-5.5 * dt);
    }
    if (lens.on && elapsed < lens.homeUntil) { lens.yaw += wrapAngle(lens.home - lens.yaw) * damp(5, dt); lens.pitch += (LENS_HOME_PITCH - lens.pitch) * damp(5, dt); }
    lens.dist += (lens.zoom - lens.dist) * damp(7, dt);
    let sweep = 0;
    if (voyage) { // cinematic arc: the lens pulls back and sweeps round with the flight
      const swell = Math.sin(Math.PI * Math.min(1, voyage.t / VOYAGE_SECONDS));
      sweep = swell * 5.5;
      cam.yaw += (voyage.da < 0 ? -1 : 1) * 1.7 * (Math.PI / 2) * swell * (dt / VOYAGE_SECONDS); cam.pitch += (0.36 - cam.pitch) * damp(2.5, dt);
    } else if (elapsed < cam.frameUntil) { cam.yaw += wrapAngle(cam.frameYaw - cam.yaw) * damp(cam.frameRate, dt); cam.pitch += (0.4 - cam.pitch) * damp(2, dt); }
    else if (!lens.on && !drag?.moved && elapsed - cam.draggedAt > FOLLOW_COOLDOWN) {
      if (pose.speed > 0.2) { // lazy follow: swing in behind the Wayfarer unless they walk toward the lens
        const d = wrapAngle(Math.atan2(-vel.x, -vel.y) - cam.yaw);
        cam.yaw += Math.sin(d) * Math.max(0, Math.cos(d) + 0.35) * 0.8 * pose.speed * dt;
      }
      // Slide around the Great Tree and its cottage whenever they would stand between the lens and the Wayfarer.
      const cx = Math.sin(cam.yaw), cz = Math.cos(cam.yaw), fz = focus.z - 0.9, along = clamp(-(focus.x * cx + fz * cz), 0, cam.dist);
      const miss = Math.hypot(focus.x + cx * along, fz + cz * along);
      if (miss < 2.9 && along > 0.2) cam.yaw += (focus.x * cz - fz * cx >= 0 ? 1 : -1) * (2.9 - miss) * 1.2 * dt;
    }
    cam.dist += (cam.zoom + sweep - cam.dist) * damp(7, dt);
    if (voyage) focus.lerp(scratch.set(pos.x, pos.y + 1.3, pos.z), damp(10, dt));
    else focus.lerp(scratch.set(pos.x, floor + 1.3 + pose.air * 0.5, pos.z), damp(7, dt));
    const place = (reach: number) => camera.position.set(focus.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * reach, focus.y + Math.sin(cam.pitch) * reach, focus.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * reach);
    let reach = cam.dist * (portrait ? 1.16 : 1);
    const inSolid = () => { const p = camera.position; return (p.y < 6 && Math.hypot(p.x, p.z) < 2.2) || (p.y < 4.6 && Math.hypot(p.x - COTTAGE.x, p.z - COTTAGE.z) < 2.3) || stationPos.some((s, i) => p.y < (i === 4 ? 5.2 : 4) && Math.hypot(s.x - p.x, s.z - p.z) < (i === 4 ? 2.7 : 1.6)); };
    for (let n = 0; n < 7 && (place(reach), inSolid()); n += 1) reach *= 0.87; // never park the lens inside the trunk, the cottage or a realm
    cam.reach += (reach - cam.reach) * damp(reach < cam.reach ? 12 : 2.5, dt);
    place(cam.reach);
    lookAt.set(focus.x, focus.y + 0.55, focus.z);
    if (lens.mix > 0.001) {
      // Portrait: arm's length in front of the Wayfarer, slid to camera-right so they stand left of centre beside the open drawer
      // (centred and a little higher on narrow screens, where the drawer rises from below).
      const d = lens.dist * (portrait ? 1.12 : 1), side = portrait ? 0 : 0.2 * d, rx = Math.cos(lens.yaw) * side, rz = -Math.sin(lens.yaw) * side, m = smootherstep(lens.mix, 0, 1);
      face.lerp(scratch.set(pos.x, floor + pose.air + 1.12, pos.z), damp(9, dt));
      lensAt.set(face.x + Math.sin(lens.yaw) * Math.cos(lens.pitch) * d + rx, face.y + Math.sin(lens.pitch) * d + 0.04, face.z + Math.cos(lens.yaw) * Math.cos(lens.pitch) * d + rz);
      lensLook.set(face.x + rx, face.y + (portrait ? -0.28 : 0.02), face.z + rz);
      camera.position.lerp(lensAt, m); lookAt.lerp(lensLook, m);
    } else face.set(pos.x, floor + 1.12, pos.z);
    camera.position.y = Math.max(camera.position.y, groundY(camera.position.x, camera.position.z) + 0.5); // …or under a hillside
    camera.lookAt(lookAt);
  };

  const grounded = (v: THREE.Vector3) => v.setY(groundY(v.x, v.z));
  const castSpell = (spell: ActiveSpellCast) => {
    spellSeen = spell.id;
    const index = spell.targetIdeaId ? plots.indexOf(spell.targetIdeaId) : -1;
    const target = grounded(index >= 0 ? PLOT_POSITIONS[index].clone() : spell.worldPos ? flat(spell.worldPos[0], spell.worldPos[2])
      : spell.kind === "vitality" ? stationPos[0].clone() : flat(pos.x + Math.sin(heading) * 2.4, pos.z + Math.cos(heading) * 2.4));
    if (spell.kind === "plant" && spell.worldPos) { plantHint = target.clone().setY(0); plantHintAt = elapsed; }
    wayfarer.cast();
    walkTo = null; travelling = false; faceTo = target;
    const staff = wayfarer.staffTip.getWorldPosition(new THREE.Vector3());
    staff.y += 0.6; // the crook is mid-raise by the time the magic leaves its lantern
    spells.cast(spell, { target, wizard: pos.clone(), staff, hearth: grounded(stationPos[0].clone()) });
  };

  const emitProximity = (now: number, props: SanctuaryCanvasProps) => {
    let open = -1, openDist = Infinity;
    near.idea = -1; near.ideaDist = near.stationDist = Infinity;
    PLOT_POSITIONS.forEach((p, i) => {
      const d = Math.hypot(p.x - pos.x, p.z - pos.z);
      if (plots.ideaAt(i)) { if (d < near.ideaDist) { near.ideaDist = d; near.idea = i; } } else if (d < openDist) { openDist = d; open = i; }
    });
    stationPos.forEach((p, i) => { const d = Math.hypot(p.x - pos.x, p.z - pos.z); if (d < near.stationDist) { near.stationDist = d; near.station = i; } });
    const here = realmAt(pos.x, pos.z, realm ?? undefined);
    if (here !== realm) { realm = here; props.callbacks.onRealmChange?.(here); }
    const nearOpenPlot = openDist < 2.4, key = `${ideasVersion}|${near.idea}|${open}|${near.station}|${nearOpenPlot}`, dist = `${near.ideaDist.toFixed(1)}|${near.stationDist.toFixed(1)}`;
    if (key === proxKey && (dist === proxDist || now - proxAt < 166)) return; // ~6 Hz while walking, instantly on change
    proxKey = key; proxDist = dist; proxAt = now;
    props.callbacks.onProximityChange({
      nearestIdea: plots.ideaAt(near.idea), nearestIdeaDistance: near.ideaDist, nearestStation: SANCTUARY_STATIONS[near.station], nearestStationDistance: near.stationDist,
      nearOpenPlot, openPlotPos: open >= 0 ? [PLOT_POSITIONS[open].x, 0, PLOT_POSITIONS[open].z] : null,
    });
  };
  /** E / Enter: walk up to and select whichever of the nearest plant or station is closer. */
  const interact = () => {
    const { callbacks } = getProps(), idea = near.ideaDist <= NEAR_IDEA ? plots.ideaAt(near.idea) : null, stationNear = near.stationDist <= NEAR_STATION;
    const station = stationNear && (!idea || near.stationDist < near.ideaDist) ? SANCTUARY_STATIONS[near.station] : null;
    const spirit = spirits.nearest(pos.x, pos.z);
    if (callbacks.onSelectEncounter && spirit.encounter && spirit.distance <= NEAR_SPIRIT && spirit.distance < Math.min(idea ? near.ideaDist : Infinity, station ? near.stationDist : Infinity)) {
      walkBeside(flat(spirit.pos.x, spirit.pos.z), 1.5); callbacks.onSelectEncounter(spirit.encounter); // a Drift Spirit hovers closer than any plant or realm
      return;
    }
    if (station) { walkBeside(stationPos[near.station], STATION_GAP[near.station]); callbacks.onSelectStation(station); }
    else if (idea) { walkBeside(PLOT_POSITIONS[near.idea], 1.65); callbacks.onSelectIdea(idea); }
    callbacks.onInteractNearest?.({ idea: station ? null : idea, station });
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)), props = getProps();
    last = now; elapsed += dt;
    motion += ((props.quietMode ? 0.18 : 1) - motion) * damp(3, dt); // quiet mode calms the ambient world; walking and spells keep full speed
    ambient += dt * motion;
    aura += (clamp(props.lifeState?.vitalityAura ?? 0.35, 0, 1) - aura) * damp(2, dt);
    if (props.activeSpell && props.activeSpell.id !== spellSeen) castSpell(props.activeSpell);
    if (props.teleportTarget && props.teleportTarget.nonce !== travelSeen) { travelSeen = props.teleportTarget.nonce; travelTo(props.teleportTarget); }
    if (props.ideas !== ideasSeen || props.selectedIdeaId !== selectedSeen) {
      ideasSeen = props.ideas; selectedSeen = props.selectedIdeaId; ideasVersion += 1;
      plots.sync(props.ideas.slice(0, 12), props.selectedIdeaId, plantHint && elapsed - plantHintAt < 5 ? plantHint : flatPos.set(pos.x, 0, pos.z));
    }
    if (props.wallet !== walletSeen) { walletSeen = props.wallet; env.setUpgrades(props.wallet?.unlockedUpgrades ?? []); }
    if (props.wayfarer !== profileSeen) { profileSeen = props.wayfarer; const look = props.wayfarer ?? DEFAULT_WAYFARER_PROFILE; wayfarer.setProfile(look); familiar.setFamiliar(look.familiar); }
    if (props.activeIsland !== islandSeen) { islandSeen = props.activeIsland; env.setIsland(props.activeIsland?.biomePalette ?? null); }
    if (props.voyage && props.voyage.nonce !== voyageSeen) { voyageSeen = props.voyage.nonce; startVoyage(props.voyage); }
    if (props.activeEmote && props.activeEmote.nonce !== emoteSeen) { emoteSeen = props.activeEmote.nonce; if (!voyage) { wayfarer.playEmote(props.activeEmote.kind); walkTo = null; travelling = false; } }
    if (props.encounters !== encountersSeen) { encountersSeen = props.encounters; spirits.sync(props.encounters ?? [], !voyage); } // no petal burst for spirits simply left behind by a voyage
    if (voyage) stepVoyage(dt, voyage); else stepWayfarer(dt, props.joystickRef.current);
    stepCamera(dt, !!props.portraitFocus && !voyage);
    // An idle Wayfarer glances at the portrait lens, or else at the nearest Drift Spirit, plant or realm.
    const spirit = spirits.nearest(pos.x, pos.z);
    if (lens.on) pose.look = glance.copy(camera.position);
    else if (spirit.encounter && spirit.distance < 5 && spirit.distance <= Math.min(near.ideaDist, near.stationDist)) pose.look = glance.set(spirit.pos.x, spirit.pos.y + 1.15, spirit.pos.z);
    else if (near.idea >= 0 && near.ideaDist < 4.6 && near.ideaDist <= near.stationDist) pose.look = glance.set(PLOT_POSITIONS[near.idea].x, floor + 0.9, PLOT_POSITIONS[near.idea].z);
    else if (near.stationDist < 6) pose.look = glance.set(stationPos[near.station].x, floor + 1.6, stationPos[near.station].z);
    else pose.look = null;
    wayfarer.update(dt, elapsed, pose);
    familiar.update(dt, elapsed, wayfarer.group);
    sail.dt = dt; sail.time = elapsed; sail.progress = voyage ? Math.min(1, voyage.t / VOYAGE_SECONDS) : -1; sail.heading = heading;
    if (voyage) sail.vessel = voyage.vessel; else anchor.copy(pos);
    vessels.update(sail);
    spirits.update(dt, ambient, pos);
    steps.update(dt);
    plots.update(dt, ambient);
    env.update({ dt, time: ambient, motion, aura, camera, focus, px, weather: props.weather ?? WEATHER_CATALOG.sunlit_breeze });
    stations.update({ time: ambient, aura, choicePending: !!props.lifeState && !props.lifeState.dailyChoice.chosenOptionId, gatePending: props.pendingGateCount > 0, gateCount: props.pendingGateCount, mastery: props.masteryCount ?? 5, atmos: env.atmos });
    spells.update(dt);
    if (!voyage) emitProximity(now, props); // no realm or proximity chatter while flying over the island
    renderer.render(scene, camera);
  };

  const tap = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect(), { callbacks } = getProps();
    if (voyage) return; // mid-flight: the island below is out of reach
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects([...pickables, ...spirits.pickables], false)[0];
    if (hit) {
      const { kind, index } = hit.object.userData as { kind: "plot" | "station" | "encounter"; index: number };
      if (wayfarer.emote() === "reflect") wayfarer.cancelEmote();
      if (kind === "encounter") { // walk beside the Drift Spirit and let the workspace open the real-life ritual that calms it
        const encounter = spirits.encounterOf(hit.object);
        if (encounter) { walkBeside(flat(encounter.worldPos[0], encounter.worldPos[2]), 1.5); callbacks.onSelectEncounter?.(encounter); }
      } else if (kind === "plot") { walkBeside(PLOT_POSITIONS[index], 1.65); callbacks.onSelectIdea(plots.ideaAt(index)); }
      else { walkBeside(stationPos[index], STATION_GAP[index]); callbacks.onSelectStation(SANCTUARY_STATIONS[index]); }
      return;
    }
    ground.constant = 0;
    for (let n = 0; n < 3; n += 1) { if (!raycaster.ray.intersectPlane(ground, scratch)) return; ground.constant = -groundY(scratch.x, scratch.z); } // settle the click onto the rolling ground
    if (scratch.length() < ISLAND_RADIUS + 0.5 || Math.abs(scratch.x) < PIER.half + 0.6) { walkTo = walkable(scratch.clone()); walkAge = 0; faceTo = null; travelling = false; if (wayfarer.emote() === "reflect") wayfarer.cancelEmote(); }
  };
  const pinchSpan = () => { const [a, b] = [...pointers.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 2) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    cam.yawVel = cam.pitchVel = lens.yawVel = lens.pitchVel = 0; lens.homeUntil = -1;
    if (pointers.size === 1) drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, slop: e.pointerType === "mouse" ? CLICK_SLOP_PX : TOUCH_SLOP_PX, button: e.button };
    else { if (drag) drag.moved = true; pinch = pinchSpan(); }
  };
  const onPointerMove = (e: PointerEvent) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const mx = e.clientX - p.x, my = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (pointers.size >= 2) { // two-finger pinch zooms
      const span = pinchSpan();
      if (pinch > 0 && span > 0) zoomBy(clamp(pinch / span, 0.8, 1.25));
      pinch = span; cam.draggedAt = elapsed;
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) >= drag.slop) drag.moved = true;
    if (drag.moved) { orbitDX += mx; orbitDY += my; cam.draggedAt = elapsed; cam.frameUntil = -1; cam.frameHold = false; } // left- or right-drag orbits; short clicks still walk
  };
  const onPointerUp = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    if (pointers.size < 2) pinch = 0;
    if (!drag || e.pointerId !== drag.id) return;
    const wasTap = !drag.moved && e.type === "pointerup" && drag.button === 0;
    drag = null;
    if (wasTap) tap(e.clientX, e.clientY);
  };
  /**
   * Smooth zoom that never scrolls the page. Three kinds of wheel arrive here and each is normalized to the same gentle step:
   * a trackpad two-finger scroll (pixel mode, a stream of small deltas), a trackpad pinch (ctrl + tiny deltas, so it gets more gain),
   * and a notched mouse wheel (≈100 px or 3 lines per notch — capped, so one notch can never jump the lens).
   */
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const pixels = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 120 : 1);
    zoomBy(Math.exp(e.ctrlKey ? clamp(pixels, -30, 30) * 0.012 : clamp(pixels, -120, 120) * 0.0015));
  };
  /** Safari reports a trackpad pinch as gesture events instead of ctrl + wheel (touch pinches are already handled by the pointers). */
  const onGesture = (e: Event) => {
    e.preventDefault();
    const scale = (e as Event & { scale?: number }).scale;
    if (e.type === "gesturestart" || !scale || pointers.size > 0) { gestureScale = scale || 1; return; }
    zoomBy(clamp(gestureScale / scale, 0.8, 1.25)); gestureScale = scale;
  };
  const onContextMenu = (e: Event) => e.preventDefault(); // right-drag orbits instead of opening a menu
  const onAnyPointerDown = () => { keyboardNav = false; };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === "Tab") { keyboardNav = true; return; } // from here on, focused controls own their keys again
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const el = e.target instanceof Element ? e.target : null;
    if (el?.closest(TYPING_SELECTOR)) return;
    // A HUD button that was merely clicked must never trap the keyboard; one the user tabbed onto keeps Space, Enter and its widget arrows.
    const press = el?.closest<HTMLElement>(PRESS_SELECTOR) ?? null, owned = keyboardNav && !!press;
    if (e.code in KEY_VECTORS) { // arrows steer the Wayfarer instead of scrolling the page
      if (owned && e.code.startsWith("Arrow") && press?.closest(ARROW_WIDGET_SELECTOR)) return;
      keys.add(e.code); e.preventDefault();
      return;
    }
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") { keys.add(e.code); return; }
    if (e.repeat) return;
    const digit = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
    if (digit) { getProps().callbacks.onHotkeySpell?.(HOTKEY_SPELLS[Number(digit[1]) - 1]); return; }
    if (e.code === "KeyR") { resetCamera(); return; }
    if (voyage) return; // hop, emotes and interactions wait until the voyage lands
    if (e.code === "KeyE") { interact(); return; }
    if (e.code === "KeyV") { wayfarer.playEmote("wave"); return; }
    if (e.code === "Space") {
      if (owned || press?.closest("form")) return;
      press?.blur(); // release the clicked button so its key-up cannot re-press it, then hop
      hopQueued = true; e.preventDefault();
      return;
    }
    if ((e.code === "Enter" || e.code === "NumpadEnter") && !press) interact();
  };
  const onKeyUp = (e: KeyboardEvent) => { keys.delete(e.code); };
  const onBlur = () => { keys.clear(); };
  const onVisibility = () => { // no frames, no battery, while the tab is hidden
    cancelAnimationFrame(raf);
    keys.clear();
    if (!document.hidden && !lost) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };
  const onContextLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    cancelAnimationFrame(raf);
    getProps().callbacks.onWebGLUnavailable?.();
  };
  const resize = () => {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    portrait = w < h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = portrait ? 60 : 50;
    camera.updateProjectionMatrix();
    px = (h * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("gesturestart", onGesture);
  canvas.addEventListener("gesturechange", onGesture);
  canvas.addEventListener("contextmenu", onContextMenu);
  window.addEventListener("pointerdown", onAnyPointerDown, true);
  canvas.addEventListener("webglcontextlost", onContextLost);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  document.addEventListener("visibilitychange", onVisibility);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  if (!document.hidden) raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    observer.disconnect();
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointercancel", onPointerUp);
    canvas.removeEventListener("wheel", onWheel);
    canvas.removeEventListener("gesturestart", onGesture);
    canvas.removeEventListener("gesturechange", onGesture);
    canvas.removeEventListener("contextmenu", onContextMenu);
    window.removeEventListener("pointerdown", onAnyPointerDown, true);
    canvas.removeEventListener("webglcontextlost", onContextLost);
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", onBlur);
    document.removeEventListener("visibilitychange", onVisibility);
    disposeTree(scene);
    disposeSharedTextures();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };
}

export function SanctuaryCanvas(props: SanctuaryCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef(props);
  useEffect(() => { propsRef.current = props; });
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    return startSanctuary(host, () => propsRef.current);
  }, []);
  return (
    <div
      ref={hostRef}
      className="sanctuary-canvas"
      role="application"
      aria-label="Tidegrove Sanctuary. Walk with WASD, the arrow keys or the joystick; hold Shift to breeze-sprint and press Space to hop. Press E or Enter to visit the nearest plant, realm or Drift Spirit, 1 to 4 to cast, V to wave and R to reset the camera behind you. Drag to look around, scroll or pinch to zoom, click the ground to walk there."
      style={{ width: "100%", height: "100%", overflow: "hidden", touchAction: "none" }}
    />
  );
}
