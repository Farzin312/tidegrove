"use client";

/**
 * Tidegrove Sanctuary — WebGL host: renderer lifecycle, the Wayfarer's movement (camera-relative WASD / arrows / joystick,
 * breeze-sprint, hop, click-to-walk, realm travel), a silky inertial orbit camera with normalized wheel / trackpad / pinch zoom,
 * the Character Studio portrait lens, Sky-Skiff and Cloud-Glider voyages, picking (plants, stations, Drift Spirits), proximity and spells.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { focusForGrowth } from "@/contracts/remembering-tree";
import { islandInteraction, plantPrompt, realmAt, type IslandPlace } from "@/contracts/island-interaction";
import { createIslandPath } from "@/contracts/island-path";
import { cameraClearance, KEY_VECTORS, slidePast, walkInput, views } from "./island-camera";
import type { IslandMotion } from "./wayfarer-posture";
import { STATION_GAP, TYPING_SELECTOR, PRESS_SELECTOR, ARROW_WIDGET_SELECTOR } from "./island-input";
import { graphics } from "./graphics";
import { islandFrame, islandResolution } from "./island-frame";
import { FACE_HEIGHT, OUTFIT_HEIGHT, portraitCamera, studioLens } from "./wayfarer-studio";
import { createStarling } from "./sanctuary-starling";
import { createIslandGrowth } from "./island-growth";
import type { TravelVessel } from "@/contracts/archipelago";
import { DEFAULT_WAYFARER_PROFILE } from "@/contracts/avatar";
import { WEATHER_CATALOG } from "@/contracts/weather";
import { PLOT_POSITIONS, SANCTUARY_STATIONS, STATION_SOLIDS, createEncounterField, createFamiliar, createFootsteps, createPlotField, createSpellSystem, createStations, createWayfarer, type WayfarerPose } from "./sanctuary-entities";
import { BRIDGE, COTTAGE, ISLAND_RADIUS, OAK_RADIUS, PIER, WALK_RADIUS, createSanctuaryEnvironment, createSkyVessels, disposeSharedTextures, disposeTree, glowMat, groundY, mesh, type VoyageFrame } from "./sanctuary-scene";
import { HOTKEY_SPELLS, type ActiveSpellCast, type SanctuaryCanvasProps, type SanctuaryTeleportTarget, type VoyageCue } from "./world-types";

// A 1.76-unit portrait rig stands 1.14 units on the island. Scale the lens and gait with it.
const ISLAND_SCALE = 0.65;
const WALK_SPEED = 2.65, SPRINT = 1.75, TRAVEL = 2.25, HOP_SPEED = 4.3, GRAVITY = 15.5, HOP_WINDUP = 0.07;
const CLICK_SLOP_PX = 6, TOUCH_SLOP_PX = 10;
const PITCH_RANGE: [number, number] = [0.12, 1.2], ZOOM_RANGE: [number, number] = [2.45, 18];
/** After a manual orbit the lens stays exactly where it was put for this long before lazy auto-follow may resume. */
const FOLLOW_COOLDOWN = 4.5;
/** Character Studio portrait lens: distance in front of the Wayfarer, its zoom range, and its orbit pitch limits. */
const LENS_RANGE: [number, number] = [0.55, 4], LENS_PITCH: [number, number] = [-0.22, 0.95], LENS_HOME_PITCH = 0.04;
/** Voyage: total seconds, the share spent boarding, and when the Wayfarer steps off at the new island's hearth. */
const VOYAGE_SECONDS = 2.4, BOARD = 0.14, ALIGHT = 0.9;
const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const { clamp, lerp, smoothstep, smootherstep } = THREE.MathUtils;
interface Voyage { t: number; vessel: TravelVessel; r0: number; a0: number; da: number; swing: number; y0: number }

function startSanctuary(host: HTMLDivElement, getProps: () => SanctuaryCanvasProps): () => void {
  const lowPower = graphics() === "light";
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !lowPower, powerPreference: lowPower ? "default" : "high-performance", failIfMajorPerformanceCaveat: true });
  } catch {
    getProps().callbacks.onWebGLUnavailable?.();
    return () => undefined;
  }
  const resolution = islandResolution(lowPower);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = !lowPower;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", display: "block", touchAction: "none" });
  if (getComputedStyle(host).position === "static") host.style.position = "relative";
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 700);
  const env = createSanctuaryEnvironment(scene, { plots: PLOT_POSITIONS, stations: SANCTUARY_STATIONS.map((s) => s.worldPos), lowPower });
  const plots = createPlotField(scene), gardenGrowth = createIslandGrowth(scene), stations = createStations(scene), spells = createSpellSystem(scene), familiar = createFamiliar(scene), steps = createFootsteps(scene);
  const spirits = createEncounterField(scene), vessels = createSkyVessels(scene);
  const starling = createStarling(scene);
  const wayfarer = createWayfarer(getProps().wayfarer ?? DEFAULT_WAYFARER_PROFILE), spawn = new THREE.Vector3(-0.35, 0, 5.65);
  wayfarer.group.scale.setScalar(ISLAND_SCALE);
  wayfarer.group.position.set(spawn.x, groundY(spawn.x, spawn.z), spawn.z);
  scene.add(wayfarer.group);
  const studio = studioLens(scene, wayfarer), framing = portraitCamera(camera, wayfarer);
  const staffLight = wayfarer.staffTip.children.find(child => child instanceof THREE.PointLight);
  familiar.setFamiliar((getProps().wayfarer ?? DEFAULT_WAYFARER_PROFILE).familiar);
  const marker = mesh(scene, new THREE.RingGeometry(0.26, 0.36, 32).rotateX(-Math.PI / 2), glowMat("#FFD95E", 0.9), [0, 0.06, 0], false);
  marker.visible = false;

  const flat = (x: number, z: number) => new THREE.Vector3(x, 0, z);
  const stationPos = SANCTUARY_STATIONS.map((s) => flat(s.worldPos[0], s.worldPos[2]));
  const pickables = [...plots.pickables, ...stations.pickables];
  const tree = scene.getObjectByName("remembering-tree");
  const growth = scene.getObjectByName("remembering-growth");
  const cottage = scene.getObjectByName("root-cottage");
  const door = cottage?.getObjectByName("root-cottage-door");
  const vistaAt = new THREE.Vector3(), vistaLook = new THREE.Vector3(0, 7.55, 0);
  let vistaMix = 0;
  const leaveVista = () => { if (getProps().vista) getProps().leaveVista?.(); };
  const systemMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const calm = () => getProps().quietMode || systemMotion.matches;
  const idleStick = { x: 0, y: 0 };
  const obstacles = [
    { at: flat(0, 0), r: OAK_RADIUS }, { at: flat(COTTAGE.x, COTTAGE.z), r: COTTAGE.r }, ...PLOT_POSITIONS.map((at) => ({ at, r: 0.87 })), ...STATION_SOLIDS.map((s) => ({ at: flat(s.x, s.z), r: s.r })),
    ...[-1, 1].flatMap((sx) => [-0.9, -0.45, 0, 0.45, 0.9].map((dz) => ({ at: flat(sx * (BRIDGE.width + 0.16), BRIDGE.z + dz), r: 0.24 }))), // footbridge parapets
  ];
  const pos = wayfarer.group.position, vel = new THREE.Vector2(), focus = new THREE.Vector3(spawn.x, pos.y + 0.92, spawn.z), scratch = new THREE.Vector3(), flatPos = new THREE.Vector3();
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), keys = new Set<string>();
  const pointers = new Map<number, { x: number; y: number }>(), near = { idea: -1, ideaDist: Infinity, station: 0, stationDist: Infinity };
  const glance = new THREE.Vector3(), pose: Required<WayfarerPose> & IslandMotion = { speed: 0, air: 0, vy: 0, glide: 0, crouch: 0, look: null };
  let mode = getProps().viewRequest?.mode ?? "follow";
  const initial = views[mode], blocks = [
    { x: 0, z: 0, radius: 1.53, top: 6.2 }, { ...COTTAGE, radius: 1.47, top: 4.1 },
    ...STATION_SOLIDS.map(({ x, z, r }) => ({ x, z, radius: r * 0.86, top: r < 0.6 ? 1.7 : 3.6 })),
  ];
  const cam = { yaw: 0.26, pitch: initial.pitch, dist: initial.distance, zoom: initial.distance, reach: initial.distance,
    elevation: initial.pitch, yawVel: 0, pitchVel: 0, draggedAt: -9, frameYaw: 0, frameUntil: -1, frameRate: 2.4 };
  // Portrait lens (Character Studio): orbits the Wayfarer's face at arm's length; `mix` blends the world lens into it and back.
  const lens = { on: false, mix: 0, yaw: 0.42, pitch: LENS_HOME_PITCH, yawVel: 0, pitchVel: 0, dist: FACE_HEIGHT, zoom: FACE_HEIGHT, outfit: false, home: 0.42, homeUntil: -1 };
  const lookAt = new THREE.Vector3();
  // Voyage: the vessel's anchor (where it carries the Wayfarer's boots) and the frame handed to the Sky-Skiff / Cloud-Glider rig.
  const anchor = pos.clone(), sail: VoyageFrame = { dt: 0, time: 0, progress: -1, vessel: "sky_skiff", anchor, heading: Math.PI, bank: 0, climb: 0 };
  let voyage: Voyage | null = null, voyageSeen = getProps().voyage?.nonce, emoteSeen = getProps().activeEmote?.nonce;
  let profileSeen = getProps().wayfarer, islandSeen: SanctuaryCanvasProps["activeIsland"] | undefined, encountersSeen: SanctuaryCanvasProps["encounters"] | null = null;
  let heading = Math.PI + cam.yaw, floor = pos.y, stride = 0, hopQueued = false, hopIn = 0, travelling = false, walkTo: THREE.Vector3 | null = null, faceTo: THREE.Vector3 | null = null, keyboardNav = false, gestureScale = 1;
  let drag: { id: number; x0: number; y0: number; moved: boolean; slop: number; button: number } | null = null, orbitDX = 0, orbitDY = 0, pinch = 0;
  let ambient = 0, motion = 1, aura = 0.35, elapsed = 0, last = performance.now(), raf = 0, px = 800, portrait = false, lost = false;
  let ideasSeen: SanctuaryCanvasProps["ideas"] | null = null, selectedSeen: string | null | undefined, walletSeen: SanctuaryCanvasProps["wallet"] | undefined;
  let spellSeen = getProps().activeSpell?.id ?? -1, plantHint: THREE.Vector3 | null = null, plantHintAt = -9, ideasVersion = 0;
  let viewNonce = getProps().viewRequest?.nonce, proxKey = "", proxDist = "", proxAt = 0, realm: IslandPlace | null = null, travelSeen: number | undefined;

  const onPier = (x: number, z: number) => Math.abs(x) < PIER.half - 0.12 && z > WALK_RADIUS - 0.6 && z < PIER.z1 - 0.25;
  /** Keeps a point on the meadow disc or the pier deck (sliding along whichever edge it left). */
  const confine = (p: { x: number; z: number }) => {
    const r = Math.hypot(p.x, p.z);
    if (r <= WALK_RADIUS || onPier(p.x, p.z)) return;
    if (p.z > WALK_RADIUS - 0.6 && Math.abs(p.x) < PIER.half + 0.55) { p.x = clamp(p.x, 0.13 - PIER.half, PIER.half - 0.13); p.z = Math.min(p.z, PIER.z1 - 0.26); }
    else { p.x *= WALK_RADIUS / r; p.z *= WALK_RADIUS / r; }
  };
  const petBounds = { obstacles, confine };
  const plan = createIslandPath(obstacles, { radius: WALK_RADIUS, pierHalf: PIER.half, pierEnd: PIER.z1 });
  let route: THREE.Vector3[] = [];
  let destination = -1;
  const walkable = (p: THREE.Vector3, station = -1) => {
    destination = station;
    route = plan(pos, p).map(point => flat(point.x, point.z));
    return route.shift() ?? null;
  };
  const walkBeside = (center: THREE.Vector3, gap: number) => {
    faceTo = center; travelling = false; destination = -1;
    flatPos.set(pos.x, 0, pos.z);
    if (flatPos.distanceTo(center) < gap + 0.35) { walkTo = null; return; }
    walkTo = walkable(flatPos.clone().sub(center).setLength(gap).add(center));
  };
  /** Realm travel: glide to the meadow side of the realm and swing the lens round to frame it. */
  const travelTo = (target: SanctuaryTeleportTarget) => {
    if (target.id === "starfall-pier") {
      walkTo = walkable(flat(target.pos[0], target.pos[2]), stationPos.findIndex(p => p.z > 11));
      faceTo = flat(-2, 22); travelling = true;
      cam.frameYaw = Math.PI - 0.42; cam.frameUntil = elapsed + 6.5; cam.frameRate = 2.2;
      cam.yawVel = cam.pitchVel = 0;
      return;
    }
    const center = flat(target.pos[0], target.pos[2]), home = center.length() < 1.5, index = stationPos.findIndex((s) => s.distanceTo(center) < 1.5);
    walkTo = walkable(home ? flat(COTTAGE.x - 0.24, COTTAGE.z + 2.25) : center.clone().setLength(center.length() - (STATION_GAP[index] ?? 2.2)), index);
    faceTo = home ? flat(0, 0) : center; travelling = true;
    cam.frameYaw = home ? 0.57 : Math.atan2(-center.x, -center.z) + 0.24; cam.frameUntil = elapsed + 3.2; cam.frameRate = 2.4; cam.yawVel = cam.pitchVel = 0;
  };

  /** Smoothly swings the lens back behind the Wayfarer (R); in the portrait lens it returns to the front view. */
  const resetCamera = () => {
    leaveVista();
    if (lens.on) { lens.homeUntil = elapsed + 1.4; lens.zoom = lens.outfit ? OUTFIT_HEIGHT : FACE_HEIGHT; lens.yawVel = lens.pitchVel = 0; return; }
    cam.frameYaw = heading + Math.PI; cam.frameUntil = elapsed + 1.5; cam.frameRate = 7;
    cam.zoom = views[mode].distance; cam.yawVel = cam.pitchVel = 0; cam.draggedAt = -9;
  };
  /** Wheel, trackpad and pinch all funnel through one multiplicative, clamped zoom step, so no device can make the lens jump. */
  const zoomBy = (factor: number) => {
    leaveVista();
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
    if (calm()) v.t = VOYAGE_SECONDS;
    else v.t += dt;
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
    if (calm()) {
      focus.set(pos.x, pos.y + 0.92, pos.z);
      cam.yaw = 0.26; cam.elevation = cam.pitch = views[mode].pitch; cam.zoom = cam.dist = cam.reach = views[mode].distance;
      heading = wayfarer.group.rotation.y = Math.PI;
      return;
    }
    for (let i = 0; i < 6; i += 1) steps.emit(pos.x, floor, pos.z, i % 2 === 0);
    cam.frameYaw = 0.57; cam.frameUntil = elapsed + 2.4; cam.frameRate = 2.4; cam.draggedAt = -9;
  };

  const stepWayfarer = (dt: number, joy: { x: number; y: number }) => {
    const input = walkInput(mode, keys, joy);
    const mag = Math.hypot(input.x, input.y), sprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
    let dx = 0, dz = 0, pace = 0;
    if (mag || input.turn) {
      leaveVista();
      if (input.turn) { cam.yaw -= input.turn * dt * 2.18; cam.yawVel = 0; }
      const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
      dx = c * input.x - s * input.y; dz = -s * input.x - c * input.y;
      pace = mag ? input.reverse ? 0.66 : sprint ? SPRINT : 1 : 0;
      walkTo = null; faceTo = null; travelling = false; destination = -1;
      cam.frameUntil = -1;
      if (wayfarer.emote() === "reflect") wayfarer.cancelEmote(); // moving ends the meditation at once
    } else if (walkTo) {
      const tx = walkTo.x - pos.x, tz = walkTo.z - pos.z, d = Math.hypot(tx, tz);
      if (d < 0.14) {
        walkTo = route.shift() ?? null;
        if (!walkTo) { travelling = false; vel.set(0, 0); }
      } else {
        const ease = route.length ? Math.min(1, d / 0.8 + 0.32) : Math.min(1, d / (travelling ? 1.5 : 0.9) + 0.18);
        const speed = travelling ? TRAVEL : sprint ? SPRINT : 1;
        dx = tx / d; dz = tz / d;
        pace = Math.min(speed * ease, d / Math.max(0.01, WALK_SPEED * dt));
      }
    }
    if (mag) ({ dx, dz } = slidePast(pos, obstacles, dx, dz));
    if (mag || walkTo || pose.speed < 0.08) pose.reverse = input.reverse;
    const k = damp(walkTo ? 14 : pace ? 12 : 19, dt);
    const startX = pos.x, startZ = pos.z;
    vel.x += (dx * WALK_SPEED * pace - vel.x) * k; vel.y += (dz * WALK_SPEED * pace - vel.y) * k;
    pos.x += vel.x * dt; pos.z += vel.y * dt;
    for (const o of obstacles) { const d = Math.hypot(pos.x - o.at.x, pos.z - o.at.z); if (d < o.r && d > 1e-4) { pos.x = o.at.x + ((pos.x - o.at.x) / d) * o.r; pos.z = o.at.z + ((pos.z - o.at.z) / d) * o.r; } }
    confine(pos);
    const moving = Math.hypot(pos.x - startX, pos.z - startZ) / Math.max(dt, 0.001);
    pose.strideSpeed = moving;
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
    if (stride > (pose.glide > 0.5 ? 0.36 : 0.53) && pose.air <= 0 && motion > 0.4) { stride = 0; steps.emit(pos.x - Math.sin(heading) * 0.18, floor, pos.z - Math.cos(heading) * 0.18, pose.glide > 0.5); }
    const goal = pose.reverse || (input.turn && !mag) ? cam.yaw + Math.PI : pose.speed > 0.08 ? Math.atan2(vel.x, vel.y) : faceTo && !walkTo ? Math.atan2(faceTo.x - pos.x, faceTo.z - pos.z) : heading;
    heading += wrapAngle(goal - heading) * damp(15, dt);
    wayfarer.group.rotation.y = heading;
    marker.visible = !!walkTo && !travelling;
    if (walkTo) { const goal = route.at(-1) ?? walkTo; marker.position.set(goal.x, groundY(goal.x, goal.z) + 0.07, goal.z); marker.scale.setScalar(1 + Math.sin(elapsed * 6) * 0.14); }
  };

  const stepCamera = (dt: number, wantPortrait: boolean, gestureSpan: number) => {
    // Entering the portrait lens: the Wayfarer turns to face the camera and the lens glides straight in, so nothing swings through the tree.
    const outfit = getProps().portraitFocus === "outfit";
    if (wantPortrait && lens.outfit !== outfit) {
      lens.outfit = outfit;
      if (lens.on) resetCamera();
    }
    if (wantPortrait && !lens.on) {
      lens.yaw = lens.home = cam.yaw; lens.pitch = LENS_HOME_PITCH; lens.dist = lens.zoom = lens.outfit ? OUTFIT_HEIGHT : FACE_HEIGHT; lens.yawVel = lens.pitchVel = cam.yawVel = cam.pitchVel = 0; lens.homeUntil = -1;
      walkTo = null; travelling = false;
      faceTo = flat(pos.x + Math.sin(cam.yaw - 0.28) * 4, pos.z + Math.cos(cam.yaw - 0.28) * 4);
    }
    lens.on = wantPortrait;
    lens.mix += (Number(lens.on) - lens.mix) * (calm() ? 1 : damp(3.4, dt));
    const orb = lens.on ? lens : cam, range = lens.on ? LENS_PITCH : PITCH_RANGE, pitchClamp = (p: number) => clamp(p, range[0], range[1]);
    if (orbitDX || orbitDY) { // dragging: turn 1:1 and remember the angular velocity for the glide after release
      const yawStep = -orbitDX * 0.0058, pitchStep = orbitDY * 0.0042, inv = 1 / Math.max(gestureSpan, 1 / 240);
      orb.yaw += yawStep; orb.pitch = pitchClamp(orb.pitch + pitchStep);
      orb.yawVel = clamp(orb.yawVel + (yawStep * inv - orb.yawVel) * 0.45, -7, 7); orb.pitchVel = clamp(orb.pitchVel + (pitchStep * inv - orb.pitchVel) * 0.45, -4, 4);
      orbitDX = orbitDY = 0;
    } else if (drag?.moved) { orb.yawVel *= 0.55; orb.pitchVel *= 0.55; } else { // released: angular inertia eases out
      orb.yaw += orb.yawVel * dt; orb.pitch = pitchClamp(orb.pitch + orb.pitchVel * dt);
      orb.yawVel *= Math.exp(-12 * dt); orb.pitchVel *= Math.exp(-14 * dt);
    }
    if (calm()) orb.yawVel = orb.pitchVel = 0;
    if (lens.on && elapsed < lens.homeUntil) { lens.yaw += wrapAngle(lens.home - lens.yaw) * damp(5, dt); lens.pitch += (LENS_HOME_PITCH - lens.pitch) * damp(5, dt); }
    lens.dist += (lens.zoom - lens.dist) * (calm() ? 1 : damp(7, dt));
    let sweep = 0;
    if (voyage) { // cinematic arc: the lens pulls back and sweeps round with the flight
      const swell = Math.sin(Math.PI * Math.min(1, voyage.t / VOYAGE_SECONDS));
      sweep = swell * 5.5;
      cam.yaw += (voyage.da < 0 ? -1 : 1) * 1.7 * (Math.PI / 2) * swell * (dt / VOYAGE_SECONDS); cam.pitch += (0.36 - cam.pitch) * damp(2.5, dt);
    } else if (elapsed < cam.frameUntil) {
      cam.yaw += wrapAngle(cam.frameYaw - cam.yaw) * (calm() ? 1 : damp(cam.frameRate, dt));
      cam.pitch += (views[mode].pitch - cam.pitch) * (calm() ? 1 : damp(6, dt));
    } else if (mode === "follow" && walkTo && !travelling && !calm() && !drag?.moved && elapsed - cam.draggedAt > FOLLOW_COOLDOWN) {
      const target = wrapAngle(heading + Math.PI - cam.yaw);
      cam.yaw += clamp(target * damp(3, dt), -1.65 * dt, 1.65 * dt);
    }
    cam.dist += (cam.zoom + sweep - cam.dist) * (calm() ? 1 : damp(9, dt));
    if (voyage) focus.lerp(scratch.set(pos.x, pos.y + 1.3, pos.z), damp(10, dt));
    else focus.lerp(scratch.set(pos.x, floor + 0.82 + pose.air * 0.52, pos.z), calm() ? 1 : damp(15, dt));
    const aim = cameraClearance(voyage ? [] : blocks, focus, cam.yaw, cam.pitch, cam.dist);
    cam.reach += (aim.reach - cam.reach) * (calm() ? 1 : damp(aim.reach < cam.reach ? 22 : 5, dt));
    cam.elevation += (aim.pitch - cam.elevation) * (calm() ? 1 : damp(aim.pitch > cam.elevation ? 18 : 6, dt));
    const span = Math.cos(cam.elevation) * cam.reach;
    camera.position.set(focus.x + Math.sin(cam.yaw) * span, focus.y + Math.sin(cam.elevation) * cam.reach, focus.z + Math.cos(cam.yaw) * span);
    lookAt.copy(focus);
    const vista = !!getProps().vista && !voyage && !wantPortrait;
    vistaMix = calm() ? Number(vista) : clamp(vistaMix + (vista ? dt / 1.85 : -dt / 1.05), 0, 1);
    if (vistaMix) {
      const mix = smootherstep(vistaMix, 0, 1);
      const distance = Math.max(portrait ? 11.5 : 13, 10.4 / camera.aspect) / Math.tan(camera.fov * Math.PI / 360);
      vistaAt.set(0, 4.55, Math.max(distance, 28));
      camera.position.lerp(vistaAt, mix);
      camera.position.y += 1.8 * Math.sin(mix * Math.PI);
      lookAt.lerp(vistaLook, mix);
    }
    camera.position.y = Math.max(camera.position.y, groundY(camera.position.x, camera.position.z) + 0.5 * ISLAND_SCALE);
    framing.update(lens, lookAt, calm() ? 1 : damp(9, dt));
    camera.lookAt(lookAt);
  };

  const grounded = (v: THREE.Vector3) => v.setY(groundY(v.x, v.z));
  const castSpell = (spell: ActiveSpellCast) => {
    spellSeen = spell.id;
    const index = spell.targetIdeaId ? plots.indexOf(spell.targetIdeaId) : -1;
    const target = grounded(index >= 0 ? PLOT_POSITIONS[index].clone() : spell.worldPos ? flat(spell.worldPos[0], spell.worldPos[2])
      : spell.kind === "vitality" ? stationPos[0].clone() : flat(pos.x + Math.sin(heading) * 2.4, pos.z + Math.cos(heading) * 2.4));
    if (spell.kind === "plant" && spell.worldPos) { plantHint = target.clone().setY(0); plantHintAt = elapsed; }
    const spellPlot = index >= 0 ? index : spell.kind === "plant" && spell.worldPos
      ? PLOT_POSITIONS.reduce((best, p, i) => Math.hypot(p.x - spell.worldPos![0], p.z - spell.worldPos![2]) < Math.hypot(PLOT_POSITIONS[best].x - spell.worldPos![0], PLOT_POSITIONS[best].z - spell.worldPos![2]) ? i : best, 0)
      : -1;
    if (spellPlot >= 0) gardenGrowth.triggerSpell(spell, spellPlot);
    wayfarer.cast();
    walkTo = null; travelling = false; faceTo = target;
    const staff = wayfarer.staffTip.getWorldPosition(new THREE.Vector3());
    staff.y += 0.6 * ISLAND_SCALE; // the crook is mid-raise by the time the magic leaves its lantern
    spells.cast(spell, { target, wizard: pos.clone(), staff, hearth: grounded(stationPos[0].clone()) });
  };

  let interact = () => {};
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
    const spirit = spirits.nearest(pos.x, pos.z);
    const target = islandInteraction(
      props.onEnterCottage ? Math.hypot(pos.x - COTTAGE.x, pos.z - COTTAGE.z - 1.48) : Infinity,
      props.onVisitTree ? Math.hypot(pos.x, pos.z) - OAK_RADIUS : Infinity, near.ideaDist, near.stationDist,
      props.callbacks.onSelectEncounter && spirit.encounter ? spirit.distance : Infinity,
      destination >= 0 && destination === near.station && !travelling);
    const nearOpenPlot = openDist < 2.4, key = [ideasVersion, near.idea, open, near.station, nearOpenPlot, target, spirit.encounter?.id].join("|"), dist = `${near.ideaDist.toFixed(1)}|${near.stationDist.toFixed(1)}`;
    if (key === proxKey && (dist === proxDist || now - proxAt < 166)) return; // ~6 Hz while walking, instantly on change
    proxKey = key; proxDist = dist; proxAt = now;
    const idea = plots.ideaAt(near.idea), station = SANCTUARY_STATIONS[near.station], index = near.station, encounter = spirit.encounter;
    const prompt = target === "cottage" ? "Enter Root Cottage" : target === "tree" ? "Visit the Remembering Tree"
      : target === "spirit" ? "Meet " + encounter!.name : target === "idea" ? plantPrompt(idea!)
      : target === "station" ? "Visit " + station.stationTitle : "";
    // The keyboard and the touch control invoke the exact target the HUD is advertising.
    interact = () => {
      const { callbacks, onVisitTree, onEnterCottage } = getProps();
      if (voyage) return;
      if (target === "cottage") return onEnterCottage?.();
      if (target === "tree") return onVisitTree?.();
      if (target === "spirit" && encounter) {
        walkBeside(flat(encounter.worldPos[0], encounter.worldPos[2]), 1.5);
        callbacks.onSelectEncounter?.(encounter);
      } else if (target === "station") {
        walkBeside(stationPos[index], STATION_GAP[index]);
        callbacks.onSelectStation(station); callbacks.onInteractNearest?.({ idea: null, station });
      } else if (target === "idea" && idea) {
        walkBeside(PLOT_POSITIONS[near.idea], 1.65);
        callbacks.onSelectIdea(idea); callbacks.onInteractNearest?.({ idea, station: null });
      }
    };
    props.callbacks.onProximityChange({
      prompt, interact, nearestIdea: idea, nearestIdeaDistance: near.ideaDist, nearestStation: station, nearestStationDistance: near.stationDist,
      nearOpenPlot, openPlotPos: open >= 0 ? [PLOT_POSITIONS[open].x, 0, PLOT_POSITIONS[open].z] : null,
    });
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const frameTime = Math.max(0, (now - last) / 1000), props = getProps();
    const { dt, steps: count, step } = islandFrame(frameTime);
    last = now;
    const paused = props.adventureOpen || props.controlsBlocked || !!document.querySelector("dialog:modal");
    if (paused || props.vista) {
      if (paused) keys.clear();
      if (paused && !props.portraitFocus) { pointers.clear(); drag = null; orbitDX = orbitDY = pinch = 0; }
      hopQueued = false; vel.set(0, 0); walkTo = null; travelling = false;
      if (!props.portraitFocus) faceTo = null;
      if (paused && !voyage && !props.portraitFocus && !props.guideOpen) return;
    }
    if (props.viewRequest && viewNonce !== props.viewRequest.nonce) {
      viewNonce = props.viewRequest.nonce;
      const { command } = props.viewRequest;
      if (command === "nearer" || command === "farther") zoomBy(command === "nearer" ? 0.82 : 1 / 0.82);
      else { mode = props.viewRequest.mode; resetCamera(); }
    }
    if (resolution.sample(frameTime)) resize();
    motion += ((calm() ? 0.18 : 1) - motion) * damp(3, dt); // quiet mode calms the ambient world; walking and spells keep full speed
    ambient += dt * motion;
    aura += (clamp(props.lifeState?.vitalityAura ?? 0.35, 0, 1) - aura) * damp(2, dt);
    if (props.activeSpell && props.activeSpell.id !== spellSeen) castSpell(props.activeSpell);
    if (props.teleportTarget && props.teleportTarget.nonce !== travelSeen) { travelSeen = props.teleportTarget.nonce; travelTo(props.teleportTarget); }
    if (props.ideas !== ideasSeen || props.selectedIdeaId !== selectedSeen) {
      ideasSeen = props.ideas; selectedSeen = props.selectedIdeaId; ideasVersion += 1;
      plots.sync(props.ideas.slice(0, 12), props.selectedIdeaId, plantHint && elapsed - plantHintAt < 5 ? plantHint : flatPos.set(pos.x, 0, pos.z));
      gardenGrowth.sync(plots.plotIdeas(), props.wallet, flatPos.set(pos.x, 0, pos.z));
    }
    if (props.wallet !== walletSeen) {
      walletSeen = props.wallet; env.setUpgrades(props.wallet?.unlockedUpgrades ?? []);
      gardenGrowth.sync(plots.plotIdeas(), props.wallet, flatPos.set(pos.x, 0, pos.z));
    }
    if (props.wayfarer !== profileSeen) { profileSeen = props.wayfarer; const look = props.wayfarer ?? DEFAULT_WAYFARER_PROFILE; wayfarer.setProfile(look); familiar.setFamiliar(look.familiar); }
    if (props.activeIsland !== islandSeen) { islandSeen = props.activeIsland; env.setIsland(props.activeIsland?.biomePalette ?? null); }
    if (props.voyage && props.voyage.nonce !== voyageSeen) { voyageSeen = props.voyage.nonce; startVoyage(props.voyage); }
    if (props.activeEmote && props.activeEmote.nonce !== emoteSeen) { emoteSeen = props.activeEmote.nonce; if (!voyage) { wayfarer.playEmote(props.activeEmote.kind); walkTo = null; travelling = false; } }
    if (props.encounters !== encountersSeen) { encountersSeen = props.encounters; spirits.sync(props.encounters ?? [], !voyage); } // no petal burst for spirits simply left behind by a voyage
    const lastHeading = heading;
    for (let i = 0; i < count; i++) {
      elapsed += step;
      if (voyage) stepVoyage(step, voyage); else stepWayfarer(step, paused ? idleStick : props.joystickRef.current);
      stepCamera(step, !!props.portraitFocus && !voyage, dt);
    }
    if (door) {
      const nearDoor = !voyage && Math.hypot(pos.x - COTTAGE.x, pos.z - COTTAGE.z - 1.42) < 1.62;
      door.rotation.y += ((nearDoor ? -1.89 : 0) - door.rotation.y) * (calm() ? 1 : damp(6, dt));
    }
    // An idle Wayfarer glances at the portrait lens, or else at the nearest Drift Spirit, plant or realm.
    const spirit = spirits.nearest(pos.x, pos.z);
    if (lens.on) pose.look = glance.copy(camera.position);
    else if (spirit.encounter && spirit.distance < 5 && spirit.distance <= Math.min(near.ideaDist, near.stationDist)) pose.look = glance.set(spirit.pos.x, spirit.pos.y + 1.15, spirit.pos.z);
    else if (near.idea >= 0 && near.ideaDist < 4.6 && near.ideaDist <= near.stationDist) pose.look = glance.set(PLOT_POSITIONS[near.idea].x, floor + 0.9, PLOT_POSITIONS[near.idea].z);
    else if (near.stationDist < 6) pose.look = glance.set(stationPos[near.station].x, floor + 1.6, stationPos[near.station].z);
    else pose.look = null;
    pose.calm = calm();
    pose.turn = wrapAngle(heading - lastHeading) / Math.max(dt, 0.001);
    if (voyage) pose.strideSpeed = 0;
    wayfarer.update(dt, elapsed, pose);
    // Keep the staff's warm pool on the ground without bleaching the face in close-up.
    if (staffLight) staffLight.intensity *= (1 - lens.mix) * 0.21;
    familiar.update(dt, elapsed, wayfarer.group, lens.mix < 0.5 || lens.dist > 2.4, calm(), camera, petBounds);
    sail.dt = dt; sail.time = elapsed; sail.progress = voyage ? Math.min(1, voyage.t / VOYAGE_SECONDS) : -1; sail.heading = heading;
    if (voyage) sail.vessel = voyage.vessel; else anchor.copy(pos);
    sail.recovered = props.beacon?.skiff;
    vessels.update(sail);
    spirits.update(dt, ambient, pos);
    starling.update(ambient, dt, pos, camera, voyage || lens.on || vistaMix > 0.05 || calm() ? undefined : props.questGuide);
    steps.update(dt);
    plots.update(dt, ambient, camera.position, focus, calm());
    env.update({ dt, time: ambient, motion, aura, camera, focus, px, skiffLights: stations.skiffLights, weather: props.weather ?? WEATHER_CATALOG.sunlit_breeze, storyLights: props.storyLights, beacon: props.beacon });
    gardenGrowth.update(dt, ambient, pos, env.atmos.warmth, calm());
    stations.update({ player: pos, calm: calm(), time: ambient, aura, choicePending: !!props.lifeState && !props.lifeState.dailyChoice.chosenOptionId, gatePending: props.pendingGateCount > 0, gateCount: props.pendingGateCount, mastery: props.masteryCount ?? 5, atmos: env.atmos });
    spells.update(dt);
    if (!voyage) emitProximity(now, props); // no realm or proximity chatter while flying over the island
    renderer.render(studio.sceneFor(lens.mix > 0.7, camera, props.wayfarer?.familiar, lens.dist >= 1.65, calm() ? 0 : elapsed), camera);
  };

  const tap = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect(), { callbacks } = getProps();
    if (voyage || lens.on || getProps().controlsBlocked) return;
    leaveVista();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const targets = [...pickables, ...spirits.pickables];
    const treeTargets = new Set<THREE.Object3D>();
    const doors = new Set<THREE.Object3D>();
    if (cottage && getProps().onEnterCottage) {
      cottage.traverseVisible(node => { if (node instanceof THREE.Mesh) doors.add(node); });
      targets.push(...doors);
    }
    if (tree && getProps().onVisitTree) {
      treeTargets.add(tree);
      growth?.traverseVisible(node => { if (node instanceof THREE.Mesh) treeTargets.add(node); });
      targets.push(...treeTargets);
    }
    if (starling.hit.visible && starling.hit.parent?.visible) targets.push(starling.hit);
    const hit = raycaster.intersectObjects(targets, false)[0];
    if (hit) {
      if (doors.has(hit.object)) return getProps().onEnterCottage?.();
      if (hit.object.name === "cottage-basket") return getProps().onEnterCottage?.();
      if (treeTargets.has(hit.object)) return getProps().onVisitTree?.(focusForGrowth(getProps().beacon?.crown, hit.object.name, hit.instanceId));
      const { kind, index } = hit.object.userData as { kind: "plot" | "station" | "encounter" | "starling"; index: number };
      if (kind === "starling") return getProps().onFollowGuide?.();
      if (wayfarer.emote() === "reflect") wayfarer.cancelEmote();
      if (kind === "encounter") { // walk beside the Drift Spirit and let the workspace open the real-life ritual that calms it
        const encounter = spirits.encounterOf(hit.object);
        if (encounter) { walkBeside(flat(encounter.worldPos[0], encounter.worldPos[2]), 1.5); callbacks.onSelectEncounter?.(encounter); }
      } else if (kind === "plot") {
        const idea = plots.ideaAt(index);
        walkBeside(PLOT_POSITIONS[index], 1.35); callbacks.onSelectIdea(idea);
        if (!idea) getProps().onOpenPlot?.([PLOT_POSITIONS[index].x, 0, PLOT_POSITIONS[index].z]);
      }
      else { walkBeside(stationPos[index], STATION_GAP[index]); callbacks.onSelectStation(SANCTUARY_STATIONS[index]); }
      return;
    }
    ground.constant = 0;
    for (let n = 0; n < 3; n += 1) { if (!raycaster.ray.intersectPlane(ground, scratch)) return; ground.constant = -groundY(scratch.x, scratch.z); } // settle the click onto the rolling ground
    if (scratch.length() < ISLAND_RADIUS + 0.5 || Math.abs(scratch.x) < PIER.half + 0.6) { walkTo = walkable(scratch.clone()); faceTo = null; travelling = false; if (wayfarer.emote() === "reflect") wayfarer.cancelEmote(); }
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
    if (drag.moved) { leaveVista(); orbitDX += mx; orbitDY += my; cam.draggedAt = elapsed; cam.frameUntil = -1; } // left- or right-drag orbits; short clicks still walk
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
    if (getProps().portraitFocus && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (e.target instanceof Element && e.target.closest("input,textarea,select,[contenteditable=true]")) return;
      if (e.code === "KeyR") resetCamera();
      if (e.code === "KeyV") wayfarer.playEmote("wave");
      return;
    }
    if (getProps().controlsBlocked || getProps().adventureOpen || document.querySelector("dialog:modal")) return;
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
    if (getProps().vista && ["Escape", "Space", "KeyE", "Enter"].includes(e.code) && !owned) { leaveVista(); e.preventDefault(); return; }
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
    framing.resize(w, h);
    renderer.setPixelRatio(resolution.size(w, h, window.devicePixelRatio || 1));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = portrait ? 55 : 50;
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
    studio.dispose();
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
      aria-label="Tidegrove Sanctuary. W and S walk. A and D turn in Follow or sidestep in Free and Overhead. C changes view. Use the arrow keys or joystick to move, hold Shift to breeze-sprint and press Space to hop. Press E or Enter to visit the nearest plant, realm or Drift Spirit, 1 to 4 to cast, V to wave and R to reset the camera behind you. Drag to look around, scroll or pinch to zoom, click the ground to walk there."
      style={{ width: "100%", height: "100%", overflow: "hidden", touchAction: "none" }}
    />
  );
}
