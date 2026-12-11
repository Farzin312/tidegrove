/**
 * Canonical multi-tenant relational schema for Tidegrove (Home of Idea Branch).
 *
 * Identical table & column structure across:
 *   - Local SQLite (`node:sqlite`) for fast offline dev & Vitest
 *   - Production Supabase Postgres (`tidegrove` schema + Row Level Security)
 */

export const LOCAL_OWNER_USER_ID = "usr_local_owner";

export const SQLITE_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  island_name TEXT NOT NULL DEFAULT 'My Tidegrove',
  password_hash TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'America/New_York',
  role TEXT NOT NULL DEFAULT 'member',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  user_agent TEXT NOT NULL DEFAULT '',
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON user_sessions(user_id);

CREATE TABLE IF NOT EXISTS sources (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
  fidelity TEXT NOT NULL,
  raw_text TEXT NOT NULL,
  attested_connection_id TEXT,
  claimed_client_label TEXT NOT NULL,
  claimed_model_name TEXT,
  captured_at TEXT NOT NULL,
  batch_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_sources_user ON sources(user_id);

CREATE TABLE IF NOT EXISTS ideas (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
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
CREATE INDEX IF NOT EXISTS idx_ideas_user_updated ON ideas(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ideas_state ON ideas(user_id, state);
CREATE INDEX IF NOT EXISTS idx_ideas_authorship ON ideas(user_id, authorship);
CREATE INDEX IF NOT EXISTS idx_ideas_batch ON ideas(user_id, batch_id);

CREATE VIRTUAL TABLE IF NOT EXISTS ideas_fts USING fts5(
  idea_id UNINDEXED,
  user_id UNINDEXED,
  title,
  verbatim_text,
  assistant_summary,
  tags_text
);

CREATE TABLE IF NOT EXISTS idea_revisions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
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
CREATE INDEX IF NOT EXISTS idx_revisions_idea ON idea_revisions(user_id, idea_id, revision DESC);

CREATE TABLE IF NOT EXISTS idea_edges (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
  from_idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  to_idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  relation_type TEXT NOT NULL,
  rationale TEXT NOT NULL,
  status TEXT NOT NULL,
  origin TEXT NOT NULL,
  attested_connection_id TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, from_idea_id, to_idea_id, relation_type)
);
CREATE INDEX IF NOT EXISTS idx_edges_from ON idea_edges(user_id, from_idea_id);
CREATE INDEX IF NOT EXISTS idx_edges_to ON idea_edges(user_id, to_idea_id);

CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  priority TEXT NOT NULL,
  hard_constraint TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_goals_user ON goals(user_id);

CREATE TABLE IF NOT EXISTS scenario_runs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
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
CREATE INDEX IF NOT EXISTS idx_scenarios_idea ON scenario_runs(user_id, idea_id, created_at DESC);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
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
CREATE INDEX IF NOT EXISTS idx_reviews_idea ON reviews(user_id, idea_id);
CREATE INDEX IF NOT EXISTS idx_reviews_status_due ON reviews(user_id, status, due_at);

CREATE TABLE IF NOT EXISTS review_preferences (
  user_id TEXT PRIMARY KEY,
  daily_budget INTEGER NOT NULL DEFAULT 3,
  quiet_hours_start INTEGER NOT NULL DEFAULT 22,
  quiet_hours_end INTEGER NOT NULL DEFAULT 7,
  timezone TEXT NOT NULL DEFAULT 'America/New_York',
  include_provisional_ai INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS drafts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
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
CREATE INDEX IF NOT EXISTS idx_drafts_user ON drafts(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS draft_revisions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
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
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
  name TEXT NOT NULL,
  client_kind TEXT NOT NULL,
  scopes_json TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  token_preview TEXT NOT NULL,
  revoked_at TEXT,
  last_used_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_clients_user ON client_connections(user_id);

CREATE TABLE IF NOT EXISTS pending_approvals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
  action_type TEXT NOT NULL,
  status TEXT NOT NULL,
  requested_by_connection_id TEXT,
  requested_by_label TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  rationale TEXT NOT NULL,
  created_at TEXT NOT NULL,
  resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_approvals_user ON pending_approvals(user_id, status);

CREATE TABLE IF NOT EXISTS operations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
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
CREATE INDEX IF NOT EXISTS idx_operations_created ON operations(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
  scope_key TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  response_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, scope_key)
);

CREATE TABLE IF NOT EXISTS content_dedup (
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
  dedup_key TEXT NOT NULL,
  idea_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, dedup_key)
);

CREATE TABLE IF NOT EXISTS app_meta (
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  PRIMARY KEY (user_id, key)
);

CREATE TABLE IF NOT EXISTS garden_wallet (
  user_id TEXT PRIMARY KEY,
  sunbeams INTEGER NOT NULL DEFAULT 85,
  dewdrops INTEGER NOT NULL DEFAULT 60,
  watering_can_tier TEXT NOT NULL DEFAULT 'tin',
  unlocked_upgrades_json TEXT NOT NULL DEFAULT '["firefly_chorus"]',
  total_waterings INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS market_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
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
CREATE INDEX IF NOT EXISTS idx_market_user ON market_items(user_id);

CREATE TABLE IF NOT EXISTS vitality_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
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
CREATE INDEX IF NOT EXISTS idx_vitality_created ON vitality_logs(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS daily_choices (
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
  date_key TEXT NOT NULL,
  prompt_id TEXT NOT NULL,
  option_id TEXT NOT NULL,
  custom_note TEXT,
  chosen_at TEXT NOT NULL,
  PRIMARY KEY (user_id, date_key)
);

CREATE TABLE IF NOT EXISTS life_quests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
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
CREATE INDEX IF NOT EXISTS idx_quests_user ON life_quests(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS learning_nodes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
  domain TEXT NOT NULL,
  topic TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'explored',
  evidence_note TEXT NOT NULL DEFAULT '',
  atlas_url TEXT,
  source_realm TEXT NOT NULL DEFAULT 'sanctuary',
  external_node_id TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_learning_user ON learning_nodes(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS habit_systems (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
  title TEXT NOT NULL,
  polarity TEXT NOT NULL DEFAULT 'tend',
  pillar TEXT NOT NULL DEFAULT 'calm',
  replacement_habit TEXT NOT NULL DEFAULT '',
  client_readable INTEGER NOT NULL DEFAULT 1,
  tended_count INTEGER NOT NULL DEFAULT 0,
  noticed_count INTEGER NOT NULL DEFAULT 0,
  composted_count INTEGER NOT NULL DEFAULT 0,
  last_logged_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_habits_user ON habit_systems(user_id);

CREATE TABLE IF NOT EXISTS life_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'usr_local_owner',
  occurred_at TEXT NOT NULL,
  local_date TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'America/New_York',
  realm TEXT NOT NULL,
  event_type TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  metric_key TEXT,
  numeric_value REAL,
  unit TEXT,
  polarity TEXT NOT NULL DEFAULT 'neutral',
  source_realm TEXT NOT NULL DEFAULT 'sanctuary',
  external_event_id TEXT,
  idempotency_key TEXT,
  authority_rank INTEGER NOT NULL DEFAULT 50,
  actor_type TEXT NOT NULL DEFAULT 'human',
  attested_connection_id TEXT,
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_life_events_user_date ON life_events(user_id, local_date DESC, realm);
`;

export const POSTGRES_SCHEMA_SQL = `
CREATE SCHEMA IF NOT EXISTS tidegrove;
SET search_path TO tidegrove, public;

${SQLITE_SCHEMA_SQL.replace(/CREATE VIRTUAL TABLE IF NOT EXISTS ideas_fts[\s\S]*?\);/m, "")
  .replace(/\bREAL\b/g, "DOUBLE PRECISION")}

CREATE INDEX IF NOT EXISTS idx_ideas_fts_pg
  ON tidegrove.ideas
  USING GIN (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(verbatim_text, '') || ' ' || coalesce(assistant_summary, '') || ' ' || coalesce(tags_json, '')));
`;

/** Tables cleared when a single user resets or restores their personal Sanctuary. */
export const USER_DATA_TABLES = [
  "idea_revisions",
  "idea_edges",
  "scenario_runs",
  "reviews",
  "draft_revisions",
  "drafts",
  "ideas",
  "sources",
  "goals",
  "client_connections",
  "pending_approvals",
  "operations",
  "idempotency_keys",
  "content_dedup",
  "market_items",
  "vitality_logs",
  "daily_choices",
  "life_quests",
  "learning_nodes",
  "habit_systems",
  "life_events",
  "garden_wallet",
  "review_preferences",
  "app_meta",
] as const;
