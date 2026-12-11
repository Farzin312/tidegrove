import type {
  DraftBlock,
  EdgeRelationType,
  GardenExportBundle,
  IdeaEdgeRecord,
  IdeaLifecycleState,
  IdeaRevisionRecord,
  IdeaStance,
  SourceRecord,
} from "@/contracts/types";
import { DomainCore, DomainError, HUMAN_ACTOR, nowIso, parseJson } from "./base";
import type { DraftOperations } from "./draft-ops";
import type { ForecastAndReviewOps } from "./forecast-review-ops";

const INSERT_SOURCE_SQL = `INSERT INTO sources (id, user_id, fidelity, raw_text, attested_connection_id, claimed_client_label, claimed_model_name, captured_at, batch_id)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
const INSERT_IDEA_SQL = `INSERT INTO ideas (id, user_id, source_id, batch_id, source_span_json, title, verbatim_text, assistant_summary, state, authorship, stance, ring_count, grafted, tags_json, open_questions_json, client_readable, embeddable, resurfaceable, source_fidelity, attested_connection_id, claimed_client_label, revision, revisit_count, last_user_engaged_at, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
const INSERT_REVISION_SQL = `INSERT INTO idea_revisions (id, user_id, idea_id, revision, title, verbatim_text, assistant_summary, stance, state, tags_json, actor_type, attested_connection_id, claimed_actor_label, reason, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
const INSERT_EDGE_SQL = `INSERT INTO idea_edges (id, user_id, from_idea_id, to_idea_id, relation_type, rationale, status, origin, attested_connection_id, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
const INSERT_GOAL_SQL = `INSERT INTO goals (id, user_id, title, description, priority, hard_constraint, active, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
const INSERT_SCENARIO_SQL = `INSERT INTO scenario_runs (id, user_id, idea_id, parent_scenario_id, profile_id, title, assumptions_json, tailwinds_json, storm_clouds_json, frost_constraints_json, experiments_json, ratings_json, rater_label, attested_connection_id, check_back_due_at, outcome_check_back_json, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
const INSERT_REVIEW_SQL = `INSERT INTO reviews (id, user_id, idea_id, schedule_type, due_at, timezone, reason, status, feedback_note, snoozed_until, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
const INSERT_DRAFT_SQL = `INSERT INTO drafts (id, user_id, title, purpose, audience, tone, form, structure, ai_contribution, blocks_json, linked_idea_ids_json, client_readable, embeddable, resurfaceable, revision, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
const INSERT_DRAFT_REVISION_SQL = `INSERT INTO draft_revisions (id, user_id, draft_id, revision, title, blocks_json, actor_label, reason, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;

/** Tables replaced by a garden restore, children first (static SQL only — never interpolated). */
const RESTORE_CLEAR_SQL = [
  "DELETE FROM draft_revisions WHERE user_id = ?",
  "DELETE FROM drafts WHERE user_id = ?",
  "DELETE FROM reviews WHERE user_id = ?",
  "DELETE FROM scenario_runs WHERE user_id = ?",
  "DELETE FROM idea_edges WHERE user_id = ?",
  "DELETE FROM idea_revisions WHERE user_id = ?",
  "DELETE FROM content_dedup WHERE user_id = ?",
  "DELETE FROM idempotency_keys WHERE user_id = ?",
  "DELETE FROM ideas WHERE user_id = ?",
  "DELETE FROM sources WHERE user_id = ?",
  "DELETE FROM goals WHERE user_id = ?",
] as const;

/** User-scoped garden export (JSON bundle) and transactional restore. */
export class BackupOperations {
  constructor(
    private readonly core: DomainCore,
    private readonly forecastReview: ForecastAndReviewOps,
    private readonly drafts: DraftOperations,
  ) {}

  async exportGardenJson(includePrivate = true): Promise<GardenExportBundle> {
    const userId = this.core.userId;
    const allIdeas = (
      await this.core.query<Record<string, unknown>>("SELECT * FROM ideas WHERE user_id = ?", [userId])
    ).map((r) => this.core.rowToIdea(r));
    const ideas = includePrivate ? allIdeas : allIdeas.filter((i) => i.privacy.clientReadable);
    const allowedIds = new Set(ideas.map((i) => i.id));
    const allowedSrcIds = new Set(ideas.map((i) => i.sourceId));
    const sources: SourceRecord[] = (
      await this.core.query<Record<string, unknown>>("SELECT * FROM sources WHERE user_id = ?", [userId])
    )
      .filter((r) => allowedSrcIds.has(String(r.id)))
      .map((r) => {
        const srcId = String(r.id);
        let rawText = String(r.raw_text);
        if (!includePrivate) {
          const excludedSibling = allIdeas.some((i) => i.sourceId === srcId && !allowedIds.has(i.id));
          if (excludedSibling) {
            rawText = ideas
              .filter((i) => i.sourceId === srcId)
              .map((i) => i.verbatimText)
              .join("\n\n");
          }
        }
        return {
          id: srcId,
          fidelity: String(r.fidelity) as SourceRecord["fidelity"],
          rawText,
          attestedConnectionId: r.attested_connection_id ? String(r.attested_connection_id) : null,
          claimedClientLabel: String(r.claimed_client_label),
          claimedModelName: r.claimed_model_name ? String(r.claimed_model_name) : null,
          capturedAt: String(r.captured_at),
          batchId: r.batch_id ? String(r.batch_id) : null,
        };
      });
    const revisions: IdeaRevisionRecord[] = (
      await this.core.query<Record<string, unknown>>("SELECT * FROM idea_revisions WHERE user_id = ?", [userId])
    )
      .filter((r) => allowedIds.has(String(r.idea_id)))
      .map((r) => ({
        id: String(r.id),
        ideaId: String(r.idea_id),
        revision: Number(r.revision),
        title: String(r.title),
        verbatimText: String(r.verbatim_text),
        assistantSummary: r.assistant_summary ? String(r.assistant_summary) : null,
        stance: String(r.stance) as IdeaStance,
        state: String(r.state) as IdeaLifecycleState,
        tags: parseJson<string[]>(r.tags_json, []),
        actorType: String(r.actor_type) as IdeaRevisionRecord["actorType"],
        attestedConnectionId: r.attested_connection_id ? String(r.attested_connection_id) : null,
        claimedActorLabel: String(r.claimed_actor_label),
        reason: String(r.reason),
        createdAt: String(r.created_at),
      }));
    const edges: IdeaEdgeRecord[] = (
      await this.core.query<Record<string, unknown>>("SELECT * FROM idea_edges WHERE user_id = ?", [userId])
    )
      .filter((r) => allowedIds.has(String(r.from_idea_id)) && allowedIds.has(String(r.to_idea_id)))
      .map((r) => ({
        id: String(r.id),
        fromIdeaId: String(r.from_idea_id),
        toIdeaId: String(r.to_idea_id),
        relationType: String(r.relation_type) as EdgeRelationType,
        rationale: String(r.rationale),
        status: String(r.status) as IdeaEdgeRecord["status"],
        origin: String(r.origin) as IdeaEdgeRecord["origin"],
        attestedConnectionId: r.attested_connection_id ? String(r.attested_connection_id) : null,
        createdAt: String(r.created_at),
      }));
    const scenarios = (
      await this.core.query<Record<string, unknown>>("SELECT * FROM scenario_runs WHERE user_id = ?", [userId])
    )
      .filter((r) => allowedIds.has(String(r.idea_id)))
      .map((r) => this.forecastReview.rowToScenario(r));
    const reviews = (
      await this.core.query<Record<string, unknown>>("SELECT * FROM reviews WHERE user_id = ?", [userId])
    )
      .filter((r) => allowedIds.has(String(r.idea_id)))
      .map((r) => this.forecastReview.rowToReview(r));
    const drafts = (await this.drafts.listDrafts(HUMAN_ACTOR)).filter((d) => includePrivate || d.privacy.clientReadable);
    const draftIds = new Set(drafts.map((d) => d.id));
    const draftRevisions = (
      await this.core.query<Record<string, unknown>>("SELECT * FROM draft_revisions WHERE user_id = ?", [userId])
    )
      .filter((r) => draftIds.has(String(r.draft_id)))
      .map((r) => ({
        id: String(r.id),
        draftId: String(r.draft_id),
        revision: Number(r.revision),
        title: String(r.title),
        blocks: parseJson<DraftBlock[]>(r.blocks_json, []),
        actorLabel: String(r.actor_label),
        reason: String(r.reason),
        createdAt: String(r.created_at),
      }));
    return {
      schemaVersion: "idea-branch-v1",
      exportedAt: nowIso(),
      sources,
      ideas,
      revisions,
      edges,
      goals: await this.forecastReview.listGoals(),
      scenarios,
      reviews,
      drafts,
      draftRevisions,
    };
  }

  /**
   * Replaces this user's idea garden (sources, ideas, revisions, edges, goals, scenarios, reviews,
   * drafts) with the bundle inside ONE transaction. Everything the bundle does not carry — wallet,
   * Seed Stall, visitor passes, operation log, approvals, vitality, quests, learning, habits, life
   * events and settings — is left untouched. Other users' rows are never read or written.
   */
  async restoreGardenJson(bundle: GardenExportBundle): Promise<{ restoredIdeas: number; restoredDrafts: number }> {
    // Validate the entire backup bundle strictly BEFORE mutating a single row!
    if (
      !bundle ||
      typeof bundle !== "object" ||
      bundle.schemaVersion !== "idea-branch-v1" ||
      !Array.isArray(bundle.sources) ||
      !Array.isArray(bundle.ideas) ||
      !Array.isArray(bundle.revisions) ||
      !Array.isArray(bundle.edges) ||
      !Array.isArray(bundle.goals) ||
      !Array.isArray(bundle.scenarios) ||
      !Array.isArray(bundle.reviews) ||
      !Array.isArray(bundle.drafts) ||
      !Array.isArray(bundle.draftRevisions)
    ) {
      throw new DomainError(
        "INVALID_BUNDLE",
        400,
        "Invalid backup bundle: missing required schemaVersion or collection arrays.",
      );
    }
    const userId = this.core.userId;

    try {
      await this.core.db.transaction(async (tx) => {
        const existingIdeaIds = await tx.query<{ id: string }>("SELECT id FROM ideas WHERE user_id = ?", [userId]);
        for (const { id } of existingIdeaIds) {
          await tx.syncIdeaFts(userId, {
            id,
            title: "",
            verbatimText: "",
            assistantSummary: null,
            tags: [],
            embeddable: false,
          });
        }
        for (const sql of RESTORE_CLEAR_SQL) {
          await tx.execute(sql, [userId]);
        }
        await tx.execute(
          `INSERT INTO app_meta (user_id, key, value) VALUES (?, 'fixture_preset', 'restored')
           ON CONFLICT (user_id, key) DO UPDATE SET value = excluded.value`,
          [userId],
        );

        for (const s of bundle.sources) {
          await tx.execute(
            INSERT_SOURCE_SQL,
            [s.id, userId, s.fidelity, s.rawText, s.attestedConnectionId, s.claimedClientLabel, s.claimedModelName, s.capturedAt, s.batchId],
          );
        }
        for (const i of bundle.ideas) {
          await tx.execute(
            INSERT_IDEA_SQL,
            [
              i.id, userId, i.sourceId, i.batchId, i.sourceSpan ? JSON.stringify(i.sourceSpan) : null, i.title,
              i.verbatimText, i.assistantSummary, i.state, i.authorship, i.stance, i.ringCount, i.grafted ? 1 : 0,
              JSON.stringify(i.tags), JSON.stringify(i.openQuestions), i.privacy.clientReadable ? 1 : 0,
              i.privacy.embeddable ? 1 : 0, i.privacy.resurfaceable ? 1 : 0, i.sourceFidelity, i.attestedConnectionId,
              i.claimedClientLabel, i.revision, i.revisitCount, i.lastUserEngagedAt, i.createdAt, i.updatedAt,
            ],
          );
          await tx.syncIdeaFts(userId, {
            id: i.id,
            title: i.title,
            verbatimText: i.verbatimText,
            assistantSummary: i.assistantSummary,
            tags: i.tags,
            embeddable: i.privacy.embeddable && i.state !== "archived",
          });
        }
        for (const rev of bundle.revisions) {
          await tx.execute(
            INSERT_REVISION_SQL,
            [rev.id, userId, rev.ideaId, rev.revision, rev.title, rev.verbatimText, rev.assistantSummary, rev.stance, rev.state, JSON.stringify(rev.tags), rev.actorType, rev.attestedConnectionId, rev.claimedActorLabel, rev.reason, rev.createdAt],
          );
        }
        for (const e of bundle.edges) {
          await tx.execute(
            INSERT_EDGE_SQL,
            [e.id, userId, e.fromIdeaId, e.toIdeaId, e.relationType, e.rationale, e.status, e.origin, e.attestedConnectionId, e.createdAt],
          );
        }
        for (const g of bundle.goals) {
          await tx.execute(
            INSERT_GOAL_SQL,
            [g.id, userId, g.title, g.description, g.priority, g.hardConstraint, g.active ? 1 : 0, g.createdAt, g.updatedAt],
          );
        }
        for (const sc of bundle.scenarios) {
          await tx.execute(
            INSERT_SCENARIO_SQL,
            [
              sc.id, userId, sc.ideaId, sc.parentScenarioId, sc.profileId, sc.title, JSON.stringify(sc.assumptions),
              JSON.stringify(sc.tailwinds), JSON.stringify(sc.stormClouds), JSON.stringify(sc.frostConstraints),
              JSON.stringify(sc.experiments), JSON.stringify(sc.ratings), sc.raterLabel, sc.attestedConnectionId,
              sc.checkBackDueAt, sc.outcomeCheckBack ? JSON.stringify(sc.outcomeCheckBack) : null, sc.createdAt,
            ],
          );
        }
        for (const r of bundle.reviews) {
          await tx.execute(
            INSERT_REVIEW_SQL,
            [r.id, userId, r.ideaId, r.scheduleType, r.dueAt, r.timezone, r.reason, r.status, r.feedbackNote, r.snoozedUntil, r.createdAt, r.updatedAt],
          );
        }
        for (const d of bundle.drafts) {
          await tx.execute(
            INSERT_DRAFT_SQL,
            [
              d.id, userId, d.title, d.purpose, d.audience, d.tone, d.form, d.structure, d.aiContribution,
              JSON.stringify(d.blocks), JSON.stringify(d.linkedIdeaIds), d.privacy.clientReadable ? 1 : 0,
              d.privacy.embeddable ? 1 : 0, d.privacy.resurfaceable ? 1 : 0, d.revision, d.createdAt, d.updatedAt,
            ],
          );
        }
        for (const dr of bundle.draftRevisions) {
          await tx.execute(
            INSERT_DRAFT_REVISION_SQL,
            [dr.id, userId, dr.draftId, dr.revision, dr.title, JSON.stringify(dr.blocks), dr.actorLabel, dr.reason, dr.createdAt],
          );
        }
      });
    } catch (err) {
      throw err instanceof DomainError
        ? err
        : new DomainError("RESTORE_FAILED", 400, "Backup restore failed and was safely rolled back.");
    }
    return { restoredIdeas: bundle.ideas.length, restoredDrafts: bundle.drafts.length };
  }
}
