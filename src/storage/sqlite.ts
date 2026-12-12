import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

let cachedDb: DatabaseSync | null = null;
let cachedDbPath: string | null = null;

export function resolveDbPath(): string {
  if (process.env.VERCEL === "1") throw new Error("Hosted saves require PostgreSQL. Check DATABASE_URL and disable the local SQLite override.");
  if (process.env.IDEA_BRANCH_DB_PATH) {
    return process.env.IDEA_BRANCH_DB_PATH;
  }
  return path.join(process.cwd(), "data", "idea-branch.db");
}

export function openDatabase(dbPath: string = resolveDbPath()): DatabaseSync {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");
  if (dbPath !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
  }
  initSchema(db);
  return db;
}

export function getSingletonDatabase(): DatabaseSync {
  const targetPath = resolveDbPath();
  if (cachedDb && cachedDbPath === targetPath) {
    return cachedDb;
  }
  if (cachedDb) {
    try {
      cachedDb.close();
    } catch {
      // ignore close errors on swap
    }
  }
  cachedDb = openDatabase(targetPath);
  cachedDbPath = targetPath;
  return cachedDb;
}

export function resetSingletonDatabaseForTests(): void {
  if (cachedDb) {
    try {
      cachedDb.close();
    } catch {
      // ignore
    }
  }
  cachedDb = null;
  cachedDbPath = null;
}

export function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sources (
      id TEXT PRIMARY KEY,
      fidelity TEXT NOT NULL,
      raw_text TEXT NOT NULL,
      attested_connection_id TEXT,
      claimed_client_label TEXT NOT NULL,
      claimed_model_name TEXT,
      captured_at TEXT NOT NULL,
      batch_id TEXT
    );

    CREATE TABLE IF NOT EXISTS ideas (
      id TEXT PRIMARY KEY,
      source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
      batch_id TEXT,
      source_span_json TEXT,
      title TEXT NOT NULL,
      verbatim_text TEXT NOT NULL,
      assistant_summary TEXT,
      state TEXT NOT NULL,
      authorship TEXT NOT NULL,
      stance TEXT NOT NULL,
      ring_count INTEGER NOT NULL DEFAULT 1,
      grafted INTEGER NOT NULL DEFAULT 0,
      tags_json TEXT NOT NULL DEFAULT '[]',
      open_questions_json TEXT NOT NULL DEFAULT '[]',
      client_readable INTEGER NOT NULL DEFAULT 1,
      embeddable INTEGER NOT NULL DEFAULT 1,
      resurfaceable INTEGER NOT NULL DEFAULT 1,
      source_fidelity TEXT NOT NULL,
      attested_connection_id TEXT,
      claimed_client_label TEXT NOT NULL,
      revision INTEGER NOT NULL DEFAULT 1,
      revisit_count INTEGER NOT NULL DEFAULT 0,
      last_user_engaged_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_ideas_state ON ideas(state);
    CREATE INDEX IF NOT EXISTS idx_ideas_authorship ON ideas(authorship);
    CREATE INDEX IF NOT EXISTS idx_ideas_batch ON ideas(batch_id);
    CREATE INDEX IF NOT EXISTS idx_ideas_updated ON ideas(updated_at DESC);

    CREATE VIRTUAL TABLE IF NOT EXISTS ideas_fts USING fts5(
      idea_id UNINDEXED,
      title,
      verbatim_text,
      assistant_summary,
      tags_text
    );

    CREATE TABLE IF NOT EXISTS idea_revisions (
      id TEXT PRIMARY KEY,
      idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
      revision INTEGER NOT NULL,
      title TEXT NOT NULL,
      verbatim_text TEXT NOT NULL,
      assistant_summary TEXT,
      stance TEXT NOT NULL,
      state TEXT NOT NULL,
      tags_json TEXT NOT NULL,
      actor_type TEXT NOT NULL,
      attested_connection_id TEXT,
      claimed_actor_label TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_revisions_idea ON idea_revisions(idea_id, revision DESC);

    CREATE TABLE IF NOT EXISTS idea_edges (
      id TEXT PRIMARY KEY,
      from_idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
      to_idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
      relation_type TEXT NOT NULL,
      rationale TEXT NOT NULL,
      status TEXT NOT NULL,
      origin TEXT NOT NULL,
      attested_connection_id TEXT,
      created_at TEXT NOT NULL,
      UNIQUE(from_idea_id, to_idea_id, relation_type)
    );

    CREATE INDEX IF NOT EXISTS idx_edges_from ON idea_edges(from_idea_id);
    CREATE INDEX IF NOT EXISTS idx_edges_to ON idea_edges(to_idea_id);

    CREATE TABLE IF NOT EXISTS goals (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      priority TEXT NOT NULL,
      hard_constraint TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS scenario_runs (
      id TEXT PRIMARY KEY,
      idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
      parent_scenario_id TEXT,
      profile_id TEXT NOT NULL,
      title TEXT NOT NULL,
      assumptions_json TEXT NOT NULL,
      tailwinds_json TEXT NOT NULL,
      storm_clouds_json TEXT NOT NULL,
      frost_constraints_json TEXT NOT NULL,
      experiments_json TEXT NOT NULL,
      ratings_json TEXT NOT NULL,
      rater_label TEXT NOT NULL,
      attested_connection_id TEXT,
      check_back_due_at TEXT,
      outcome_check_back_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_scenarios_idea ON scenario_runs(idea_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
      schedule_type TEXT NOT NULL,
      due_at TEXT NOT NULL,
      timezone TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL,
      feedback_note TEXT,
      snoozed_until TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_reviews_idea ON reviews(idea_id);
    CREATE INDEX IF NOT EXISTS idx_reviews_status_due ON reviews(status, due_at);

    CREATE TABLE IF NOT EXISTS review_preferences (
      id TEXT PRIMARY KEY,
      daily_budget INTEGER NOT NULL DEFAULT 3,
      quiet_hours_start INTEGER NOT NULL DEFAULT 22,
      quiet_hours_end INTEGER NOT NULL DEFAULT 7,
      timezone TEXT NOT NULL DEFAULT 'America/New_York',
      include_provisional_ai INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS drafts (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      purpose TEXT NOT NULL,
      audience TEXT NOT NULL,
      tone TEXT NOT NULL,
      form TEXT NOT NULL,
      structure TEXT NOT NULL,
      ai_contribution TEXT NOT NULL,
      blocks_json TEXT NOT NULL,
      linked_idea_ids_json TEXT NOT NULL,
      client_readable INTEGER NOT NULL DEFAULT 1,
      embeddable INTEGER NOT NULL DEFAULT 1,
      resurfaceable INTEGER NOT NULL DEFAULT 1,
      revision INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS draft_revisions (
      id TEXT PRIMARY KEY,
      draft_id TEXT NOT NULL REFERENCES drafts(id) ON DELETE CASCADE,
      revision INTEGER NOT NULL,
      title TEXT NOT NULL,
      blocks_json TEXT NOT NULL,
      actor_label TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS client_connections (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      client_kind TEXT NOT NULL,
      scopes_json TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      token_preview TEXT NOT NULL,
      revoked_at TEXT,
      last_used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pending_approvals (
      id TEXT PRIMARY KEY,
      action_type TEXT NOT NULL,
      status TEXT NOT NULL,
      requested_by_connection_id TEXT,
      requested_by_label TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      rationale TEXT NOT NULL,
      created_at TEXT NOT NULL,
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS operations (
      id TEXT PRIMARY KEY,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      actor_type TEXT NOT NULL,
      attested_connection_id TEXT,
      claimed_actor_label TEXT NOT NULL,
      summary TEXT NOT NULL,
      before_snapshot_json TEXT,
      after_snapshot_json TEXT,
      undone_by_operation_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_operations_created ON operations(created_at DESC);

    CREATE TABLE IF NOT EXISTS idempotency_keys (
      scope_key TEXT PRIMARY KEY,
      payload_hash TEXT NOT NULL,
      response_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS content_dedup (
      dedup_key TEXT PRIMARY KEY,
      idea_id TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS garden_wallet (
      id TEXT PRIMARY KEY,
      sunbeams INTEGER NOT NULL DEFAULT 85,
      dewdrops INTEGER NOT NULL DEFAULT 60,
      watering_can_tier TEXT NOT NULL DEFAULT 'tin',
      unlocked_upgrades_json TEXT NOT NULL DEFAULT '["firefly_chorus"]',
      total_waterings INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS market_items (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      description TEXT NOT NULL,
      species TEXT NOT NULL,
      currency TEXT NOT NULL,
      price INTEGER NOT NULL,
      seller_label TEXT NOT NULL,
      source_idea_id TEXT,
      owned INTEGER NOT NULL DEFAULT 0,
      payload_seed_text TEXT,
      payload_tags_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vitality_logs (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      amount_label TEXT NOT NULL DEFAULT '',
      metric_value REAL,
      metric_unit TEXT,
      source TEXT NOT NULL DEFAULT 'sanctuary',
      sunbeams_awarded INTEGER NOT NULL DEFAULT 0,
      dewdrops_awarded INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_vitality_created ON vitality_logs(created_at DESC);

    CREATE TABLE IF NOT EXISTS daily_choices (
      date_key TEXT PRIMARY KEY,
      prompt_id TEXT NOT NULL,
      option_id TEXT NOT NULL,
      custom_note TEXT,
      chosen_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS life_quests (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      pillar TEXT NOT NULL DEFAULT 'custom',
      unit TEXT NOT NULL DEFAULT 'sessions',
      start_value REAL NOT NULL DEFAULT 0,
      current_value REAL NOT NULL DEFAULT 0,
      target_value REAL NOT NULL DEFAULT 10,
      step_size REAL NOT NULL DEFAULT 1,
      history_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS learning_nodes (
      id TEXT PRIMARY KEY,
      domain TEXT NOT NULL,
      topic TEXT NOT NULL,
      level TEXT NOT NULL DEFAULT 'explored',
      evidence_note TEXT NOT NULL DEFAULT '',
      atlas_url TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS habit_systems (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      polarity TEXT NOT NULL DEFAULT 'tend',
      pillar TEXT NOT NULL DEFAULT 'calm',
      tended_count INTEGER NOT NULL DEFAULT 0,
      composted_count INTEGER NOT NULL DEFAULT 0,
      last_logged_at TEXT
    );
  `);

  db.prepare(`
    INSERT OR IGNORE INTO review_preferences (id, daily_budget, quiet_hours_start, quiet_hours_end, timezone, include_provisional_ai)
    VALUES ('default', 3, 22, 7, 'America/New_York', 0)
  `).run();

  db.prepare(`
    INSERT OR IGNORE INTO garden_wallet (id, sunbeams, dewdrops, watering_can_tier, unlocked_upgrades_json, total_waterings)
    VALUES ('default', 85, 60, 'tin', '["firefly_chorus"]', 0)
  `).run();
}

export function syncIdeaFts(
  db: DatabaseSync,
  idea: {
    id: string;
    title: string;
    verbatimText: string;
    assistantSummary: string | null;
    tags: string[];
    embeddable: boolean;
  },
): void {
  db.prepare("DELETE FROM ideas_fts WHERE idea_id = ?").run(idea.id);
  if (!idea.embeddable) {
    // Strictly respect embeddable=false privacy restriction at the search index boundary
    return;
  }
  db.prepare(
    `INSERT INTO ideas_fts (idea_id, title, verbatim_text, assistant_summary, tags_text)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(
    idea.id,
    idea.title,
    idea.verbatimText,
    idea.assistantSummary ?? "",
    idea.tags.join(" "),
  );
}

export function clearAllData(db: DatabaseSync): void {
  db.exec(`
    DELETE FROM draft_revisions;
    DELETE FROM drafts;
    DELETE FROM reviews;
    DELETE FROM scenario_runs;
    DELETE FROM goals;
    DELETE FROM idea_edges;
    DELETE FROM idea_revisions;
    DELETE FROM ideas_fts;
    DELETE FROM ideas;
    DELETE FROM sources;
    DELETE FROM pending_approvals;
    DELETE FROM operations;
    DELETE FROM idempotency_keys;
    DELETE FROM content_dedup;
    DELETE FROM client_connections;
    DELETE FROM market_items;
    DELETE FROM vitality_logs;
    DELETE FROM daily_choices;
    DELETE FROM life_quests;
    DELETE FROM learning_nodes;
    DELETE FROM habit_systems;
    DELETE FROM garden_wallet;
    DELETE FROM app_meta;
  `);
}
