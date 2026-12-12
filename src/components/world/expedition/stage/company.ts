import * as THREE from "three";
import { DEFAULT_WAYFARER_PROFILE, type WayfarerProfile } from "@/contracts/avatar";
import type { ExpeditionView } from "@/contracts/expedition";
import { createWayfarer } from "../../sanctuary-wayfarer";
import { glowMat, glowSprite, mesh, pivot } from "../../sanctuary-kit";
import { createBattleSet } from "../../battle/battle-set";
import { createFoe } from "../../battle/battle-foes";
import { createComets, createFxTextures, createImpacts, createSparks, smooth, WATER_Y } from "../../battle/battle-fx";
import { brassCarapace, createStation, dressShore } from "./shore";
import type { ExpeditionStageProps } from "./ExpeditionStage";

const PARTNER: WayfarerProfile = {
  ...DEFAULT_WAYFARER_PROFILE,
  skinTone: "#995F46", cloakId: "terracotta_clay", hairStyle: "braided_bun", hairColor: "#EFBE88",
  headgear: "blossom", tool: "copper_wand", presentation: "female", customized: true,
};

const GOLD = new THREE.Color("#FFCC67"), ICE = new THREE.Color("#9CF5FF");
const mix = THREE.MathUtils.lerp;
const TAN = Math.tan(Math.PI / 10);

// Pick up a little reflected light from the glass floor along the silhouette.
function prepareHero(root: THREE.Group) {
  root.traverse((node) => {
    // The near rank is mostly below the mirrored frustum. Keep its fine
    // embroidery, hair and face meshes out of the reflection pass.
    if (!(node instanceof THREE.Mesh)) return;
    node.layers.set(1);
    if (!(node.material instanceof THREE.MeshToonMaterial)) return;
    node.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
        float rim = 1. - saturate(dot(normal, normalize(vViewPosition)));
        outgoingLight += vec3(.16, .36, .72) * pow(rim, 2.6) * (.56 + .44 * normal.y);
        #include <opaque_fragment>
      `);
    };
  });
}

// The two players have no exchanged appearance or account data.
export function createCompany(scene: THREE.Scene, first: ExpeditionStageProps) {
  const { mission, mode } = first.expedition.config;
  const peaceful = mode === "peaceful";
  const camera = new THREE.PerspectiveCamera(36, 2, 0.1, 700);
  camera.layers.enable(1);
  scene.onBeforeRender = (_renderer, _scene, view) => {
    if (view !== camera) view.layers.disable(1);
  };
  const pool = createBattleSet(scene, true);
  const shore = dressShore(scene, mission);
  const tex = createFxTextures(), sparks = createSparks(scene);
  const comets = createComets(scene, sparks, tex), impacts = createImpacts(scene, tex);
  const party = [first.wayfarer, PARTNER].map((profile) => {
    const hero = createWayfarer(profile);
    prepareHero(hero.group);
    scene.add(hero.group);
    const light = hero.staffTip.children.find((o) => o instanceof THREE.PointLight);
    return { hero, light, home: new THREE.Vector3(), bow: new THREE.Vector3(), yaw: 0, scale: 1, bowScale: 1, bowYaw: 0 };
  });

  const targets = first.expedition.targets.map((target, i) => {
    const kind = target.guardian ? (mission === "ferry" ? "keeper" : "stag") : i === 0 ? "wisp" : "moth";
    const foe = peaceful ? null : createFoe(kind, sparks, first.wayfarer);
    if (foe && mission === "gears" && kind === "moth") brassCarapace(foe);
    const station = peaceful ? createStation(mission, i) : null;
    const actor = station ?? foe;
    if (!actor) throw new Error("Missing expedition target rig");
    scene.add(actor.group);
    const home = new THREE.Vector3();
    const seal = pivot(scene);
    const halo = glowMat("#FFE179", 1, tex.sigil);
    const rune = mesh(seal, new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), halo);
    const rim = new THREE.Mesh(new THREE.RingGeometry(0.952, 1, 80).rotateX(-Math.PI / 2), glowMat("#FFDB83"));
    seal.add(rim);
    const jewel = glowSprite(scene, "#FFF1A2", 0.72);
    jewel.material.map = tex.glint;
    const size = peaceful ? 0.89 : { wisp: 0.86, moth: mission === "gears" ? 0.83 : 0.72, keeper: 0.82, stag: 0.95 }[kind];
    return {
      id: target.id, home, actor, foe, station, halo, seal, rim, rune, jewel,
      size, scale: 1, yaw: 0, hit: false, counter: false, caster: 0, progress: 1 - target.hp / target.maxHp,
    };
  });

  let previous = first.expedition, profile = first.wayfarer;
  let pitch = 0, portrait = 0, px = 400;
  let time = 0, age = Infinity;
  let hurt = false;
  const face = new THREE.Vector3(), at = new THREE.Vector3(), gaze = new THREE.Vector3();
  const cameraHome = new THREE.Vector3();
  const mood = { aurora: 0.6, gold: 0, dim: 0, pulse: 0, inlay: 0.32, gather: 0 };

  function resize(width: number, height: number, dpr: number) {
    const aspect = width / height;
    const span = Math.min(aspect, 2.65);
    // Switch both ranks together. Interpolating here would put the rear
    // Wayfarer directly in front of the first target at tablet widths.
    portrait = aspect < 1.78 ? 1 : 0;
    pitch = mix(0.3, 0.48, portrait);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    cameraHome.set(0, mix(3.66, 5.12, portrait), 9);
    pool.frameSky(pitch, portrait);
    pool.resize(width * dpr * 0.53, height * dpr * 0.53);
    px = height * dpr / (2 * TAN);
    // Intersect a screen-space sightline with the pool. Preserve real perspective
    // (including the cast paths and reflections) while staggering the two ranks.
    function place(out: THREE.Vector3, x: number, y: number) {
      const down = (y * 2 - 1) * TAN;
      const depth = (cameraHome.y - WATER_Y) / (Math.sin(pitch) + down * Math.cos(pitch));
      out.set((x * 2 - 1) * depth * TAN * span, WATER_Y, cameraHome.z - depth * (Math.cos(pitch) - down * Math.sin(pitch)));
      return depth;
    }
    party.forEach((p, i) => {
      const depth = place(p.home, mix(i ? 0.132 : 0.277, i ? 0.692 : 0.302, portrait),
        mix(i ? 0.69 : 0.851, i ? 0.897 : 0.934, portrait));
      p.yaw = mix(i ? 0.92 : 1.79, i ? -2.43 : 2.52, portrait);
      const fraction = mix(i ? 0.472 : 0.55, i ? 0.361 : 0.399, portrait);
      p.scale = depth * TAN * fraction * Math.min(1, aspect / 0.92);
      const side = (i ? 1 : -1) * (portrait ? 1 : -1);
      const bowDepth = place(p.bow, 0.5 + side * mix(0.099, 0.142, portrait), 0.828);
      p.bowYaw = -side * 0.3;
      p.bowScale = bowDepth * TAN * Math.min(0.526, 0.42 * aspect);
    });
    targets.forEach((t, i) => {
      const slot = targets.length === 2 && i === 1 ? 2 : i;
      const x = mix([0.447, 0.644, mission === "ferry" && !peaceful ? 0.822 : 0.862][slot], [0.187, 0.492, mission === "ferry" && !peaceful ? 0.788 : 0.803][slot], portrait);
      const y = mix([0.722, 0.59, 0.772][slot], [0.55, 0.56, 0.567][slot], portrait);
      const depth = place(t.home, x, y);
      t.yaw = t.foe ? mix(-Math.PI / 2 + t.foe.turn + 0.18, (1 - slot) * 0.37, portrait) : (0.5 - x) * 0.85;
      const extent = Math.min(span * mix(0.18, 0.282, portrait), portrait ? 0.35 : 0.435);
      t.scale = t.size * extent * TAN * depth;
      t.seal.position.copy(t.home);
      t.seal.position.y += peaceful ? 0.1 : 0.023;
      t.seal.scale.setScalar(extent * TAN * depth * (peaceful ? 0.956 : 0.872));
    });
    shore.frame(portrait);
  }

  // Use generous screen-space ellipses. Tiny antennae, moving wings and the
  // transparent spaces in a waterwheel should all be easy to tap.
  function pick(room: ExpeditionView, x: number, y: number, w: number, h: number) {
    if (room.status !== "active" || room.phase !== "find" || room.you.ready) return null;
    let picked = null, closest = 1;
    for (const [i, t] of targets.entries()) {
      if (!room.targets[i].hp) continue;
      at.copy(t.home).project(camera);
      const bottom = (1 - at.y) * h / 2;
      at.copy(t.home);
      at.y += 2.4 * t.scale;
      at.project(camera);
      const top = (1 - at.y) * h / 2;
      const dx = (x - (1 + at.x) * w / 2) / Math.max(22, (bottom - top) * (t.foe && i > 0 ? 0.665 : 0.53));
      const dy = (y - (top + bottom) / 2) / Math.max(22, (bottom - top) * 0.66);
      const score = dx * dx + dy * dy;
      if (score < closest) { picked = t.id; closest = score; }
    }
    return picked;
  }

  function resolveTurn(room: ExpeditionView, quiet: boolean) {
    const seats = [previous.you, previous.partner];
    age = 0;
    hurt = !peaceful && !!room.team && room.team.hp !== previous.team?.hp;
    comets.clear();
    party.forEach(({ hero }) => { if (!quiet) hero.playEmote("lantern"); });
    targets.forEach((t, i) => {
      t.hit = room.targets[i].hp < previous.targets[i].hp;
      const caster = seats.findIndex((s) => s?.target === t.id);
      t.caster = caster < 0 ? i % 2 : caster;
      t.counter = hurt && room.targets[i].hp > 0 && !seats.some((s) => s?.target === t.id && s.tactic === "guard");
    });
  }

  function animate(props: ExpeditionStageProps, dt: number, still: boolean, hover: string | null) {
    const room = props.expedition;
    const quiet = still || props.quiet;
    const motion = still ? 0 : quiet ? 0.26 : 1;
    if (profile !== props.wayfarer) {
      profile = props.wayfarer;
      party[0].hero.setProfile(profile);
      prepareHero(party[0].hero.group);
    }
    if (room !== previous) {
      if (room.turn !== previous.turn || room.team?.hp !== previous.team?.hp || (room.status === "finished" && previous.status !== "finished")
          || room.targets.some((t, i) => t.hp !== previous.targets[i].hp)) resolveTurn(room, quiet);
      previous = room;
    }
    const before = age;
    age = still ? Infinity : age + dt;
    time += dt * motion;
    const crossed = (t: number) => before < t && age >= t;
    const won = room.status === "finished";
    const victory = won ? smooth((age - 0.75) / 1.6) : 0;
    if (quiet) {
      comets.clear();
      impacts.clear();
      if (still) sparks.clear();
    }
    const bow = peaceful ? 0 : victory;
    const focus = targets.find((t) => t.id === props.selected) ?? targets[0];
    if (focus && !won) {
      gaze.copy(focus.home);
      gaze.y += 1.27 * focus.scale;
    } else gaze.set(0, 3, -4);

    const cast = smooth(age / 0.34) * (1 - smooth((age - 0.42) / 0.57));
    const recoil = hurt ? Math.sin(Math.PI * smooth((age - 1.37) / 0.5)) : 0;
    for (const [i, p] of party.entries()) {
      const { hero } = p;
      if (quiet) hero.cancelEmote();
      else if (won && crossed(1.13 + i * 0.23)) hero.playEmote("celebrate");
      else if (!won && crossed(0.87)) hero.cancelEmote();
      const thrust = quiet || peaceful ? 0 : cast * 0.16 - recoil * 0.23;
      hero.group.position.lerpVectors(p.home, p.bow, bow);
      hero.group.scale.setScalar(mix(p.scale, p.bowScale, bow));
      hero.group.position.x += Math.sin(p.yaw) * thrust;
      hero.group.position.z += Math.cos(p.yaw) * thrust;
      hero.group.rotation.set(0, mix(p.yaw, p.bowYaw, bow), -0.55 * thrust, "ZYX");
      hero.update(dt * motion, time + i * 1.7, { speed: 0, air: 0, vy: 0, glide: 0, crouch: quiet ? 0 : recoil * 0.6, look: won ? null : gaze });
      if (p.light) p.light.intensity *= 0.74;
    }
    face.copy(party[0].hero.group.position);
    face.y += 1.3 * party[0].hero.group.scale.x;
    if (!quiet && crossed(1.4) && hurt) {
      for (const { hero } of party) {
        at.copy(hero.group.position);
        at.y += 1.15 * hero.group.scale.x;
        impacts.pop(at, ICE, 0.66);
      }
    }

    targets.forEach((t, i) => {
      const { station, actor, foe, home, halo, rune, rim, jewel } = t;
      const target = room.targets[i], done = target.hp === 0;
      const since = t.hit ? age - (quiet ? 0 : 0.72) : Infinity;
      const finish = done ? smooth(since / (quiet ? 0.35 : 0.94)) : 0;
      const flinch = t.hit && !quiet && since >= 0 ? Math.exp(-since * 5) : 0;
      const attack = t.counter && !quiet ? smooth((age - 0.74) / 0.34) * (1 - smooth((age - 1.08) / 0.41)) : 0;
      const release = attack ? Math.sin(Math.PI * smooth((age - 1.01) / 0.42)) : 0;
      const selected = props.selected === t.id && !done;
      const hovered = hover === t.id && !done && room.phase === "find" && !room.you.ready && room.status === "active";
      const glow = t.hit ? Math.sin(Math.PI * smooth(since / 0.95)) : 0;
      const power = selected ? 1 : hovered ? 0.63 : done ? finish * (0.5 - bow * 0.5) : 0.16;
      halo.color.set(hovered && !selected ? "#A8FFFF" : "#FFDF83");
      halo.opacity = Math.min(1, power + (quiet ? glow * 0.67 : 0));
      rune.rotation.y = time * 0.21;
      rim.visible = selected || hovered;
      rim.material.opacity = selected ? 1 : 0.52;
      jewel.visible = selected || finish > 0;
      jewel.position.copy(home);
      jewel.position.y += t.scale * (done && foe ? 0.65 + finish * 0.52 : station ? 2.44 : 2.55);
      if (bow) {
        const x = (i - (targets.length - 1) / 2) * 0.97;
        jewel.position.lerp(at.set(x, 2.69 - Math.abs(x) * 0.18, -0.45), bow);
      }
      jewel.position.y += Math.sin(time * 2.1) * 0.047 * motion;
      jewel.scale.setScalar(t.scale * (selected ? 0.63 : 1.16 * finish));
      jewel.material.opacity = selected ? 1 : finish;

      actor.group.position.copy(home);
      actor.group.rotation.y = t.yaw;
      actor.group.scale.setScalar(t.scale);
      if (foe) {
        actor.group.visible = finish < 1;
        if (!actor.group.visible) return;
        actor.group.scale.multiplyScalar(1 - smooth((finish - 0.46) / 0.54));
        const drive = release * foe.lunge * 0.55 - flinch * 0.25;
        actor.group.position.x += Math.sin(t.yaw) * drive;
        actor.group.position.z += Math.cos(t.yaw) * drive;
        actor.group.position.y += finish * 0.58;
        if (t.counter && !quiet && crossed(0.8)) foe.cue("attack");
        if (done && !quiet && crossed(0.76)) foe.cue("defeat");
        foe.update({ dt: dt * motion, time: time + i * 0.7, motion, attack, release, flinch, defeat: finish, gloat: 0, look: face });
      } else if (station) {
        const goal = 1 - target.hp / target.maxHp;
        t.progress += (goal - t.progress) * (still ? 1 : 1 - Math.exp(-dt * 3));
        station.update(time, dt * motion, t.progress, glow);
      }

      if (t.hit && !quiet && !peaceful && crossed(0.33)) {
        party[t.caster].hero.staffTip.getWorldPosition(at);
        comets.fire({ from: at, to: () => actor.aim.getWorldPosition(at), arc: 0.68 + i * 0.17, seconds: 0.39, color: i % 2 ? ICE : GOLD, size: 0.59 });
      }
      if (t.hit && !quiet && crossed(0.72)) {
        actor.aim.getWorldPosition(at);
        pool.ripple(home.x, home.z, 0.78);
        sparks.burst(at, 22, 1.75, GOLD, { alt: ICE, grav: 1, size: 0.16, life: 0.9 });
        if (!peaceful) impacts.pop(at, GOLD, 0.78);
      }
      if (t.counter && foe && !quiet && crossed(1.08)) {
        foe.muzzle.getWorldPosition(at);
        const p = party[i % 2];
        comets.fire({ from: at, to: () => {
          at.copy(p.hero.group.position);
          at.y += 1.18 * p.hero.group.scale.x;
          return at;
        }, arc: foe.shot.arc, seconds: 0.32, color: foe.hue, size: 0.54 });
      }
    });

    mood.aurora = 0.6 + victory * 0.63;
    mood.gold = victory + (mission === "gears" ? 0.22 : 0);
    mood.gather = victory * 0.68 + cast * motion;
    mood.inlay = 0.25 + victory * 0.62 + cast * motion * 0.33;
    shore.update(dt * motion, victory);
    pool.setFreedStar(victory);
    pool.update(dt, time, motion, mood, px, party[0].hero.group.position, party[1].hero.group.position);
    comets.update(dt, time);
    impacts.update(dt);
    sparks.update(dt, px);
    camera.position.copy(cameraHome);
    if (!quiet) {
      camera.position.x += Math.sin(time * 0.19) * 0.125;
      camera.position.z -= cast * 0.18;
    }
    camera.rotation.set(-pitch, camera.position.x / 9, 0, "YXZ");
  }

  return {
    camera, resize, animate, pick,
    dispose() { pool.dispose(); Object.values(tex).forEach((t) => t.dispose()); },
  };
}
