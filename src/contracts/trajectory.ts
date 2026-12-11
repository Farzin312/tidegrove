import { z } from "zod";
import type { ActiveWeatherKind } from "./weather";

export const TrajectorySelectionSchema = z.object({
  horizonDays: z.union([z.literal(30), z.literal(90), z.literal(180)]).default(90),
  weeklyWorkouts: z.number().min(0).max(7).default(3),
  sleepHoursAvg: z.number().min(4).max(10).default(7.5),
  weeklyIdeasWatered: z.number().min(0).max(14).default(4),
  weeklyStudySessions: z.number().min(0).max(14).default(3),
  weeklyThornRedirects: z.number().min(0).max(14).default(3),
});

export type TrajectorySelection = z.infer<typeof TrajectorySelectionSchema>;

export interface TrajectoryBaseline {
  currentIdeasCount: number;
  currentBloomsCount: number;
  currentLearningBuilt: number;
  currentRootedHabits: number;
  currentVitalityAura: number;
  activeAimsCount: number;
}

export interface TrajectoryProjection {
  horizonDays: 30 | 90 | 180;
  projectedWeather: ActiveWeatherKind;
  projectedWeatherLabel: string;
  lighthouseStage: string;
  projectedBlooms: number;
  projectedMasteredNodes: number;
  projectedHabitTier: "Seedling" | "Rooted" | "Deep" | "Ancient";
  bodyTideScore: number;
  clarityScore: number;
  craftScore: number;
  resilienceScore: number;
  biggestLever: {
    factor: string;
    why: string;
    shiftLabel: string;
  };
  storyline: string;
  honestCaveat: string;
}

/**
 * Pure deterministic "Where Are We Heading?" trajectory simulator.
 * Models compound outcomes from your real habits, Body Tide, Mind watering,
 * Learning Atlas study cadence, and Thorn redirects — zero fabricated AI certainty.
 */
export function simulateLifeTrajectory(
  baseline: TrajectoryBaseline,
  selection: TrajectorySelection,
): TrajectoryProjection {
  const weeks = selection.horizonDays / 7;
  const sleepFactor = Math.max(0, Math.min(1, (selection.sleepHoursAvg - 5) / 2.5));
  const moveFactor = Math.max(0, Math.min(1, selection.weeklyWorkouts / 4));
  const bodyTide = Math.round((0.35 + 0.65 * (sleepFactor * 0.52 + moveFactor * 0.48)) * 100);

  const totalWaterings = Math.round(selection.weeklyIdeasWatered * weeks);
  const projectedBlooms = baseline.currentBloomsCount + Math.floor(totalWaterings / 10);

  const totalStudy = Math.round(selection.weeklyStudySessions * weeks);
  const projectedMasteredNodes =
    baseline.currentLearningBuilt + Math.floor((totalStudy * (0.7 + 0.3 * sleepFactor)) / 9);

  const rootedWeeks = Math.round(
    weeks * Math.min(1, (selection.weeklyWorkouts * 0.4 + selection.weeklyThornRedirects * 0.6) / 3.5),
  );
  const projectedHabitTier: TrajectoryProjection["projectedHabitTier"] =
    rootedWeeks >= 20 ? "Ancient" : rootedWeeks >= 9 ? "Deep" : rootedWeeks >= 3 ? "Rooted" : "Seedling";

  const lighthouseStage =
    rootedWeeks >= 18
      ? "Sunspire Beacon (Full Horizon)"
      : rootedWeeks >= 10
        ? "Lantern Keep (Upper Terrace)"
        : rootedWeeks >= 4
          ? "Harbor Stone Foundation"
          : "Quiet Tide Cairn";

  const clarityScore = Math.min(100, Math.round(30 + sleepFactor * 35 + Math.min(35, selection.weeklyIdeasWatered * 5)));
  const craftScore = Math.min(100, Math.round(25 + Math.min(45, selection.weeklyStudySessions * 6) + Math.min(30, projectedBlooms * 6)));
  const resilienceScore = Math.min(100, Math.round(28 + sleepFactor * 28 + Math.min(44, selection.weeklyThornRedirects * 7)));

  let projectedWeather: ActiveWeatherKind = "sunlit_breeze";
  let projectedWeatherLabel = "Sunlit Breeze";
  if (projectedBlooms >= baseline.currentBloomsCount + 3 && projectedMasteredNodes >= baseline.currentLearningBuilt + 2) {
    projectedWeather = "starlit_aurora";
    projectedWeatherLabel = "Starlit Aurora";
  } else if (bodyTide >= 78) {
    projectedWeather = "golden_sunbreak";
    projectedWeatherLabel = "Golden Sunbreak";
  } else if (selection.weeklyStudySessions >= 4) {
    projectedWeather = "silver_sunshower";
    projectedWeatherLabel = "Silver Sunshower";
  } else if (bodyTide < 52) {
    projectedWeather = "morning_mist";
    projectedWeatherLabel = "Soft Sea-Mist";
  }

  // Compute the single biggest realistic lever cleanly
  const levers = [
    {
      gap: 1 - sleepFactor,
      factor: "Sleep rhythm (+45 min/night)",
      why: "Sleep multiplies both Learning retention and impulse resilience across every other realm.",
      shiftLabel: "+18% Clarity & Resilience",
    },
    {
      gap: 1 - moveFactor,
      factor: "Tidemark movement (+1 session/wk)",
      why: "Steadies Body Tide above 75% and builds permanent Lighthouse Rhythm Weeks without streak anxiety.",
      shiftLabel: "+16% Body Tide",
    },
    {
      gap: 1 - Math.min(1, selection.weeklyIdeasWatered / 5),
      factor: "Watering 1 more seed per week",
      why: "Revisits turn raw captures into saplings, pre-mortems, and shipped Bloom orchard trees.",
      shiftLabel: "+1–2 Orchard Blooms",
    },
    {
      gap: 1 - Math.min(1, selection.weeklyStudySessions / 4),
      factor: "Learning Atlas practice (+1 session/wk)",
      why: "Crosses the Built & Mastered evidence gates to light new orbiting Sky-Islets.",
      shiftLabel: "+1–2 Sky Constellations",
    },
  ].sort((a, b) => b.gap - a.gap);

  const top = levers[0];
  const storyline =
    `In ${selection.horizonDays} days at this pace, your Tidegrove grows into ${projectedWeatherLabel} weather ` +
    `with ${projectedBlooms} bloomed orchard idea${projectedBlooms === 1 ? "" : "s"}, ` +
    `${projectedMasteredNodes} built/mastered Learning constellation${projectedMasteredNodes === 1 ? "" : "s"}, ` +
    `a ${lighthouseStage} on the shore, and ${projectedHabitTier}-tier habit roots.`;

  return {
    horizonDays: selection.horizonDays,
    projectedWeather,
    projectedWeatherLabel,
    lighthouseStage,
    projectedBlooms,
    projectedMasteredNodes,
    projectedHabitTier,
    bodyTideScore: bodyTide,
    clarityScore,
    craftScore,
    resilienceScore,
    biggestLever: {
      factor: top.factor,
      why: top.why,
      shiftLabel: top.shiftLabel,
    },
    storyline,
    honestCaveat:
      "Deterministic what-if projection from your chosen factors & current grove state — not clinical or guaranteed prediction.",
  };
}
