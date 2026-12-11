import { z } from "zod";
import type { GardenWallet } from "./garden-economy";

export type VitalityCategory = "fuel" | "training" | "hydration" | "sleep" | "mindfulness";

export interface VitalityLogRecord {
  id: string;
  category: VitalityCategory;
  title: string;
  amountLabel: string;
  /** Optional numeric metric (e.g., protein grams, minutes trained, glasses of water, sleep hours). */
  metricValue: number | null;
  metricUnit: string | null;
  source: "sanctuary" | "tidemark_sync" | "mcp";
  sunbeamsAwarded: number;
  dewdropsAwarded: number;
  createdAt: string;
}

export interface LifeAttributes {
  /** Driven by Tidemark Fuel + Training rituals. */
  vitality: number;
  /** Driven by Idea watering, branching, and Weather pre-mortems. */
  clarity: number;
  /** Driven by Writing Conservatory drafts, upgrades, and Seed Stall craft. */
  craft: number;
  /** Driven by Hydration, Sleep, Mindfulness, and anti-guilt resting bulbs. */
  calm: number;
}

export interface DailyCrossroadsOption {
  id: string;
  label: string;
  whisper: string;
  attribute: keyof LifeAttributes;
  sunbeams: number;
  dewdrops: number;
  /** Optional Vitality ritual automatically logged when chosen. */
  autoVitality?: { category: VitalityCategory; title: string; amountLabel: string };
  /** Optional starter seed automatically planted when chosen. */
  spawnSeedPrompt?: string;
}

export interface DailyCrossroadsPrompt {
  id: string;
  dateKey: string;
  title: string;
  story: string;
  companionId: "sproutling" | "bramble" | "pip" | "barnaby";
  options: DailyCrossroadsOption[];
  chosenOptionId: string | null;
  chosenAt: string | null;
}

export interface TidemarkBridgeConfig {
  connected: boolean;
  baseUrl: string;
  lastSyncedAt: string | null;
  syncNote: string;
}

export interface LifeSanctuaryState {
  todayDateKey: string;
  attributes: LifeAttributes;
  todayCounts: Record<VitalityCategory, number>;
  /** 0..1 overall daily vitality aura intensity powering the 3D Wizard & Island glow! */
  vitalityAura: number;
  recentLogs: VitalityLogRecord[];
  dailyChoice: DailyCrossroadsPrompt;
  tidemark: TidemarkBridgeConfig;
  wallet: GardenWallet;
}

export const LogVitalityInputSchema = z.object({
  category: z.enum(["fuel", "training", "hydration", "sleep", "mindfulness"]),
  title: z.string().trim().min(1).max(160),
  amountLabel: z.string().trim().max(80).default(""),
  metricValue: z.number().finite().min(0).max(10000).nullable().optional(),
  metricUnit: z.string().trim().max(24).nullable().optional(),
  source: z.enum(["sanctuary", "tidemark_sync", "mcp"]).default("sanctuary"),
});

export const ResolveDailyChoiceInputSchema = z.object({
  promptId: z.string().min(1),
  optionId: z.string().min(1),
  customNote: z.string().trim().max(240).optional(),
});

export const UpdateTidemarkBridgeSchema = z.object({
  baseUrl: z.string().trim().url().max(240),
  connected: z.boolean().default(true),
  syncNote: z.string().trim().max(200).optional(),
});

export const VITALITY_META: Record<
  VitalityCategory,
  { label: string; sunbeams: number; dewdrops: number; defaultTitle: string; defaultAmount: string; auraCue: string }
> = {
  fuel: {
    label: "Tidemark Fuel",
    sunbeams: 20,
    dewdrops: 5,
    defaultTitle: "Balanced high-protein meal",
    defaultAmount: "45g protein",
    auraCue: "Golden Hearth Glow",
  },
  training: {
    label: "Tidemark Training",
    sunbeams: 30,
    dewdrops: 10,
    defaultTitle: "Strength or zone-2 session",
    defaultAmount: "40 min",
    auraCue: "Emerald Strength Surge",
  },
  hydration: {
    label: "Hydration",
    sunbeams: 5,
    dewdrops: 15,
    defaultTitle: "Full glass of water",
    defaultAmount: "500 ml",
    auraCue: "Cerulean Dew Refill",
  },
  sleep: {
    label: "Sleep & Recovery",
    sunbeams: 10,
    dewdrops: 20,
    defaultTitle: "Restorative night sleep",
    defaultAmount: "7.5 hrs",
    auraCue: "Clear Morning Sky",
  },
  mindfulness: {
    label: "Outdoor Walk / Calm",
    sunbeams: 15,
    dewdrops: 15,
    defaultTitle: "Screen-free sunlight walk",
    defaultAmount: "15 min",
    auraCue: "Firefly Breeze",
  },
};
