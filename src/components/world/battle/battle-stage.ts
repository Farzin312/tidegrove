/**
 * Tidegrove Battle Stage — WebGL host and choreography: renderer lifecycle, a cinematic lens that reframes for any box
 * (wide desktop strip to a small phone card), and the timelines for every effect: bolt, ward, nova, hurt, won and lost.
 * Honours prefers-reduced-motion, sleeps while hidden or off-screen, and frees everything it made on unmount.
 */
import * as THREE from "three";
import { disposeTree, glowSprite } from "../sanctuary-kit";
import { createWayfarer, type WayfarerPose } from "../sanctuary-wayfarer";
import { TAU, WATER_Y, createCasting, createComets, createFxTextures, createImpacts, createNova, createSparks, createWard, damp, easeOutBack, smooth } from "./battle-fx";
import { moonRim, releaseShared } from "./battle-materials";
import { graphics } from "../graphics";
import { battleBudget, softwareRenderer } from "./frame-budget";
import { contact, novaStrike, shots, wardRaise } from "./battle-clock";
import { battleGesture, battleMotion, flightStep } from "./battle-motion";
import { arenaCamera, arenaLayout, FOV, HALF_FOV } from "./battle-framing";
import { createFoe } from "./battle-foes";
import { CAMERA_HOME, createBattleSet, type SetMood } from "./battle-set";
import { resolveBattleStyle } from "./battle-signatures";
import type { ArcPalette, BattleEffect, BattleStageProps } from "./battle-types";

const SILHOUETTE = {
  stag: { wing: 0.93, crown: 2.84 }, moth: { wing: 1.42, crown: 2.56 },
  wisp: { wing: 0.83, crown: 2.32 }, rival: { wing: 0.68, crown: 2.15 }, keeper: { wing: 1.41, crown: 2.45 },
};
const FOE_SCALE = { stag: 0.88, moth: 0.99, wisp: 1.14, rival: 1.1, keeper: 1.12 };
const GOLD = new THREE.Color("#FFD98A"), STAR = new THREE.Color("#FFF3C9"), ROSE = new THREE.Color("#FF9CB4");

export function startBattle(host: HTMLDivElement, getProps: () => BattleStageProps, onUnavailable: () => void, onReady?: () => void): () => void {
  // Ask for the context ourselves so a device without WebGL falls back quietly instead of logging an error.
  const lowPower = graphics() === "light";
  const surface = document.createElement("canvas");
  const timed = !!getProps().timed;
  const context = surface.getContext("webgl2", {
    alpha: false, antialias: !lowPower, depth: true, stencil: false,
    powerPreference: "high-performance", failIfMajorPerformanceCaveat: timed,
  });
  let renderer: THREE.WebGLRenderer;
  try {
    if (!context) throw new Error("WebGL2 unavailable");
    // A software shader compile can cost most of a short verse. Only test locally for timed
    // play, without retaining or reporting the device name. Otherwise rely on frame times.
    const info = timed && context.getExtension("WEBGL_debug_renderer_info");
    if (info && softwareRenderer(context.getParameter(info.UNMASKED_RENDERER_WEBGL))) {
      context.getExtension("WEBGL_lose_context")?.loseContext();
      onUnavailable();
      return () => undefined;
    }
    renderer = new THREE.WebGLRenderer({ canvas: surface, context });
  } catch {
    onUnavailable();
    return () => undefined;
  }
  const calmQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let calm = calmQuery.matches || !!getProps().quiet, dprCap = lowPower ? 1.2 : 2, mirrorScale = lowPower ? 0.6 : 0.75;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setClearColor("#101A3A");
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", display: "block", opacity: "0", transition: "none" });
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 2.75, 0.1, 700);
  const set = createBattleSet(scene, lowPower), tex = createFxTextures(), sparks = createSparks(scene);
  const casting = createCasting(scene, tex);
  const comets = createComets(scene, sparks, tex), impacts = createImpacts(scene, tex), ward = createWard(scene, sparks, tex), nova = createNova(scene, tex);
  const wayfarer = createWayfarer(getProps().wayfarer), wayPos = wayfarer.group.position;
  const lantern = wayfarer.staffTip.children.find((c): c is THREE.PointLight => c instanceof THREE.PointLight) ?? null;
  wayfarer.group.rotation.order = "ZYX";
  moonRim(wayfarer.group);
  scene.add(wayfarer.group);
  let foeKind = getProps().foe, foe = createFoe(foeKind, sparks, getProps().wayfarer);
  foe.group.rotation.order = "ZYX";
  moonRim(foe.group);
  scene.add(foe.group);

  let seenPalette: ArcPalette | undefined = getProps().palette;
  let seenTool = getProps().wayfarer.tool;
  let seenCalm = calm;
  const toolPrimary = new THREE.Color(), toolAccent = new THREE.Color(), toolCore = new THREE.Color();
  const wardPane = new THREE.Color(), wardEdge = new THREE.Color();
  let style = resolveBattleStyle({ tool: seenTool, palette: seenPalette, foe: foeKind, calm, lowPower });
  const applyStyle = (immediate: boolean) => {
    style = resolveBattleStyle({ tool: seenTool, palette: seenPalette, foe: foeKind, calm, lowPower });
    toolPrimary.set(style.tool.primary);
    toolAccent.set(style.spellAccent);
    toolCore.set(style.tool.core);
    wardPane.set(style.tool.wardPane);
    wardEdge.set(style.wardEdge);
    set.setAtmosphere(style.atmosphere, immediate);
    renderer.setClearColor(style.atmosphere.fog);
  };
  applyStyle(true);

  const sting = glowSprite(scene, "#FF9CB4", 1.7, [0, 0, 0], 0), flash = new THREE.PointLight("#FFFFFF", 0, 9, 1.6);
  const soulGlint = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glint, color: "#FFE9A6", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  soulGlint.visible = false;
  scene.add(flash, soulGlint);

  let layout = arenaLayout(1, 1);
  const frameCamera = arenaCamera(camera), size = new THREE.Vector2();
  const way = { wind: 0, thrust: 0, guarded: false, sting: 0, lantern: 1, lanternGoal: 1 };
  const duel = { defeat: 0, gloat: 0, gloatGoal: 0, appear: 0, gone: false };
  const mood: SetMood = { aurora: 0.35, gold: 0, dim: 0, pulse: 0, inlay: 0.3, gather: 0 }, goal = { aurora: 0.35, gold: 0, dim: 0, gather: 0 };
  const lens = { lift: 0, shake: 0, punch: 0, punchGoal: 0, focus: 0, focusGoal: 0, drop: 0, dropGoal: 0 };
  const gaze = new THREE.Vector3(), pose: Required<WayfarerPose> = { speed: 0, air: 0, vy: 0, glide: 0, crouch: 0, look: gaze };
  const tip = new THREE.Vector3(), chest = new THREE.Vector3(), aimAt = new THREE.Vector3(), floor = new THREE.Vector3(), face = new THREE.Vector3(), scratch = new THREE.Vector3();
  const soulFrom = new THREE.Vector3(), soulTo = new THREE.Vector3(), soulDir = new THREE.Vector3();
  let fx: BattleEffect = "idle", fxT = 0, fxPrev = 0, outcome: "won" | "lost" | null = null, sitAt = 0, nextGlow = 0, previousDrive = 0;
  let seenNonce = getProps().nonce, seenEffect: BattleEffect = "idle", seenProfile = getProps().wayfarer;
  let soulT = -1, soulJoined = false, freed = 0, flashPower = 0, gatherFlow = 0, moteFlow = 0, footIn = 0.6;
  let elapsed = 0, ambient = 0, motion = calm ? 0.3 : 1, px = 400, last = performance.now(), raf = 0, running = false, onScreen = true, lost = false, shown = false;
  const budget = battleBudget();

  const cues = { bolt: false, ward: false, novaStrike: false, novaGatherDt: 0, novaRainDt: 0, foeShot: false, soul: false, plant: false };
  const foeAim = () => foe.aim.getWorldPosition(aimAt);
  const wayChest = () => {
    chest.set(wayPos.x, wayPos.y + 1.25, wayPos.z);
    if (way.guarded) {
      const angle = Math.atan2(foe.group.position.x - wayPos.x, foe.group.position.z - wayPos.z);
      chest.x += 0.89 * Math.sin(angle); chest.z += 0.89 * Math.cos(angle);
      chest.y = WATER_Y + 1.18;
    }
    return chest;
  };
  const light = (at: THREE.Vector3, color: THREE.Color, power: number) => {
    flash.position.copy(at);
    flash.color.copy(color);
    flashPower = Math.min(style.limits.maxFlashPower, power);
  };

  const strikeFoe = (power: number) => {
    getProps().onContact?.();
    const at = foeAim();
    impacts.pop(at, toolCore, 0.76 * power, false, toolPrimary, calm ? 0.72 : 0.92);
    impacts.pop(floor.set(at.x, WATER_Y + 0.02, at.z), foe.hue, 1.05 * power, true, toolAccent, calm ? 0.68 : 0.88);
    sparks.burst(at, Math.max(5, Math.round(22 * power * style.limits.particleScale)), 3.2, toolPrimary, { grav: 2.9, alt: toolAccent, size: 0.18 });
    set.ripple(at.x, at.z, 0.86 * power);
    light(at, toolPrimary, 9.5 * power);
    if (!calm) lens.shake = Math.max(lens.shake, Math.min(style.limits.maxShake, 0.56 * power));
    mood.inlay = Math.min(1.5, mood.inlay + 0.45);
  };
  const strikeWayfarer = () => {
    getProps().onContact?.();
    const at = wayChest(), blocked = way.guarded, blockColor = ward.paneColor;
    way.sting = blocked ? 0 : 1;
    impacts.pop(at, blocked ? blockColor : foe.hue, blocked ? 1.15 : 0.82, false, blocked ? wardEdge : foe.hue, calm ? 0.7 : 0.9);
    impacts.pop(floor.set(at.x, WATER_Y + 0.02, at.z), foe.hue, 0.95, true, blocked ? blockColor : foe.hue, calm ? 0.65 : 0.85);
    sparks.burst(at, Math.max(4, Math.round(18 * style.limits.particleScale)), 2.85, blocked ? blockColor : foe.hue, { grav: 2.9, alt: blocked ? wardEdge : ROSE });
    set.ripple(at.x, at.z, 0.85);
    light(at, blocked ? blockColor : foe.hue, blocked ? 8.5 : 9.5);
    if (!calm) lens.shake = Math.max(lens.shake, Math.min(style.limits.maxShake, blocked ? 0.28 : 0.62));
    if (ward.up) ward.shatter(style.limits.wardShards);
  };

  /** Leaves a won or lost tableau: both duellists stand fresh again. */
  const restore = () => {
    if (duel.gone) duel.appear = 0;
    outcome = null; duel.gone = false; duel.defeat = 0; duel.gloatGoal = 0; soulT = -1; soulJoined = false; soulGlint.visible = false;
    foe.cue("reset"); wayfarer.cancelEmote();
    goal.aurora = 0.35; goal.gold = goal.dim = 0; way.lanternGoal = 1; lens.dropGoal = 0;
  };
  const finish = () => { fx = "idle"; lens.punchGoal = lens.focusGoal = 0; goal.gather = 0; way.wind = way.thrust = 0; };
  const begin = (kind: BattleEffect) => {
    if (outcome || kind === "idle") restore();
    finish(); comets.clear(); nova.clear(); wayfarer.cancelEmote();
    if (kind !== "ward" && kind !== "hurt") ward.drop(); // a raised ward waits for the next strike, and nothing else
    way.guarded = kind === "hurt" && (getProps().blocked ?? ward.up);
    previousDrive = 0;
    fx = kind; fxT = 0; fxPrev = -1;
  };
  const crossed = (mark: number) => fxPrev < mark && fxT >= mark;

  const play = (dt: number) => {
    cues.bolt = cues.ward = cues.novaStrike = cues.foeShot = cues.soul = cues.plant = false;
    cues.novaGatherDt = cues.novaRainDt = 0;
    if (fx === "idle") return;
    fxPrev = fxT > 0 ? fxT : -1; fxT += dt;
    const t = fxT;
    if (fx === "bolt" || fx === "nova" || fx === "ward") {
      // Compress into the back foot, hit the end of the gesture quickly, then
      // follow through. Keep the tool on the sightline throughout the cast.
      const release = fx === "nova" ? 0.86 : fx === "ward" ? wardRaise : shots.bolt.release;
      if (crossed(0)) {
        lens.punchGoal = fx === "nova" ? 1 : 0.7;
        lens.focusGoal = -0.52;
        goal.gather = fx === "nova" ? 1 : 0.6;
      }
      if (crossed(release)) {
        goal.gather = 0;
        lens.punchGoal = fx === "ward" ? 0.45 : 0.85;
      }
      if (fx === "nova" && crossed(0.97)) cues.plant = true;
    }
    if (fx === "bolt") {
      if (crossed(0)) mood.inlay += 0.3;
      if (crossed(shots.bolt.release)) {
        cues.bolt = true;
        lens.focusGoal = 0.66;
      }
      if (crossed(1.16)) lens.focusGoal = lens.punchGoal = 0;
      if (crossed(1.6)) finish();
    } else if (fx === "ward") {
      if (crossed(wardRaise)) {
        cues.ward = true;
        mood.inlay += 0.55; lens.focusGoal = -0.25;
      }
      // In a knowledge duel Ward simply seals a choice. A story Ward also
      // returns a pulse to the opponent, matching the solo turn's damage.
      if (seenPalette && crossed(shots.ward.release)) { cues.bolt = true; lens.focusGoal = 0.4; }
      if (crossed(1.14)) lens.focusGoal = lens.punchGoal = 0;
      if (crossed(1.6)) { ward.settle(); finish(); }
    } else if (fx === "nova") {
      if (t < 0.9) cues.novaGatherDt = dt;
      if (crossed(novaStrike)) {
        cues.novaStrike = true;
        mood.pulse = calm ? 0.16 : 0.78; mood.inlay = 1.45; goal.gather = 0; lens.focusGoal = 0.66;
      }
      if (t > novaStrike && t < 1.55 && !calm) cues.novaRainDt = dt;
      if (crossed(1.45)) lens.focusGoal = lens.punchGoal = 0;
      if (crossed(2)) finish();
    } else if (fx === "hurt") {
      if (crossed(0)) { foe.cue("attack"); lens.focusGoal = 0.55; lens.punchGoal = 0.85; }
      if (way.guarded && !ward.up && crossed(0.26)) cues.ward = true;
      if (crossed(shots.hurt.contact + 0.26)) cues.plant = true;
      if (crossed(shots.hurt.release)) {
        cues.foeShot = true;
        lens.focusGoal = -0.48;
      }
      if (crossed(1.12)) lens.focusGoal = lens.punchGoal = 0;
      if (crossed(1.6)) finish();
    } else if (fx === "won") {
      if (crossed(0)) { outcome = "won"; foe.cue("defeat"); goal.aurora = 1.25; goal.gold = 1; lens.focusGoal = -0.25; lens.punchGoal = 0.25; nextGlow = 9; }
      duel.defeat = smooth((t - 0.06) / 1.04);
      if (crossed(0.24)) wayfarer.playEmote(calm ? "wave" : "celebrate");
      if (crossed(1.1)) {
        cues.soul = true;
        duel.gone = !foe.yields; mood.pulse = calm ? 0.1 : 0.38;
      }
      if (crossed(4.4)) wayfarer.playEmote("wave");
      if (t > nextGlow) { nextGlow = t + 8.5; wayfarer.playEmote("lantern"); }
      moteFlow += dt * Math.max(1.2, 5.5 * style.limits.particleScale);
      while (moteFlow > 1) { moteFlow -= 1; sparks.emit(wayPos.x + (Math.random() - 0.4) * 6, 2.5 + Math.random() * 1.3, layout.near + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 0.2, -0.3 - Math.random() * 0.25, 0, 3 + Math.random() * 1.5, 0.08 + Math.random() * 0.07, Math.random() > 0.35 ? GOLD : foe.hue, 0.02, 0.2); }
    } else if (fx === "lost") {
      if (crossed(0)) {
        outcome = "lost"; ward.drop();
        way.sting = 0;
        goal.dim = 1; goal.aurora = 0.1; duel.gloatGoal = 1; way.lanternGoal = 0.32; lens.dropGoal = 1; lens.focusGoal = -0.15;
        foe.cue("gloat");
      }
      if (crossed(0.37)) { wayfarer.playEmote("reflect"); sitAt = t; } // sinks down to rest among the fireflies
      if (t - sitAt > 3.4 && t > 0.37) { wayfarer.playEmote("reflect"); sitAt = t; }
    }
  };

  const sync = () => {
    const props = getProps();
    calm = calmQuery.matches || !!props.quiet;
    let styleChanged = calm !== seenCalm || props.palette !== seenPalette || props.wayfarer.tool !== seenTool;
    if (props.wayfarer !== seenProfile) { seenProfile = props.wayfarer; wayfarer.setProfile(props.wayfarer); moonRim(wayfarer.group); }
    if (props.foe !== foeKind) {
      const old = foe.group;
      scene.remove(old); releaseShared(old); disposeTree(old);
      foeKind = props.foe; foe = createFoe(foeKind, sparks, props.wayfarer);
      foe.group.rotation.order = "ZYX";
      moonRim(foe.group);
      scene.add(foe.group);
      duel.appear = 0; duel.gone = false; duel.gloat = 0;
      styleChanged = true;
      begin("idle");
    }
    if (styleChanged) {
      seenCalm = calm;
      seenPalette = props.palette;
      seenTool = props.wayfarer.tool;
      applyStyle(false);
    }
    if (props.nonce !== seenNonce || props.effect !== seenEffect) { seenNonce = props.nonce; seenEffect = props.effect; begin(props.effect); }
  };

  const frame = (now: number) => {
    try { renderFrame(now); }
    catch {
      lost = true;
      sleep();
      onUnavailable();
    }
  };
  const renderFrame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const raw = (now - last) / 1000, dt = Math.min(0.05, Math.max(0, raw));
    last = now;
    const adjustment = budget(raw, !!getProps().timed);
    if (adjustment === "still") {
      sleep();
      onUnavailable();
      return;
    }
    if (adjustment !== "keep") {
      dprCap = Math.min(dprCap, adjustment === "lighter" ? 1.25 : 0.85);
      mirrorScale = adjustment === "lighter" ? 0.55 : 0.4;
      resize();
    }
    elapsed += dt;
    motion += ((calm ? 0.3 : 1) - motion) * damp(3, dt);
    ambient += dt * motion;
    sync();
    // Playback follows elapsed wall time even when a slow GPU misses frames.
    // Keep integration steps short for the rig and particles.
    play(Math.min(0.35, Math.max(0, raw)));

    // Envelopes ease or decay on their own; the timelines only kick them.
    const still = getProps().still;
    const action = still ? battleMotion(still, contact(still) + 0.11, true, false, true)
      : battleMotion(fx, fxT, calm, way.guarded, !!seenPalette);
    way.wind = action.wind; way.thrust = action.thrust;
    way.sting *= Math.exp(-dt * 5); way.lantern += (way.lanternGoal - way.lantern) * damp(1.4, dt);
    duel.gloat += (duel.gloatGoal - duel.gloat) * damp(2.6, dt); duel.appear = Math.min(1, duel.appear + dt * 1.8);
    mood.aurora += (goal.aurora - mood.aurora) * damp(1.6, dt); mood.gold += (goal.gold - mood.gold) * damp(1.6, dt); mood.dim += (goal.dim - mood.dim) * damp(1.4, dt);
    mood.gather += (goal.gather - mood.gather) * damp(3.5, dt); mood.inlay += (0.3 - mood.inlay) * damp(1.5, dt); mood.pulse *= Math.exp(-dt * 3.2);
    lens.lift += (way.wind - lens.lift) * damp(8, dt);
    lens.punch += (lens.punchGoal - lens.punch) * damp(4, dt); lens.focus += (lens.focusGoal - lens.focus) * damp(6.8, dt); lens.drop += (lens.dropGoal - lens.drop) * damp(1.2, dt); lens.shake *= Math.exp(-dt * 7);
    flashPower *= Math.exp(-dt * 9); flash.intensity = flashPower;

    // The Wayfarer, stage left.
    const hop0 = wayPos.y;
    const reach = layout.gap * 0.85, yaw = Math.atan2(layout.gap + reach, layout.far - layout.near);
    const { drive, hop, guard, brace, shock, lean, attack, swing, recoil, flinch } = action;
    const strength = calm ? 0.24 : 1;
    wayPos.set(-reach + Math.sin(yaw) * drive, hop, layout.near + Math.cos(yaw) * drive);
    const turn = way.thrust * 0.12 - way.wind * 0.38 - guard * 0.24 - action.bow * 0.2;
    wayfarer.group.rotation.set(0, yaw - 0.09 - layout.portrait * 0.2 + turn * strength - shock * 0.28, 0);
    foe.aim.getWorldPosition(gaze);
    pose.air = hop > 0.012 ? 1 : 0; pose.vy = dt > 0 ? (hop - hop0) / dt : 0;
    pose.crouch = action.crouch;
    const velocity = (drive - previousDrive) / Math.max(dt, 0.001);
    previousDrive = drive;
    // The seated pose holds between repeated reflect cues. The walking rig
    // would ease out of its seat each time the cue restarts.
    if (fx === "lost") wayfarer.update(dt, ambient, pose);
    else wayfarer.update(dt, elapsed, { ...pose, calm, strideSpeed: Math.min(2.7, Math.abs(velocity)), reverse: velocity < 0 });
    battleGesture(wayfarer, way.wind * strength, way.thrust * strength, Math.max(guard, brace * 0.7) * strength, shock, lean, fx === "nova");
    if (cues.plant) set.ripple(wayPos.x, wayPos.z, fx === "nova" ? 0.92 : 0.48);
    if (lantern) {
      const tipMix = Math.min(0.88, style.limits.idleTipTint + way.wind * 0.34 + way.thrust * 0.24);
      lantern.color.lerp(toolPrimary, tipMix);
      lantern.intensity *= way.lantern * (0.5 + way.wind * 0.4 + way.thrust * 0.16);
    }
    sting.position.copy(wayChest()); sting.material.opacity = way.sting * 0.5; sting.scale.setScalar(1.5 + way.sting * 0.6);

    // The opponent, stage right: creatures dissolve upward on defeat, the Rival yields where they stand.
    const fading = foe.yields ? 0 : duel.defeat, vanish = smooth((fading - 0.55) / 0.45);
    foe.group.visible = !duel.gone;
    const floating = foeKind === "wisp" || foeKind === "keeper" || foeKind === "moth";
    const displacement = recoil * (floating ? 0.72 : 0.5) + attack * 0.32 - swing * foe.lunge;
    const lift = floating ? 0.22 * attack - 0.16 * swing + 0.27 * recoil - 0.17 * flinch : recoil * 0.1;
    const roll = floating ? 0.16 * swing - 0.22 * flinch + 0.08 * recoil : 0;
    const wingRoom = layout.portrait * (foeKind === "moth" ? 1 : foeKind === "keeper" ? 0.7 : foeKind === "wisp" ? 0.5 : 0);
    foe.group.position.set(layout.gap - wingRoom * 0.22 + displacement * Math.sin(yaw), fading * 0.5 + lift, layout.far + displacement * Math.cos(yaw));
    const facing = -Math.PI / 2 + foe.turn + 0.18 + layout.portrait * 0.26;
    const targetYaw = yaw - Math.PI;
    foe.group.rotation.set(0, THREE.MathUtils.lerp(facing, targetYaw, swing * 0.82) + attack * 0.28 - flinch * 0.19 + fading * fading * 1.6 * strength, roll);
    foe.group.scale.setScalar(Math.max(0.001, FOE_SCALE[foeKind] * (1 - wingRoom * 0.19) * easeOutBack(duel.appear) * (1 - vanish)));
    face.set(wayPos.x, wayPos.y + 1.585, wayPos.z);
    foe.update({ dt, time: ambient, motion, attack, release: swing, flinch: Math.min(1, flinch), defeat: duel.defeat, gloat: duel.gloat, look: face });

    // Refresh world matrices after both rigs pose so every cast, gather stream, and counter originates at the exact physical tip.
    wayfarer.group.updateMatrixWorld(true);
    foe.group.updateMatrixWorld(true);

    if (cues.bolt) {
      wayfarer.staffTip.getWorldPosition(tip);
      const b = style.tool.bolt, answering = fx === "ward";
      const shot = answering ? shots.ward : shots.bolt;
      sparks.burst(tip, Math.max(3, Math.round(b.burstCount * style.limits.particleScale)), 1.75, toolPrimary, { size: 0.13, alt: toolAccent, grav: b.tailGrav * 0.35 });
      comets.fire({
        from: tip, to: foeAim, arc: b.arc, sway: b.sway, seconds: shot.contact - shot.release,
        color: answering ? wardPane : toolPrimary, accent: answering ? wardEdge : toolAccent, core: toolCore, size: b.size * (answering ? 0.82 : 1),
        tailGrav: b.tailGrav, tailLift: b.tailLift, tailRate: style.limits.particleScale,
        orbitRadius: b.orbitRadius, orbitTurns: b.orbitTurns, onHit: () => strikeFoe(answering ? 0.72 : 1),
      });
      set.ripple(wayPos.x, wayPos.z, b.ripple);
    }
    if (cues.ward) {
      ward.raise({ pane: wardPane, edge: wardEdge });
      wayfarer.staffTip.getWorldPosition(tip);
      sparks.burst(tip, Math.max(2, Math.round(7 * style.limits.particleScale)), 1.25, wardEdge, { size: 0.11, alt: wardPane, grav: -0.2 });
      sparks.burst(floor.set(wayPos.x, WATER_Y + 0.1, wayPos.z), Math.max(4, Math.round(18 * style.limits.particleScale)), 2.45, wardPane, { flat: true, lift: 1.15, grav: 1.5, alt: wardEdge });
      set.ripple(wayPos.x, wayPos.z, style.tool.orb ? 0.9 : 0.78);
    }
    if (cues.novaGatherDt > 0) { // starlight streams in to the physical tip of the raised tool
      wayfarer.staffTip.getWorldPosition(tip);
      gatherFlow += cues.novaGatherDt * 58 * style.limits.particleScale;
      while (gatherFlow > 1) {
        gatherFlow -= 1;
        const a = Math.random() * TAU, up = Math.random() * 1.6 - 0.3, r = 1.45 + Math.random() * 1.2, seconds = 0.34 + Math.random() * 0.2;
        scratch.set(Math.cos(a) * r, up * r * 0.8, Math.sin(a) * r);
        sparks.emit(tip.x + scratch.x, tip.y + scratch.y, tip.z + scratch.z, -scratch.x / seconds, -scratch.y / seconds, -scratch.z / seconds, seconds, 0.12, Math.random() > 0.42 ? toolPrimary : toolAccent);
      }
    }
    if (cues.novaStrike) {
      const at = foeAim();
      nova.strike(floor.set(at.x, WATER_Y, at.z), toolPrimary, calm, toolAccent, style.limits.novaOpacity);
      strikeFoe(1.45);
      impacts.pop(floor.set(at.x, WATER_Y + 0.03, at.z), toolPrimary, style.tool.nova.ripple, true, toolAccent, style.limits.novaOpacity);
    }
    if (cues.novaRainDt > 0) { // the pillar sheds a restrained rain of tool-tinted stars
      const at = foeAim();
      gatherFlow += cues.novaRainDt * 46 * style.limits.particleScale;
      while (gatherFlow > 1) {
        gatherFlow -= 1;
        const a = Math.random() * TAU, r = Math.random() * 1.45;
        sparks.emit(at.x + Math.cos(a) * r, 2.5 + Math.random() * 1.5, at.z + Math.sin(a) * r, 0, -1.9 - Math.random() * 1.8, 0, 0.65 + Math.random() * 0.45, 0.11 + Math.random() * 0.09, Math.random() > 0.45 ? toolPrimary : toolCore, style.tool.nova.rainGrav, 0.32);
      }
    }
    if (cues.foeShot) {
      foe.muzzle.getWorldPosition(tip);
      const { count, arc, ground, size: girth } = foe.shot;
      for (let k = 0; k < count; k += 1) comets.fire({ from: tip, to: wayChest, arc: arc + k * 0.18, sway: (k - (count - 1) / 2) * 0.95, seconds: shots.hurt.contact - shots.hurt.release + k * 0.05, color: foe.hue, size: girth, ground, tailRate: style.limits.particleScale, onHit: k ? undefined : strikeWayfarer });
      sparks.burst(tip, Math.max(3, Math.round(11 * style.limits.particleScale)), 1.75, foe.hue, { size: 0.13 });
      if (foe.toll) { // a great voice: the pool heaves and the whole night flinches with the strike
        const home = foe.group.position;
        set.ripple(home.x, home.z, foe.toll);
        impacts.pop(floor.set(home.x, WATER_Y + 0.02, home.z), foe.hue, 1.35 * foe.toll, true, foe.hue, calm ? 0.65 : 0.88);
        light(tip, foe.hue, 8.5 * foe.toll);
        mood.pulse = Math.max(mood.pulse, (calm ? 0.1 : 0.36) * foe.toll); mood.inlay = Math.min(1.5, mood.inlay + 0.38);
        if (!calm) lens.shake = Math.max(lens.shake, Math.min(style.limits.maxShake, 0.28 * foe.toll));
      }
    }
    if (cues.soul) { // the opponent's light comes free and climbs to its place in the constellation
      const at = foe.yields ? foe.muzzle.getWorldPosition(aimAt) : foeAim();
      sparks.burst(at, Math.max(8, Math.round(36 * style.limits.particleScale)), 3, GOLD, { alt: foe.hue, life: 1.05, grav: 1.2, size: 0.18 });
      impacts.pop(at, STAR, 1.2, false, foe.hue, calm ? 0.72 : 0.9);
      set.ripple(at.x, at.z, 0.95);
      light(at, GOLD, 11);
      soulFrom.copy(at); soulT = 0;
    }

    // Feet (and hooves) stir the pool now and then.
    footIn -= dt * motion;
    if (footIn < 0) { footIn = 1.5 + Math.random() * 0.8; set.ripple(wayPos.x, wayPos.z, 0.22); if (foeKind === "stag" || foeKind === "rival" || foeKind === "keeper") set.ripple(foe.group.position.x, layout.far, 0.22); }

    // The freed star climbs along the sky's arc, then takes its place.
    if (soulT >= 0) {
      soulT += dt / (calm ? 2.6 : 1.9);
      const u = smooth(soulT), d0 = soulFrom.distanceTo(CAMERA_HOME), d1 = set.starSlot.distanceTo(CAMERA_HOME);
      soulDir.copy(soulFrom).sub(CAMERA_HOME).normalize().lerp(soulTo.copy(set.starSlot).sub(CAMERA_HOME).normalize(), u).normalize();
      soulDir.y += Math.sin(Math.PI * u) * 0.03;
      const reach = THREE.MathUtils.lerp(d0, d1, u ** 3);
      soulGlint.position.copy(CAMERA_HOME).addScaledVector(soulDir, reach);
      soulGlint.visible = true; soulGlint.scale.setScalar(reach * 0.14 * (1 - u * 0.55)); soulGlint.material.rotation = elapsed * 2; soulGlint.material.opacity = 1;
      if (u < 0.3 && !calm) sparks.emit(soulGlint.position.x, soulGlint.position.y, soulGlint.position.z, (Math.random() - 0.5) * 0.4, -0.3, (Math.random() - 0.5) * 0.4, 0.6, 0.12 + reach * 0.01, GOLD, 0.6, 0.4);
      if (soulT >= 1) { soulT = -1; soulJoined = true; soulGlint.visible = false; }
    }
    freed += ((soulJoined ? 1 : 0) - freed) * damp(3, dt);
    set.setFreedStar(freed);

    const counter = fx === "hurt";
    (counter ? foe.muzzle : wayfarer.staffTip).getWorldPosition(tip);
    const charge = counter ? attack * (1 - swing) : way.wind;
    casting.update(ambient, tip, counter ? wayChest() : foeAim(), counter ? foe.group.position : wayPos,
      counter ? foe.hue : fx === "ward" ? wardPane : toolPrimary, charge, fx === "nova", layout.portrait,
      counter ? { calm } : {
        accent: fx === "ward" ? wardEdge : toolAccent,
        core: toolCore,
        spin: style.tool.cast.spin,
        scale: style.tool.cast.scale,
        forwardOffset: style.tool.cast.forwardOffset,
        orbTilt: style.tool.cast.orbTilt,
        calm,
      });
    ward.update(dt, elapsed, wayPos, motion);
    nova.update(dt, camera.position);
    if (fx === "bolt" || fx === "ward" || fx === "hurt") {
      comets.update(flightStep(fxPrev, fxT, shots[fx].release), elapsed);
    }
    impacts.update(dt);
    sparks.update(dt, px);
    set.update(dt, ambient, motion, mood, px, wayPos, foe.group.visible ? foe.group.position : null);

    const bounds = SILHOUETTE[foeKind];
    wayfarer.staffTip.getWorldPosition(tip);
    foe.muzzle.getWorldPosition(aimAt);
    frameCamera(layout, lens, elapsed, calm, wayPos, tip, foe.group.position, aimAt,
      bounds.wing * (1 - wingRoom * 0.19), bounds.crown * (1 - wingRoom * 0.19));
    renderer.toneMappingExposure = 0.93 * (1 + mood.pulse * style.limits.exposurePulse) * (1 - mood.dim * 0.14);
    renderer.render(scene, camera);
    if (!shown) { shown = true; canvas.style.opacity = "1"; onReady?.(); }
  };

  const resize = () => {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight), aspect = w / h;
    layout = arenaLayout(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap, Math.sqrt(2_400_000 / (w * h))));
    renderer.setSize(w, h, false);
    wayfarer.group.scale.setScalar(1.1);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.getDrawingBufferSize(size);
    set.resize(size.x * mirrorScale, size.y * mirrorScale);
    set.frameSky(Math.atan2(layout.heightAtEye - layout.target, layout.dist), layout.portrait);
    px = size.y / (2 * HALF_FOV);
  };

  const wake = () => {
    if (running || lost || document.hidden || !onScreen) return;
    running = true; last = performance.now(); raf = requestAnimationFrame(frame);
  };
  const sleep = () => { running = false; cancelAnimationFrame(raf); };
  const onVisibility = () => { if (document.hidden) sleep(); else wake(); }; // no frames, no battery, while the tab is hidden
  const onContextLost = (e: Event) => { e.preventDefault(); lost = true; sleep(); onUnavailable(); };
  const resizer = new ResizeObserver(resize);
  const watcher = new IntersectionObserver((entries) => { onScreen = entries[entries.length - 1]?.isIntersecting ?? true; if (onScreen) wake(); else sleep(); });
  canvas.addEventListener("webglcontextlost", onContextLost);
  document.addEventListener("visibilitychange", onVisibility);
  resizer.observe(host);
  watcher.observe(host);
  resize();
  wake();

  return () => {
    sleep();
    resizer.disconnect();
    watcher.disconnect();
    canvas.removeEventListener("webglcontextlost", onContextLost);
    document.removeEventListener("visibilitychange", onVisibility);
    releaseShared(scene);
    Object.values(tex).forEach((t) => t.dispose());
    disposeTree(scene);
    set.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };
}
