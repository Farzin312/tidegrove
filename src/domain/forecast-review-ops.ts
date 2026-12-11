import {
  computeWeatherCoverage,
  pickCrossPollinationPair,
  rankResurfaceCandidates,
} from "@/contracts/engines";
import {
  CheckBackInputSchema,
  GoalInputSchema,
  ReviewFeedbackInputSchema,
  SaveScenarioInputSchema,
  ScheduleReviewInputSchema,
} from "@/contracts/schemas";
import type {
  GoalRecord,
  ReviewPreferences,
  ReviewRecord,
  ScenarioRunRecord,
  WeatherCoverageSummary,
} from "@/contracts/types";
import {
  DomainCore,
  DomainError,
  HUMAN_ACTOR,
  nowIso,
  parseJson,
  uid,
  type ActorContext,
} from "./base";
import type { CaptureAndSearchOps } from "./capture-ops";

export class ForecastAndReviewOps {
  constructor(
    private readonly core: DomainCore,
    private readonly capture: CaptureAndSearchOps,
  ) {}

  async listGoals(): Promise<GoalRecord[]> {
    const rows = await this.core.query<Record<string, unknown>>(
      "SELECT * FROM goals WHERE user_id = ? ORDER BY active DESC, created_at DESC",
      [this.core.userId],
    );
    return rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      description: String(r.description),
      priority: String(r.priority) as GoalRecord["priority"],
      hardConstraint: r.hard_constraint ? String(r.hard_constraint) : null,
      active: Boolean(Number(r.active ?? 0)),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  async createGoal(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR): Promise<GoalRecord> {
    this.core.assertScope(actor, "admin");
    const input = GoalInputSchema.parse(rawInput);
    const id = uid("goal");
    const ts = nowIso();
    await this.core.execute(
      `INSERT INTO goals (id, user_id, title, description, priority, hard_constraint, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, this.core.userId, input.title, input.description, input.priority, input.hardConstraint ?? null, input.active ? 1 : 0, ts, ts],
    );
    await this.core.recordOperation({
      action: "create_goal",
      entityType: "goal",
      entityId: id,
      actor,
      summary: `Added goal '${input.title}'`,
      beforeSnapshot: null,
      afterSnapshot: { id, title: input.title },
    });
    return {
      id,
      title: input.title,
      description: input.description,
      priority: input.priority,
      hardConstraint: input.hardConstraint ?? null,
      active: input.active,
      createdAt: ts,
      updatedAt: ts,
    };
  }

  rowToScenario(r: Record<string, unknown>): ScenarioRunRecord {
    return {
      id: String(r.id),
      ideaId: String(r.idea_id),
      parentScenarioId: r.parent_scenario_id ? String(r.parent_scenario_id) : null,
      profileId: String(r.profile_id) as ScenarioRunRecord["profileId"],
      title: String(r.title),
      assumptions: parseJson(r.assumptions_json, []),
      tailwinds: parseJson(r.tailwinds_json, []),
      stormClouds: parseJson(r.storm_clouds_json, []),
      frostConstraints: parseJson(r.frost_constraints_json, []),
      experiments: parseJson(r.experiments_json, []),
      ratings: parseJson(r.ratings_json, []),
      raterLabel: String(r.rater_label),
      attestedConnectionId: r.attested_connection_id ? String(r.attested_connection_id) : null,
      checkBackDueAt: r.check_back_due_at ? String(r.check_back_due_at) : null,
      outcomeCheckBack: parseJson(r.outcome_check_back_json, null),
      createdAt: String(r.created_at),
    };
  }

  async listScenarios(
    ideaId?: string,
    actor: ActorContext = HUMAN_ACTOR,
  ): Promise<Array<ScenarioRunRecord & { coverage: WeatherCoverageSummary; ideaTitle: string }>> {
    this.core.assertScope(actor, "read");
    const userId = this.core.userId;
    const rows = ideaId
      ? await this.core.query<Record<string, unknown>>(
          `SELECT s.*, i.title AS idea_title, i.client_readable AS idea_readable
           FROM scenario_runs s JOIN ideas i ON i.id = s.idea_id AND i.user_id = s.user_id
           WHERE s.user_id = ? AND s.idea_id = ? ORDER BY s.created_at DESC`,
          [userId, ideaId],
        )
      : await this.core.query<Record<string, unknown>>(
          `SELECT s.*, i.title AS idea_title, i.client_readable AS idea_readable
           FROM scenario_runs s JOIN ideas i ON i.id = s.idea_id AND i.user_id = s.user_id
           WHERE s.user_id = ?
           ORDER BY s.created_at DESC`,
          [userId],
        );

    return rows
      .filter((r) => actor.type === "human" || Boolean(Number(r.idea_readable)))
      .map((r) => {
        const s = this.rowToScenario(r);
        return {
          ...s,
          ideaTitle: String(r.idea_title),
          coverage: computeWeatherCoverage(s.ratings, s.frostConstraints),
        };
      });
  }

  async saveScenarioRun(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "cultivate");
    const userId = this.core.userId;
    const input = SaveScenarioInputSchema.parse(rawInput);
    const idea = await this.core.getIdeaRawOrThrow(input.ideaId, actor);
    const id = uid("scen");
    const ts = nowIso();
    const stormClouds = input.stormClouds.map((c) => ({ ...c, id: c.id ?? uid("storm") }));
    const experiments = input.experiments.map((e) => ({
      ...e,
      id: e.id ?? uid("exp"),
      outcomeNote: e.outcomeNote ?? null,
    }));

    await this.core.execute(
      `INSERT INTO scenario_runs (
        id, user_id, idea_id, parent_scenario_id, profile_id, title, assumptions_json,
        tailwinds_json, storm_clouds_json, frost_constraints_json, experiments_json,
        ratings_json, rater_label, attested_connection_id, check_back_due_at,
        outcome_check_back_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
      [
        id,
        userId,
        idea.id,
        input.parentScenarioId ?? null,
        input.profileId,
        input.title,
        JSON.stringify(input.assumptions),
        JSON.stringify(input.tailwinds),
        JSON.stringify(stormClouds),
        JSON.stringify(input.frostConstraints),
        JSON.stringify(experiments),
        JSON.stringify(input.ratings),
        actor.label,
        actor.connectionId,
        input.checkBackDueAt ?? null,
        ts,
      ],
    );

    await this.core.awardWallet({ sunbeams: 20 });
    const row = await this.core.queryOne<Record<string, unknown>>(
      "SELECT * FROM scenario_runs WHERE user_id = ? AND id = ?",
      [userId, id],
    );
    if (!row) throw new DomainError("SCENARIO_FAILED", 500, "Scenario could not be read back.");
    const scenario = this.rowToScenario(row);
    const op = await this.core.recordOperation({
      action: "save_scenario",
      entityType: "scenario",
      entityId: id,
      actor,
      summary: `Saved weather pre-mortem '${scenario.title}'`,
      beforeSnapshot: null,
      afterSnapshot: { scenarioId: id, ideaId: idea.id },
    });
    return {
      scenario: { ...scenario, coverage: computeWeatherCoverage(scenario.ratings, scenario.frostConstraints) },
      operationId: op.id,
    };
  }

  async recordScenarioCheckBack(scenarioId: string, rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "cultivate");
    const userId = this.core.userId;
    const input = CheckBackInputSchema.parse(rawInput);
    const row = await this.core.queryOne<Record<string, unknown>>(
      "SELECT * FROM scenario_runs WHERE user_id = ? AND id = ?",
      [userId, scenarioId],
    );
    if (!row) throw new DomainError("NOT_FOUND", 404, `Scenario '${scenarioId}' not found.`);
    const existing = this.rowToScenario(row);
    await this.core.getIdeaRawOrThrow(existing.ideaId, actor);

    const checkBack = { checkedAt: nowIso(), summary: input.summary, calibration: input.calibration };
    await this.core.execute(
      "UPDATE scenario_runs SET outcome_check_back_json = ? WHERE user_id = ? AND id = ?",
      [JSON.stringify(checkBack), userId, scenarioId],
    );
    await this.core.awardWallet({ sunbeams: 20 });
    await this.core.recordOperation({
      action: "scenario_check_back",
      entityType: "scenario",
      entityId: scenarioId,
      actor,
      summary: `Logged check-back (${input.calibration}) on '${existing.title}'`,
      beforeSnapshot: { outcomeCheckBack: existing.outcomeCheckBack },
      afterSnapshot: { outcomeCheckBack: checkBack },
    });
    const updated = { ...existing, outcomeCheckBack: checkBack };
    return { ...updated, coverage: computeWeatherCoverage(updated.ratings, updated.frostConstraints) };
  }

  async compareIdeas(ideaAId: string, ideaBId: string, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "read");
    const ideaA = await this.core.enrichOne(await this.core.getIdeaRawOrThrow(ideaAId, actor));
    const ideaB = await this.core.enrichOne(await this.core.getIdeaRawOrThrow(ideaBId, actor));
    const scenA = (await this.listScenarios(ideaA.id, actor))[0] ?? null;
    const scenB = (await this.listScenarios(ideaB.id, actor))[0] ?? null;

    const missingDataNotes: string[] = [];
    if (!scenA) missingDataNotes.push(`'${ideaA.title}' has no weather pre-mortem yet.`);
    else if (scenA.coverage.coverageRatio < 1) {
      missingDataNotes.push(`'${ideaA.title}' has ${scenA.coverage.ratedCount} of ${scenA.coverage.totalCount} dimensions rated.`);
    }
    if (!scenB) missingDataNotes.push(`'${ideaB.title}' has no weather pre-mortem yet.`);
    else if (scenB.coverage.coverageRatio < 1) {
      missingDataNotes.push(`'${ideaB.title}' has ${scenB.coverage.ratedCount} of ${scenB.coverage.totalCount} dimensions rated.`);
    }

    const crossRaterWarning =
      scenA && scenB && scenA.raterLabel !== scenB.raterLabel
        ? `Cross-rater caution: left rated by '${scenA.raterLabel}', right rated by '${scenB.raterLabel}'. Compare rationales rather than raw scores.`
        : null;

    return {
      goals: (await this.listGoals()).filter((g) => g.active),
      left: { idea: ideaA, latestScenario: scenA },
      right: { idea: ideaB, latestScenario: scenB },
      crossRaterWarning,
      missingDataNotes,
    };
  }

  rowToReview(r: Record<string, unknown>): ReviewRecord {
    return {
      id: String(r.id),
      ideaId: String(r.idea_id),
      scheduleType: String(r.schedule_type) as ReviewRecord["scheduleType"],
      dueAt: String(r.due_at),
      timezone: String(r.timezone),
      reason: String(r.reason),
      status: String(r.status) as ReviewRecord["status"],
      feedbackNote: r.feedback_note ? String(r.feedback_note) : null,
      snoozedUntil: r.snoozed_until ? String(r.snoozed_until) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  async getReviewPreferences(): Promise<ReviewPreferences> {
    const row = await this.core.queryOne<Record<string, unknown>>(
      "SELECT * FROM review_preferences WHERE user_id = ?",
      [this.core.userId],
    );
    return {
      dailyBudget: Number(row?.daily_budget ?? 3),
      quietHoursStart: Number(row?.quiet_hours_start ?? 22),
      quietHoursEnd: Number(row?.quiet_hours_end ?? 7),
      timezone: String(row?.timezone ?? "America/New_York"),
      includeProvisionalAi: Boolean(Number(row?.include_provisional_ai ?? 0)),
    };
  }

  async updateReviewPreferences(patch: Partial<ReviewPreferences>): Promise<ReviewPreferences> {
    const current = await this.getReviewPreferences();
    const next: ReviewPreferences = {
      dailyBudget: Math.max(1, Math.min(5, patch.dailyBudget ?? current.dailyBudget)),
      quietHoursStart: patch.quietHoursStart ?? current.quietHoursStart,
      quietHoursEnd: patch.quietHoursEnd ?? current.quietHoursEnd,
      timezone: patch.timezone ?? current.timezone,
      includeProvisionalAi: patch.includeProvisionalAi ?? current.includeProvisionalAi,
    };
    await this.core.execute(
      `INSERT INTO review_preferences (user_id, daily_budget, quiet_hours_start, quiet_hours_end, timezone, include_provisional_ai)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (user_id) DO UPDATE SET
         daily_budget = excluded.daily_budget,
         quiet_hours_start = excluded.quiet_hours_start,
         quiet_hours_end = excluded.quiet_hours_end,
         timezone = excluded.timezone,
         include_provisional_ai = excluded.include_provisional_ai`,
      [
        this.core.userId,
        next.dailyBudget,
        next.quietHoursStart,
        next.quietHoursEnd,
        next.timezone,
        next.includeProvisionalAi ? 1 : 0,
      ],
    );
    return next;
  }

  async getReviewQueue(actor: ActorContext = HUMAN_ACTOR, serendipityOffset = 0) {
    this.core.assertScope(actor, "read");
    const prefs = await this.getReviewPreferences();
    const { ideas } = await this.capture.searchIdeas({ state: "all", limit: 200 }, actor);
    const reviews = (
      await this.core.query<Record<string, unknown>>(
        "SELECT * FROM reviews WHERE user_id = ? ORDER BY due_at ASC",
        [this.core.userId],
      )
    ).map((r) => this.rowToReview(r));
    const candidates = rankResurfaceCandidates(ideas, reviews, prefs);
    const ideaTitleMap = new Map(ideas.map((i) => [i.id, i.title]));
    const upcomingReminders = reviews
      .filter((r) => r.status === "pending" && ideaTitleMap.has(r.ideaId))
      .map((r) => ({ ...r, ideaTitle: ideaTitleMap.get(r.ideaId)! }));
    return {
      preferences: prefs,
      candidates,
      upcomingReminders,
      crossPollination: pickCrossPollinationPair(ideas, serendipityOffset),
    };
  }

  async scheduleReview(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "cultivate");
    const input = ScheduleReviewInputSchema.parse(rawInput);
    const idea = await this.core.getIdeaRawOrThrow(input.ideaId, actor);
    const parsedDue = new Date(input.dueAt);
    if (Number.isNaN(parsedDue.getTime())) {
      throw new DomainError("INVALID_DATE", 400, `Invalid reminder date '${input.dueAt}'.`);
    }
    const id = uid("revw");
    const ts = nowIso();
    const dueIso = parsedDue.toISOString();
    await this.core.execute(
      `INSERT INTO reviews (id, user_id, idea_id, schedule_type, due_at, timezone, reason, status, feedback_note, snoozed_until, created_at, updated_at)
       VALUES (?, ?, ?, 'explicit_reminder', ?, ?, ?, 'pending', NULL, NULL, ?, ?)`,
      [id, this.core.userId, idea.id, dueIso, input.timezone, input.reason, ts, ts],
    );
    const review: ReviewRecord = {
      id,
      ideaId: idea.id,
      scheduleType: "explicit_reminder",
      dueAt: dueIso,
      timezone: input.timezone,
      reason: input.reason,
      status: "pending",
      feedbackNote: null,
      snoozedUntil: null,
      createdAt: ts,
      updatedAt: ts,
    };
    const op = await this.core.recordOperation({
      action: "schedule_review",
      entityType: "review",
      entityId: id,
      actor,
      summary: `Scheduled reminder for '${idea.title}' on ${dueIso.slice(0, 10)} (${input.timezone})`,
      beforeSnapshot: null,
      afterSnapshot: { review },
    });
    return { review, operationId: op.id };
  }

  async recordReviewFeedback(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "cultivate");
    const userId = this.core.userId;
    const input = ReviewFeedbackInputSchema.parse(rawInput);
    const idea = await this.core.getIdeaRawOrThrow(input.ideaId, actor);
    const ts = nowIso();
    const snoozedUntil =
      input.status === "snoozed"
        ? new Date(Date.now() + (input.snoozeDays ?? 14) * 86_400_000).toISOString()
        : null;
    let reviewId = input.reviewId ?? null;
    if (reviewId) {
      const upd = await this.core.execute(
        `UPDATE reviews SET status = ?, feedback_note = ?, snoozed_until = ?, updated_at = ?
         WHERE user_id = ? AND id = ? AND idea_id = ?`,
        [input.status, input.feedbackNote ?? null, snoozedUntil, ts, userId, reviewId, idea.id],
      );
      if (upd.changes === 0) {
        throw new DomainError("NOT_FOUND", 404, `Review '${reviewId}' not found for this idea.`);
      }
    } else {
      reviewId = uid("revw");
      const timezone = (await this.getReviewPreferences()).timezone;
      await this.core.execute(
        `INSERT INTO reviews (id, user_id, idea_id, schedule_type, due_at, timezone, reason, status, feedback_note, snoozed_until, created_at, updated_at)
         VALUES (?, ?, ?, 'smart_resurface', ?, ?, 'Morning Dew feedback', ?, ?, ?, ?, ?)`,
        [reviewId, userId, idea.id, ts, timezone, input.status, input.feedbackNote ?? null, snoozedUntil, ts, ts],
      );
    }
    if (input.status === "revisited" && actor.type === "human" && !input.skipReward) {
      await this.core.execute(
        "UPDATE ideas SET last_user_engaged_at = ?, revisit_count = revisit_count + 1, updated_at = ? WHERE user_id = ? AND id = ?",
        [ts, ts, userId, idea.id],
      );
      await this.core.awardWallet({ dewdrops: 10 });
    } else if (input.status === "dormant") {
      await this.core.execute(
        "UPDATE ideas SET state = 'dormant', updated_at = ? WHERE user_id = ? AND id = ?",
        [ts, userId, idea.id],
      );
    }
    const row = await this.core.queryOne<Record<string, unknown>>(
      "SELECT * FROM reviews WHERE user_id = ? AND id = ?",
      [userId, reviewId],
    );
    if (!row) throw new DomainError("NOT_FOUND", 404, "Review not found.");
    const review = this.rowToReview(row);
    const op = await this.core.recordOperation({
      action: "review_feedback",
      entityType: "review",
      entityId: review.id,
      actor,
      summary: `Marked '${idea.title}' as ${input.status}`,
      beforeSnapshot: null,
      afterSnapshot: { review },
    });
    return { review, operationId: op.id };
  }
}
