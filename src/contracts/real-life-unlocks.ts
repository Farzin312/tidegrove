import type { IdeaSummaryView } from "./types";
import type { LifeSanctuaryState } from "./vitality";
import type { HabitSystemRecord, LearningNodeRecord, LifeQuestRecord } from "./quests";

export type RealLifeUnlockKey =
  | "body_tide_steady"
  | "idea_canopy_grown"
  | "sky_mastery_built"
  | "thorns_composted"
  | "cloud_glider_wings";

export interface RealLifeUnlockStatus {
  key: RealLifeUnlockKey;
  title: string;
  rewardLabel: string;
  requirement: string;
  progressText: string;
  unlocked: boolean;
  ratio: number;
}

export interface RealLifeEvidenceInput {
  lifeState?: LifeSanctuaryState | null;
  ideas: IdeaSummaryView[];
  learningNodes: LearningNodeRecord[];
  habits: HabitSystemRecord[];
  quests: LifeQuestRecord[];
  /**
   * Server-verified counts strictly from append-only `life_events` (starter fixtures never write life_events).
   * Prevents Day-1 starter fixtures from handing out unearned unlocks!
   */
  verifiedEvents?: {
    thornCompostDays: number;
    builtSkillsLogged: number;
    userGrownIdeas: number;
    userBloomedQuests: number;
  };
}

/**
 * Pure deterministic unlock evaluator.
 * Every prestige garment, tool, and flight upgrade requires verifiable real-life state
 * (backed by append-only `life_events` so starter fixtures can NEVER hand out fake Day-1 unlocks).
 */
export function evaluateRealLifeUnlocks(input: RealLifeEvidenceInput): Record<RealLifeUnlockKey, RealLifeUnlockStatus> {
  const auraPct = Math.round((input.lifeState?.vitalityAura ?? 0.35) * 100);
  const ev = input.verifiedEvents;
  const grownIdeas = ev
    ? ev.userGrownIdeas
    : input.ideas.filter((i) => (i.growthStage === "tree" || i.growthStage === "bloom") && !i.id.includes("idea_")).length;
  const builtSkills = ev
    ? ev.builtSkillsLogged
    : input.learningNodes.filter((n) => (n.level === "built" || n.level === "mastered") && !n.id.includes("learn_")).length;
  const compostedDays = ev ? ev.thornCompostDays : 0;
  const bloomQuests = ev
    ? ev.userBloomedQuests
    : input.quests.filter((q) => (q.stage === "tree" || q.stage === "bloom") && q.targetValue !== q.startValue && !q.id.includes("quest_")).length;

  const bodyUnlocked = auraPct >= 65;
  const canopyUnlocked = grownIdeas >= 1;
  const masteryUnlocked = builtSkills >= 2;
  const thornsUnlocked = compostedDays >= 3;
  const gliderUnlocked = (bodyUnlocked && canopyUnlocked) || (masteryUnlocked && bloomQuests >= 1);

  return {
    body_tide_steady: {
      key: "body_tide_steady",
      title: "Steady Body Tide",
      rewardLabel: "Sunbreak Mantle Cloak",
      requirement: "Reach 65%+ 7-day Tidemark Body Tide across multiple real days of sleep, movement, fuel & hydration.",
      progressText: `${auraPct}% / 65% Body Tide`,
      unlocked: bodyUnlocked,
      ratio: Math.min(1, auraPct / 65),
    },
    idea_canopy_grown: {
      key: "idea_canopy_grown",
      title: "Living Canopy",
      rewardLabel: "Canopy Astrolabe Staff",
      requirement: "Grow one of your own Idea Branches to Tree or Bloom through real multi-day tending.",
      progressText: `${grownIdeas} / 1 Tree or Bloom`,
      unlocked: canopyUnlocked,
      ratio: Math.min(1, grownIdeas / 1),
    },
    sky_mastery_built: {
      key: "sky_mastery_built",
      title: "Verified Craft",
      rewardLabel: "Starlight Circlet & Aurora Weave",
      requirement: "Advance 2 Learning Atlas skills to Built or Mastered with verified build evidence.",
      progressText: `${builtSkills} / 2 Verified Skills`,
      unlocked: masteryUnlocked,
      ratio: Math.min(1, builtSkills / 2),
    },
    thorns_composted: {
      key: "thorns_composted",
      title: "Thorn Alchemy",
      rewardLabel: "Wildrose Crown",
      requirement: "Redirect bad-habit urges honestly on 3 separate calendar days.",
      progressText: `${compostedDays} / 3 Separate Days`,
      unlocked: thornsUnlocked,
      ratio: Math.min(1, compostedDays / 3),
    },
    cloud_glider_wings: {
      key: "cloud_glider_wings",
      title: "Horizon Voyager",
      rewardLabel: "Cloud-Glider Wings for Archipelago Flight",
      requirement: "Pair Steady Body Tide with a Living Canopy (or Verified Craft + a grown Life Aim).",
      progressText: gliderUnlocked ? "Unlocked for Archipelago Flights" : "Keep tending Body + Ideas",
      unlocked: gliderUnlocked,
      ratio: gliderUnlocked ? 1 : Math.min(0.95, (bodyUnlocked ? 0.5 : (auraPct / 65) * 0.45) + (canopyUnlocked ? 0.5 : 0)),
    },
  };
}
