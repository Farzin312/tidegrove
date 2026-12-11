import { computeQuestProgress, type HabitSystemRecord, type LifeQuestRecord } from "@/contracts/quests";
import {
  simulateLifeTrajectory,
  TrajectorySelectionSchema,
  type TrajectoryBaseline,
  type TrajectoryProjection,
} from "@/contracts/trajectory";
import type { IdeaStance } from "@/contracts/types";
import { computeSanctuaryWeather, type ResolvedWeather } from "@/contracts/weather";
import { DomainCore, HUMAN_ACTOR, localDateKey, localHourIn, nowIso, type ActorContext } from "./base";
import type { QuestOperations } from "./quest-ops";
import { DAY_MS, type VitalityOperations } from "./vitality-ops";

// -----------------------------------------------------------------------------
// Cross-realm insights: Living Weather, Trajectory simulator, Identity Portrait
// -----------------------------------------------------------------------------

export interface IdentityPortrait {
  generatedAt: string;
  headline: string;
  audience: "owner" | "external_client";
  activeAims: Array<Pick<LifeQuestRecord, "id" | "title" | "pillar" | "unit" | "currentValue" | "targetValue" | "progressRatio" | "stage">>;
  stanceShifts: Array<{ ideaId: string; title: string; stance: IdeaStance; ringCount: number; updatedAt: string }>;
  bodyTide: { vitalityAura: number; tideScore: number; ritualsLast7d: number };
  learningConstellations: Array<{ domain: string; topics: Array<{ topic: string; level: string }>; builtOrMasteredCount: number }>;
  tendHabits: Array<Pick<HabitSystemRecord, "id" | "title" | "pillar" | "tendedCount" | "lastLoggedAt">>;
}

export class LifeInsightOperations {
  constructor(
    private readonly core: DomainCore,
    private readonly vitality: VitalityOperations,
    private readonly quests: QuestOperations,
  ) {}

  private async learningBuiltCount(): Promise<number> {
    await this.quests.listLearningNodes(HUMAN_ACTOR); // ensures starter constellations exist
    return this.core.count(
      "SELECT COUNT(*) AS c FROM learning_nodes WHERE user_id = ? AND level IN ('built', 'mastered')",
      [this.core.userId],
    );
  }

  async getLivingWeather(localHour?: number): Promise<ResolvedWeather> {
    const userId = this.core.userId;
    const now = new Date();
    const timezone = await this.core.getUserTimezone();
    const [settings, tide, learningBuiltCount] = await Promise.all([
      this.quests.getSanctuarySettings(),
      this.vitality.computeBodyTide(now),
      this.learningBuiltCount(),
    ]);

    const today = localDateKey(now, timezone);
    const ideasWateredToday = await this.core.count(
      "SELECT COUNT(*) AS c FROM life_events WHERE user_id = ? AND event_type = 'idea_watered' AND local_date = ?",
      [userId, today],
    );

    const latest = await Promise.all([
      this.core.queryOne<{ t: string | null }>("SELECT MAX(created_at) AS t FROM vitality_logs WHERE user_id = ?", [userId]),
      this.core.queryOne<{ t: string | null }>(
        "SELECT MAX(occurred_at) AS t FROM life_events WHERE user_id = ? AND actor_type = 'human'",
        [userId],
      ),
      this.core.queryOne<{ t: string | null }>(
        "SELECT MAX(last_user_engaged_at) AS t FROM ideas WHERE user_id = ?",
        [userId],
      ),
    ]);
    const lastActivityMs = latest
      .map((r) => (r?.t ? Date.parse(String(r.t)) : Number.NaN))
      .filter((t) => Number.isFinite(t))
      .reduce((max, t) => Math.max(max, t), Number.NEGATIVE_INFINITY);
    const daysSinceLastActivity = Number.isFinite(lastActivityMs)
      ? Math.max(0, (now.getTime() - lastActivityMs) / DAY_MS)
      : 30;

    // A milestone "bloomed" if an aim completed or a constellation reached mastery in the last 72h.
    const bloomSince = new Date(now.getTime() - 3 * DAY_MS).toISOString();
    const recentQuestRows = await this.core.query<Record<string, unknown>>(
      "SELECT start_value, current_value, target_value FROM life_quests WHERE user_id = ? AND updated_at >= ?",
      [userId, bloomSince],
    );
    const recentMastered = await this.core.count(
      "SELECT COUNT(*) AS c FROM learning_nodes WHERE user_id = ? AND level = 'mastered' AND updated_at >= ?",
      [userId, bloomSince],
    );
    const recentBloom =
      recentMastered > 0 ||
      recentQuestRows.some(
        (q) =>
          computeQuestProgress(Number(q.start_value ?? 0), Number(q.current_value ?? 0), Number(q.target_value ?? 10))
            .stage === "bloom",
      );

    return computeSanctuaryWeather({
      vitalityAura: tide.vitalityAura,
      recentVitalityCount7d: tide.logs7d,
      daysSinceLastActivity,
      learningBuiltCount,
      ideasWateredToday,
      recentBloom,
      localHour: localHour ?? localHourIn(now, timezone),
      override: settings.weatherOverride ?? "auto",
    });
  }

  /** The user's real, non-private baseline (private ideas & private thorns never shape it). */
  async getTrajectoryBaseline(): Promise<TrajectoryBaseline> {
    const userId = this.core.userId;
    const [tide, quests, learningBuilt] = await Promise.all([
      this.vitality.computeBodyTide(),
      this.quests.listQuests(HUMAN_ACTOR),
      this.learningBuiltCount(),
    ]);
    const ideaRows = await this.core.query<Record<string, unknown>>(
      "SELECT * FROM ideas WHERE user_id = ? AND state != 'archived' AND client_readable = 1",
      [userId],
    );
    const ideas = await this.core.enrichIdeaSummaries(ideaRows.map((r) => this.core.rowToIdea(r)));
    const rootedHabits = await this.core.count(
      "SELECT COUNT(*) AS c FROM habit_systems WHERE user_id = ? AND polarity = 'tend' AND client_readable = 1 AND tended_count >= 3",
      [userId],
    );
    return {
      currentIdeasCount: ideas.length,
      currentBloomsCount: ideas.filter((i) => i.growthStage === "bloom").length,
      currentLearningBuilt: learningBuilt,
      currentRootedHabits: rootedHabits,
      currentVitalityAura: tide.vitalityAura,
      activeAimsCount: quests.filter((q) => q.progressRatio < 1).length,
    };
  }

  async simulateTrajectory(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR): Promise<TrajectoryProjection> {
    this.core.assertScope(actor, "read");
    const selection = TrajectorySelectionSchema.parse(rawInput ?? {});
    const baseline = await this.getTrajectoryBaseline();
    return simulateLifeTrajectory(baseline, selection);
  }

  async getIdentityPortrait(actor: ActorContext = HUMAN_ACTOR): Promise<IdentityPortrait> {
    this.core.assertScope(actor, "read");
    const userId = this.core.userId;
    const isExternal = actor.type === "external_client";

    const [quests, tide, nodes, habits] = await Promise.all([
      this.quests.listQuests(actor),
      this.vitality.computeBodyTide(),
      this.quests.listLearningNodes(actor),
      this.quests.listHabitSystems(actor),
    ]);

    const activeAims = quests
      .filter((q) => q.progressRatio < 1)
      .slice(0, 6)
      .map((q) => ({
        id: q.id,
        title: q.title,
        pillar: q.pillar,
        unit: q.unit,
        currentValue: q.currentValue,
        targetValue: q.targetValue,
        progressRatio: q.progressRatio,
        stage: q.stage,
      }));

    const shiftRows = await this.core.query<Record<string, unknown>>(
      `SELECT id, title, stance, ring_count, updated_at, client_readable FROM ideas
       WHERE user_id = ? AND stance = 'changed_mind' AND state != 'archived'
       ORDER BY updated_at DESC LIMIT 12`,
      [userId],
    );
    const stanceShifts = shiftRows
      .filter((r) => !isExternal || Boolean(Number(r.client_readable)))
      .slice(0, 5)
      .map((r) => ({
        ideaId: String(r.id),
        title: String(r.title),
        stance: String(r.stance) as IdeaStance,
        ringCount: Number(r.ring_count ?? 1),
        updatedAt: String(r.updated_at),
      }));

    const byDomain = new Map<string, { topics: Array<{ topic: string; level: string }>; built: number }>();
    for (const n of nodes) {
      const entry = byDomain.get(n.domain) ?? { topics: [], built: 0 };
      entry.topics.push({ topic: n.topic, level: n.level });
      if (n.level === "built" || n.level === "mastered") entry.built += 1;
      byDomain.set(n.domain, entry);
    }
    const learningConstellations = Array.from(byDomain.entries())
      .map(([domain, v]) => ({ domain, topics: v.topics, builtOrMasteredCount: v.built }))
      .sort((a, b) => b.builtOrMasteredCount - a.builtOrMasteredCount || b.topics.length - a.topics.length);

    // Only Tend habits — private thorns never appear in a portrait, and external clients also never
    // see habits marked client_readable = 0 (already filtered by listHabitSystems).
    const tendHabits = habits
      .filter((h) => h.polarity === "tend" && (!isExternal || h.clientReadable))
      .map((h) => ({ id: h.id, title: h.title, pillar: h.pillar, tendedCount: h.tendedCount, lastLoggedAt: h.lastLoggedAt }));

    const topAim = activeAims[0];
    const topDomain = learningConstellations[0];
    const headlineParts = [
      topAim ? `working toward "${topAim.title}" (${Math.round(topAim.progressRatio * 100)}%)` : null,
      topDomain ? `deepening ${topDomain.domain}` : null,
      stanceShifts.length > 0 ? `willing to change your mind (${stanceShifts.length} recent shift${stanceShifts.length === 1 ? "" : "s"})` : null,
      tide.vitalityAura >= 0.62 ? "riding a strong Body Tide" : "keeping a gentle Body Tide",
    ].filter(Boolean);
    const headline = `You are becoming someone ${headlineParts.join(", ")}.`;

    return {
      generatedAt: nowIso(),
      headline,
      audience: isExternal ? "external_client" : "owner",
      activeAims,
      stanceShifts,
      bodyTide: { vitalityAura: tide.vitalityAura, tideScore: tide.tideScore, ritualsLast7d: tide.logs7d },
      learningConstellations,
      tendHabits,
    };
  }
}
