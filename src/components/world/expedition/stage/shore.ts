import * as THREE from "three";
import type { ExpeditionMission } from "@/contracts/expedition";
import { ball, glowSprite, limb, mesh, pivot, rnd, scatter, type Vec3Tuple } from "../../sanctuary-kit";
import type { FoeRig } from "../../battle/battle-foes";
import { TAU } from "../../battle/battle-fx";

const metal = (color: string, emissive = "#392339") =>
  new THREE.MeshStandardMaterial({ color, emissive, metalness: 0.36, roughness: 0.33 });
const lathe = (profile: number[][]) =>
  new THREE.LatheGeometry(new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(profile.length * 3), 32);
const hoop = (r: number, thickness: number) => new THREE.TorusGeometry(r, thickness, 8, 48);
const band = (r: number, thickness: number) => hoop(r, thickness).rotateX(Math.PI / 2);
const brass = () => metal("#F3B763", "#63310D");
const enamel = () => metal("#147880", "#102135");

export function brassCarapace(foe: FoeRig) {
  foe.hue.set("#FFC477");
  foe.group.traverse((part) => {
    if (part instanceof THREE.PointLight || part instanceof THREE.Sprite) {
      if (part instanceof THREE.PointLight) part.color.copy(foe.hue);
      else part.material.color.copy(foe.hue);
    }
    if (part instanceof THREE.Mesh && part.geometry instanceof THREE.ShapeGeometry) {
      part.material.color.set("#FFAC41");
      part.material.emissive.set("#FFAD34");
      part.scale.set(0.85, 0.75, 1);
    }
  });
  const shell = pivot(foe.aim, [0, -0.26, 0.23]);
  const gold = brass(), jade = enamel();
  for (const side of [-1, 1]) {
    const half = pivot(shell, [0.151 * side, -0.05, 0]);
    half.rotation.z = 0.21 * side;
    ball(half, gold, [0, 0, 0], [0.163, 0.41, 0.152]);
    for (let k = 0; k < 3; k++) ball(half, jade, [0, 0.16 * (k - 1), 0.14], 0.045);
  }
}

// The working waterwheel and the two larger mill wheels use the same rim,
// bronze pins and inset vanes. Repeated joinery is instanced.
function wheel(parent: THREE.Group, at: Vec3Tuple, size: number, teeth: number) {
  const wheel = pivot(parent, at);
  wheel.scale.setScalar(size);
  const gold = brass(), wood = metal("#96513A", "#3D161B"), jade = enamel();
  for (const side of [-1, 1]) {
    mesh(wheel, hoop(0.82, 0.082), wood, [0, 0, 0.115 * side]);
    mesh(wheel, hoop(0.83, 0.026), gold, [0, 0, 0.19 * side]);
  }
  mesh(wheel, hoop(0.59, 0.031), gold);
  scatter(wheel, new THREE.BoxGeometry(0.18, 0.25, 0.31), jade, teeth, (i, o) => {
    const a = i * TAU / teeth;
    o.position.set(Math.cos(a) * 0.88, Math.sin(a) * 0.88, 0);
    o.rotation.z = a + 0.11;
  });
  scatter(wheel, new THREE.BoxGeometry(1.65, 0.086, 0.15), gold, teeth / 4, (i, o) => {
    o.rotation.z = i * TAU * 2 / teeth;
  });
  scatter(wheel, new THREE.SphereGeometry(0.046, 10, 6), gold, teeth, (i, o) => {
    const a = i * TAU / teeth;
    o.position.set(Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0.19);
  });
  mesh(wheel, new THREE.CylinderGeometry(0.23, 0.23, 0.56, 28).rotateX(Math.PI / 2), gold);
  ball(wheel, jade, [0, 0, 0.27], [0.17, 0.17, 0.07]);
  return wheel;
}

function mill(group: THREE.Group, index: number, lamp: THREE.Material) {
  const gold = brass(), green = enamel();
  const drum = wheel(group, [0, index ? 1.37 : 1.02, 0], index ? 0.65 : 0.94, index ? 12 : 16);
  ball(drum, lamp, [0, 0, 0.31], 0.092);
  for (const side of [-1, 1]) {
    mesh(group, new THREE.CylinderGeometry(0.049, 0.094, 1.5, 12), gold, [side * 0.41, 0.72, -0.17]).rotation.z = -side * 0.19;
  }
  let lower: THREE.Group | undefined;
  if (index === 1) {
    lower = wheel(group, [-0.27, 0.46, 0.2], 0.424, 12);
    ball(lower, lamp, [0, 0, 0.32], 0.14);
  }
  const lift = pivot(group);
  if (index === 2) {
    for (const side of [-1, 1]) mesh(group, new THREE.CylinderGeometry(0.023, 0.023, 1.3, 8), gold, [side * 0.45, 0.81, 0.32]);
    mesh(lift, new THREE.CylinderGeometry(0.57, 0.43, 0.31, 32), green, [0, 0.18, 0.35]);
    mesh(lift, band(0.56, 0.037), gold, [0, 0.332, 0.35]);
    mesh(lift, lathe([[0, 0], [0.27, 0.03], [0.3, 0.22], [0.1, 0.41], [0.14, 0.49], [0, 0.5]]),
      metal("#FFE1A4", "#A25A29"), [0, 0.23, 0.43]);
  }
  return (time: number, dt: number, progress: number) => {
    const speed = dt * (0.09 + progress * 0.85);
    drum.rotation.z -= speed;
    if (lower) lower.rotation.z += speed * 1.5;
    lift.position.y = progress * 0.53;
  };
}

function beacon(parent: THREE.Group, shade: THREE.Material, lamp: THREE.Material, bell: boolean) {
  const gold = brass(), frame = pivot(parent);
  mesh(frame, lathe([[0, -0.59], [0.44, -0.58], [0.54, -0.46], [0.43, -0.43], [0, -0.4]]), shade);
  mesh(frame, band(0.5, 0.027), gold, [0, -0.45, 0]);
  mesh(frame, lathe([[0.59, 0.41], [0.53, 0.47], [0.34, 0.53], [0.14, 0.72], [0.09, 0.86], [0, 0.89]]), shade);
  mesh(frame, band(0.56, 0.034), gold, [0, 0.43, 0]);
  ball(frame, gold, [0, 0.84, 0], 0.115);
  scatter(frame, new THREE.CylinderGeometry(0.026, 0.04, 0.92, 10), gold, 6, (i, o) => {
    o.position.set(Math.cos(i * TAU / 6) * 0.435, 0, Math.sin(i * TAU / 6) * 0.435);
  });
  if (bell) {
    mesh(frame, lathe([[0.35, -0.24], [0.34, -0.18], [0.24, -0.08], [0.207, 0.22], [0, 0.3]]), gold);
    ball(frame, lamp, [0, -0.275, 0], 0.104);
  } else {
    ball(frame, lamp, [0, 0, 0], [0.307, 0.45, 0.307]);
    mesh(frame, band(0.35, 0.017), gold);
  }
  return frame;
}

function lanterns(group: THREE.Group, index: number, lamp: THREE.Material) {
  const shade = enamel(), gold = brass();
  const count = index === 2 ? 3 : 1;
  const lights = Array.from({ length: count }, (_, i) => {
    const tower = pivot(group, [(i - 1) * (count === 3 ? 0.55 : 0), 0, i === 1 ? -0.2 : 0]);
    const frame = beacon(tower, shade, lamp, index === 1);
    const size = count === 3 ? i === 1 ? 0.7 : 0.46 : 1;
    const y = count === 3 && i !== 1 ? 0.81 : 1.27;
    frame.scale.setScalar(size);
    frame.position.y = y;
    mesh(tower, new THREE.CylinderGeometry(0.08, 0.12, y * 0.77, 16), gold, [0, y * 0.38, 0]);
    mesh(tower, hoop(0.74, 0.023), gold, [0, y, -0.35]).scale.setScalar(size);
    return frame;
  });
  return (time: number, _dt: number, progress: number) => {
    lights.forEach((frame, i) => { frame.rotation.y = Math.sin(time * 0.6 + i) * 0.26 + progress * 1.1; });
  };
}

// A cupped petal unfurls from a narrow heel, with a pale ridge and a swept tip.
function petal(color: string) {
  const geo = new THREE.PlaneGeometry(1, 1, 8, 16);
  const p = geo.attributes.position, tint = new THREE.Color(color), colors = [];
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, t = p.getY(i) + 0.5;
    const width = Math.sin(t * Math.PI) ** 0.76;
    p.setXYZ(i, u * width * 0.255, t, t * t * 0.24 + width * u * u * 0.105);
    const c = tint.clone().lerp(new THREE.Color("#FFF4CD"), t * t * 0.92 + (1 - Math.abs(u)) * 0.075);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function lily(group: THREE.Group, index: number, lamp: THREE.Material) {
  const tint = ["#6998FF", "#C069EC", "#F66AA1"][index];
  const cup = pivot(group, [0, 0.845, 0]);
  const leaf = metal("#42A480", "#0D3434");
  mesh(group, limb([[0, 0, 0], [0.13, 0.48, 0], [0, 0.86, 0]], () => 0.045, 14, 8), leaf);
  scatter(group, new THREE.SphereGeometry(1, 16, 8), leaf, 7, (i, o) => {
    const a = TAU * i / 7;
    o.position.set(Math.sin(a) * 0.4, 0.27, Math.cos(a) * 0.4);
    o.rotation.set(-0.37 - rnd(i) * 0.3, a, 0, "YXZ");
    o.scale.set(0.19, 0.044, 0.6);
  });
  const material = new THREE.MeshPhongMaterial({
    vertexColors: true, emissive: tint, emissiveIntensity: 0.2, side: THREE.DoubleSide, shininess: 25,
  });
  const geometry = petal(tint);
  const petals = Array.from({ length: 14 }, (_, i) => {
    const axis = pivot(cup);
    axis.rotation.y = i * TAU / 7 + (i >= 7 ? 0.46 : 0);
    const pet = mesh(axis, geometry, material);
    pet.scale.setScalar(i >= 7 ? 0.82 : 1);
    return pet;
  });
  ball(cup, lamp, [0, 0.557, 0], [0.153, 0.265, 0.153]);
  scatter(cup, new THREE.CylinderGeometry(0.009, 0.019, 0.65, 7), brass(), 9, (i, o) => {
    const a = i * TAU / 9;
    o.position.set(Math.sin(a) * 0.135, 0.343, Math.cos(a) * 0.135);
    o.rotation.set(0.3, a, 0, "YXZ");
    o.scale.y = 0.93 + rnd(i) * 0.14;
  });
  scatter(cup, new THREE.SphereGeometry(0.047, 10, 6), brass(), 9, (i, o) => {
    o.position.set(Math.sin(i * TAU / 9) * 0.23, 0.63 + rnd(i) * 0.048, Math.cos(i * TAU / 9) * 0.23);
  });
  return (time: number, _dt: number, progress: number) => {
    cup.rotation.z = Math.sin(time * 0.85 + index) * 0.075;
    petals.forEach((p, i) => { p.rotation.x = (i >= 7 ? 0.132 : 0.392) + 0.55 * progress + Math.sin(i * 3) * 0.06; });
    material.emissiveIntensity = 0.21 + progress * 0.28;
  };
}

export function createStation(mission: ExpeditionMission, index: number) {
  const group = new THREE.Group();
  const color = ["#76E7FC", "#FFD472", "#FF9393"][index];
  const lamp = new THREE.MeshBasicMaterial({ color });
  const work = { gears: mill, ferry: lanterns, nectar: lily }[mission](group, index, lamp);
  mesh(group, lathe([[0.84, -0.1], [0.85, 0.038], [0.69, 0.083], [0, 0.087]]), enamel());
  mesh(group, band(0.775, 0.026), brass(), [0, 0.073, 0]);
  const glow = glowSprite(group, color, 2, [0, 1.32, 0.55], 0.4);
  const aim = pivot(group, [0, 1.24, 0.25]);
  return {
    group, aim,
    update(time: number, dt: number, progress: number, pulse: number) {
      lamp.color.set(color).multiplyScalar(1 + progress * 0.84);
      glow.material.opacity = 0.48 + progress * 0.32 + pulse * 0.19;
      work(time, dt, progress);
    },
  };
}

export function dressShore(scene: THREE.Scene, mission: ExpeditionMission) {
  const sides = [-1, 1].map((side, i) => {
    const bank = pivot(scene);
    const lamp = new THREE.MeshBasicMaterial({ color: "#FFE9AB" });
    let spin: THREE.Group | undefined;
    if (mission === "gears") {
      spin = wheel(bank, [0, 1.3, 0], 1.76, 20);
      glowSprite(bank, "#FF7A32", 4, [0, 1.28, 0], 0.32);
    } else if (mission === "ferry") {
      const shade = enamel();
      const tower = mesh(bank, lathe([[0.76, -0.1], [0.7, 0.33], [0.56, 0.41], [0.39, 2.06], [0.52, 2.23]]), metal("#CF8D72"));
      mesh(tower, new THREE.CylinderGeometry(0.49, 0.535, 0.34, 32), shade, [0, 1.18, 0]);
      beacon(bank, shade, lamp, false).position.y = 2.75;
      glowSprite(bank, "#FF9D52", 3.8, [0, 2.75, 0.19], 0.88);
    } else {
      for (let j = 0; j < 3; j++) {
        const plant = pivot(bank, [side * (j - 1) * 1.45, 0, j % 2 ? -0.51 : 0.37]);
        plant.scale.setScalar(j === 1 ? 1.8 : 1.13);
        lily(plant, (i + j) % 3, lamp)(0, 0, 0.87);
        glowSprite(plant, "#FC7DCA", 2.6, [0, 1.34, 0.2], 0.36);
      }
    }
    return { bank, spin, side };
  });
  return {
    frame(portrait: number) {
      for (const { bank, side } of sides) {
        bank.position.set(side * (mission === "ferry" ? 5 - portrait * 0.45 : 6.6 - portrait * 2.4), 0, -7.4);
        bank.rotation.y = -side * 0.28;
        bank.scale.setScalar(mission === "ferry" ? 0.979 - portrait * 0.219 : 1.075 - portrait * 0.34);
      }
    },
    update(dt: number, victory: number) {
      for (const { spin, side } of sides) if (spin) spin.rotation.z += side * dt * (0.068 + victory * 0.2);
    },
  };
}
