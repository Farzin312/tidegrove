import type { IdeaSummaryView } from "./types";
import type { LifeSanctuaryState } from "./vitality";
import type { HabitSystemRecord, LearningNodeRecord } from "./quests";

/**
 * Tidegrove "Drift Spirits" — Real-Life Friction Encounters (Non-Violent, Mental-Health-First).
 *
 * Instead of meaningless RPG mobs you mash-click for fake XP, Tidegrove manifests gentle,
 * Studio Ghibli-inspired Drift Spirits ONLY where real-life friction currently exists —
 * and each spirit is calmed/transformed into petals STRICTLY by a real-life action:
 *   1. Fog Wisp (Meadow): an active idea seed untouched for days -> calmed by watering with a real note or branching.
 *   2. Static Shade (Sunlit Spring / Tidemark Cove): 7-day Body Tide < 60% -> washed away by logging a real Body ritual.
 *   3. Briar Imp (Wildrose Hedge / Hollow): an active private bad-habit thorn -> transformed into wildroses by redirecting/composting.
 *   4. Doubt Phantom (Starlight Observatory / Atlas Spire): an explored Learning Path node waiting to be built -> illuminated by real build evidence.
 */

export type DriftSpiritKind = "fog_wisp" | "static_shade" | "briar_imp" | "doubt_phantom";

export interface DriftEncounter {
  id: string;
  kind: DriftSpiritKind;
  name: string;
  title: string;
  whisper: string;
  realLifeActionLabel: string;
  /** Drawer or ritual that genuinely calms this spirit. */
  resolveDrawer: "inspect" | "vitality" | "quests" | "crossroads";
  targetIdeaId?: string;
  targetHabitId?: string;
  targetLearningNodeId?: string;
  /** World anchor coordinates on the island so the 3D spirit hovers right beside the relevant realm. */
  worldPos: [number, number, number];
  accentHex: string;
}

export function deriveDriftEncounters(input: {
  ideas: IdeaSummaryView[];
  lifeState: LifeSanctuaryState | null;
  learningNodes: LearningNodeRecord[];
  habits: HabitSystemRecord[];
}): DriftEncounter[] {
  const encounters: DriftEncounter[] = [];

  // 1. Static Shade at the Sunlit Spring when 7-day Body Tide is below 60%
  const aura = input.lifeState?.vitalityAura ?? 0.35;
  if (aura < 0.6 && input.lifeState?.recentLogs.length) {
    encounters.push({
      id: "enc_static_shade",
      kind: "static_shade",
      name: "Static Shade",
      title: "A quiet moment at the spring",
      whisper: "You can pause here and notice how you feel. If you like, keep a note of a moment of rest.",
      realLifeActionLabel: "Visit the spring",
      resolveDrawer: "vitality",
      worldPos: [-8.1, 0, -4.4],
      accentHex: "#6DA7C7",
    });
  }

  // 2. Briar Imp along the Wildrose Hedge if user tracks any bad-habit thorn
  const thorn = input.habits.find((h) => h.polarity === "thorn");
  if (thorn) {
    encounters.push({
      id: `enc_briar_${thorn.id}`,
      kind: "briar_imp",
      name: "Briar Imp",
      title: `Urge Spirit: ${thorn.title}`,
      whisper: thorn.replacementHabit
        ? `When the urge pulls, redirect into "${thorn.replacementHabit}" to transform this Briar Imp into wildroses.`
        : "Meet this distraction honestly — compost the urge into a calm replacement habit.",
      realLifeActionLabel: "Compost Urge Honestly",
      resolveDrawer: "quests",
      targetHabitId: thorn.id,
      worldPos: [-7.6, 0, 3.9],
      accentHex: "#C97585",
    });
  }

  // 3. Doubt Phantom perched near the Starlight Observatory for a Learning Atlas node not yet Built
  const pendingSkill = input.learningNodes.find((n) => n.level === "explored" || n.level === "practiced");
  if (pendingSkill) {
    encounters.push({
      id: `enc_doubt_${pendingSkill.id}`,
      kind: "doubt_phantom",
      name: "Doubt Owl",
      title: `Unbuilt Path: ${pendingSkill.topic}`,
      whisper: `Still at "${pendingSkill.level}" in ${pendingSkill.domain}. Ship one real artifact and log your build evidence to light its star.`,
      realLifeActionLabel: "Log Real Build Evidence",
      resolveDrawer: "quests",
      targetLearningNodeId: pendingSkill.id,
      worldPos: [8.0, 0, -3.5],
      accentHex: "#9F8BD9",
    });
  }

  // 4. Fog Wisp hovering gently over a quiet unwatered seed in the meadow
  const quietSeed = input.ideas.find(
    (i) => i.state === "garden" && i.privacy.clientReadable && i.privacy.resurfaceable && !i.hydratedRecently && i.authorship === "human",
  );
  if (quietSeed) {
    encounters.push({
      id: `enc_fog_${quietSeed.id}`,
      kind: "fog_wisp",
      name: "Fog Wisp",
      title: `Quiet Seed: ${quietSeed.title}`,
      whisper: "A tiny fog wisp drifted over this thought. Revisit it with one fresh question or real step to clear the mist.",
      realLifeActionLabel: "Tend Seed & Clear Mist",
      resolveDrawer: "inspect",
      targetIdeaId: quietSeed.id,
      worldPos: [3.6, 0, 4.4],
      accentHex: "#E8C068",
    });
  }

  return encounters;
}
