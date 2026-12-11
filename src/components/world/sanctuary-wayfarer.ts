/**
 * Tidegrove Sanctuary — customizable storybook Wayfarer (6 skin tones, 5 hairstyles, 6 cloaks,
 * 6 headgears, 4 tools, 4 expressive emotes) and shoulder AI familiar (Sproutling, Pip, Bramble, Barnaby).
 */
import * as THREE from "three";
import { DEFAULT_WAYFARER_PROFILE, WAYFARER_CLOAKS, WAYFARER_FAMILIARS, type CloakOption, type WayfarerEmote, type WayfarerFamiliar, type WayfarerHairStyle, type WayfarerHeadgear, type WayfarerProfile, type WayfarerTool } from "@/contracts/avatar";
import { BALL, ball, canvasTexture, disposeTree, glowSprite, limb, loadArt, mesh, pivot, rnd, scatter, softDotTexture, toon, type Vec3Tuple } from "./sanctuary-kit";

const TAU = Math.PI * 2;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const easeOutBack = (x: number) => { const t = clamp01(x) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };
const flatTorus = (r: number, tube: number, seg = 48) => new THREE.TorusGeometry(r, tube, 8, seg).rotateX(Math.PI / 2);
const lathe = (pts: Array<[number, number]>, seg = 32, phi0 = 0, phi = TAU) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(pts.length * 4), seg, phi0, phi);

function aspectOf(tex: THREE.Texture | null): number {
  const img = tex?.image as { width?: number; height?: number } | null | undefined;
  return img?.width && img.height ? img.width / img.height : 1;
}
function artSprite(parent: THREE.Object3D, path: string | null, pos: Vec3Tuple): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: path ? loadArt(path) : null, transparent: true, alphaTest: 0.25 }));
  s.center.set(0.5, 0.03); s.position.set(pos[0], pos[1], pos[2]); parent.add(s);
  return s;
}
const fit = (s: THREE.Sprite, h: number) => s.scale.set(h * aspectOf(s.material.map), h, 1);

/** Embroidered travel cloak, painted per fabric: soft folds, an accent band, a trim hem and stitched motif. */
const cloakTexture = (cloak: CloakOption) => canvasTexture(`fx:cloak:${cloak.id}`, 256, 128, (c) => {
  const pale = new THREE.Color(cloak.primaryHex).getHSL({ h: 0, s: 0, l: 0 }).l > 0.58, stitch = pale ? cloak.trimHex : "#F6EBD3";
  c.fillStyle = cloak.primaryHex; c.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 16; i += 1) { c.fillStyle = `rgba(20,30,28,${0.05 + rnd(i) * 0.1})`; c.fillRect(i * 16 + rnd(i + 3) * 6, 0, 5, 128); }
  c.fillStyle = cloak.accentHex; c.fillRect(0, 96, 256, 4); c.fillStyle = cloak.trimHex; c.fillRect(0, 114, 256, 9);
  c.shadowBlur = 0; c.strokeStyle = stitch; c.fillStyle = stitch; c.lineWidth = 2.2;
  for (let i = 0; i < 16; i += 1) {
    const x = i * 16 + 8;
    c.beginPath(); c.arc(x, 108, 6, Math.PI, 0); c.stroke();
    if (i % 2 === 0) continue;
    c.beginPath();
    if (cloak.id === "sunbreak_mantle") {
      c.arc(x, 80, 5, 0, TAU);
      for (let k = 0; k < 8; k += 1) { const a = (k / 8) * TAU; c.moveTo(x + Math.cos(a) * 8, 80 + Math.sin(a) * 8); c.lineTo(x + Math.cos(a) * 12, 80 + Math.sin(a) * 12); }
    } else if (cloak.id === "twilight_aurora") {
      c.moveTo(x - 14, 84); c.quadraticCurveTo(x - 7, 74, x, 84); c.quadraticCurveTo(x + 7, 94, x + 14, 84);
      for (const [dx, dy] of [[-8, 62], [5, 54], [11, 68]]) { c.moveTo(x + dx + 1.6, dy); c.arc(x + dx, dy, 1.6, 0, TAU); }
    } else { c.moveTo(x, 92); c.lineTo(x, 72); c.moveTo(x, 84); c.quadraticCurveTo(x - 8, 82, x - 8, 73); c.moveTo(x, 84); c.quadraticCurveTo(x + 8, 82, x + 8, 73); }
    c.stroke();
  }
});

const strawTexture = () => canvasTexture("fx:straw", 64, 64, (c) => {
  c.fillStyle = "#EBD08C"; c.fillRect(0, 0, 64, 64); c.shadowBlur = 0; c.lineWidth = 1.4;
  for (let y = 3; y < 64; y += 6) { c.strokeStyle = "rgba(150,104,40,0.5)"; c.beginPath(); c.moveTo(0, y); c.lineTo(64, y); c.stroke(); }
  c.strokeStyle = "rgba(255,244,205,0.5)";
  for (let i = -64; i < 128; i += 8) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 32, 64); c.moveTo(i + 32, 0); c.lineTo(i, 64); c.stroke(); }
});

const EMOTE_SECONDS: Record<WayfarerEmote, number> = { wave: 2.6, reflect: 4.5, lantern: 2.6, celebrate: 2.2 };
const EMOTES = Object.keys(EMOTE_SECONDS) as WayfarerEmote[];

export interface WayfarerPose { speed: number; air: number; vy: number; glide: number; crouch?: number; look?: THREE.Vector3 | null }
export interface WayfarerRig { group: THREE.Group; staffTip: THREE.Object3D; cast(): void; update(dt: number, time: number, pose: WayfarerPose): void; setProfile(profile: WayfarerProfile): void; playEmote(kind: WayfarerEmote): void; cancelEmote(): void; emote(): WayfarerEmote | null }
interface ToolRig { tip: Vec3Tuple; hue: string; core: THREE.MeshToonMaterial; coreGlow: number; halo: THREE.Sprite; haloSize: number; tick(time: number, speed: number, vy: number, phase: number): void }

export function createWayfarer(profile: WayfarerProfile = DEFAULT_WAYFARER_PROFILE): WayfarerRig {
  const group = new THREE.Group(), body = pivot(group);
  const skin = toon("#F8D3AE"), cloth = toon("#FFFFFF", { map: cloakTexture(WAYFARER_CLOAKS[0]), side: THREE.DoubleSide }), sage = toon("#5E916C"), hoodCloth = toon("#5E916C", { side: THREE.DoubleSide });
  const sageLight = toon("#86B890"), ribbon = toon("#86B890"), cream = toon("#F6EBD3"), hair = toon("#8B5A3C"), leather = toon("#6B4630");
  const gold = toon("#EDBB55", { emissive: "#7A4E00", emissiveIntensity: 0.4 }), trim = toon("#E9B954", { emissive: "#7A4E00", emissiveIntensity: 0.3 });
  const wood = toon("#9A6B42"), tan = toon("#C99B62"), blush = toon("#F4A09A"), leafGreen = toon("#6FBF62"), ink = new THREE.MeshBasicMaterial({ color: "#2A1C16" }), glint = new THREE.MeshBasicMaterial({ color: "#FFFFFF" });
  const keep = new Set<THREE.Material>([skin, cloth, sage, hoodCloth, sageLight, ribbon, cream, hair, leather, gold, trim, wood, tan, blush, leafGreen, ink, glint]);
  const refill = (g: THREE.Group) => { for (const child of [...g.children]) { g.remove(child); disposeTree(child, keep); } };
  const rose = new THREE.Color("#E8736A"), warmGold = new THREE.Color("#FFC56B"), toolHue = new THREE.Color("#FFC56B"), SWATCH = 0.76;
  const dye = (mat: THREE.MeshToonMaterial, hex: string) => mat.color.set(hex).multiplyScalar(SWATCH);

  const legGeo = new THREE.CapsuleGeometry(0.075, 0.2, 4, 12);
  const armGeo = new THREE.CapsuleGeometry(0.06, 0.2, 4, 12);
  const legs = [-1, 1].map((sx) => {
    const leg = pivot(body, [sx * 0.11, 0.46, 0]);
    leg.rotation.order = "YXZ";
    mesh(leg, legGeo, cream, [0, -0.17, 0]);
    ball(leg, leather, [0, -0.38, 0.045], [0.095, 0.08, 0.15]);
    return leg;
  });
  const torso = ball(body, cream, [0, 0.68, 0], [0.23, 0.33, 0.19]);
  const strap = mesh(body, new THREE.TorusGeometry(0.29, 0.017, 6, 30), leather, [0, 0.72, 0]);
  strap.scale.set(1, 1.12, 0.74);
  strap.rotation.z = 0.72;
  ball(body, tan, [0.25, 0.5, 0.07], [0.125, 0.105, 0.07]);
  ball(body, leather, [0.25, 0.56, 0.085], [0.13, 0.055, 0.07]);
  ball(body, gold, [0.25, 0.52, 0.155], 0.02);

  const cloak = pivot(body, [0, 1, 0]);
  mesh(cloak, lathe([[0.47, -0.76], [0.46, -0.73], [0.4, -0.6], [0.33, -0.4], [0.27, -0.2], [0.2, -0.06], [0.1, 0]], 40, 0.62, TAU - 1.24), cloth);
  ball(body, sageLight, [0, 0.96, 0], [0.27, 0.11, 0.23]);
  mesh(body, flatTorus(0.255, 0.02, 32), trim, [0, 0.93, 0]).scale.z = 0.86;
  ball(body, gold, [0, 0.95, 0.2], 0.035);
  const hoodBack = pivot(body);
  ball(hoodBack, sage, [0, 1.05, -0.2], [0.21, 0.16, 0.15]);
  mesh(hoodBack, new THREE.TorusGeometry(0.15, 0.02, 6, 24), trim, [0, 1.09, -0.13]).rotation.x = -1;

  const head = pivot(body, [0, 1.27, 0.02]);
  const hairGroup = pivot(head);
  const hatGroup = pivot(head);
  ball(head, skin, [0, 0, 0], 0.29);
  const eyes = [-1, 1].map((sx) => {
    const open = ball(head, ink, [sx * 0.105, 0.005, 0.262], [0.04, 0.058, 0.022], false);
    ball(open, glint, [0.35, 0.4, 0.75], [0.32, 0.22, 0.5], false);
    const arc = mesh(head, new THREE.TorusGeometry(0.04, 0.0095, 6, 14, Math.PI), ink, [sx * 0.105, 0, 0.266], false);
    arc.visible = false;
    ball(head, blush, [sx * 0.175, -0.075, 0.222], [0.055, 0.034, 0.02], false);
    return { open, arc, sx };
  });
  const mouth = mesh(head, new THREE.TorusGeometry(0.036, 0.008, 6, 14, Math.PI), ink, [0, -0.085, 0.276], false);
  mouth.rotation.z = Math.PI;

  const lock = (parent: THREE.Object3D, pts: Vec3Tuple[], r: number, mat: THREE.Material = hair) => {
    ball(parent, mat, pts[0], r);
    return mesh(parent, limb(pts, (u) => r * (1 - u * 0.84) + 0.005, 12, 8), mat);
  };
  const scalp = (r = 0.305, cover = 0.58, tilt = -0.42) => {
    mesh(hairGroup, new THREE.SphereGeometry(r, 28, 16, 0, TAU, 0, Math.PI * cover), hair).rotation.x = tilt;
  };
  const HAIR: Record<WayfarerHairStyle, (covered: boolean) => void> = {
    windswept(covered) {
      scalp();
      for (const [x, y, z, rz] of [[-0.14, 0.2, 0.2, 0.55], [0.01, 0.225, 0.215, 0.2], [0.15, 0.19, 0.185, -0.25]]) {
        ball(hairGroup, hair, [x, y, z], [0.13, 0.065, 0.09]).rotation.z = rz;
      }
      lock(hairGroup, [[-0.06, 0.2, 0.22], [0.1, 0.15, 0.275], [0.23, 0.12, 0.21], [0.3, 0.15, 0.11]], 0.055);
      for (const sx of [-1, 1]) {
        ball(hairGroup, hair, [sx * 0.265, -0.03, 0], [0.07, 0.15, 0.12]);
        lock(hairGroup, [[sx * 0.25, 0.02, 0.08], [sx * 0.3, -0.12, 0.1], [sx * 0.27, -0.25, 0.13]], 0.05);
      }
      if (covered) return;
      lock(hairGroup, [[0.1, 0.26, -0.08], [0.24, 0.33, -0.14], [0.37, 0.31, -0.2]], 0.07);
      lock(hairGroup, [[-0.02, 0.28, -0.12], [0.1, 0.37, -0.22], [0.23, 0.38, -0.32]], 0.065);
      lock(hairGroup, [[0.14, 0.1, -0.24], [0.28, 0.1, -0.32], [0.39, 0.14, -0.36]], 0.06);
    },
    curly_crown(covered) {
      scalp(0.292, 0.56);
      const n = covered ? 22 : 32;
      const lift = covered ? 0.235 : 0.275;
      scatter(hairGroup, BALL, hair, n, (i, o) => {
        const y = 1 - ((i + 0.5) / n) * 1.25;
        const ring = Math.sqrt(Math.max(0, 1 - y * y));
        const a = i * 2.39996;
        const x = Math.cos(a) * ring;
        const z = Math.sin(a) * ring;
        if (z > 0.5 && y < 0.6) { o.scale.setScalar(0); return; }
        o.position.set(x * lift, y * lift + 0.02, z * lift - 0.02);
        o.scale.setScalar((covered ? 0.066 : 0.085) + rnd(i + 3) * 0.035);
      }, true);
      for (const [x, y, z] of [[-0.12, 0.2, 0.215], [0.02, 0.228, 0.222], [0.15, 0.195, 0.2]]) ball(hairGroup, hair, [x, y, z], 0.07);
      for (const sx of [-1, 1]) ball(hairGroup, hair, [sx * 0.26, 0.0, 0.05], 0.075);
    },
    long_flow() {
      scalp();
      for (const sx of [-1, 1]) {
        lock(hairGroup, [[sx * 0.02, 0.27, 0.13], [sx * 0.12, 0.235, 0.215], [sx * 0.22, 0.14, 0.205], [sx * 0.275, 0.02, 0.15]], 0.078);
        lock(hairGroup, [[sx * 0.24, 0.1, 0.12], [sx * 0.3, -0.1, 0.14], [sx * 0.29, -0.32, 0.17], [sx * 0.24, -0.5, 0.2]], 0.065);
      }
      ball(hairGroup, hair, [0, -0.18, -0.29], [0.27, 0.34, 0.11]);
      for (let k = -2; k <= 2; k += 1) {
        lock(hairGroup, [[k * 0.09, 0.05, -0.27], [k * 0.12, -0.25, -0.37], [k * 0.14 + Math.sin(k * 2.1) * 0.02, -0.5, -0.42], [k * 0.13, -0.73, -0.49]], 0.088);
      }
    },
    short_crop(covered) {
      scalp(0.3, 0.5, -0.52);
      ball(hairGroup, hair, [0, -0.08, -0.2], [0.2, 0.12, 0.1]);
      for (const sx of [-1, 1]) ball(hairGroup, hair, [sx * 0.272, 0.03, 0.04], [0.04, 0.09, 0.075]);
      if (covered) { ball(hairGroup, hair, [0, 0.215, 0.2], [0.15, 0.05, 0.08]); return; }
      lock(hairGroup, [[0, 0.24, 0.17], [0.03, 0.34, 0.24], [0.08, 0.4, 0.2]], 0.075);
      lock(hairGroup, [[-0.08, 0.25, 0.16], [-0.07, 0.33, 0.22], [-0.03, 0.37, 0.19]], 0.06);
      lock(hairGroup, [[0.09, 0.24, 0.15], [0.14, 0.31, 0.2], [0.18, 0.33, 0.15]], 0.055);
    },
    braided_bun(covered) {
      scalp(0.302, 0.56);
      for (const sx of [-1, 1]) {
        ball(hairGroup, hair, [sx * 0.12, 0.215, 0.19], [0.14, 0.06, 0.09]).rotation.z = -sx * 0.45;
        lock(hairGroup, [[sx * 0.26, 0.03, 0.08], [sx * 0.3, -0.1, 0.1], [sx * 0.28, -0.21, 0.12]], 0.035);
      }
      const bun = pivot(hairGroup, covered ? [0, -0.08, -0.25] : [0, 0.36, -0.1]);
      const r = covered ? 0.085 : 0.125;
      ball(bun, hair, [0, 0, 0], r);
      scatter(bun, BALL, hair, 9, (i, o) => {
        const a = (i / 9) * TAU;
        o.position.set(Math.cos(a) * r * 0.82, -r * 0.6 + (i % 2) * 0.012, Math.sin(a) * r * 0.82);
        o.scale.setScalar(r * 0.36);
      }, true);
      mesh(bun, new THREE.CapsuleGeometry(0.008, r * 3, 3, 6).rotateZ(1.1), gold);
      ball(bun, gold, [-r * 1.42, r * 0.72, 0], 0.024);
      ball(bun, gold, [r * 1.42, -r * 0.72, 0], 0.012);
    },
  };

  let bobber: THREE.Object3D | null = null;
  let twinkle: THREE.Sprite | null = null;
  let bobBase = 0;
  const HEADGEAR: Record<WayfarerHeadgear, () => void> = {
    blossom() {
      const f = pivot(hatGroup, [-0.25, 0.25, 0.178]);
      const petal = toon("#FFF6E0");
      f.rotation.set(-0.6, -0.9, 0);
      f.scale.setScalar(1.5);
      for (let k = 0; k < 5; k += 1) {
        const a = (k / 5) * TAU;
        ball(f, petal, [Math.cos(a) * 0.046, Math.sin(a) * 0.046, 0], [0.038, 0.038, 0.016]);
      }
      ball(f, gold, [0, 0, 0.014], 0.022);
      ball(f, leafGreen, [-0.07, -0.05, -0.012], [0.05, 0.022, 0.012]).rotation.z = 0.6;
    },
    sunhat() {
      const hat = pivot(hatGroup, [0, 0.12, -0.01]);
      hat.rotation.set(-0.3, 0, 0.05);
      mesh(hat, lathe([[0.55, -0.03], [0.47, 0.015], [0.36, 0.045], [0.3, 0.06], [0.295, 0.18], [0.25, 0.29], [0.13, 0.345], [0, 0.355]], 44), toon("#FFFFFF", { map: strawTexture(), side: THREE.DoubleSide }));
      mesh(hat, flatTorus(0.304, 0.03, 36), ribbon, [0, 0.095, 0]).scale.y = 1.7;
      for (const sx of [-1, 1]) {
        ball(hat, ribbon, [sx * 0.05 + 0.1, 0.1, -0.31], [0.06, 0.04, 0.025]);
        lock(hat, [[0.1, 0.09, -0.31], [0.1 + sx * 0.05, 0.02, -0.38], [0.1 + sx * 0.08, -0.07, -0.42]], 0.02, ribbon);
      }
    },
    hood() {
      const h = pivot(hatGroup);
      h.rotation.x = -1.08;
      mesh(h, new THREE.SphereGeometry(0.378, 30, 18, 0, TAU, 0, Math.PI * 0.72), hoodCloth);
      mesh(h, flatTorus(0.291, 0.015, 40), trim, [0, -0.241, 0]);
      lock(h, [[0, 0.15, 0.29], [0, 0.27, 0.4], [0, 0.404, 0.397], [0, 0.5, 0.33]], 0.085, sage);
      ball(hatGroup, sage, [0, -0.275, -0.07], [0.25, 0.09, 0.2]);
    },
    sprout_leaf() {
      const s = pivot(hatGroup, [0, 0.285, 0.05]);
      mesh(s, limb([[0, -0.03, 0], [0.01, 0.07, 0.005], [0, 0.15, 0]], (u) => 0.016 - u * 0.005, 8, 6), leafGreen);
      for (const sx of [-1, 1]) {
        mesh(s, limb([[0, 0.14, 0], [sx * 0.07, 0.22, 0], [sx * 0.15, 0.24, 0], [sx * 0.21, 0.2, 0]], (u) => 0.012 + Math.sin(Math.PI * u) * 0.045, 12, 8), leafGreen).scale.z = 0.3;
      }
      ball(s, toon("#BFF2A0"), [0, 0.15, 0], 0.022);
      bobber = s;
      bobBase = s.position.y;
    },
    starlight_circlet() {
      const c = pivot(hatGroup, [0, 0.17, -0.01]);
      const starGold = toon("#F6D77A", { emissive: "#C98A12", emissiveIntensity: 0.9 });
      const star = new THREE.Shape();
      c.rotation.x = -0.28;
      for (let k = 0; k < 10; k += 1) {
        const a = (k / 10) * TAU + Math.PI / 2;
        const r = k % 2 ? 0.021 : 0.052;
        if (k) star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        else star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      const starGeo = new THREE.ExtrudeGeometry(star.closePath(), { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }).translate(0, 0, -0.006);
      mesh(c, flatTorus(0.318, 0.011, 56), starGold);
      for (const [a, s, y] of [[0, 1, 0.075], [-0.62, 0.55, 0.045], [0.62, 0.55, 0.045]]) {
        const m = mesh(c, starGeo, starGold, [Math.sin(a) * 0.322, y, Math.cos(a) * 0.322]);
        m.rotation.y = a;
        m.scale.setScalar(s);
      }
      twinkle = glowSprite(c, "#FFF3C9", 0.3, [0, 0.08, 0.34], 0.7);
      bobber = c;
      bobBase = c.position.y;
    },
    wildrose_crown() {
      const w = pivot(hatGroup, [0, 0.16, -0.015]);
      const vine = toon("#5B8A4E");
      const blooms = [toon("#F2607F"), toon("#FF8FB1"), toon("#FFD0DF")];
      w.rotation.x = -0.26;
      for (const k of [0, 1]) {
        mesh(w, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 16 }, (_, i) => {
          const a = (i / 16) * TAU;
          return new THREE.Vector3(Math.cos(a) * 0.316, Math.sin(a * 4 + k * Math.PI) * 0.018, Math.sin(a) * 0.316);
        }), true), 56, 0.013, 6, true), vine);
      }
      for (let k = 0; k < 7; k += 1) {
        const a = -1.85 + k * 0.617;
        const rosette = pivot(w, [Math.sin(a) * 0.33, 0.012, Math.cos(a) * 0.33]);
        rosette.rotation.y = a;
        rosette.scale.setScalar(k % 2 ? 0.78 : 1);
        ball(rosette, blooms[0], [0, 0, 0.012], 0.024);
        for (let j = 0; j < 5; j += 1) {
          const b = (j / 5) * TAU;
          ball(rosette, blooms[1 + (j % 2)], [Math.cos(b) * 0.03, Math.sin(b) * 0.03, 0], [0.026, 0.026, 0.014]);
        }
        ball(w, leafGreen, [Math.sin(a + 0.3) * 0.325, -0.012, Math.cos(a + 0.3) * 0.325], [0.035, 0.012, 0.02]).rotation.y = a + 0.3;
      }
    },
  };

  const arm = (sx: number) => {
    const a = pivot(body, [sx * 0.25, 0.9, 0]);
    mesh(a, armGeo, sage, [0, -0.15, 0]);
    ball(a, skin, [0, -0.33, 0], 0.065);
    return a;
  };
  const armL = arm(1);
  const armR = arm(-1);
  const staff = pivot(armR, [0, -0.33, 0.05]);
  const toolGroup = pivot(staff);
  const staffTip = pivot(staff);
  staff.rotation.order = "ZYX";
  const light = new THREE.PointLight("#FFC56B", 4.2, 8, 1.8);
  const flare = glowSprite(staffTip, "#FFD98A", 0.9, [0, 0, 0], 0);
  staffTip.add(light);
  flare.visible = false;

  const TOOLS: Record<WayfarerTool, () => ToolRig> = {
    lantern_crook() {
      mesh(toolGroup, limb([[0, -0.78, 0], [0, 0.3, 0], [0, 0.98, 0], [0, 1.17, 0.06], [0, 1.25, 0.21], [0, 1.16, 0.35], [0, 1.03, 0.33]], (u) => 0.032 - u * 0.012, 40, 8), wood);
      const lamp = pivot(toolGroup, [0, 1.02, 0.33]);
      const core = toon("#FFD27A", { emissive: "#FF9A1F", emissiveIntensity: 1.05 });
      mesh(lamp, new THREE.CylinderGeometry(0.006, 0.006, 0.08, 5), gold, [0, -0.04, 0], false);
      ball(lamp, gold, [0, -0.09, 0], [0.06, 0.028, 0.06]);
      ball(lamp, gold, [0, -0.27, 0], [0.045, 0.02, 0.045]);
      ball(lamp, core, [0, -0.18, 0], [0.065, 0.085, 0.065], false);
      return {
        tip: [0, 0.84, 0.33], hue: "#FFC56B", core, coreGlow: 1.05,
        halo: glowSprite(lamp, "#FFB347", 0.72, [0, -0.18, 0]), haloSize: 0.72,
        tick: (time, speed, vy, phase) => {
          lamp.rotation.set(speed * 0.28 + Math.sin(phase) * 0.14 * speed + Math.sin(time * 1.4) * 0.05 - vy * 0.03, 0, Math.sin(time * 1.1) * 0.05);
        },
      };
    },
    copper_wand() {
      const copper = toon("#C97B4A", { emissive: "#5A2A0C", emissiveIntensity: 0.35 });
      const core = toon("#BDF3FF", { emissive: "#39C6E8", emissiveIntensity: 1.2 });
      mesh(toolGroup, limb([[0, -0.34, 0], [0.006, 0.1, 0], [0, 0.5, 0], [0, 0.74, 0]], (u) => 0.022 - u * 0.008, 20, 8), copper);
      mesh(toolGroup, limb(Array.from({ length: 14 }, (_, k): Vec3Tuple => [Math.cos(k * 0.9) * (0.03 + k * 0.0022), 0.52 + k * 0.021, Math.sin(k * 0.9) * (0.03 + k * 0.0022)]), () => 0.007, 40, 5), copper);
      ball(toolGroup, copper, [0, -0.34, 0], 0.03);
      mesh(toolGroup, flatTorus(0.028, 0.008, 16), copper, [0, 0.1, 0]);
      const drop = mesh(toolGroup, lathe([[0, 0], [0.045, 0.025], [0.062, 0.075], [0.05, 0.135], [0.02, 0.2], [0, 0.235]], 20), core, [0, 0.79, 0], false);
      return {
        tip: [0, 0.9, 0], hue: "#8FE9FF", core, coreGlow: 1.2,
        halo: glowSprite(toolGroup, "#7FE3F2", 0.5, [0, 0.9, 0], 0.5), haloSize: 0.5,
        tick: (time) => { drop.position.y = 0.79 + Math.sin(time * 2.2) * 0.012; drop.rotation.y = time * 0.8; },
      };
    },
    oak_staff() {
      const oak = toon("#8A5E3A");
      const core = toon("#3FBF7A", { emissive: "#0F8F4F", emissiveIntensity: 1 });
      mesh(toolGroup, limb([[0, -0.78, 0], [0.03, -0.3, 0.02], [-0.025, 0.2, -0.01], [0.03, 0.62, 0.02], [0, 0.98, 0], [0.05, 1.12, 0.03]], (u, a) => (0.04 - u * 0.012) * (1 + 0.14 * Math.sin(a * 2 + u * 17) + 0.1 * Math.sin(u * 31)), 36, 9), oak);
      ball(toolGroup, oak, [0.03, 0.3, 0.02], [0.05, 0.04, 0.05]);
      ball(toolGroup, oak, [-0.02, 0.72, -0.01], [0.045, 0.035, 0.045]);
      mesh(toolGroup, limb([[0.05, 1.12, 0.03], [0.1, 1.2, 0.03], [0.08, 1.3, 0.02], [0.01, 1.31, 0.01]], (u) => 0.02 - u * 0.012, 12, 6), oak);
      const blade = new THREE.Shape().moveTo(0, 0).quadraticCurveTo(0.11, 0.07, 0, 0.27).quadraticCurveTo(-0.11, 0.07, 0, 0);
      const leaf = mesh(toolGroup, new THREE.ExtrudeGeometry(blade, { depth: 0.012, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 12 }).translate(0, 0, -0.006), core, [0, 1.18, 0]);
      mesh(leaf, new THREE.CapsuleGeometry(0.004, 0.2, 2, 5), gold, [0, 0.13, 0.014], false);
      return {
        tip: [0, 1.32, 0], hue: "#8CF0A8", core, coreGlow: 1,
        halo: glowSprite(toolGroup, "#8CF0A8", 0.5, [0, 1.32, 0], 0.45), haloSize: 0.5,
        tick: (time) => { leaf.rotation.set(0, 0.5 + Math.sin(time * 1.3) * 0.3, -0.12); },
      };
    },
    astrolabe_staff() {
      const brassDeep = toon("#B98A3A");
      const core = toon("#FFF3C9", { emissive: "#FFC94D", emissiveIntensity: 1.4 });
      mesh(toolGroup, new THREE.CylinderGeometry(0.02, 0.026, 2, 10), brassDeep, [0, 0.22, 0]);
      ball(toolGroup, gold, [0, -0.78, 0], 0.034);
      for (const y of [-0.5, 0.1, 0.7, 1.2]) mesh(toolGroup, flatTorus(0.03, 0.012, 16), gold, [0, y, 0]);
      const orrery = pivot(toolGroup, [0, 1.43, 0]);
      mesh(toolGroup, new THREE.TorusGeometry(0.2, 0.012, 6, 24, Math.PI), gold, [0, 1.43, 0]).rotation.z = Math.PI;
      const outer = mesh(orrery, new THREE.TorusGeometry(0.17, 0.012, 8, 40), gold);
      const inner = mesh(orrery, new THREE.TorusGeometry(0.125, 0.011, 8, 36), gold);
      ball(orrery, core, [0, 0, 0], 0.05, false);
      return {
        tip: [0, 1.43, 0], hue: "#FFE9A6", core, coreGlow: 1.4,
        halo: glowSprite(orrery, "#FFE9A6", 0.55, [0, 0, 0], 0.45), haloSize: 0.55,
        tick: (time) => { outer.rotation.set(time * 1.4, time * 0.5, 0); inner.rotation.set(-time * 1.9, 0.6, -time * 0.7); },
      };
    },
  };
  let tool = TOOLS.lantern_crook();

  const dots = (n: number, size: number, blending: THREE.Blending) => {
    const geo = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    const col = new THREE.BufferAttribute(new Float32Array(n * 4).fill(1), 4);
    geo.setAttribute("position", pos);
    geo.setAttribute("color", col);
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: softDotTexture(), size, vertexColors: true, transparent: true, depthWrite: false, blending, fog: false }));
    pts.frustumCulled = false;
    pts.visible = false;
    group.add(pts);
    return { pts, pos, col };
  };
  const FLIES = 16;
  const PETALS = 26;
  const flies = dots(FLIES, 0.17, THREE.AdditiveBlending);
  const petals = dots(PETALS, 0.3, THREE.NormalBlending);
  for (let i = 0; i < FLIES; i += 1) flies.col.setXYZ(i, 1, 0.82 + rnd(i) * 0.12, 0.42);
  for (let i = 0; i < PETALS; i += 1) petals.col.setXYZ(i, 1, i % 4 === 3 ? 0.62 : 0.66 + rnd(i) * 0.14, i % 4 === 3 ? 0.66 : 0.14);

  const seen = { hair: "", hat: "", tool: "lantern_crook" as WayfarerTool };
  const weight: Record<WayfarerEmote, number> = { wave: 0, reflect: 0, lantern: 0, celebrate: 0 };
  let phase = 0, castT = 9, land = 0, wasAir = false, lookYaw = 0, lookPitch = 0, blinkIn = 2.4, burstAge = 9, celebWas = -1;
  let emote: { kind: WayfarerEmote; t: number } | null = null;
  const mix = THREE.MathUtils.lerp;
  const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

  const rig: WayfarerRig = {
    group, staffTip, cast: () => { castT = 0; },
    emote: () => emote?.kind ?? null,
    cancelEmote: () => { emote = null; },
    playEmote(kind) { emote = { kind, t: 0 }; celebWas = -1; },
    setProfile(p) {
      const fabric = WAYFARER_CLOAKS.find((c) => c.id === p.cloakId) ?? WAYFARER_CLOAKS[0];
      const covered = p.headgear === "sunhat" || p.headgear === "hood";
      const style: WayfarerHairStyle = p.hairStyle in HAIR ? p.hairStyle : "windswept";
      const gear: WayfarerHeadgear = p.headgear in HEADGEAR ? p.headgear : "blossom";
      const carried: WayfarerTool = p.tool in TOOLS ? p.tool : "lantern_crook";
      dye(skin, p.skinTone);
      dye(blush, p.skinTone).lerp(rose, 0.42);
      dye(hair, p.hairColor);
      cloth.map = cloakTexture(fabric);
      cloth.color.setScalar(SWATCH + 0.06);
      dye(sage, fabric.primaryHex);
      dye(hoodCloth, fabric.primaryHex);
      dye(sageLight, fabric.accentHex);
      dye(ribbon, fabric.accentHex);
      dye(trim, fabric.trimHex);
      trim.emissive.set(fabric.trimHex).multiplyScalar(0.22);
      if (seen.hair !== `${style}|${covered}`) { seen.hair = `${style}|${covered}`; refill(hairGroup); HAIR[style](covered); }
      if (seen.hat !== gear) { seen.hat = gear; refill(hatGroup); bobber = twinkle = null; HEADGEAR[gear](); }
      hoodBack.visible = gear !== "hood" && style !== "long_flow";
      hairGroup.scale.setScalar(gear === "hood" ? 0.86 : 1);
      if (seen.tool !== carried) { seen.tool = carried; refill(toolGroup); tool = TOOLS[carried](); }
      staffTip.position.set(tool.tip[0], tool.tip[1], tool.tip[2]);
      toolHue.set(tool.hue);
    },
    update(dt, time, pose) {
      const { speed, air, vy, glide } = pose;
      const crouch = pose.crouch ?? 0;
      const flying = air > 0.02;
      const idle = 1 - Math.min(1, speed * 4);
      if (wasAir && !flying) land = 1;
      wasAir = flying;
      land = Math.max(0, land - dt * 5);
      phase += dt * (11 + glide * 2.5) * speed;
      castT += dt;

      if (emote) {
        emote.t += dt;
        if (emote.t >= EMOTE_SECONDS[emote.kind] || (emote.kind === "reflect" && (speed > 0.1 || flying || crouch > 0.05))) emote = null;
      }
      for (const kind of EMOTES) {
        const on = emote?.kind === kind && emote.t < EMOTE_SECONDS[kind] - 0.3;
        weight[kind] += ((on ? 1 : 0) - weight[kind]) * ease(on ? 7 : kind === "reflect" ? 14 : 8, dt);
      }
      const et = emote?.t ?? 0;
      const joy = Math.max(weight.wave, weight.celebrate);
      const sit = weight.reflect;
      const lift = weight.lantern;
      const cu = emote?.kind === "celebrate" ? et / EMOTE_SECONDS.celebrate : -1;
      const arcT = clamp01((cu - 0.14) / 0.62);
      const hop = cu > 0.14 && cu < 0.76 ? Math.sin(Math.PI * arcT) : 0;
      const twirl = cu >= 0 ? THREE.MathUtils.smootherstep(clamp01((cu - 0.1) / 0.7), 0, 1) * TAU * 2 : 0;
      const dip = cu < 0 ? 0 : cu < 0.14 ? THREE.MathUtils.smoothstep(cu, 0, 0.12) * 0.9 : cu > 0.76 ? Math.sin(Math.PI * clamp01((cu - 0.76) / 0.18)) * 0.8 : -hop * 0.4;
      if (cu >= 0 && ((celebWas < 0.14 && cu >= 0.14) || (celebWas < 0.76 && cu >= 0.76))) burstAge = 0;
      celebWas = cu;

      const c = Math.min(1, castT / 1.5);
      const raise = c < 1 ? Math.sin(Math.PI * c) ** 0.6 : 0;
      const swing = Math.sin(phase) * speed * (flying ? 0.25 : 1);
      const breath = Math.sin(time * 2.1);
      const sway = Math.sin(time * 0.85) * idle * (1 - sit);
      const stretch = (flying ? THREE.MathUtils.clamp(vy * 0.035, -0.08, 0.16) : -land * 0.14 - crouch * 0.17) - dip * 0.16;
      body.position.set(sway * 0.014, (flying ? 0 : Math.abs(Math.sin(phase)) * 0.06 * speed) + breath * 0.012 + raise * 0.3 + hop * 0.55 - sit * (0.2 - Math.sin(time * 1.5) * 0.025) - crouch * 0.05, 0);
      body.scale.set(1 - stretch * 0.5, 1 + stretch, 1 - stretch * 0.5);
      body.rotation.set(speed * 0.09 + glide * 0.2 - sit * 0.03, (c < 1 ? THREE.MathUtils.smootherstep(c, 0, 1) * TAU : 0) + twirl, swing * 0.04 + sway * 0.028 + Math.sin(et * 9) * weight.wave * 0.03);
      torso.scale.set(0.23 * (1 + breath * 0.03), 0.33, 0.19 * (1 + breath * 0.022));

      let wantYaw = 0, wantPitch = 0;
      if (pose.look && idle > 0.5 && !flying && sit < 0.3 && cu < 0) {
        const dx = pose.look.x - group.position.x;
        const dz = pose.look.z - group.position.z;
        const d = Math.hypot(dx, dz);
        const yaw = wrapAngle(Math.atan2(dx, dz) - group.rotation.y);
        if (d > 0.5 && Math.abs(yaw) < 1.9) {
          wantYaw = THREE.MathUtils.clamp(yaw * 0.6, -0.6, 0.6);
          wantPitch = THREE.MathUtils.clamp(Math.atan2(group.position.y + 1.3 - pose.look.y, d) * 0.5, -0.22, 0.3);
        }
      }
      lookYaw += (wantYaw - lookYaw) * ease(4.5, dt);
      lookPitch += (wantPitch - lookPitch) * ease(4.5, dt);
      head.rotation.set(Math.sin(time * 1.3) * 0.03 - speed * 0.05 - (flying ? 0.12 : 0) + lookPitch + sit * 0.1 - lift * 0.3 - weight.celebrate * 0.15, Math.sin(time * 0.7) * 0.07 * idle * (1 - Math.min(1, Math.abs(lookYaw) * 3)) + lookYaw, -swing * 0.03 - sway * 0.02 + Math.sin(et * 9 + 0.5) * weight.wave * 0.09);
      blinkIn -= dt;
      if (blinkIn < 0) blinkIn = 2.3 + Math.random() * 3;
      const happy = joy > 0.45;
      const calm = sit > 0.45;
      for (const eye of eyes) {
        eye.open.visible = !happy && !calm;
        eye.open.scale.y = blinkIn < 0.13 ? 0.007 : 0.058;
        eye.arc.visible = happy || calm;
        eye.arc.position.y = calm ? 0.022 : -0.014;
        eye.arc.rotation.set(0, eye.sx * 0.38, calm ? Math.PI : 0);
      }
      mouth.scale.setScalar(1 + joy * 0.6 + lift * 0.2);

      legs.forEach((leg, i) => {
        const stride = flying ? -0.55 + i * 0.5 : Math.sin(phase + i * Math.PI) * (0.75 + glide * 0.2) * speed - crouch * 0.2;
        leg.rotation.set(mix(stride - hop * (0.35 + i * 0.4), -1.42 + i * 0.12, sit), (i ? -0.85 : 0.85) * sit, 0);
      });
      let lx = swing * 0.7 - raise * 1.4 + glide * 0.5 + sway * 0.03;
      let lz = 0.2 + raise * 0.5 + glide * 0.45 + breath * 0.012;
      lx = mix(lx, -0.25, weight.wave);
      lz = mix(lz, 2.5 + Math.sin(et * 10.5) * 0.36, weight.wave);
      lx = mix(lx, -0.55, sit);
      lz = mix(lz, 0.42, sit);
      lz = mix(lz, 0.8, lift);
      lx = mix(lx, -0.3, weight.celebrate);
      lz = mix(lz, 2.55 + Math.sin(et * 14) * 0.12, weight.celebrate);
      armL.rotation.set(lx, 0, lz);
      let rx = -0.85 - swing * 0.12 - raise * 1.6;
      let rz = -0.55;
      rx = mix(rx, -2.95, lift);
      rz = mix(rz, -0.12, lift);
      rx = mix(rx, -0.7, sit);
      rx = mix(rx, -2.35, weight.celebrate);
      armR.rotation.set(rx, 0, rz);
      staff.rotation.set(-rx, 0, -rz);

      const flutter = Math.sin(time * 13 + Math.sin(time * 5.1) * 1.3) * (glide * 0.06 + speed * 0.015);
      const flare1 = hop * 0.32 + sit * 0.12;
      cloak.rotation.set(0.04 + speed * 0.2 + glide * 0.42 + Math.sin(time * 1.7) * 0.025 + (flying ? 0.18 : 0) + flutter + hop * 0.25, 0, Math.sin(time * 9.5) * glide * 0.035 + sway * 0.01);
      cloak.scale.set(1 + glide * 0.32 + speed * 0.05 + flare1, 1 - glide * 0.08, 1 + glide * 0.3 + speed * 0.05 + flutter * 0.6 + flare1);
      if (bobber) { bobber.position.y = bobBase + Math.sin(time * 1.6) * 0.01; bobber.rotation.z = Math.sin(time * 2.3) * 0.07 - swing * 0.12; }
      if (twinkle) { twinkle.material.opacity = 0.45 + 0.4 * Math.sin(time * 3.3) * Math.sin(time * 1.9); twinkle.scale.setScalar(0.26 + 0.08 * Math.sin(time * 2.7)); }

      const beat = Math.sin(et * 5);
      const boost = raise * 1.4 + lift * (0.75 + beat * 0.25);
      tool.tick(time, speed, vy, phase);
      tool.halo.scale.setScalar(tool.haloSize * (1 + boost * 0.72 + Math.sin(time * 4) * 0.06));
      tool.core.emissiveIntensity = tool.coreGlow + boost * 1.1;
      light.color.copy(warmGold).lerp(toolHue, 0.3 * (1 - lift));
      light.intensity = 3.2 + raise * 26 + lift * (1.8 + beat * 0.8);
      light.distance = 8 + lift * 8;
      flare.visible = lift > 0.02;
      flare.scale.setScalar(Math.max(0.01, lift * (0.95 + beat * 0.22)));
      flare.material.opacity = lift * 0.22;

      flies.pts.visible = sit > 0.01;
      if (flies.pts.visible) {
        for (let i = 0; i < FLIES; i += 1) {
          const a = (i / FLIES) * TAU + time * 0.9;
          const r = 0.8 + Math.sin(time * 1.3 + i) * 0.09;
          flies.pos.setXYZ(i, Math.cos(a) * r, 0.5 + Math.sin(time * 1.7 + i * 1.9) * 0.24, Math.sin(a) * r);
          flies.col.setW(i, sit * (0.6 + 0.4 * Math.sin(time * 4 + i * 2.3)));
        }
        flies.pos.needsUpdate = flies.col.needsUpdate = true;
      }
      burstAge += dt;
      petals.pts.visible = burstAge < 1.3;
      if (petals.pts.visible) {
        for (let i = 0; i < PETALS; i += 1) {
          const a = rnd(i + 0.5) * TAU;
          const out = (0.5 + rnd(i + 1.5) * 1.1) * (1 - Math.exp(-3 * burstAge));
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

const FAMILIAR_LOOK: Record<WayfarerFamiliar, { height: number; halo: string }> = {
  sproutling: { height: 0.8, halo: "#BFF2A0" },
  pip: { height: 0.64, halo: "#FFE08A" },
  bramble: { height: 0.8, halo: "#CDBBFF" },
  barnaby: { height: 0.78, halo: "#FFC98A" },
};

export function createFamiliar(parent: THREE.Object3D): {
  update(dt: number, time: number, wayfarer: THREE.Object3D): void;
  setFamiliar(id: WayfarerFamiliar): void;
} {
  const sprite = artSprite(parent, "/art/ai-gardener-sproutling.webp", [0.7, 1.3, 4.6]);
  const halo = glowSprite(parent, "#BFF2A0", 0.9, [0, 0, 0], 0.22);
  const base = sprite.position.clone();
  const want = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  let current: WayfarerFamiliar = "sproutling";
  let look = FAMILIAR_LOOK.sproutling;
  let pop = 1;
  return {
    setFamiliar(id) {
      const next = WAYFARER_FAMILIARS.find((f) => f.id === id);
      if (!next || id === current) return;
      current = id;
      look = FAMILIAR_LOOK[id];
      pop = 0;
      sprite.material.map = loadArt(next.art);
      sprite.material.needsUpdate = true;
      halo.material.color.set(look.halo);
    },
    update(dt, time, wayfarer) {
      want.set(0.66 + Math.cos(time * 1.1) * 0.24, 1.22 + Math.sin(time * 2.2) * 0.08, -0.12 + Math.sin(time * 1.1) * 0.3).applyAxisAngle(up, wayfarer.rotation.y).add(wayfarer.position);
      base.lerp(want, 1 - Math.exp(-dt * 4));
      pop = Math.min(1, pop + dt * 2.4);
      sprite.position.copy(base);
      halo.position.set(base.x, base.y + look.height * 0.44, base.z);
      fit(sprite, look.height * Math.max(0.01, easeOutBack(pop)));
    },
  };
}
