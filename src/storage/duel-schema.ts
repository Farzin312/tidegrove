/**
 * Knowledge Duel tables. Dialect-neutral DDL (TEXT / INTEGER, ISO-8601 UTC timestamps compared
 * lexicographically, partial-free indexes) so the same text runs on local SQLite and on the
 * Supabase Postgres `tidegrove` schema when concatenated into the shared schema.
 *
 * Duels are shared between two accounts, so they are intentionally NOT part of USER_DATA_TABLES
 * (a single user's reset must not delete the rival's history); account deletion cascades instead.
 */
export const DUEL_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS duel_join_limits (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  window_start TEXT NOT NULL,
  attempts INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS duels (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  host_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  guest_user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  host_name TEXT NOT NULL,
  guest_name TEXT,
  invite_code TEXT UNIQUE,
  invite_expires_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  round_count INTEGER NOT NULL,
  round_ms INTEGER NOT NULL,
  band TEXT NOT NULL,
  current_round INTEGER NOT NULL DEFAULT 0,
  outcome TEXT,
  decided_by TEXT,
  abandoned_by TEXT,
  host_correct INTEGER NOT NULL DEFAULT 0,
  guest_correct INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  started_at TEXT,
  finished_at TEXT,
  CHECK (status IN ('open', 'active', 'finished', 'abandoned', 'expired', 'cancelled')),
  CHECK (guest_user_id IS NULL OR guest_user_id <> host_user_id)
);
CREATE INDEX IF NOT EXISTS idx_duels_host ON duels(host_user_id, status);
CREATE INDEX IF NOT EXISTS idx_duels_guest ON duels(guest_user_id, status);
CREATE INDEX IF NOT EXISTS idx_duels_status_expiry ON duels(status, expires_at);

CREATE TABLE IF NOT EXISTS duel_rounds (
  duel_id TEXT NOT NULL REFERENCES duels(id) ON DELETE CASCADE,
  round_index INTEGER NOT NULL,
  tier INTEGER NOT NULL,
  seed INTEGER NOT NULL,
  prompt TEXT NOT NULL,
  choices_json TEXT NOT NULL,
  answer TEXT NOT NULL,
  explanation TEXT NOT NULL DEFAULT '',
  opens_at TEXT NOT NULL,
  closes_at TEXT NOT NULL,
  resolved_at TEXT,
  host_choice INTEGER,
  host_elapsed_ms INTEGER,
  host_correct INTEGER,
  guest_choice INTEGER,
  guest_elapsed_ms INTEGER,
  guest_correct INTEGER,
  PRIMARY KEY (duel_id, round_index)
);

CREATE TABLE IF NOT EXISTS duel_seats (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  duel_id TEXT NOT NULL REFERENCES duels(id) ON DELETE CASCADE,
  claimed_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_duel_seats_duel ON duel_seats(duel_id);
`;
