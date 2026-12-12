/**
 * The Remembering Tree — what the Great Tree has been taught, grown first where the opening lens can read it: the two low boughs, a vine winding up the
 * lower trunk and a runner along the cottage eave; then, as more is learned, out along the high boughs and over the faces of the canopy itself.
 * One luminous leaf per first lesson win, one bloom per next-day review, one amber pear per piece of knowledge carried through a dungeon route,
 * and Nell's compass in the empty bark cradle once it is earned. Without any of that, only living wood, quiet buds and the cradle are here:
 * nothing is ever shown that was not earned.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { tinted } from "./sanctuary-geom";
import { cottageHarvest } from "./cottage-harvest";
import type { CrownMap } from "@/contracts/remembering-tree";
import type { TreeGrowth } from "@/contracts/workshop";
import { LENS, type Bough, type GreatTree } from "./great-tree";
import type { TreeCanopy } from "./great-tree-canopy";
import { eaveAt } from "./root-cottage";
import { BALL, COTTAGE, glowSprite, limb, mesh, pivot, rnd, scatter, toon, type Vec3Tuple } from "./sanctuary-kit";

export interface RememberingTreeFrame { dt: number; time: number; motion: number; warmth: number; wind: number; tree?: TreeGrowth; crown?: CrownMap }

/** Where Nell's compass rests: on the trunk beside the cottage spire, clear of it from the opening lens. */
const CRADLE = { y: 4.4, bearing: 0.84 };
const CAP = 348, TAU = Math.PI * 2, GOLDEN = 0.618034, { clamp, lerp, smoothstep } = THREE.MathUtils;
const UP = new THREE.Vector3(0, 1, 0);

interface Runner extends Bough { heart: THREE.Vector3; from: number; to: number }
/** `lush` enlarges what grows on the far, high canopy so it still reads from the meadow. */
interface Site { at: THREE.Vector3; dir: THREE.Vector3; face: THREE.Vector3; lush: number }

/** Merges parts and frees the pieces; every part must carry position, normal, uv and colour. */
function fuse(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const geo = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return geo;
}

/** A folded, gently curling blade growing along +Y from its stalk, `half` wide at its fullest. */
function blade(half: number, curl: number, rows: number, fullest: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(2, 1, 4, rows).translate(0, 0.5, 0), p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const s = p.getX(i), t = p.getY(i), w = half * Math.sin(Math.PI * t ** fullest) ** 0.85;
    p.setXYZ(i, s * w, t, Math.abs(s) * w * 0.42 + curl * t * t);
  }
  geo.computeVertexNormals();
  return geo;
}

export const leafGeometry = () => tinted(blade(0.3, -0.2, 8, 0.78), (x, y, _z, c) => {
  const rib = 1 - smoothstep(Math.abs(x), 0.012, 0.1);
  c.setRGB(0.21, 0.31, 0.34).lerp(new THREE.Color(1.28, 1.12, 0.88), smoothstep(y, 0.05, 0.85)).lerp(new THREE.Color(2.4, 1.58, 0.92), rib * 0.85);
});

export function bloomGeometry() {
  // A notched rim and a shallow cup let the warm throat show between the petals.
  const parts: THREE.BufferGeometry[] = Array.from({ length: 5 }, (_, k) => {
    const petal = blade(0.38, 0.17, 5, 1.38), p = petal.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), v = p.getY(i);
      if (v > 0.95) p.setXYZ(i, ((i % 5) - 2) * 0.11, i % 5 === 2 ? 0.895 : 0.95, 0.23);
      else p.setY(i, v + 0.06 * u);
    }
    petal.computeVertexNormals();
    return tinted(petal, (x, y, _z, c) => {
      const edge = smoothstep(Math.abs(x), 0.2, 0.37);
      c.setRGB(0.87, 0.18, 0.18).lerp(new THREE.Color(1, 0.9, 0.76), smoothstep(y, 0.04, 0.76));
      c.lerp(new THREE.Color(1, 0.53, 0.48), 0.52 * edge);
    }).rotateX(0.2).scale(0.56, 0.56, 0.56).rotateZ((k / 5) * TAU);
  });
  parts.push(tinted(new THREE.SphereGeometry(0.14, 8, 6).translate(0, 0, 0.105), (_x, _y, z, c) => {
    c.setRGB(0.92, 0.26, 0.018).lerp(new THREE.Color(1, 0.78, 0.12), smoothstep(z, 0.07, 0.24));
  }));
  return fuse(parts);
}

/** The pear hangs from the origin. Its cheek, stem and two leaves share a single instanced draw. */
export function pearGeometry() {
  const profile = [
    [0, -1.115], [0.15, -1.16], [0.32, -1.06], [0.38, -0.88], [0.34, -0.7],
    [0.217, -0.52], [0.156, -0.365], [0.105, -0.295], [0, -0.315],
  ];
  const shape = new THREE.SplineCurve(profile.map(([r, h]) => new THREE.Vector2(r, h)));
  const pear = new THREE.LatheGeometry(shape.getPoints(20), 22), p = pear.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const lobe = 1 + 0.045 * Math.cos(5 * Math.atan2(z, x)) * smoothstep(-y, 0.84, 1.16);
    p.setXYZ(i, x * lobe + 0.052 * smoothstep(y, -0.88, -0.36), y, z * lobe);
  }
  pear.computeVertexNormals();
  const stalk = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.025, 0), new THREE.Vector3(-0.017, -0.102, 0.012),
    new THREE.Vector3(0.052, -0.24, 0), new THREE.Vector3(0.052, -0.35, 0),
  ]);
  const leaf = (angle: number, scale: number) =>
    tinted(blade(0.32, -0.27, 5, 0.87), (x, y, _z, c) => {
      c.setRGB(0.025, 0.18, 0.1).lerp(new THREE.Color(0.43, 0.81, 0.23), y * 0.6 + (Math.abs(x) < 0.02 ? 0.36 : 0));
    }).scale(scale, scale, scale).rotateX(0.33).rotateZ(-1.9).rotateY(angle).translate(0.01, -0.135, 0);
  return fuse([
    tinted(pear, (x, y, z, c) => {
      const cheek = smoothstep(x + 0.35 * z, 0.07, 0.36);
      const neck = smoothstep(y, -0.48, -0.3);
      c.setRGB(0.51, 0.095, 0.009).lerp(new THREE.Color(1, 0.65, 0.063), smoothstep(y, -1.16, -0.63));
      c.lerp(new THREE.Color(1, 0.24, 0.035), 0.6 * cheek).lerp(new THREE.Color(0.53, 0.52, 0.066), neck);
    }),
    tinted(new THREE.TubeGeometry(stalk, 7, 0.032, 5), (_x, _y, z, c) => c.setRGB(0.31 + z, 0.14 + z, 0.04)),
    leaf(-0.15, 0.53), leaf(2.1, 0.34),
  ]);
}

const brassTone = (hex: string) => { const tone = new THREE.Color(hex); return (_x: number, _y: number, _z: number, c: THREE.Color) => { c.copy(tone); }; };
/** Eight-pointed wayfinding rose, long cardinal points over short ordinals. */
function roseGeometry(): THREE.BufferGeometry {
  const points = Array.from({ length: 16 }, (_, i) => { const r = i % 2 ? 0.075 : i % 4 ? 0.2 : 0.35, a = (i / 16) * TAU; return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r); });
  return new THREE.ShapeGeometry(new THREE.Shape(points)).translate(0, 0, 0.035);
}

/** Grows on the Great Tree's real bark, its low and high boughs, its canopy and the cottage eave. */
export function createRememberingTree(tree: GreatTree, canopy: TreeCanopy, bark: THREE.Material, brass: THREE.Material): { update(f: RememberingTreeFrame): void } {
  const root = pivot(tree.root), { barkAt } = tree;
  root.name = "remembering-growth";

  // ── Living wood: always here, so the tree is whole before the first lesson ──
  const runner = (bough: Bough, from: number, to: number, heart: Vec3Tuple): Runner => ({ ...bough, from, to, heart: new THREE.Vector3(...heart) });
  const tendril = (points: Vec3Tuple[], radius: (u: number) => number, segs: number, from: number, to: number, heart: Vec3Tuple): Runner => {
    mesh(root, tinted(limb(points, (u, a) => radius(u) * (1 + 0.07 * Math.sin(a * 2 + u * 11)), segs, 7, [1, 3]), (_x, _y, _z, c) => c.setRGB(0.8, 1, 0.62)), bark);
    return runner({ curve: new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), radius }, from, to, heart);
  };
  const [bough, reach] = [runner(tree.low[0], 0.3, 0.9, [0, 3.4, 0]), runner(tree.low[1], 0.3, 0.9, [0, 3.9, 0])];
  const vine = tendril(([[0.4, 1.95], [1.2, 1.85], [2, 1.6], [2.8, 1.42], [3.6, 1.5], [4.4, 1.5], [5.1, 1.2], [5.7, 0.75], [6.2, 0.3], [6.8, -0.1]] as Array<[number, number]>).map(([y, b]) => barkAt(y, b, 0.05)), (u) => 0.06 * (1 - u * 0.6), 64, 0.1, 0.97, [0, 3, 0]);
  const eave = tendril([barkAt(1.95, 1.45, 0), ...Array.from({ length: 15 }, (_, i) => eaveAt(1.72 - i * 0.215))], (u) => 0.034 * (1 - u * 0.5), 72, 0.16, 1, [COTTAGE.x, 1.4, COTTAGE.z]);

  // ── Where memories grow: early ranks cycle through the runners the opening lens sees; later ones climb the high boughs and spread over the canopy ──
  const RUNNERS = [vine, bough, eave, reach, bough, vine, reach], START = new Map([[vine, 0.74], [bough, 0.46], [eave, 0.62], [reach, 0.5]]), used = new Map<Runner, number>();
  const high = tree.high.map((b) => runner(b, 0.25, 0.92, [0, 8, 0]));
  const sites: Site[] = Array.from({ length: CAP }, (_, i) => {
    if (i >= 36 && i % 5 > 1) {
      const { at, out } = canopy.perch(i, i % 5 === 2), dir = new THREE.Vector3(out.z, 0.2 - rnd(i) * 0.7, -out.x).addScaledVector(out, 0.35).normalize();
      return { at, dir, face: out, lush: 1.7 };
    }
    const on = i >= 36 && i % 5 === 1 ? high[(i * 3) % high.length] : RUNNERS[i % RUNNERS.length], n = used.get(on) ?? 0, u = lerp(on.from, on.to, ((START.get(on) ?? 0.5) + n * GOLDEN) % 1);
    used.set(on, n + 1);
    const at = on.curve.getPointAt(u), along = on.curve.getTangentAt(u), out = at.clone().sub(on.heart).setY(0).normalize();
    const hung = on !== vine && on !== eave;
    // Boughs carry leaves on alternate sides; on bark and eave they lie outward and fan to either side of the stem.
    const face = hung ? new THREE.Vector3(Math.sin(LENS), 0.62, Math.cos(LENS)).normalize() : out.clone().addScaledVector(UP, 0.35).normalize();
    const side = new THREE.Vector3().crossVectors(face, along).normalize().multiplyScalar(n % 2 ? 1 : -1);
    const dir = side.addScaledVector(along, 0.55 + rnd(i) * 0.5).addScaledVector(face, 0.18 + rnd(i + 3) * 0.3).normalize();
    at.addScaledVector(dir, on.radius(u) * 0.7 + (n > 6 ? rnd(i + 5) * (hung ? 0.5 : 0.24) : 0)).addScaledVector(face, on.radius(u) * 0.7);
    if (hung && n > 6) at.y -= rnd(i + 11) ** 2 * 0.45; // later sprays trail below the bough
    return { at, dir, face, lush: 1 };
  });
  const basis = new THREE.Matrix4(), bx = new THREE.Vector3(), bz = new THREE.Vector3();
  const orient = (o: THREE.Object3D, up: THREE.Vector3, face: THREE.Vector3) => { bx.crossVectors(up, face).normalize(); bz.crossVectors(bx, up); o.quaternion.setFromRotationMatrix(basis.makeBasis(bx, up, bz)); };

  // ── Growth: one draw call per kind; the shader unfurls each instance as `uGrown` passes its rank, and lets it flutter ──
  const clock = { value: 0 }, sway = { value: 0 }, light = { value: 0.3 };
  const growth = (geo: THREE.BufferGeometry, glow: number, place: (i: number, o: THREE.Object3D, c: THREE.Color) => void, wax = false) => {
    const mat = toon("#FFFFFF", { vertexColors: true, side: THREE.DoubleSide }), grown = { value: 0 }, strength = { value: glow };
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uGrown: grown, uClock: clock, uSway: sway, uLight: light, uStrength: strength, uWax: { value: wax } });
      shader.vertexShader = `attribute float aRank; uniform float uGrown; uniform float uClock; uniform float uSway;\n${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
        float unfurl = clamp(uGrown - aRank, 0.0, 1.0); unfurl = unfurl * unfurl * (3.0 - 2.0 * unfurl);
        transformed *= unfurl;
        transformed.xz += vec2(sin(uClock * 1.7 + aRank * 1.9), cos(uClock * 1.3 + aRank * 2.7)) * uSway * abs(position.y) * unfurl;`);
      shader.fragmentShader = `uniform float uLight; uniform float uStrength; uniform bool uWax;\n${shader.fragmentShader}`
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * uLight * uStrength;")
        .replace("#include <opaque_fragment>", `
          if (uWax && diffuseColor.r > 0.45 && diffuseColor.g > 0.1) {
            // A painted high light above the rounded cheek. Keep the fruit legible against a bright sky.
            float spot = dot(normal, normalize(vec3(-0.44, 0.47, 0.79)));
            float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.0);
            outgoingLight *= 0.78 + 0.25 * smoothstep(-0.3, 0.72, spot);
            outgoingLight += vec3(1.0, 0.74, 0.28) * (0.28 * smoothstep(0.4, 1.0, spot) + 0.35 * rim);
            outgoingLight += vec3(1.0, 0.88, 0.6) * smoothstep(0.955, 0.993, spot);
          }
          #include <opaque_fragment>`);
    };
    geo.setAttribute("aRank", new THREE.InstancedBufferAttribute(Float32Array.from({ length: CAP }, (_, i) => i), 1));
    const im = scatter(root, geo, mat, CAP, place);
    im.computeBoundingSphere(); // measured while full, so culling stays right at any count
    im.count = 0; im.visible = false;
    return { grown, im };
  };
  /** The first memories are the largest; later ones are finer, so a full tree reads as foliage instead of clutter. */
  const size = (i: number, first: number, last: number) => lerp(first, last, smoothstep(i, 0, 70)) * (0.9 + rnd(i + 8) * 0.2);
  const TEAL = ["#29B99E", "#42CCAF", "#149792"], GOLD = ["#DEA62C", "#E7BB4F"];
  const leaves = growth(leafGeometry(), 1, (i, o, c) => { const s = sites[i]; o.position.copy(s.at); orient(o, s.dir, s.face); o.scale.setScalar(size(i, 0.66, 0.36) * s.lush); c.set(i % 3 === 1 ? GOLD[i % 2] : TEAL[i % TEAL.length]); });
  const blooms = growth(bloomGeometry(), 0.75, (i, o) => { const s = sites[i]; o.position.copy(s.at).addScaledVector(s.face, 0.1).addScaledVector(s.dir, 0.06); orient(o, s.dir, s.face); o.rotateZ(rnd(i) * TAU); o.scale.setScalar(size(i, 0.5, 0.21) * s.lush); });
  const pearAt = (i: number, o: THREE.Object3D) => {
    if (i < 8) {
      const on = i % 2 ? reach : bough, u = lerp(0.36, 0.86, (0.36 + Math.floor(i / 2) * GOLDEN) % 1);
      o.position.copy(on.curve.getPointAt(u)).addScaledVector(UP, -on.radius(u) * 0.8);
    } else if (i % 3 === 0) { const on = high[(i * 5) % high.length], u = lerp(0.4, 0.8, rnd(i)); o.position.copy(on.curve.getPointAt(u)).addScaledVector(UP, -on.radius(u) * 0.8); }
    else o.position.copy(canopy.perch(i * 7 + 3, true).at);
    return size(i, 0.62, 0.4);
  };
  const fruit = growth(pearGeometry(), 0.6, (i, o) => { const s = pearAt(i, o); o.rotation.y = rnd(i) * TAU; o.scale.setScalar(s); }, true);

  leaves.im.name = "lesson-leaves";
  blooms.im.name = "lesson-blooms";
  fruit.im.name = "ripe-pears";
  const harvest = cottageHarvest(root, fruit.im, blooms.im);

  // Closed buds wait along the living wood; a glow rests on each pear, and one quiet halo marks the newest leaf.
  scatter(root, BALL, toon("#FFFFFF"), 24, (i, o, c) => { const s = sites[i]; o.position.copy(s.at); orient(o, s.dir, s.face); o.scale.set(0.045, 0.085, 0.045); c.set(i % 2 ? "#7FA65A" : "#A2B86A"); });
  const halos: THREE.Sprite[] = [];
  for (let i = 0; i < 2; i += 1) { const s = glowSprite(root, "#FFB13D", 1.25, [0, 0, 0], 0.5), o = new THREE.Object3D(), k = pearAt(i, o); s.position.copy(o.position).addScaledVector(UP, -0.78 * k); s.visible = false; halos.push(s); }
  const newest = glowSprite(root, "#9FF5DC", 1.1, [0, 0, 0], 0);

  // ── Nell's compass: an empty ring of bark on the trunk, until the heirloom itself is earned ──
  const cradle = pivot(root, barkAt(CRADLE.y, CRADLE.bearing, 0.15)), compass = pivot(cradle, [0, 0, 0.05]);
  cradle.rotation.set(-0.06, lerp(CRADLE.bearing, LENS, 0.5), 0, "YXZ"); cradle.scale.setScalar(0.84);
  mesh(cradle, tinted(new THREE.TorusGeometry(0.47, 0.04, 8, 40), (_x, _y, _z, c) => c.setRGB(1, 0.94, 0.86)), bark);
  compass.name = "remembering-compass"; compass.visible = false;
  mesh(compass, fuse([
    tinted(new THREE.TorusGeometry(0.43, 0.055, 10, 44), brassTone("#F2B544")), tinted(new THREE.TorusGeometry(0.09, 0.025, 8, 20).translate(0, 0.54, 0), brassTone("#F2B544")),
    ...[0, 1, 2, 3].map((k) => tinted(new THREE.SphereGeometry(0.04, 10, 8).translate(Math.sin((k * TAU) / 4) * 0.43, Math.cos((k * TAU) / 4) * 0.43, 0.05), brassTone("#FFF0BC"))),
  ]), toon("#FFFFFF", { vertexColors: true, emissive: "#8A5200", emissiveIntensity: 0.6 }), [0, 0, 0], false);
  const dial = new THREE.MeshBasicMaterial({ color: "#0F4F5C", fog: false }), rose = new THREE.MeshBasicMaterial({ color: "#FFE39A", fog: false });
  mesh(compass, new THREE.CircleGeometry(0.42, 40), dial, [0, 0, 0.01], false);
  mesh(compass, roseGeometry(), rose, [0, 0, 0], false);
  const needle = pivot(compass, [0, 0, 0.07]);
  mesh(needle, new THREE.OctahedronGeometry(1, 0).scale(0.04, 0.3, 0.02), brass, [0, 0, 0], false);
  const beckon = glowSprite(compass, "#7FF0DC", 2.1, [0, 0, 0.12], 0.4);

  const kinds = [{ ...leaves, key: "leaves" }, { ...blooms, key: "blooms" }, { ...fruit, key: "fruit" }] as const;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  let known = false;
  return {
    update: ({ dt, time, motion, warmth, wind, tree, crown }) => {
      const still = motion < 0.5 || calm.matches, // quiet mode or the system setting
         pulse = still ? 0.5 : 0.5 + 0.5 * Math.sin(time * 1.4);
      clock.value = time; sway.value = still ? 0 : 0.035 * (0.5 + wind) * motion; light.value = 0.3 + warmth * 0.3;
      harvest(crown, dt, still);
      for (const { key, grown, im } of kinds) {
        const goal = tree ? clamp(Math.floor(tree[key]) || 0, 0, CAP) : 0;
        // What was already remembered is simply there; only growth earned while you watch unfurls, and never under reduced motion.
        grown.value = !known || still || goal < grown.value ? goal : Math.min(goal, grown.value + dt * Math.max(0.8, (goal - grown.value) * 0.9));
        im.count = Math.ceil(grown.value); im.visible = im.count > 0;
      }
      if (tree) known = true;
      const latest = Math.ceil(leaves.grown.value) - 1;
      newest.visible = latest >= 0;
      if (latest >= 0) { newest.position.copy(sites[latest].at).addScaledVector(sites[latest].dir, 0.25).addScaledVector(sites[latest].face, 0.15); newest.material.opacity = 0.24 + pulse * 0.14 + warmth * 0.1; }
      halos.forEach((s, i) => { s.visible = crown ? crown.pears.some((p, n) => p.site === i && n < fruit.grown.value) : fruit.grown.value > i; s.material.opacity = clamp(fruit.grown.value - (crown?.pears.findIndex(p => p.site === i) ?? i), 0, 1) * (0.26 + pulse * 0.1 + warmth * 0.2); });
      compass.visible = tree?.compass === true;
      needle.rotation.z = -0.5 + (still ? 0 : Math.sin(time * 0.9) * 0.1 + Math.sin(time * 2.3) * 0.04);
      beckon.material.opacity = 0.2 + pulse * 0.1 + warmth * 0.2;
    },
  };
}
