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
import type { DbClient, SqlParam } from "@/storage/db";
import { DomainCore, DomainError, HUMAN_ACTOR, nowIso, parseJson } from "./base";
import { parseBackupBundle } from "./backup-bundle";
import { getBackupIds, hasBlockSource } from "./backup-ids";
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
const INSERT_FTS_SQL = `INSERT INTO ideas_fts (idea_id, user_id, title, verbatim_text, assistant_summary, tags_text)
  VALUES (?, ?, ?, ?, ?, ?)`;

async function insertBackupRows(tx: DbClient, sql: string, rows: SqlParam[][]) {
  const valuesStart = sql.indexOf("VALUES (") + "VALUES ".length;
  const prefix = sql.slice(0, valuesStart);
  const placeholder = sql.slice(valuesStart);
  // Keep each statement within SQLite's and PostgreSQL's parameter budgets.
  for (let start = 0; start < rows.length; start += 32) {
    const batch = rows.slice(start, start + 32);
    await tx.execute(prefix + batch.map(() => placeholder).join(", "), batch.flat());
  }
}

/** Delete children first. A legacy cross-account reference must never cascade. */
const RESTORE_CLEAR_SQL = [
  { sql: "DELETE FROM draft_revisions WHERE user_id = ?" },
  { sql: "DELETE FROM reviews WHERE user_id = ?" },
  { sql: "DELETE FROM scenario_runs WHERE user_id = ?" },
  { sql: "DELETE FROM idea_edges WHERE user_id = ?" },
  { sql: "DELETE FROM idea_revisions WHERE user_id = ?" },
  { sql: "DELETE FROM content_dedup WHERE user_id = ?" },
  { sql: "DELETE FROM idempotency_keys WHERE user_id = ?" },
  { sql: "DELETE FROM goals WHERE user_id = ?" },
  {
    collection: "drafts",
    sql: `DELETE FROM drafts WHERE user_id = ?
          AND NOT EXISTS (SELECT 1 FROM draft_revisions WHERE draft_id = drafts.id)`,
  },
  {
    collection: "ideas",
    sql: `DELETE FROM ideas WHERE user_id = ?
          AND NOT EXISTS (SELECT 1 FROM idea_revisions WHERE idea_id = ideas.id)
          AND NOT EXISTS (SELECT 1 FROM idea_edges WHERE from_idea_id = ideas.id OR to_idea_id = ideas.id)
          AND NOT EXISTS (SELECT 1 FROM reviews WHERE idea_id = ideas.id)
          AND NOT EXISTS (SELECT 1 FROM scenario_runs WHERE idea_id = ideas.id)`,
  },
  {
    collection: "sources",
    sql: `DELETE FROM sources WHERE user_id = ?
          AND NOT EXISTS (SELECT 1 FROM ideas WHERE source_id = sources.id)`,
  },
] as const;

function restoreFailed(): DomainError {
  return new DomainError("RESTORE_FAILED", 400, "Backup restore failed and was safely rolled back.");
}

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
    const scenarioIds = new Set(scenarios.map(scenario => scenario.id));
    for (const scenario of scenarios) {
      if (scenario.parentScenarioId && !scenarioIds.has(scenario.parentScenarioId)) scenario.parentScenarioId = null;
    }
    const reviews = (
      await this.core.query<Record<string, unknown>>("SELECT * FROM reviews WHERE user_id = ?", [userId])
    )
      .filter((r) => allowedIds.has(String(r.idea_id)))
      .map((r) => this.forecastReview.rowToReview(r));
    const privateIdeas = new Set(allIdeas.filter(idea => !idea.privacy.clientReadable).map(idea => idea.id));
    const drafts = (await this.drafts.listDrafts(HUMAN_ACTOR)).filter(draft => includePrivate || (
      draft.privacy.clientReadable &&
      !draft.linkedIdeaIds.some(id => privateIdeas.has(id)) &&
      !hasBlockSource(draft.blocks, privateIdeas)
    ));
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
    if (!includePrivate) {
      for (const revision of draftRevisions) {
        if (hasBlockSource(revision.blocks, privateIdeas)) draftIds.delete(revision.draftId);
      }
    }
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
      drafts: drafts.filter(draft => draftIds.has(draft.id)),
      draftRevisions: draftRevisions.filter(revision => draftIds.has(revision.draftId)),
    };
  }

  /**
   * Replaces this user's idea garden (sources, ideas, revisions, edges, goals, scenarios, reviews,
   * drafts) with the bundle inside ONE transaction. Everything the bundle does not carry — wallet,
   * Seed Stall, visitor passes, operation log, approvals, vitality, quests, learning, habits, life
   * events and settings — is left untouched.
   */
  async restoreGardenJson(raw: unknown): Promise<{ restoredIdeas: number; restoredDrafts: number }> {
    const bundle = parseBackupBundle(raw);
    const userId = this.core.userId;

    try {
      await this.core.db.transaction(async (tx) => {
        if (tx.dialect === "postgres") {
          await tx.queryOne("SELECT id FROM users WHERE id = ? FOR NO KEY UPDATE", [userId]);
        }
        const ids = await getBackupIds(tx, userId, bundle);
        if (tx.dialect === "sqlite") await tx.execute("DELETE FROM ideas_fts WHERE user_id = ?", [userId]);
        for (const statement of RESTORE_CLEAR_SQL) {
          const { changes } = await tx.execute(statement.sql, [userId]);
          if ("collection" in statement && changes !== ids.originalCount(statement.collection)) throw restoreFailed();
        }
        await tx.execute(
          `INSERT INTO app_meta (user_id, key, value) VALUES (?, 'fixture_preset', 'restored')
           ON CONFLICT (user_id, key) DO UPDATE SET value = excluded.value`,
          [userId],
        );

        await insertBackupRows(tx, INSERT_SOURCE_SQL, bundle.sources.map(source => [
          ids.sources.get(source.id)!, userId, source.fidelity, source.rawText,
          ids.connection(source.attestedConnectionId), source.claimedClientLabel,
          source.claimedModelName, source.capturedAt, ids.batch(source.batchId),
        ]));
        await insertBackupRows(tx, INSERT_IDEA_SQL, bundle.ideas.map(idea => [
          ids.ideas.get(idea.id)!, userId, ids.sources.get(idea.sourceId)!, ids.batch(idea.batchId),
          idea.sourceSpan ? JSON.stringify(idea.sourceSpan) : null, idea.title, idea.verbatimText,
          idea.assistantSummary, idea.state, idea.authorship, idea.stance, idea.ringCount, idea.grafted ? 1 : 0,
          JSON.stringify(idea.tags), JSON.stringify(idea.openQuestions), idea.privacy.clientReadable ? 1 : 0,
          idea.privacy.embeddable ? 1 : 0, idea.privacy.resurfaceable ? 1 : 0, idea.sourceFidelity,
          ids.connection(idea.attestedConnectionId), idea.claimedClientLabel, idea.revision, idea.revisitCount,
          idea.lastUserEngagedAt, idea.createdAt, idea.updatedAt,
        ]));
        if (tx.dialect === "sqlite") {
          await insertBackupRows(tx, INSERT_FTS_SQL, bundle.ideas
            .filter(idea => idea.privacy.embeddable && idea.state !== "archived")
            .map(idea => [
              ids.ideas.get(idea.id)!, userId, idea.title, idea.verbatimText, idea.assistantSummary ?? "", idea.tags.join(" "),
            ]));
        }
        await insertBackupRows(tx, INSERT_REVISION_SQL, bundle.revisions.map(revision => [
          ids.revisions.get(revision.id)!, userId, ids.ideas.get(revision.ideaId)!, revision.revision,
          revision.title, revision.verbatimText, revision.assistantSummary, revision.stance, revision.state,
          JSON.stringify(revision.tags), revision.actorType, ids.connection(revision.attestedConnectionId),
          revision.claimedActorLabel, revision.reason, revision.createdAt,
        ]));
        await insertBackupRows(tx, INSERT_EDGE_SQL, bundle.edges.map(edge => [
          ids.edges.get(edge.id)!, userId, ids.ideas.get(edge.fromIdeaId)!, ids.ideas.get(edge.toIdeaId)!,
          edge.relationType, edge.rationale, edge.status, edge.origin, ids.connection(edge.attestedConnectionId), edge.createdAt,
        ]));
        await insertBackupRows(tx, INSERT_GOAL_SQL, bundle.goals.map(goal => [
          ids.goals.get(goal.id)!, userId, goal.title, goal.description, goal.priority, goal.hardConstraint,
          goal.active ? 1 : 0, goal.createdAt, goal.updatedAt,
        ]));
        await insertBackupRows(tx, INSERT_SCENARIO_SQL, bundle.scenarios.map(scenario => [
          ids.scenarios.get(scenario.id)!, userId, ids.ideas.get(scenario.ideaId)!,
          ids.scenarioParent(scenario.parentScenarioId), scenario.profileId, scenario.title,
          JSON.stringify(scenario.assumptions), JSON.stringify(scenario.tailwinds), JSON.stringify(scenario.stormClouds),
          JSON.stringify(scenario.frostConstraints), JSON.stringify(scenario.experiments), JSON.stringify(scenario.ratings),
          scenario.raterLabel, ids.connection(scenario.attestedConnectionId), scenario.checkBackDueAt,
          scenario.outcomeCheckBack ? JSON.stringify(scenario.outcomeCheckBack) : null, scenario.createdAt,
        ]));
        await insertBackupRows(tx, INSERT_REVIEW_SQL, bundle.reviews.map(review => [
          ids.reviews.get(review.id)!, userId, ids.ideas.get(review.ideaId)!, review.scheduleType, review.dueAt,
          review.timezone, review.reason, review.status, review.feedbackNote, review.snoozedUntil, review.createdAt, review.updatedAt,
        ]));
        await insertBackupRows(tx, INSERT_DRAFT_SQL, bundle.drafts.map(draft => [
          ids.drafts.get(draft.id)!, userId, draft.title, draft.purpose, draft.audience, draft.tone, draft.form,
          draft.structure, draft.aiContribution, JSON.stringify(ids.blocks(draft.blocks)),
          JSON.stringify(ids.ideaLinks(draft.linkedIdeaIds)), draft.privacy.clientReadable && !ids.privateDrafts.has(draft.id) ? 1 : 0,
          draft.privacy.embeddable ? 1 : 0, draft.privacy.resurfaceable ? 1 : 0, draft.revision, draft.createdAt, draft.updatedAt,
        ]));
        await insertBackupRows(tx, INSERT_DRAFT_REVISION_SQL, bundle.draftRevisions.map(revision => [
          ids.draftRevisions.get(revision.id)!, userId, ids.drafts.get(revision.draftId)!, revision.revision,
          revision.title, JSON.stringify(ids.blocks(revision.blocks)), revision.actorLabel, revision.reason, revision.createdAt,
        ]));
      });
    } catch (err) {
      throw err instanceof DomainError ? err : restoreFailed();
    }
    return { restoredIdeas: bundle.ideas.length, restoredDrafts: bundle.drafts.length };
  }
}
