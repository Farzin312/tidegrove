import type { CompanionId } from "@/components/shell/GardenerDrawer";
import type { ArchipelagoIsland, TravelVessel } from "@/contracts/archipelago";
import type { WayfarerEmote, WayfarerProfile } from "@/contracts/avatar";
import type { DriftEncounter } from "@/contracts/encounters";
import type { GardenWallet, SeedSpecies } from "@/contracts/garden-economy";
import type { IdeaSummaryView } from "@/contracts/types";
import type { LifeSanctuaryState } from "@/contracts/vitality";
import type * as THREE from "three";
import type { GardenRealmId, ResolvedWeather } from "@/contracts/weather";

export type { GardenRealmId } from "@/contracts/weather";

export type SpellKind = "water" | "plant" | "branch" | "storm" | "vitality";
/** The four spell-deck actions bound to the 1 / 2 / 3 / 4 keys. */
export type HotkeySpellKind = Exclude<SpellKind, "vitality">;
export const HOTKEY_SPELLS: readonly HotkeySpellKind[] = ["water", "plant", "branch", "storm"];

export interface ActiveSpellCast {
  id: number;
  kind: SpellKind;
  targetIdeaId: string | null;
  /** Optional world-space point (e.g., open soil plot when planting, or hearth for vitality). */
  worldPos?: [number, number, number];
  /** Triggers an extra golden level-up pillar & starburst when watering advances a stage. */
  leveledUp?: boolean;
  /** Uses golden brass watering aura when unlocked in Seed Stall. */
  brassTier?: boolean;
}

export type SanctuaryStationKind = "companion" | "vitality" | "choices" | "gate" | "stall";

export interface SanctuaryStationInfo {
  id: string;
  kind: SanctuaryStationKind;
  companionId?: CompanionId;
  name: string;
  stationTitle: string;
  routeHref: string;
  worldPos: [number, number, number];
}

/** The six walkable stations. Four of them anchor a Garden Realm; the Crossroads sits on the eastern overlook. */
export const SANCTUARY_STATIONS: SanctuaryStationInfo[] = [
  { id: "station_vitality", kind: "vitality", name: "Vitality Hearth", stationTitle: "Sunlit Spring & Tidemark Hearth", routeHref: "/world", worldPos: [-9.2, 0, -5.6] },
  { id: "station_choices", kind: "choices", name: "Daily Crossroads", stationTitle: "Daily Crossroads Compass", routeHref: "/world", worldPos: [8.2, 0, 5.2] },
  { id: "station_bramble", kind: "companion", companionId: "bramble", name: "Bramble", stationTitle: "Bramble's Starlight Observatory", routeHref: "/forecast", worldPos: [9.4, 0, -4.4] },
  { id: "station_pip", kind: "stall", companionId: "pip", name: "Pip's Seed Stall", stationTitle: "Pip's Wildrose Pavilion", routeHref: "/market", worldPos: [-9.0, 0, 4.8] },
  { id: "station_gate", kind: "gate", companionId: "barnaby", name: "Garden Gate (MCP)", stationTitle: "Barnaby's Lantern Pier & Gate", routeHref: "/gate", worldPos: [0, 0, 11.2] },
];

/** Aura / plot-trim colour for each of the six Idea Species. */
export const SPECIES_HUE: Record<SeedSpecies, string> = {
  spark_acorn: "#4FBF73",
  venture_sunflower: "#F2B23A",
  story_moonpetal: "#B58BD9",
  philosophy_sage: "#4FC3C8",
  private_crystal: "#BFE6F2",
  hybrid_graft: "#E8A08C",
};

/** Where each outer Garden Realm begins: centre and entry radius. Everywhere else is the Meadow Hearth. */
const REALM_ZONES: Array<{ id: GardenRealmId; x: number; z: number; r: number }> = [
  { id: "sunlit_spring", x: -9.2, z: -5.6, r: 4.4 },
  { id: "starlight_terrace", x: 9.4, z: -4.4, r: 4.2 },
  { id: "wildrose_hedge", x: -9.0, z: 4.8, r: 3.9 },
  { id: "lantern_pier", x: 0, z: 12.2, r: 3.6 },
];

/** Realm under a meadow point. Pass the current realm for a little hysteresis so the HUD never flickers on a border. */
export function realmAt(x: number, z: number, current?: GardenRealmId): GardenRealmId {
  for (const zone of REALM_ZONES) {
    if (Math.hypot(x - zone.x, z - zone.z) < zone.r + (current === zone.id ? 0.9 : 0)) return zone.id;
  }
  return "meadow_hearth";
}

export interface SanctuaryProximity {
  nearestIdea: IdeaSummaryView | null;
  nearestIdeaDistance: number;
  nearestStation: SanctuaryStationInfo | null;
  nearestStationDistance: number;
  nearOpenPlot: boolean;
  openPlotPos: [number, number, number] | null;
}

/** What the E / Enter key reached for: the plant or station closest to the Wayfarer (either may be null). */
export interface SanctuaryInteractTarget {
  idea: IdeaSummaryView | null;
  station: SanctuaryStationInfo | null;
}

/** Glides the Wayfarer to a Garden Realm; bump `nonce` to travel to the same place again. */
export interface SanctuaryTeleportTarget {
  id: string;
  pos: [number, number, number];
  nonce: number;
}

export interface SanctuarySceneCallbacks {
  onSelectIdea: (idea: IdeaSummaryView | null) => void;
  onSelectStation: (station: SanctuaryStationInfo) => void;
  onProximityChange: (proximity: SanctuaryProximity) => void;
  onWebGLUnavailable?: () => void;
  /** E / Enter: the nearest plant or station was already selected, exactly like tapping it. */
  onInteractNearest?: (target: SanctuaryInteractTarget) => void;
  /** 1 / 2 / 3 / 4: water, plant, branch, storm. */
  onHotkeySpell?: (kind: HotkeySpellKind) => void;
  /** Fires once on arrival and whenever the Wayfarer walks into another Garden Realm. */
  onRealmChange?: (realmId: GardenRealmId) => void;
  /** A Drift Spirit was tapped: the Wayfarer walks beside it and the real-life ritual that calms it can open. */
  onSelectEncounter?: (encounter: DriftEncounter) => void;
}

/** Plays a Wayfarer emote; bump `nonce` to play the same one again. */
export interface WayfarerEmoteCue { kind: WayfarerEmote; nonce: number }
/** Sails or glides to another island; bump `nonce` to launch the ~2.4 s voyage. */
export interface VoyageCue { islandId: string; vessel: TravelVessel; nonce: number }

export interface SanctuaryCanvasProps {
  ideas: IdeaSummaryView[];
  wallet: GardenWallet | null;
  lifeState: LifeSanctuaryState | null;
  selectedIdeaId: string | null;
  pendingGateCount: number;
  activeSpell: ActiveSpellCast | null;
  quietMode: boolean;
  /** Normalized virtual joystick vector: x in [-1, 1] (right), y in [-1, 1] (forward). */
  joystickRef: React.MutableRefObject<{ x: number; y: number }>;
  callbacks: SanctuarySceneCallbacks;
  /** Living weather; the sky, fog, light, rain, fireflies and aurora ease toward it. Defaults to Sunlit Breeze. */
  weather?: ResolvedWeather | null;
  /** When set (or its nonce changes) the Wayfarer glides there and the lens swings round to frame it. */
  teleportTarget?: SanctuaryTeleportTarget | null;
  /** Built Learning Atlas skills: how many observatory constellation stars are lit (defaults to 5 of 9). */
  masteryCount?: number;
  /** The Wayfarer's look: skin, hair, cloak, headgear, tool and familiar update live in 3D (defaults to the Meadow Botanist). */
  wayfarer?: WayfarerProfile | null;
  /** Wave / reflect / lantern / celebrate; plays whenever its nonce changes. */
  activeEmote?: WayfarerEmoteCue | null;
  /** Character Studio open: the lens glides in front of the Wayfarer, framed left of centre beside the drawer. */
  portraitFocus?: boolean;
  /** The island being visited; meadow, cliff and water ease toward its biome palette. */
  activeIsland?: ArchipelagoIsland | null;
  /** Sky-Skiff / Cloud-Glider voyage to another island; plays whenever its nonce changes. */
  voyage?: VoyageCue | null;
  /** Drift Spirits hovering where real-life friction currently exists. */
  encounters?: DriftEncounter[];
}

export interface GardenerRankInfo {
  rank: number;
  title: string;
  xp: number;
  nextRankXp: number;
  progress: number;
  pips: number;
  maxPips: number;
}

export function computeGardenerRank(
  wallet: GardenWallet | null,
  ideaCount: number,
  lifeState?: LifeSanctuaryState | null,
): GardenerRankInfo {
  const waterings = wallet?.totalWaterings ?? 0;
  const upgrades = wallet?.unlockedUpgrades.length ?? 0;
  const vitalityCount = lifeState?.recentLogs.length ?? 0;
  const xp = waterings * 25 + ideaCount * 15 + upgrades * 60 + vitalityCount * 20;
  const tiers = [
    { min: 0, title: "Novice Seedkeeper" },
    { min: 150, title: "Dew Apprentice" },
    { min: 380, title: "Canopy Weaver" },
    { min: 700, title: "Storm Ward" },
    { min: 1150, title: "Archmage of the Living Sanctuary" },
  ];
  let rankIdx = 0;
  for (let i = tiers.length - 1; i >= 0; i -= 1) {
    if (xp >= tiers[i].min) {
      rankIdx = i;
      break;
    }
  }
  const currentFloor = tiers[rankIdx].min;
  const nextFloor = tiers[rankIdx + 1]?.min ?? currentFloor + 500;
  const progress = Math.max(0, Math.min(1, (xp - currentFloor) / Math.max(1, nextFloor - currentFloor)));
  const maxPips = 5;
  const pips = Math.max(1, Math.min(maxPips, Math.floor((wallet?.dewdrops ?? 0) / 15) + 1));
  return {
    rank: rankIdx + 1,
    title: tiers[rankIdx].title,
    xp,
    nextRankXp: nextFloor,
    progress,
    pips,
    maxPips,
  };
}

// ───────────────────────── World layout and scene contracts shared by the scene, the entities and the canvas ─────────────────────────
export const ISLAND_RADIUS = 13.6, WALK_RADIUS = 12, OAK_RADIUS = 1.75;
/** Root Cottage footprint, the footbridge (arched along Z) and the Lantern Pier deck — the built surfaces `groundY` knows about. */
export const COTTAGE = { x: 0, z: 2.15, r: 1.62 }, BRIDGE = { z: 9, half: 1.3, width: 0.8, rise: 0.56 }, PIER = { z0: 11.6, z1: 16.6, half: 0.85, y: 0.16 };
/** Deterministic hash noise in [0, 1). */
export const rnd = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** Island outline radius by bearing — a soft, uneven storybook rim instead of a perfect disc. */
export const rimAt = (a: number): number => ISLAND_RADIUS + 0.42 * Math.sin(a * 3 + 0.6) + 0.24 * Math.sin(a * 5 + 2);
/** Cobble lanes: the ring round the plots, the South avenue either side of the bridge, and a curved spur to each realm. */
export const LANES: Array<{ pts: Array<[number, number]>; width: number; closed?: boolean }> = [
  { pts: Array.from({ length: 18 }, (_, i) => [Math.cos((i / 9) * Math.PI) * 7.35, Math.sin((i / 9) * Math.PI) * 7.35]), width: 1.15, closed: true },
  { pts: [[0, 3.75], [0.3, 5.3], [-0.2, 6.6], [0, 7.75]], width: 1.2 }, { pts: [[0, 10.25], [0.05, 10.9], [0, 11.6]], width: 1.3 },
  { pts: [[-6.3, -3.8], [-7.1, -3.9], [-7.75, -4.6]], width: 1 }, { pts: [[6.5, -3.4], [7.5, -3.2], [8.3, -3.85]], width: 1 },
  { pts: [[-6.6, 3.2], [-7.1, 3.9], [-8.1, 4.3]], width: 0.95 }, { pts: [[6.2, 3.9], [6.9, 4.6], [7.4, 4.75]], width: 1 },
];

export type Vec3Tuple = [number, number, number];
export type WeatherLook = Omit<ResolvedWeather, "reason">;
export interface SanctuaryLayout { plots: THREE.Vector3[]; stations: Vec3Tuple[]; lowPower: boolean }
/** Smoothed weather the entities read: lantern warmth, rain, wind, aurora, mist and golden-sunbeam strength. */
export interface Atmosphere { warmth: number; rain: number; wind: number; aurora: number; mist: number; sunbeam: number }
/** dt: real seconds · time: ambient clock (slows in quiet mode) · motion: 0..1 ambient factor · aura: smoothed vitality · px: buffer pixels per world unit at depth 1. */
export interface EnvFrame { dt: number; time: number; motion: number; aura: number; camera: THREE.Camera; focus: THREE.Vector3; px: number; weather: WeatherLook }
/** Biome tints an island paints over the meadow, the cliff and the water. */
export type BiomePalette = ArchipelagoIsland["biomePalette"];
export interface SanctuaryEnvironment { atmos: Atmosphere; update(f: EnvFrame): void; setUpgrades(unlocked: readonly string[]): void; /** Eases the island toward a biome palette (null = Hearth Isle). */ setIsland(palette: BiomePalette | null): void }
