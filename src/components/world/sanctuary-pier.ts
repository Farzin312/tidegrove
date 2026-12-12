import * as THREE from "three";
import { buildMooring, MOORINGS } from "./sanctuary-mooring";
import {
  OCEAN_Y,
  PIER,
  ball,
  glowSprite,
  limb,
  loadArt,
  mesh,
  pivot,
  rnd,
  scatter,
  tile,
  toon,
  type Atmosphere,
  type Vec3Tuple,
} from "./sanctuary-kit";
import { fernClusterGeo, flatTorus, fuse, lathe, paintGeo, timberPlankGeo } from "./sanctuary-geom";
import { addOilLantern, lanternSkiffGeo, ledgerDeskGeo, tideBellGeo } from "./sanctuary-station-craft";
import type { StationBuildHelpers } from "./sanctuary-stations-west";

export function buildPierStation(
  gate: THREE.Group,
  skiffLights: THREE.Sprite[],
  { mats, lampGlows, rise, tuft, companion }: StationBuildHelpers,
): (t: number, gatePending: boolean, gateCount: number, atmos: Atmosphere, lit: number, flick: number) => void {
  const gateGlass = new THREE.MeshBasicMaterial({ color: "#FFC76B", fog: false });
  const deckY = PIER.y - gate.position.y;
  const pierStart = PIER.z0 - gate.position.z;

  // Carved ashlar stone gate piers (strictly within r=0.42 at ±1.25) & wrought-iron archwork
  const gateStoneParts: THREE.BufferGeometry[] = [];
  const gateIronParts: THREE.BufferGeometry[] = [
    new THREE.TorusGeometry(1.25, 0.052, 10, 40, Math.PI).translate(0, 2.26, 0),
    new THREE.TorusGeometry(1.04, 0.028, 8, 36, Math.PI).translate(0, 2.26, 0),
    new THREE.TorusGeometry(0.18, 0.024, 8, 22).translate(0, 3.38, 0),
  ];
  for (const sx of [-1, 1]) {
    const x = sx * 1.25;
    gateStoneParts.push(
      paintGeo(
        lathe(
          [
            [0.4, 0],
            [0.39, 0.18],
            [0.32, 0.3],
            [0.29, 0.92],
            [0.31, 1.0],
            [0.28, 1.08],
            [0.29, 1.94],
            [0.36, 2.08],
            [0.38, 2.18],
            [0, 2.18],
          ],
          18,
        ).translate(x, 0, 0),
        "#D0C2AC",
      ),
      paintGeo(flatTorus(0.305, 0.018, 18).translate(x, 1.0, 0), "#B4A690"),
    );
    gateIronParts.push(
      lathe(
        [
          [0.14, 2.66],
          [0.11, 2.74],
          [0.05, 2.81],
          [0, 2.84],
        ],
        14,
      ).translate(x, 0, 0),
      new THREE.TorusGeometry(0.24, 0.02, 6, 22, 4.4)
        .rotateZ(sx > 0 ? 0.2 : Math.PI - 4.6)
        .translate(sx * 0.78, 2.38, 0),
    );
    ball(gate, gateGlass, [x, 2.48, 0], [0.12, 0.18, 0.12], false);

    const leafDoor = pivot(gate, [sx * 1.02, 0, 0]);
    leafDoor.rotation.y = sx * 1.24;
    const doorIron: THREE.BufferGeometry[] = [
      new THREE.CapsuleGeometry(0.02, 0.78, 3, 8).rotateZ(Math.PI / 2).translate(-sx * 0.46, 0.38, 0),
      new THREE.CapsuleGeometry(0.02, 0.78, 3, 8).rotateZ(Math.PI / 2).translate(-sx * 0.46, 1.32, 0),
    ];
    for (let k = 1; k < 4; k += 1) {
      doorIron.push(new THREE.CapsuleGeometry(0.02, 1.42 + k * 0.12, 3, 8).translate(-sx * k * 0.24, 0.85 + k * 0.06, 0));
    }
    mesh(leafDoor, fuse(doorIron, false), mats.iron);
  }
  mesh(gate, fuse(gateStoneParts, false), mats.stoneMix);
  mesh(gate, fuse(gateIronParts, false), mats.iron);

  for (let k = 0; k < 7; k += 1) {
    const a = 0.28 + k * 0.43;
    tuft(gate, k % 2 ? mats.leaf : mats.leafDeep, [Math.cos(a) * 1.27, 2.26 + Math.sin(a) * 1.27, 0.05], [0.19, 0.12, 0.16]);
  }
  const beacon = ball(gate, gateGlass, [0, 3.38, 0], 0.11, false);
  const beaconGlow = glowSprite(gate, "#FFB347", 1.5, [0, 3.38, 0], 0.5);
  const pillarGlows = [-1, 1].map((sx) => glowSprite(gate, "#FFB347", 1.4, [sx * 1.25, 2.48, 0], 0.55));
  const gateLight = new THREE.PointLight("#FFB347", 5, 10, 1.8);
  gateLight.position.set(0, 2.55, 0.5);
  gate.add(gateLight);

  // Weathered flat-beveled timber pier planks, iron deck straps & mossy pier-edge tufts (`pier.webp`)
  scatter(
    gate,
    timberPlankGeo(1.74, 0.075, 0.175),
    mats.white,
    26,
    (i, o, c) => {
      o.position.set((rnd(i) - 0.5) * 0.05, deckY - 0.04, -pierStart - 0.1 - i * 0.196);
      o.rotation.y = (rnd(i + 1) - 0.5) * 0.035;
      c.setHSL(0.08 + rnd(i + 4) * 0.02, 0.28 + rnd(i + 3) * 0.08, 0.36 + rnd(i + 2) * 0.14);
    },
    true,
  );
  scatter(gate, timberPlankGeo(0.085, 0.014, 0.82), mats.iron, 4, (i, o) => {
    const sx = i % 2 ? 1 : -1;
    o.position.set(sx * 0.72, deckY + 0.004, -pierStart - 0.72 - Math.floor(i / 2) * 3.1);
  });
  scatter(gate, fernClusterGeo(), toon("#FFFFFF", { vertexColors: true, side: THREE.DoubleSide }), 6, (i, o, c) => {
    const sx = i % 2 ? 1 : -1;
    o.position.set(sx * 0.82, deckY + 0.015, -pierStart - 0.38 - Math.floor(i / 2) * 1.55);
    o.scale.setScalar(0.38 + rnd(i) * 0.16);
    o.rotation.y = i * 1.9;
    c.setHSL(0.28 + rnd(i + 3) * 0.05, 0.44, 0.42);
  });

  // Pier stringers, rope-wrapped pilings, draped catenary ropes & iconic Tide Bell post (`pier.webp` / `answer.webp`)
  const pierTimberParts: THREE.BufferGeometry[] = [];
  const pierRopeParts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    pierTimberParts.push(
      new THREE.CapsuleGeometry(0.07, 5, 4, 8).rotateX(Math.PI / 2).translate(sx * 0.62, deckY - 0.18, -pierStart - 2.6),
    );
    for (let k = 0; k < 4; k += 1) {
      const pz = -pierStart - 0.3 - k * 1.55;
      pierTimberParts.push(
        new THREE.CylinderGeometry(0.09, 0.115, 5, 12).translate(sx * 0.95, deckY - 1.72, pz),
        new THREE.SphereGeometry(0.1, 10, 8).scale(1, 0.55, 1).translate(sx * 0.95, deckY + 0.79, pz),
      );
      for (let r = 0; r < 2; r += 1) {
        pierRopeParts.push(flatTorus(0.112, 0.018, 16).translate(sx * 0.95, deckY + 0.56 + r * 0.038, pz));
      }
    }
    pierRopeParts.push(
      limb(
        Array.from({ length: 7 }, (_, k): Vec3Tuple => [
          sx * 0.95,
          deckY + (k % 2 ? 0.44 : 0.72),
          -pierStart - 0.3 - k * 0.775,
        ]),
        () => 0.022,
        36,
        6,
      ),
    );
    addOilLantern(gate, mats, lampGlows, [sx * 0.95, deckY + 1.04, -pierStart - 4.95], 0.95);
  }

  const bellPostZ = -pierStart - 1.85;
  pierTimberParts.push(
    new THREE.CylinderGeometry(0.08, 0.105, 2.55, 12).translate(0.95, deckY + 1.22, bellPostZ),
    new THREE.CylinderGeometry(0.055, 0.06, 0.88, 10).rotateZ(Math.PI / 2).translate(0.58, deckY + 2.28, bellPostZ),
    new THREE.CylinderGeometry(0.042, 0.045, 0.62, 8).rotateZ(Math.PI / 4).translate(0.75, deckY + 2.02, bellPostZ),
  );
  for (let c = 0; c < 3; c += 1) {
    pierRopeParts.push(flatTorus(0.16 + c * 0.042, 0.022, 20).translate(0.72, deckY + 0.022, bellPostZ + 0.18));
  }
  mesh(gate, fuse(pierTimberParts, false), mats.woodDeep);
  mesh(gate, fuse(pierRopeParts, false), mats.rope);

  const bellPivot = pivot(gate, [0.58, deckY + 2.22, bellPostZ]);
  mesh(bellPivot, tideBellGeo(), mats.woodMix);
  addOilLantern(gate, mats, lampGlows, [0.22, deckY + 2.02, bellPostZ], 0.88);

  // Barnaby's hollowed-root gatekeeper kiosk & open ledger desk (`ledger.webp`, within solid (-2.05, 10.85, r=0.7))
  const post = pivot(gate, [2.05, rise(gate, 2.05, 0.35), 0.35]);
  const barkArt = toon("#FFFFFF", { map: loadArt("/art/tex-storybook-bark.webp", undefined, true) });
  mesh(post, tile(new THREE.CylinderGeometry(0.46, 0.58, 0.92, 24), 2, 0.6), barkArt, [0, 0.46, 0]);
  tuft(post, mats.leaf, [0, 0.98, 0], [0.68, 0.34, 0.68]);
  ball(post, toon("#DC5B46"), [0.3, 1.24, 0.08], [0.12, 0.065, 0.12]);
  mesh(post, new THREE.CircleGeometry(0.15, 18, 0, Math.PI), new THREE.MeshBasicMaterial({ color: "#2E1F16" }), [0.18, 0.28, 0.54], false).rotation.y = 0.33;
  mesh(post, new THREE.CircleGeometry(0.085, 16), gateGlass, [-0.2, 0.56, 0.48], false).rotation.y = -0.4;
  const barnabyDesk = pivot(post, [-0.36, 0, 0.44]);
  barnabyDesk.scale.setScalar(0.78);
  barnabyDesk.rotation.y = -0.55;
  mesh(barnabyDesk, ledgerDeskGeo(), mats.woodMix);
  // Barnaby positioned clear of the open wrought-iron gate leaf from both meadow & pier views
  companion(gate, "/art/companion-barnaby.webp", 0.92, [1.66, rise(gate, 1.66, 1.32), 1.32]);

  // Sculpted curved wooden paper-lantern skiffs riding the ocean below the pier (`underpier.webp`)
  const seaY = OCEAN_Y + 0.16 - gate.position.y;
  const skiffGeo = lanternSkiffGeo();
  const roseGlass = new THREE.MeshBasicMaterial({ color: "#FF8FA3", fog: false });
  buildMooring(gate, mats);
  const boats = MOORINGS.map(([x, z]) => {
    const g = pivot(gate, [x, seaY, -pierStart + z + 0.4]);
    mesh(g, skiffGeo, mats.woodMix);
    g.scale.setScalar(1.53);
    const glow = glowSprite(g, "#FFB347", 0.88, [0.34, 0.25, 0], 0.56);
    skiffLights.push(glow);
    return {
      g,
      x,
      glass: ball(g, mats.amber, [0.34, 0.25, 0], [0.065, 0.095, 0.065], false),
      glow,
    };
  });

  const crimson = new THREE.Color("#E5261C");
  const warm = new THREE.Color("#FF9A1F");

  return (t, gatePending, gateCount, atmos, lit, flick) => {
    const alarm = gatePending ? 0.5 + 0.5 * Math.sin(t * 5) : 0;
    gateGlass.color.copy(warm).lerp(crimson, alarm * 0.9).multiplyScalar(gatePending ? 1 + alarm * 0.5 : lit);
    gateLight.color.copy(warm).lerp(crimson, alarm * 0.9);
    gateLight.intensity = gatePending ? 5 + alarm * 9 : 2 + atmos.warmth * 5;
    beacon.scale.setScalar(gatePending ? 0.13 + alarm * 0.06 : 0.1);
    beaconGlow.material.color.copy(gateLight.color);
    beaconGlow.material.opacity = gatePending ? 0.5 + alarm * 0.45 : 0.25;
    for (const g of pillarGlows) {
      g.material.color.copy(gateLight.color);
      g.material.opacity = (0.25 + atmos.warmth * 0.5) * flick;
    }
    bellPivot.rotation.z =
      Math.sin(t * 1.35) * (0.04 + atmos.wind * 0.05) + (gatePending ? Math.sin(t * 6) * 0.14 : 0);
    boats.forEach((b, i) => {
      const waiting = i < gateCount;
      b.g.position.x = b.x * (waiting ? 0.9 : 1) + Math.sin(t * 0.4 + i * 1.9) * 0.22;
      b.g.position.y = seaY + Math.sin(t * 1.1 + i * 2.3) * 0.07;
      b.g.rotation.set(
        Math.sin(t * 0.9 + i) * 0.06,
        i * 1.3 + Math.sin(t * 0.3 + i) * 0.3,
        Math.sin(t * 1.2 + i * 2) * 0.07,
      );
      b.glass.material = waiting ? roseGlass : mats.amber;
      b.glow.material.color.set(waiting ? 0xff8fa3 : 0xffb347);
      b.glow.material.opacity = (waiting ? 0.75 : 0.25 + atmos.warmth * 0.45) * flick;
    });
  };
}
