/**
 * Tidegrove Sanctuary — the customizable Wayfarer: a young-adult fairy-tale traveller (about 6.6 heads tall) with a
 * sculpted, painted anime face, layered locks, a belted long coat, shoulder mantle and riding boots, jointed limbs and
 * draped cloth (6 skin tones, 5 hairstyles, 6 cloaks, 6 headgears, 6 tools, 4 emotes) — plus the shoulder AI familiar.
 * Head, hair, attire and gear are sculpted in the sibling `wayfarer-*.ts` modules; this file assembles and animates them.
 */
import * as THREE from "three";
import { DEFAULT_WAYFARER_PROFILE, WAYFARER_CLOAKS, type WayfarerEmote, type WayfarerHairStyle, type WayfarerHeadgear, type WayfarerPresentation, type WayfarerProfile, type WayfarerTool } from "@/contracts/avatar";
import { disposeTree, glowSprite, mesh, pivot, rnd, softDotTexture, toon } from "./sanctuary-kit";
import { BUILDS, RIG, bootTexture, buildFigure, drapeMantle, drapeSkirt, fabricFor, type Drape, type FigureMats } from "./wayfarer-attire";
import { faceGeometry, faceTexture, headGeometry, irisFor, onFace, type FaceMood } from "./wayfarer-face";
import { BEAD, TAU, clamp01 } from "./wayfarer-forms";
import { HEADGEAR, TOOLS, type GearMats } from "./wayfarer-gear";
import { browGeometry, buildHair, hairTexture } from "./wayfarer-hair";
import { beat as gesture, eyeAim, islandPosture, plantLeg, type IslandMotion } from "./wayfarer-posture";

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const EMOTE_SECONDS: Record<WayfarerEmote, number> = { wave: 2.6, reflect: 4.5, lantern: 2.6, celebrate: 2.2 };
const EMOTES = Object.keys(EMOTE_SECONDS) as WayfarerEmote[];
const EMOTE_BEATS = {
  wave: (t: number) => gesture(t, 0.08, 0.47, 1.85, 2.49),
  reflect: (t: number) => gesture(t, 0.06, 0.86, 3.56, 4.44),
  lantern: (t: number) => gesture(t, 0.21, 0.94, 1.76, 2.52),
  celebrate: (t: number) => gesture(t, 0.22, 0.56, 1.51, 2.12),
};
/** Tones pick up warm world light, so dyes are laid in a little under their swatch. */
const SWATCH = 0.76;

interface ScenePose { speed: number; air: number; vy: number; glide: number; crouch?: number; look?: THREE.Vector3 | null }
// Battle supplies Required<WayfarerPose> without island motion telemetry.
export type WayfarerPose = ScenePose | (ScenePose & IslandMotion);
export interface WayfarerRig { group: THREE.Group; carried: THREE.Group; staffTip: THREE.Object3D; portraitLift(): number; cast(): void; update(dt: number, time: number, pose: WayfarerPose): void; setProfile(profile: WayfarerProfile): void; playEmote(kind: WayfarerEmote): void; cancelEmote(): void; emote(): WayfarerEmote | null }

export function createWayfarer(profile: WayfarerProfile = DEFAULT_WAYFARER_PROFILE): WayfarerRig {
  const group = new THREE.Group(), body = pivot(group);
  const skin = new THREE.MeshLambertMaterial({ color: "#F8D3AE", emissive: "#F8D3AE", emissiveIntensity: 0.48 });
  const paint = new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const hair = new THREE.MeshPhongMaterial({ map: hairTexture(), specularMap: hairTexture(), shininess: 9 }), brow = toon("#4A3020");
  const coat = toon("#FFFFFF"), coatPlain = toon("#F1E6CE"), sleeve = toon("#FFFFFF"), skirt = toon("#FFFFFF"), mantle = toon("#FFFFFF");
  const lining = toon("#78A984", { side: THREE.BackSide }), cape = toon("#4D7E5C"), capeBoth = toon("#4D7E5C", { side: THREE.DoubleSide }), accent = toon("#78A984"), ribbon = toon("#78A984");
  const trim = toon("#E9B954", { emissive: "#7A4E00", emissiveIntensity: 0.3 }), gold = toon("#EDBB55", { emissive: "#7A4E00", emissiveIntensity: 0.4 }), gem = toon("#78A984", { emissive: "#78A984", emissiveIntensity: 0.55 });
  const leather = toon("#4C3024"), boot = toon("#E4E4E4", { map: bootTexture() }), leatherLight = toon("#A2744A"), sole = toon("#2C1E19"), trousers = toon("#3A3644"), cream = toon("#F6EBD3"), wood = toon("#9A6B42"), leaf = toon("#6FBF62");
  const keep = new Set<THREE.Material>([skin, paint, hair, brow, boot, coat, coatPlain, sleeve, skirt, mantle, lining, cape, capeBoth, accent, ribbon, trim, gold, gem, leather, leatherLight, sole, trousers, cream, wood, leaf]);
  const refill = (g: THREE.Group) => { for (const child of [...g.children]) { g.remove(child); disposeTree(child, keep); } };
  const warmGold = new THREE.Color("#FFC56B"), toolHue = new THREE.Color("#FFC56B"), porcelain = new THREE.Color("#FFEADF"), hsl = { h: 0, s: 0, l: 0 };
  const dye = (mat: THREE.MeshToonMaterial, hex: string, mul = SWATCH) => mat.color.set(hex).multiplyScalar(mul);
  const gear: GearMats = { gold, trim, ribbon, leaf, hood: capeBoth, hoodPlain: cape, wood };

  const cloth: FigureMats = { skin, boot, coat, coatPlain, sleeve, skirt, lining, mantle, cape, capeBoth, accent, trim, gold, leather, leatherLight, sole, trousers, cream, gem };
  let fig = buildFigure(body, cloth), [armL, armR] = fig.arms;
  const head = pivot(fig.neck, [0, RIG.headY, 0]);
  const skull = mesh(head, headGeometry(), skin), face = mesh(head, faceGeometry(), paint, [0, 0, 0], false);
  face.renderOrder = 2;
  const posture = islandPosture();
  let aimEyes = eyeAim(face.geometry);
  for (const sx of [-1, 1]) mesh(head, BEAD, skin, [sx * 0.098, -0.036, -0.006]).scale.set(0.012, 0.027, 0.018);
  const brows = mesh(head, browGeometry((sx, sy) => onFace(sx, sy)), brow, [0, 0, 0], false);
  const hairGroup = pivot(head), tail = pivot(head, [0, -0.045, -0.085]), hatGroup = pivot(head);

  // the tool rides in the right hand, kept upright in body space, and slides in the grip so its foot stays planted
  const staff = pivot(fig.grip), slide = pivot(staff), toolGroup = pivot(slide), staffTip = pivot(slide);
  const light = new THREE.PointLight("#FFC56B", 4.2, 8, 1.8), flare = glowSprite(staffTip, "#FFD98A", 0.9, [0, 0, 0], 0);
  staffTip.add(light);
  flare.visible = false;
  let tool = TOOLS.lantern_crook(toolGroup, gear), bobber: THREE.Object3D | null = null, twinkle: THREE.Sprite | null = null, bobBase = 0;

  const dots = (n: number, size: number, blending: THREE.Blending) => {
    const geo = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3), col = new THREE.BufferAttribute(new Float32Array(n * 4).fill(1), 4);
    geo.setAttribute("position", pos);
    geo.setAttribute("color", col);
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: softDotTexture(), size, vertexColors: true, transparent: true, depthWrite: false, blending, fog: false }));
    pts.frustumCulled = false;
    pts.visible = false;
    group.add(pts);
    return { pts, pos, col };
  };
  const FLIES = 16, PETALS = 26, flies = dots(FLIES, 0.17, THREE.AdditiveBlending), petals = dots(PETALS, 0.3, THREE.NormalBlending);
  for (let i = 0; i < FLIES; i += 1) flies.col.setXYZ(i, 1, 0.82 + rnd(i) * 0.12, 0.42);
  for (let i = 0; i < PETALS; i += 1) petals.col.setXYZ(i, 1, i % 4 === 3 ? 0.62 : 0.66 + rnd(i) * 0.14, i % 4 === 3 ? 0.66 : 0.14);

  const seen = { hair: "", hat: "", tool: "lantern_crook" as WayfarerTool, mood: "" as FaceMood | "", iris: "#8A5A2B", hood: false, build: "neutral" as WayfarerPresentation };
  const weight: Record<WayfarerEmote, number> = { wave: 0, reflect: 0, lantern: 0, celebrate: 0 };
  let phase = 0, castT = 9, land = 0, wasAir = false, lookYaw = 0, lookPitch = 0, blinkIn = 2.4, burstAge = 9, celebWas = -1, airW = 0;
  let trail = 0, trailV = 0, floatUp = 0, floatV = 0, swirl = 0, yawWas: number | null = null, gripSlide = 0;
  let blinks = 0, descent = 0;
  let emote: { kind: WayfarerEmote; t: number } | null = null;
  const mix = THREE.MathUtils.lerp, ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
  const drape: Drape = { time: 0, speed: 0, trail: 0, lift: 0, flare: 0, shear: 0, floor: 0, thigh: [0, 0], arm: [armL.root.quaternion, armR.root.quaternion], shoulderX: fig.shoulderX };
  /** Re-tailors the body, head and brows for a presentation; the head, hair, hat and tool carry over. */
  const tailor = (kind: WayfarerPresentation) => {
    const build = BUILDS[kind];
    head.removeFromParent();
    staff.removeFromParent();
    for (const child of [...body.children]) { body.remove(child); disposeTree(child, keep); }
    fig = buildFigure(body, cloth, build);
    [armL, armR] = fig.arms;
    fig.neck.add(head);
    fig.grip.add(staff);
    drape.arm = [armL.root.quaternion, armR.root.quaternion];
    drape.shoulderX = fig.shoulderX;
    for (const [m, geo] of [[skull, headGeometry(build.jaw)], [face, faceGeometry(build.jaw)], [brows, browGeometry((sx, sy) => onFace(sx, sy, 0.002, build.jaw), build.brow)]] as const) { m.geometry.dispose(); m.geometry = geo; }
    aimEyes = eyeAim(face.geometry);
  };
  const upright = new THREE.Quaternion(), lean = new THREE.Quaternion(), tilt = new THREE.Euler(), reach = new THREE.Vector3(), fore = new THREE.Vector3();

  const rig: WayfarerRig = {
    group, carried: staff, staffTip, portraitLift: () => body.position.y, cast: () => { castT = 0; },
    emote: () => emote?.kind ?? null,
    cancelEmote: () => { emote = null; },
    playEmote(kind) { emote = { kind, t: 0 }; celebWas = -1; },
    setProfile(p) {
      const cloak = WAYFARER_CLOAKS.find((c) => c.id === p.cloakId) ?? WAYFARER_CLOAKS[0], fabric = fabricFor(cloak);
      const covered = p.headgear === "sunhat" || p.headgear === "hood";
      const style: WayfarerHairStyle = ["windswept", "curly_crown", "long_flow", "short_crop", "braided_bun"].includes(p.hairStyle) ? p.hairStyle : "windswept";
      const hat: WayfarerHeadgear = p.headgear in HEADGEAR ? p.headgear : "blossom";
      const carried: WayfarerTool = p.tool in TOOLS ? p.tool : "lantern_crook";
      const frame: WayfarerPresentation = p.presentation && p.presentation in BUILDS ? p.presentation : "neutral";
      if (seen.build !== frame) { seen.build = frame; tailor(frame); }
      skin.color.set(p.skinTone);
      skin.color.lerp(porcelain, 0.22 * THREE.MathUtils.smoothstep(skin.color.getHSL(hsl).l, 0.5, 0.75)).multiplyScalar(0.77); // fair tones lean a touch toward porcelain; deep tones stay true
      skin.emissive.copy(skin.color);
      // A broad cool sheen lets dark dyes keep their strand detail in shadow.
      hair.color.set(p.hairColor);
      const dark = 1 - THREE.MathUtils.smoothstep(hair.color.getHSL(hsl).l, 0, 0.32);
      hair.color.lerp(new THREE.Color("#5C5B76"), dark * 0.23);
      hair.emissive.copy(hair.color).multiplyScalar(0.13);
      hair.specular.set("#615B77").multiplyScalar(0.29 + dark * 0.17);
      dye(brow, p.hairColor, 0.25).lerp(new THREE.Color("#3C2230"), 0.57);
      seen.iris = p.eyeColor && /^#[0-9a-f]{6}$/i.test(p.eyeColor) ? p.eyeColor.toUpperCase() : irisFor(p.hairColor);
      const fresh = !paint.map; // first dressing: the materials gain their maps, so their shaders must rebuild once
      seen.mood = "open";
      paint.map = faceTexture("open", seen.iris, BUILDS[frame].jaw);
      coat.map = fabric.bodice; sleeve.map = fabric.sleeve; skirt.map = fabric.skirt; mantle.map = fabric.mantle;
      for (const m of [paint, coat, sleeve, skirt, mantle]) { if (m !== paint) m.color.setScalar(SWATCH + 0.06); if (fresh) m.needsUpdate = true; }
      dye(coatPlain, fabric.coatHex, SWATCH + 0.06);
      dye(cape, cloak.primaryHex);
      dye(capeBoth, cloak.primaryHex);
      dye(lining, cloak.accentHex, 0.62);
      dye(accent, cloak.accentHex);
      dye(ribbon, cloak.accentHex);
      dye(gem, cloak.accentHex).lerp(new THREE.Color("#FFFFFF"), 0.25);
      gem.emissive.copy(gem.color);
      dye(trim, cloak.trimHex);
      trim.emissive.set(cloak.trimHex).multiplyScalar(0.22);
      if (seen.hair !== `${style}|${covered}`) { seen.hair = `${style}|${covered}`; refill(hairGroup); refill(tail); buildHair(style, covered, { root: hairGroup, tail, mat: hair, pin: gold }); }
      if (seen.hat !== hat) { seen.hat = hat; refill(hatGroup); ({ bobber, twinkle } = HEADGEAR[hat](hatGroup, gear)); bobBase = bobber?.position.y ?? 0; }
      seen.hood = hat === "hood";
      tail.visible = !seen.hood;
      fig.cowl.visible = seen.hood || style !== "long_flow";
      fig.cowlTip.visible = !seen.hood && style !== "long_flow";
      if (seen.tool !== carried) { seen.tool = carried; refill(toolGroup); tool = TOOLS[carried](toolGroup, gear); }
      staffTip.position.set(tool.tip[0], tool.tip[1], tool.tip[2]);
      toolHue.set(tool.hue);
    },
    update(dt, time, pose: ScenePose & IslandMotion) {
      const { air, vy, glide, calm = false } = pose, crouch = pose.crouch ?? 0, flying = air > 0.02, step = Math.min(dt, 1 / 30);
      const island = pose.strideSpeed !== undefined || pose.turn !== undefined || pose.calm !== undefined;
      const walk = island ? posture(dt, pose, group.scale.y, pose.speed, flying || !!emote || castT < 1.5, !!pose.look) : null;
      const speed = walk?.pace ?? pose.speed, idle = 1 - Math.min(1, speed * 4);
      if (calm) time = 0;
      if (wasAir && !flying) land = 1;
      wasAir = flying;
      land = Math.max(0, land - dt * 5);
      const tuck = walk && vy < 0 ? THREE.MathUtils.smoothstep(air, 0.04, 0.36) : 1;
      airW += ((flying ? tuck : 0) - airW) * ease(14, dt);
      phase = walk?.phase ?? phase + dt * (11 + glide * 2.5) * speed;
      castT += dt;

      if (emote) {
        emote.t += dt;
        if (emote.t >= EMOTE_SECONDS[emote.kind] || (emote.kind === "reflect" && (pose.speed > 0.1 || flying || crouch > 0.05))) emote = null;
      }
      const et = emote?.t ?? 0;
      for (const kind of EMOTES) {
        const active = emote?.kind === kind;
        const on = active && et < EMOTE_SECONDS[kind] - 0.3;
        if (walk) {
          const target = active ? EMOTE_BEATS[kind](et) : 0;
          weight[kind] += (target - weight[kind]) * ease(active ? 22 : 12, dt);
        } else weight[kind] += ((on ? 1 : 0) - weight[kind]) * ease(on ? 7 : kind === "reflect" ? 14 : 8, dt);
      }
      const { wave, reflect: sit, lantern: lift, celebrate: cheer } = weight;
      const joy = Math.max(walk ? wave * gesture(et, 0.4, 0.68, 1.32, 1.7) : wave, cheer);
      const cu = emote?.kind === "celebrate" ? et / EMOTE_SECONDS.celebrate : -1;
      const takeoff = walk ? 0.19 : 0.14, touchdown = walk ? 0.53 : 0.76;
      const arcT = clamp01((cu - takeoff) / (touchdown - takeoff));
      // A second emote may arrive mid-leap. Finish descending instead of
      // snapping to the ground when its clock replaces the celebration.
      descent = calm ? 0 : Math.max(4 * arcT * (1 - arcT), descent - dt * 5.5);
      const hop = walk ? descent : Math.sin(Math.PI * arcT);
      const twirl = walk || cu < 0 ? 0 : THREE.MathUtils.smootherstep(clamp01((cu - 0.1) / 0.7), 0, 1) * TAU * 2;
      const dip = walk ? (gesture(cu, 0, 0.12, 0.13, takeoff) + gesture(cu, touchdown, 0.59, 0.6, 0.72)) * (calm ? 0.2 : 1)
        : cu < 0 ? 0 : cu < 0.14 ? THREE.MathUtils.smoothstep(cu, 0, 0.12) * 0.9 : cu > 0.76 ? Math.sin(Math.PI * clamp01((cu - 0.76) / 0.18)) * 0.8 : -hop * 0.4;
      if (!calm && ((celebWas < takeoff && cu >= takeoff) || (celebWas < touchdown && cu >= touchdown))) burstAge = 0;
      celebWas = cu;

      // On the island, lean above the hips so weight transfer never tilts the floor.
      const c = Math.min(1, castT / 1.5), raise = c < 1 ? Math.sin(Math.PI * c) ** 0.6 : 0;
      const spin = calm ? 0 : (c < 1 ? THREE.MathUtils.smootherstep(c, 0, 1) * TAU : 0) + twirl;
      const gait = flying ? 0.3 : 1, swing = (walk?.swing ?? Math.sin(phase) * speed) * gait;
      const breath = Math.sin(time * 2.1), sway = walk?.shift ?? Math.sin(time * 0.85) * idle * (1 - sit);
      const landing = walk ? gesture(1 - land, 0, 0.3, 0.36, 1) : land;
      const squat = Math.min(1, crouch + landing * 0.55 + Math.max(0, dip) * 0.6) * (1 - sit);
      if (walk) {
        const rise = (calm ? 0 : raise * 0.28) + hop * 0.36;
        body.position.set(0.026 * sway + 0.019 * walk.sway * gait - wave * 0.02,
          walk.height * (1 - airW) + breath * 0.003 + rise - sit * 0.68 - squat * 0.14, -sit * 0.1 - squat * 0.055);
        body.rotation.set(0, spin, 0);
        body.scale.setScalar(1);
        fig.spine.rotation.set(0.015 * breath + speed * 0.085 + glide * 0.15 + squat * 0.25 + sit * 0.085 - lift * 0.085 - raise * 0.1 + walk.check * 0.065,
          -swing * 0.14 + walk.turn * 0.13 + lookYaw * 0.21 - wave * 0.18 - lift * 0.19,
          -sway * 0.04 + walk.sway * 0.02 - walk.turn * speed * 0.115 + wave * 0.07 + lift * 0.065);
      } else {
        const stretch = (flying ? THREE.MathUtils.clamp(vy * 0.018, -0.035, 0.07) : -land * 0.045 - crouch * 0.05) - dip * 0.05;
        const bob = flying ? 0 : (0.5 + 0.5 * Math.cos(phase * 2)) * speed * (0.03 + glide * 0.022);
        body.position.set(sway * 0.012, bob + breath * 0.003 + raise * 0.3 + hop * 0.55 - sit * (0.7 - Math.sin(time * 1.5) * 0.006) - squat * 0.11, -sit * 0.1);
        body.scale.set(1 - stretch * 0.4, 1 + stretch, 1 - stretch * 0.4);
        body.rotation.set(speed * 0.07 + glide * 0.15 + squat * 0.1 - sit * 0.02, spin, swing * 0.03 + sway * 0.022 + Math.sin(et * 9) * wave * 0.02);
        fig.spine.rotation.set(breath * 0.01 - speed * 0.025 + sit * 0.05 - lift * 0.07 - raise * 0.1 + squat * 0.12, -swing * 0.15 + sway * 0.03, -sway * 0.03 - swing * 0.015);
      }
      fig.chest.scale.set(1 + breath * 0.012, 1, 1 + breath * 0.02);

      // ── head: breath, look-at, emote tilts; the face paint swaps for blinks, joy and calm
      let wantYaw = 0, wantPitch = 0;
      if (pose.look && (walk ? speed < 0.78 : idle > 0.5) && !flying && sit < 0.3 && cu < 0) {
        const dx = pose.look.x - group.position.x, dz = pose.look.z - group.position.z, d = Math.hypot(dx, dz), yaw = wrapAngle(Math.atan2(dx, dz) - group.rotation.y);
        if (d > 0.5 && Math.abs(yaw) < 1.9) {
          wantYaw = THREE.MathUtils.clamp(yaw * 0.6, -0.6, 0.6);
          wantPitch = THREE.MathUtils.clamp(Math.atan2(group.position.y + RIG.eyeY * group.scale.y - pose.look.y, d) * 0.5, -0.22, 0.3);
        }
      }
      if (walk) {
        const attention = (1 - THREE.MathUtils.smoothstep(speed, 0.13, 0.78)) * (1 - lift) * (1 - raise);
        wantYaw = wantYaw * attention + walk.turn * 0.24 + walk.glance - lift * 0.31;
        wantPitch = wantPitch * attention + walk.pitch - lift * 0.37 - 0.11 * cheer + squat * 0.07;
      }
      lookYaw += (wantYaw - lookYaw) * ease(walk ? 6.5 : 4.5, dt);
      lookPitch += (wantPitch - lookPitch) * ease(walk ? 6.5 : 4.5, dt);
      if (walk) {
        const nod = wave * gesture(et, 0.17, 0.37, 0.41, 0.74) + sit * (1 - gesture(et, 1.6, 2.8, 3.75, 4.4));
        fig.neck.rotation.set(lookPitch + sit * 0.095 + nod * 0.12 - speed * 0.055 - glide * 0.11 - airW * 0.09 - raise * 0.15,
          lookYaw + swing * 0.115 + wave * 0.18, -walk.listen * 0.104 - walk.turn * 0.06 + wave * 0.08 - lift * 0.09 - 0.045 * sway);
      } else {
        fig.neck.rotation.set(Math.sin(time * 1.3) * 0.02 - speed * 0.04 - glide * 0.1 - airW * 0.08 + lookPitch + sit * 0.14 - lift * 0.28 - cheer * 0.16 - raise * 0.12,
          Math.sin(time * 0.7) * 0.06 * idle * (1 - Math.min(1, Math.abs(lookYaw) * 3)) + lookYaw + swing * 0.08,
          -sway * 0.03 + Math.sin(et * 9 + 0.5) * wave * 0.07 + wave * 0.08);
      }
      blinkIn -= dt;
      if (blinkIn < 0) blinkIn = 2.3 + (walk ? rnd(++blinks + 0.37) : Math.random()) * 3;
      const mood: FaceMood = joy > 0.45 ? "joy" : sit > 0.45 || blinkIn < 0.12 ? "closed"
        : raise > 0.14 || speed > 0.75 ? "focus" : lift > 0.38 || (walk && walk.check > 0.76) ? "wonder" : "open";
      if (walk) {
        const open = mood !== "closed" && mood !== "joy";
        aimEyes(open ? (wantYaw - lookYaw) * 2 + wantYaw * 0.76 : 0, open ? (wantPitch - lookPitch) * 2 + wantPitch : 0, dt);
        brows.rotation.z = walk.listen * 0.034 - walk.check * 0.024;
      }
      if (mood !== seen.mood) { seen.mood = mood; paint.map = faceTexture(mood, seen.iris, BUILDS[seen.build].jaw); }
      brows.position.y = joy * 0.004 + lift * 0.006 - raise * 0.006 - (mood === "closed" ? 0.0015 : 0);
      if (walk) brows.position.y += walk.listen * 0.003 + wave * 0.002 + walk.check * 0.004 - speed * 0.0015;

      // ── legs: hip, knee and ankle through the stride; a leap, a crouch, a kneel
      fig.legs.forEach((leg, i) => {
        const p = phase + i * Math.PI, fwd = Math.cos(p), reachAmp = (0.6 + glide * 0.22) * speed * gait;
        let hip = -Math.sin(p) * reachAmp - speed * 0.07, knee = speed * gait * (0.18 + (0.95 + glide * 0.4) * Math.max(0, fwd) ** 1.3), ankle = 0;
        hip += -squat * 0.6 - raise * (i ? -0.1 : 0.55) - hop * (0.3 + i * 0.45);
        knee += squat * 1.2 + raise * (i ? 0.15 : 1) + hop * (0.6 + i * 0.6);
        hip = mix(hip, i ? 0.32 - Math.max(0, vy) * 0.03 : -0.78, airW);
        knee = mix(knee, i ? 0.6 : 1.3, airW);
        ankle = -(hip + knee) * 0.62 + (raise + airW + hop) * 0.5;
        leg.root.rotation.set(mix(hip, -1.25, sit), (i ? -1 : 1) * (0.03 + sit * 0.16 + sway * 0.01), 0);
        leg.mid.rotation.x = mix(knee, 2.82, sit);
        leg.end.rotation.x = mix(THREE.MathUtils.clamp(ankle, -0.6, 0.9), 1.2, sit);
        if (walk) plantLeg(leg, walk, i ? -1 : 1, body, sit, Math.max(airW, hop, calm ? 0 : raise));
        drape.thigh[i] = leg.root.rotation.x;
      });

      // ── arms: the left swings free (waves, balances, rests on the knee); the right carries the tool
      let lx = swing * 0.55 - raise * 0.5 + glide * 0.55 + sway * 0.02, lz = 0.09 + breath * 0.006 + glide * 0.28 + raise * 1.05 + airW * 0.5 + lift * 0.3;
      let le = -(0.2 + speed * 0.42 + glide * 0.3 + Math.max(0, -Math.sin(phase)) * speed * 0.45 + raise * 0.3 + airW * 0.35), lf = 0;
      if (walk) {
        // The greeting opens with the palm, sweeps twice and settles at the wrist.
        const sweep = calm ? 0 : gesture(et, 0.36, 0.61, 0.66, 0.91) - gesture(et, 0.68, 0.93, 1, 1.26)
          + 0.77 * gesture(et, 1.05, 1.34, 1.39, 1.69) - 0.48 * gesture(et, 1.45, 1.72, 1.75, 2.04);
        lx = mix(lx + speed * 0.11 - walk.check * 0.28, -0.32, wave);
        lz = mix(lz + Math.abs(walk.turn) * 0.14, 1.11 + sweep * 0.075, wave);
        le = mix(-0.21 - speed * 0.68 + swing * 0.21 - walk.check * 0.69 - lift * 0.64 - airW * 0.42, -0.26, wave);
        lf = wave * (1.56 + sweep * 0.34);
        armL.end.rotation.set(-0.15 * wave, -wave * 0.58, wave * (0.18 + sweep * 0.28));
      } else {
        lx = mix(lx, -0.25, wave); lz = mix(lz, 1.2, wave); le = mix(le, -0.1, wave); lf = mix(lf, 1.25 + Math.sin(et * 10.5) * 0.36, wave);
      }
      lx = mix(lx, -0.46, sit); lz = mix(lz, 0.1, sit); le = mix(le, -0.95, sit);
      lx = mix(lx, -0.3, cheer); lz = mix(lz, walk ? 2.26 + 0.34 * hop - dip * 0.29 : 2.5 + Math.sin(et * 14) * 0.08, cheer); le = mix(le, -0.15, cheer); lf = mix(lf, 0.15, cheer);
      armL.root.rotation.set(lx, 0, lz);
      armL.mid.rotation.set(le, 0, lf);
      const high = Math.min(1, raise + lift + cheer), wand = tool.foot === 0;
      let rx = -0.12 - swing * 0.1 + glide * 0.1, rz = -0.2 - airW * 0.12, re = -0.98 - Math.sin(phase * 2) * speed * 0.05;
      if (walk) {
        rx -= swing * 0.23 + walk.check * 0.19;
        rz -= 0.085 + lift * 0.17;
        re -= 0.12 + walk.check * 0.23 + 0.21 * walk.running + swing * 0.085;
      }
      rx = mix(rx, -0.34, sit); re = mix(re, -1.25, sit);
      if (walk) {
        // Lift the wand overhead. A full-length staff needs a wider elbow
        // and a higher grip to present the light beside the face.
        const present = wand ? -2.13 : -1.78;
        rx = mix(rx, mix(present, wand ? -1.78 : -1.24, cheer) - raise * 0.42, high);
        rz = mix(rz, -0.44 - cheer * 0.48, high);
      } else {
        rx = mix(rx, -2.55, high);
        rz = mix(rz, -0.12, high);
      }
      re = mix(re, -0.22, high);
      armR.root.rotation.set(rx, 0, rz);
      armR.mid.rotation.set(re, 0, 0);
      // upright tool: undo the hand's orientation, add a walking-stick lean, and slide the grip so the foot rests on the ground
      upright.copy(fig.spine.quaternion).multiply(armR.root.quaternion).multiply(armR.mid.quaternion).invert();
      fore.set(0, -(RIG.forearm + 0.04), 0.014).applyQuaternion(armR.mid.quaternion);
      reach.set(0, -RIG.upperArm, 0).add(fore).applyQuaternion(armR.root.quaternion);
      reach.set(-fig.shoulderX + reach.x, RIG.shoulderY - RIG.spineY + reach.y, reach.z + (walk ? armR.root.position.z : 0)).applyQuaternion(fig.spine.quaternion);
      const handY = body.position.y + body.scale.y * (RIG.spineY + reach.y) - reach.z * Math.sin(body.rotation.x);
      if (walk) {
        // The long tools plant with the opposite boot, then travel clear on
        // recovery. A wand stays in the palm. Carry either outboard at speed.
        const carry = Math.max(high, walk.running, airW, glide);
        const footZ = 0.235 + walk.left.z - sit * 0.04;
        const plantPitch = Math.atan2(reach.z - footZ, Math.max(0.2, handY));
        const pitch = wand ? 0.43 - high * 0.26 - swing * 0.15 : mix(plantPitch, 0.12 + speed * 0.29 - swing * 0.09 - 0.34 * (lift + cheer), carry);
        const roll = wand ? 0.49 - high * 0.26 : 0.035 + carry * 0.078;
        lean.setFromEuler(tilt.set(pitch, 0, roll));
        const clearance = 0.012 + walk.left.lift * (1 - carry) + carry * 0.083 + hop * 0.22
          + (lift + cheer) * (0.06 + (1.08 - tool.tip[1]) * 0.5);
        const contact = tool.foot - (handY - clearance) / (Math.cos(pitch) * Math.cos(roll));
        gripSlide = wand ? 0 : THREE.MathUtils.clamp(contact, -0.055 * (1 - carry) - 0.53 * (lift + cheer), 0.85);
      } else {
        lean.setFromEuler(tilt.set((wand ? 0.42 * (1 - high) : 0.05) + speed * 0.09 + Math.sin(phase) * speed * 0.05 - body.rotation.x, 0, (wand ? 0.5 * (1 - high) : 0.035) + sway * 0.01));
        const planted = wand ? 0 : THREE.MathUtils.clamp(tool.foot - handY, -0.03, 0.85) * (1 - airW) * (1 - Math.min(1, raise * 3));
        gripSlide += (planted - gripSlide) * ease(16, dt);
      }
      staff.quaternion.copy(upright).multiply(lean);
      slide.position.y = gripSlide;

      // ── cloth: springy trail, float and spin flare for the coat tails, mantle and long hair
      const yawNow = group.rotation.y + spin, yawRate = yawWas === null || dt <= 0 ? 0 : THREE.MathUtils.clamp(wrapAngle(yawNow - yawWas) / dt, -14, 14);
      yawWas = yawNow;
      swirl += ((calm ? 0 : yawRate) - swirl) * ease(8, dt);
      trailV += ((speed * (0.55 + 0.45 * glide) + airW * 0.1 - trail) * 70 - trailV * 9) * step;
      trail += trailV * step;
      floatV += (((flying ? THREE.MathUtils.clamp(-vy * 0.11, -0.3, 0.9) + 0.12 : hop * 0.6 - land * 0.5) - floatUp) * 90 - floatV * 10) * step;
      floatUp += floatV * step;
      drape.time = time; drape.speed = speed; drape.trail = trail; drape.lift = floatUp;
      drape.flare = Math.min(1, (swirl / 8) ** 2) + glide * 0.08;
      drape.shear = THREE.MathUtils.clamp(-swirl * 0.1, -1, 1);
      drape.floor = flying ? -9 : -body.position.y / body.scale.y;
      drapeSkirt(fig.skirt, drape);
      drapeMantle(fig.mantle, drape);
      tail.rotation.set(trail * 0.3 - floatUp * 0.25 + Math.sin(time * 1.2) * 0.012 - fig.neck.rotation.x * 0.8, -lookYaw * 0.8, drape.shear * 0.25 - fig.neck.rotation.z);
      fig.cowlTip.rotation.x = trail * 0.12;
      if (bobber) { bobber.position.y = bobBase + Math.sin(time * 1.6) * 0.004; bobber.rotation.z = Math.sin(time * 2.3) * 0.05 - swing * 0.08 + (seen.hat === "sprout_leaf" ? -0.16 : 0); }
      if (twinkle) { twinkle.material.opacity = 0.45 + 0.4 * Math.sin(time * 3.3) * Math.sin(time * 1.9); twinkle.scale.setScalar(0.12 + 0.035 * Math.sin(time * 2.7)); }

      const beat = calm ? 0 : Math.sin(et * 5), boost = raise * 1.4 + lift * (0.75 + beat * 0.25);
      tool.tick(calm ? 0 : time, calm ? 0 : speed, calm ? 0 : vy, phase);
      tool.halo.scale.setScalar(tool.haloSize * (1 + boost * 0.72 + Math.sin(time * 4) * 0.06));
      tool.core.emissiveIntensity = tool.coreGlow + boost * 1.1;
      light.color.copy(warmGold).lerp(toolHue, 0.3 * (1 - lift));
      light.intensity = 3.2 + raise * 26 + lift * (1.8 + beat * 0.8);
      light.distance = 8 + lift * 8;
      flare.visible = lift > 0.02;
      flare.scale.setScalar(Math.max(0.01, lift * (0.95 + beat * 0.22)));
      flare.material.opacity = lift * 0.22;

      flies.pts.visible = !calm && sit > 0.01;
      if (flies.pts.visible) {
        for (let i = 0; i < FLIES; i += 1) {
          const a = (i / FLIES) * TAU + time * 0.9, r = 0.8 + Math.sin(time * 1.3 + i) * 0.09;
          flies.pos.setXYZ(i, Math.cos(a) * r, 0.5 + Math.sin(time * 1.7 + i * 1.9) * 0.24, Math.sin(a) * r);
          flies.col.setW(i, sit * (0.6 + 0.4 * Math.sin(time * 4 + i * 2.3)));
        }
        flies.pos.needsUpdate = flies.col.needsUpdate = true;
      }
      burstAge += dt;
      petals.pts.visible = !calm && burstAge < 1.3;
      if (petals.pts.visible) {
        for (let i = 0; i < PETALS; i += 1) {
          const a = rnd(i + 0.5) * TAU, out = (0.5 + rnd(i + 1.5) * 1.1) * (1 - Math.exp(-3 * burstAge));
          petals.pos.setXYZ(i, Math.cos(a) * out, Math.max(0.04, 0.1 + (1.5 + rnd(i + 2.5) * 1.5) * burstAge - 3.2 * burstAge * burstAge), Math.sin(a) * out);
          petals.col.setW(i, clamp01(1 - burstAge / 1.3));
        }
        petals.pos.needsUpdate = petals.col.needsUpdate = true;
      }
    },
  };
  rig.setProfile(profile);
  return rig;
}

/** The shoulder familiar now lives in its own module as an articulated, living companion. */
export { createFamiliar, type Familiar } from "./sanctuary-familiar";
