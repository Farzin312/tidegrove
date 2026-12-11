import { z } from "zod";
import { CustomIslandSchema, type CustomIslandSpec, type TravelVessel } from "./archipelago";
import { DEFAULT_WAYFARER_PROFILE, WayfarerProfileSchema, type WayfarerProfile } from "./avatar";
import type { GrowthStage } from "./types";
import type { WeatherMood } from "./weather";

export type QuestPillar = "body" | "mind" | "craft" | "calm" | "custom";

export interface LifeQuestRecord {
  id: string;
  title: string;
  pillar: QuestPillar;
  unit: string;
  startValue: number;
  currentValue: number;
  targetValue: number;
  stepSize: number;
  /** 0..1 computed progress toward targetValue */
  progressRatio: number;
  /** Mapped living-garden stage: seed -> sprout -> sapling -> tree -> bloom */
  stage: GrowthStage;
  metricHistory: Array<{ at: string; value: number; delta: number; note: string; source: "manual" | "mcp" | "tidemark" }>;
  createdAt: string;
  updatedAt: string;
}

export type SanctuaryPlayStyle = "wizard_rpg" | "calm_garden" | "direct_fast";

export interface SanctuarySettings {
  playStyle: SanctuaryPlayStyle;
  defaultHome: "world" | "meadow";
  showTidemarkVitality: boolean;
  showDailyCrossroads: boolean;
  showSpellEffects: boolean;
  weatherOverride: WeatherMood;
  wayfarer: WayfarerProfile;
  activeIslandId: string;
  customIslands: CustomIslandSpec[];
  preferredVessel: TravelVessel;
  /** Persisted once the player finishes or skips the visual welcome tutorial (replayable anytime). */
  tutorialCompleted: boolean;
}

export const DEFAULT_SANCTUARY_SETTINGS: SanctuarySettings = {
  playStyle: "wizard_rpg",
  defaultHome: "world",
  showTidemarkVitality: true,
  showDailyCrossroads: true,
  showSpellEffects: true,
  weatherOverride: "auto",
  wayfarer: DEFAULT_WAYFARER_PROFILE,
  activeIslandId: "hearth_isle",
  customIslands: [],
  preferredVessel: "sky_skiff",
  tutorialCompleted: false,
};

export const CreateLifeQuestSchema = z.object({
  title: z.string().trim().min(2).max(140),
  pillar: z.enum(["body", "mind", "craft", "calm", "custom"]).default("custom"),
  unit: z.string().trim().min(1).max(28).default("sessions"),
  startValue: z.number().finite().default(0),
  currentValue: z.number().finite().optional(),
  targetValue: z.number().finite(),
  stepSize: z.number().finite().positive().default(1),
});

export const LogQuestMetricSchema = z.object({
  questId: z.string().min(1),
  /** Either set an absolute reading OR add a delta (e.g. +1 essay, +5 lbs). */
  delta: z.number().finite().optional(),
  newValue: z.number().finite().optional(),
  note: z.string().trim().max(240).default(""),
  source: z.enum(["manual", "mcp", "tidemark"]).default("manual"),
});

export const UpdateSanctuarySettingsSchema = z.object({
  playStyle: z.enum(["wizard_rpg", "calm_garden", "direct_fast"]).optional(),
  defaultHome: z.enum(["world", "meadow"]).optional(),
  showTidemarkVitality: z.boolean().optional(),
  showDailyCrossroads: z.boolean().optional(),
  showSpellEffects: z.boolean().optional(),
  weatherOverride: z
    .enum([
      "auto",
      "golden_sunbreak",
      "sunlit_breeze",
      "silver_sunshower",
      "amber_twilight",
      "morning_mist",
      "starlit_aurora",
    ])
    .optional(),
  wayfarer: WayfarerProfileSchema.partial().optional(),
  activeIslandId: z.string().trim().min(1).max(64).optional(),
  customIslands: z.array(CustomIslandSchema).max(8).optional(),
  preferredVessel: z.enum(["sky_skiff", "cloud_glider", "lantern_ferry"]).optional(),
  tutorialCompleted: z.boolean().optional(),
});

export function computeQuestProgress(start: number, current: number, target: number): { ratio: number; stage: GrowthStage } {
  const span = target - start;
  const ratio = span === 0 ? (current >= target ? 1 : 0) : Math.max(0, Math.min(1, (current - start) / span));
  const stage: GrowthStage =
    ratio >= 1 ? "bloom" : ratio >= 0.7 ? "tree" : ratio >= 0.4 ? "sapling" : ratio >= 0.15 ? "sprout" : "seed";
  return { ratio: Number(ratio.toFixed(3)), stage };
}

export type MasteryLevel = "explored" | "practiced" | "built" | "mastered";

export interface LearningNodeRecord {
  id: string;
  domain: string;
  topic: string;
  level: MasteryLevel;
  evidenceNote: string;
  atlasUrl: string | null;
  updatedAt: string;
}

export type HabitPolarity = "tend" | "thorn";

export interface HabitSystemRecord {
  id: string;
  title: string;
  polarity: HabitPolarity;
  pillar: QuestPillar;
  replacementHabit: string;
  clientReadable: boolean;
  tendedCount: number;
  noticedCount: number;
  compostedCount: number;
  lastLoggedAt: string | null;
}

export const CreateLearningNodeSchema = z.object({
  domain: z.string().trim().min(1).max(80),
  topic: z.string().trim().min(2).max(140),
  level: z.enum(["explored", "practiced", "built", "mastered"]).default("explored"),
  evidenceNote: z.string().trim().max(300).default(""),
  atlasUrl: z.string().trim().url().max(240).nullable().optional(),
  externalNodeId: z.string().trim().max(120).nullable().optional(),
  sourceRealm: z.enum(["sanctuary", "learning_atlas"]).default("sanctuary"),
});

export const LogHabitSystemSchema = z.object({
  habitId: z.string().optional(),
  title: z.string().trim().min(2).max(140).optional(),
  polarity: z.enum(["tend", "thorn"]).default("tend"),
  pillar: z.enum(["body", "mind", "craft", "calm", "custom"]).default("calm"),
  replacementHabit: z.string().trim().max(140).optional(),
  clientReadable: z.boolean().optional(),
  /** For thorns: 'noticed' logs honestly without penalty; 'composted' credits redirecting into a positive replacement. */
  outcome: z.enum(["tended", "noticed", "composted"]).default("tended"),
});

