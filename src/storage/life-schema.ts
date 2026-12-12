/** Activity logs, choices, personal goals, learning evidence and routine history. */
export const LIFE_SCHEMA_SQL = `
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
