/** The Daily Crossroads and Starlight Observatory. */
import * as THREE from "three";
import { hangingGardens } from "./sanctuary-groves";
import { ball, glowSprite, mesh, pivot, toon, waterMat, type Atmosphere, type Vec3Tuple } from "./sanctuary-kit";
import { compassTexture, flatTorus, fuse, lathe, paintGeo } from "./sanctuary-geom";
import { flutedPedestalGeo, gearWheelGeo, gothicStoneArchGeo, ledgerDeskGeo, spyglassTripodGeo } from "./sanctuary-station-craft";
import type { StationBuildHelpers } from "./sanctuary-stations-west";

export function buildCrossroadsStation(
  cross: THREE.Group,
  { mats, rise }: StationBuildHelpers,
): (t: number, choicePending: boolean) => void {
  const crossPlaza = fuse(
    [
      paintGeo(new THREE.CylinderGeometry(1.38, 1.44, 0.05, 28).translate(0, 0.015, 0), "#CFC2AC"),
      paintGeo(flatTorus(1.36, 0.032, 32).translate(0, 0.04, 0), "#B4A690"),
      paintGeo(flatTorus(0.76, 0.018, 28).translate(0, 0.045, 0), "#D6A84E"),
    ],
    false,
  );
  mesh(cross, crossPlaza, mats.stoneMix, [0, 0, 0], false);
  mesh(cross, flutedPedestalGeo(0.94), mats.stoneMix);
  mesh(
    cross,
    new THREE.CircleGeometry(0.41, 36).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: compassTexture() }),
    [0, 0.952, 0],
    false,
  );

  const wayStoneGeo = fuse(
    [
      paintGeo(
        lathe(
          [
            [0.2, 0],
            [0.19, 0.14],
            [0.15, 0.3],
            [0.09, 0.38],
            [0, 0.41],
          ],
          14,
        ),
        "#B5A894",
      ),
      paintGeo(flatTorus(0.155, 0.016, 14).translate(0, 0.24, 0), "#D9A84A"),
    ],
    false,
  );
  const wayHues = ["#F496B6", "#F2CA56", "#7ED2C2", "#BEA0EC"];
  for (let k = 0; k < 4; k += 1) {
    const a = k * 1.571 + 0.785;
    const wx = Math.sin(a) * 1.28;
    const wz = Math.cos(a) * 1.28;
    const wy = rise(cross, wx, wz);
    mesh(cross, wayStoneGeo, mats.stoneMix, [wx, wy - 0.02, wz]);
    ball(cross, toon(wayHues[k]), [wx, wy + 0.42, wz], 0.058);
  }

  const prism = pivot(cross, [0, 1.88, 0]);
  const crystalMat = toon("#D8FFF6", { emissive: "#FFC94D", emissiveIntensity: 0.6 });
  mesh(prism, lathe([[0, -0.34], [0.09, -0.2], [0.15, 0], [0.09, 0.2], [0, 0.34]], 20), crystalMat, [0, 0, 0], false);
  mesh(
    prism,
    fuse(
      [
        new THREE.SphereGeometry(0.04, 10, 8).translate(0, -0.36, 0),
        new THREE.SphereGeometry(0.04, 10, 8).translate(0, 0.36, 0),
        new THREE.CapsuleGeometry(0.013, 0.56, 3, 8).rotateZ(Math.PI / 2),
      ],
      false,
    ),
    mats.gold,
  );
  ball(prism, toon("#C94238"), [0.31, 0, 0], 0.032);
  const prismRings = [0.46, 0.37].map((r) =>
    mesh(cross, new THREE.TorusGeometry(r, 0.018, 8, 44), mats.gold, [0, 1.88, 0], false),
  );
  const prismGlow = glowSprite(cross, "#FFC94D", 1.7, [0, 1.88, 0], 0.3);

  return (t, choicePending) => {
    const beat = 0.5 + 0.5 * Math.sin(t * 4.2);
    const call = choicePending ? beat : 0;
    prism.rotation.y = t * 1.25;
    prism.position.y = 1.88 + Math.sin(t * 1.7) * 0.06;
    prism.scale.setScalar(1 + call * 0.13);
    crystalMat.emissiveIntensity = choicePending ? 0.9 + call * 1.1 : 0.55;
    prismGlow.material.opacity = choicePending ? 0.45 + call * 0.45 : 0.22;
    prismRings.forEach((r, k) => {
      r.position.y = prism.position.y;
      r.rotation.set(t * (0.82 - k * 0.36), t * 0.55 + k * 1.4, k * 0.7);
    });
  };
}

export function buildObservatoryStation(
  spire: THREE.Group,
  { mats, rise, tuft, companion }: StationBuildHelpers,
): (t: number, mastery: number, atmos: Atmosphere) => void {
  mesh(spire, gothicStoneArchGeo(1.22, 1.86), mats.stoneMix, [0, rise(spire, 0, -1.32), -1.32]);
  for (let k = 0; k < 5; k += 1) {
    const a = 0.45 + k * 0.56;
    tuft(
      spire,
      k % 2 ? mats.leaf : mats.leafDeep,
      [Math.cos(a) * 1.38, 1.98 + Math.sin(a) * 1.36, -1.32],
      [0.32, 0.18, 0.3],
    );
  }
  const miniArmGeo = fuse(
    [
      new THREE.CylinderGeometry(0.008, 0.008, 0.44, 6).translate(0, 0.22, 0),
      new THREE.TorusGeometry(0.14, 0.012, 6, 20),
      new THREE.TorusGeometry(0.11, 0.01, 6, 18).rotateY(Math.PI / 2),
      new THREE.SphereGeometry(0.036, 8, 6),
    ],
    false,
  );
  for (const sx of [-1, 1]) mesh(spire, miniArmGeo, mats.gold, [sx * 0.72, 2.38, -1.32], false);

  // Moon-mirror reflection ring + fluted pedestal inside solid (9.4, -4.4, r=0.9)
  mesh(spire, flatTorus(0.84, 0.055, 36), mats.stoneDeep, [0, 0.04, 0]);
  mesh(
    spire,
    new THREE.CircleGeometry(0.82, 32).rotateX(-Math.PI / 2),
    waterMat("#295E7A", "#BEE8F4", 0.05, 1),
    [0, 0.055, 0],
    false,
  ).renderOrder = 2;
  mesh(spire, flutedPedestalGeo(0.98), mats.stoneMix);
  mesh(
    spire,
    lathe(
      [
        [0.44, 0.96],
        [0.36, 1.05],
        [0.24, 1.14],
        [0, 1.14],
      ],
      20,
    ),
    mats.verdigris,
  );

  // Rotating brass armillary engine + luminous lighthouse core (`engine.webp` / `dawn.webp`)
  const astro = pivot(spire, [0, 1.72, 0]);
  const starCore = new THREE.MeshBasicMaterial({ color: "#FFF3C9", fog: false });
  const astroRings = [0.58, 0.47, 0.36].map((r) => mesh(astro, new THREE.TorusGeometry(r, 0.022, 8, 56), mats.gold));
  const astroGear = mesh(spire, gearWheelGeo(0.22), mats.gold, [0.46, 1.18, 0.14]);
  const coreCage = fuse(
    [
      flatTorus(0.13, 0.012, 18).translate(0, -0.09, 0),
      flatTorus(0.13, 0.012, 18).translate(0, 0.09, 0),
      new THREE.TorusGeometry(0.14, 0.01, 6, 18),
    ],
    false,
  );
  mesh(astro, coreCage, mats.gold, [0, 0, 0], false);
  ball(astro, starCore, [0, 0, 0], 0.095, false);
  const astroGlow = glowSprite(astro, "#CFEFFF", 1.4, [0, 0, 0], 0.48);

  // Bramble's astronomer furniture: carved lectern, sky-angled brass spyglass & Bramble perched cleanly
  const brambleY = rise(spire, 1.48, 0.56);
  const lectern = pivot(spire, [1.48, brambleY, 0.56]);
  lectern.rotation.y = -0.65;
  mesh(lectern, ledgerDeskGeo(), mats.woodMix);
  const spyY = rise(spire, -1.32, 0.58);
  const spyglass = pivot(spire, [-1.32, spyY, 0.58]);
  spyglass.rotation.y = 2.6;
  mesh(spyglass, spyglassTripodGeo(), mats.woodMix);
  companion(spire, "/art/companion-bramble.webp", 0.86, [1.46, brambleY + 0.65, 0.54]);

  const islets = hangingGardens(spire, mats);

  const ATLAS: Vec3Tuple[] = [
    [-1.9, 3.5, -0.8],
    [-1.1, 4.3, -1.2],
    [-0.2, 3.9, -1.5],
    [0.6, 4.7, -1.3],
    [1.5, 4.2, -1],
    [2.1, 5.1, -0.6],
    [0.9, 5.6, -1.4],
    [-0.4, 5.3, -1.7],
    [-1.4, 5.8, -1.2],
  ];
  const atlasLine = new THREE.LineBasicMaterial({
    color: "#BFE8FF",
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  spire.add(
    new THREE.Line(new THREE.BufferGeometry().setFromPoints(ATLAS.map((p) => new THREE.Vector3(...p))), atlasLine),
  );
  const atlas = ATLAS.map((p) => glowSprite(spire, "#DDF3FF", 0.46, p, 0.9));

  return (t, mastery, atmos) => {
    astroRings.forEach((r, k) => r.rotation.set(t * (0.46 + k * 0.21) + k, t * (0.32 - k * 0.18), k * 1.1));
    astroGear.rotation.z = -t * 0.55;
    astroGlow.material.opacity = 0.4 + 0.14 * Math.sin(t * 2.0) + atmos.aurora * 0.35;
    atlasLine.opacity = 0.25 + atmos.aurora * 0.45;
    atlas.forEach((s, i) => {
      const on = i < mastery;
      s.scale.setScalar(on ? 0.42 + 0.09 * Math.sin(t * 2.2 + i * 1.7) : 0.18);
      s.material.opacity = (on ? 0.8 + 0.2 * Math.sin(t * 3.0 + i) : 0.34) * (0.6 + 0.4 * Math.max(atmos.aurora, atmos.warmth));
    });
    islets.forEach((g, k) => {
      const a = t * (0.095 - k * 0.02) + k * 2.2;
      const r = 4.4 + k * 1.1;
      g.position.set(Math.cos(a) * r, 4.4 + k * 1.5 + Math.sin(t * 0.55 + k * 2) * 0.24, Math.sin(a) * r - 1.5);
      g.rotation.y = -a * 0.5;
    });
  };
}
