import { beacon, botanical, dust, embers, glow, mist, rain, snow, stars, steam, water } from "./story-atmosphere-layers";

/** Atmosphere specifications for the 31 Atlas realm plates. */
export const REALM_ATMOSPHERES = {
  "realms/kiln": {
    key: "realms/kiln",
    palette: "ember",
    label: "Kiln firebox glow, rising embers, and overhead workshop lamp",
    layers: [
      glow(12, 54, "clay", 1.15, 4.2),
      embers(6, 26, 34, 68, 7, "petal", 5.6),
      glow(74, 27, "firefly", 0.65, 5.4),
      dust(34, 82, 20, 70, 4, "gold", 12),
    ],
  },
  "realms/hive": {
    key: "realms/hive",
    palette: "botanical",
    label: "Sunlit pollen and golden bee flight near the hive gate",
    layers: [
      botanical(18, 82, 20, 74, 7, "petal", 8.8),
      dust(14, 86, 16, 70, 5, "firefly", 10.6),
    ],
  },
  "realms/loom": {
    key: "realms/loom",
    palette: "brass",
    label: "Quay weaving loft dust motes and warm lantern light",
    layers: [
      glow(66, 34, "gold", 0.9, 5.8),
      dust(14, 86, 16, 74, 6, "haze", 11.2),
    ],
  },
  "realms/scales": {
    key: "realms/scales",
    palette: "tide",
    label: "Harbour sea mist and brass scale glint",
    layers: [
      water(5, "dew", 6.6),
      mist(34, 52, 2, "mist", 23),
      dust(24, 78, 22, 66, 4, "gold", 11.5),
    ],
  },
  "realms/hall": {
    key: "realms/hall",
    palette: "hearth",
    label: "Village hall hearth warmth and floating lamplight dust",
    layers: [
      glow(52, 34, "firefly", 1.0, 5.6),
      dust(16, 84, 18, 74, 6, "gold", 12.2),
    ],
  },
  "realms/boatwright": {
    key: "realms/boatwright",
    palette: "brass",
    label: "Boatbuilder workshop timber dust and warm bench lamp",
    layers: [
      glow(64, 38, "firefly", 0.95, 5.4),
      dust(16, 84, 16, 74, 6, "gold", 11.8),
    ],
  },
  "realms/bread": {
    key: "realms/bread",
    palette: "ember",
    label: "Predawn headland mist and warm oven steam",
    layers: [
      mist(32, 56, 3, "mist", 20),
      steam(24, 62, 28, 62, 4, "haze", 7.8),
      glow(28, 58, "petal", 0.85, 4.8),
    ],
  },
  "realms/dairy": {
    key: "realms/dairy",
    palette: "ember",
    label: "Rising whey steam curls and warm hearthside air",
    layers: [
      steam(20, 66, 26, 68, 5, "haze", 7.4),
      glow(26, 56, "clay", 0.9, 4.9),
      mist(56, 76, 2, "mist", 24),
    ],
  },
  "realms/hill": {
    key: "realms/hill",
    palette: "botanical",
    label: "Uphill meadow breeze and drifting sunlit seeds",
    layers: [
      botanical(12, 88, 16, 70, 6, "haze", 10.6),
      mist(22, 42, 2, "haze", 25),
    ],
  },
  "realms/scooter": {
    key: "realms/scooter",
    palette: "brass",
    label: "Steep harbour breeze and subtle copper-sky glints",
    layers: [
      mist(26, 48, 2, "mist", 21),
      dust(18, 84, 22, 72, 6, "dew", 9.4),
    ],
  },
  "realms/bus": {
    key: "realms/bus",
    palette: "brass",
    label: "Morning coastal road mist and cooling vapour drift",
    layers: [
      mist(36, 62, 3, "mist", 22),
      steam(54, 82, 42, 72, 4, "haze", 8.2),
    ],
  },
  "realms/kitchen": {
    key: "realms/kitchen",
    palette: "ember",
    label: "Inn kitchen steam wisps and warm hearth embers",
    layers: [
      steam(26, 72, 24, 62, 5, "haze", 7.2),
      glow(22, 52, "clay", 0.9, 4.8),
      embers(16, 40, 38, 70, 4, "petal", 6.4),
    ],
  },
  "realms/telescope": {
    key: "realms/telescope",
    palette: "starlight",
    label: "Deep twilight starfield, hero star gleam, and crate lantern",
    layers: [
      stars(38, 8, "sparkle", 59, 15),
      glow(68, 74, "firefly", 0.8, 4.8),
      mist(44, 58, 2, "mist", 26),
    ],
  },
  "realms/beans": {
    key: "realms/beans",
    palette: "botanical",
    label: "Morning windowsill sunlight and botanical motes",
    layers: [
      glow(46, 28, "dew", 0.95, 6.2),
      botanical(18, 82, 20, 74, 6, "mint", 10.4),
      dust(22, 78, 16, 66, 5, "firefly", 11.4),
    ],
  },
  "realms/incubator": {
    key: "realms/incubator",
    palette: "hearth",
    label: "Warm brood-box glow and steady green heartbeat pulse",
    layers: [
      glow(50, 52, "firefly", 1.0, 5.2),
      beacon(68, 56, "mint", 2, 2.0),
      dust(20, 80, 18, 68, 4, "gold", 12),
    ],
  },
  "realms/houses": {
    key: "realms/houses",
    palette: "tide",
    label: "Calm flood-lake shimmer and distant orbital starlight",
    layers: [
      water(7, "dew", 6.4),
      stars(32, 5, "sparkle"),
      mist(40, 54, 2, "mist", 24),
    ],
  },
  "realms/kittens": {
    key: "realms/kittens",
    palette: "tide",
    label: "Sunlit harbour air motes and rigging breeze",
    layers: [
      water(5, "dew", 6.8),
      dust(18, 82, 18, 70, 5, "firefly", 11.2),
    ],
  },
  "realms/cradle": {
    key: "realms/cradle",
    palette: "hearth",
    label: "Hushed nursery lamp warmth and sleepy dust motes",
    layers: [
      glow(62, 36, "firefly", 1.0, 5.8),
      dust(18, 82, 18, 74, 5, "haze", 13.4),
    ],
  },
  "realms/cosmos": {
    key: "realms/cosmos",
    palette: "starlight",
    label: "Parallax starfield and quiet deep-sky shimmer",
    layers: [
      stars(58, 9, "sparkle", 48, 22),
      dust(14, 86, 14, 70, 5, "plum", 13.2),
    ],
  },
  "realms/treehouse": {
    key: "realms/treehouse",
    palette: "botanical",
    label: "Orchard boughs with drifting blossoms and sunlit pollen",
    layers: [
      botanical(12, 88, 12, 72, 7, "blush", 10.6),
      dust(18, 82, 18, 66, 4, "petal", 11.8),
    ],
  },
  "realms/fair": {
    key: "realms/fair",
    palette: "hearth",
    label: "Summer fair tent lanterns and light evening breeze",
    layers: [
      glow(36, 36, "firefly", 0.9, 5.0),
      glow(66, 38, "petal", 0.85, 5.6),
      botanical(16, 84, 18, 68, 5, "sparkle", 10.2),
    ],
  },
  "realms/grocer": {
    key: "realms/grocer",
    palette: "brass",
    label: "Shop-window sunbeams and glass-bead prism glints",
    layers: [
      glow(44, 34, "haze", 0.9, 6.0),
      dust(18, 82, 18, 72, 6, "dew", 11.2),
    ],
  },
  "realms/shallows": {
    key: "realms/shallows",
    palette: "tide",
    label: "Sunlit lake shallows shimmer and clear harbour air",
    layers: [
      water(8, "dew", 5.6),
      dust(16, 84, 16, 56, 4, "haze", 11.5),
    ],
  },
  "realms/fiddle": {
    key: "realms/fiddle",
    palette: "tide",
    label: "Riverbank spray glints and soft harmonic shimmer",
    layers: [
      water(6, "dew", 5.8),
      beacon(48, 44, "gold", 2, 5.0),
      botanical(20, 80, 22, 68, 4, "sparkle", 10.4),
    ],
  },
  "realms/weather": {
    key: "realms/weather",
    palette: "frost",
    label: "Drifting cloud-base mist and fine barometer rain",
    layers: [
      mist(14, 42, 3, "mist", 19),
      rain(7, "sky", 2.4),
    ],
  },
  "realms/radio": {
    key: "realms/radio",
    palette: "starlight",
    label: "Evening sea mist and pulsing cross-water radio rings",
    layers: [
      beacon(54, 34, "sky", 2, 3.8),
      mist(44, 64, 2, "mist", 23),
      stars(32, 5, "sparkle"),
    ],
  },
  "realms/market": {
    key: "realms/market",
    palette: "hearth",
    label: "Morning harbour sun motes and bay water glints",
    layers: [
      water(5, "dew", 6.6),
      dust(16, 84, 16, 66, 6, "firefly", 10.8),
    ],
  },
  "realms/feast": {
    key: "realms/feast",
    palette: "frost",
    label: "Winter dusk snowfall, warm harbour string lights, and night stars",
    layers: [
      snow(9, "surface", 10.2),
      glow(44, 52, "firefly", 0.9, 4.8),
      glow(74, 52, "gold", 0.85, 5.4),
      stars(28, 5, "haze"),
    ],
  },
  "realms/memorial": {
    key: "realms/memorial",
    palette: "frost",
    label: "Slow coastal stone mist and hushed sea-air flecks",
    layers: [
      mist(36, 66, 3, "mist", 25),
      dust(16, 84, 22, 74, 5, "haze", 13),
    ],
  },
  "realms/qubits": {
    key: "realms/qubits",
    palette: "starlight",
    label: "Lighthouse twilight twin-light interference rings and crisp stars",
    layers: [
      beacon(44, 38, "dew", 2, 4.4),
      beacon(58, 38, "sparkle", 2, 4.4),
      stars(36, 6, "haze"),
    ],
  },
  "realms/nurse": {
    key: "realms/nurse",
    palette: "hearth",
    label: "Calm sunlit clinic window dust and reassuring lamp glow",
    layers: [
      glow(64, 34, "firefly", 0.95, 6.2),
      dust(16, 82, 16, 72, 5, "haze", 13.0),
    ],
  },
} as const;
