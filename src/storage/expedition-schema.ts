/**
 * The profile is also the reset boundary. Clearing either profile removes the
 * shared scratch work and both players' request receipts. Earned progress has
 * only one owner and survives removal of the other account or room.
 */
export const EXPEDITION_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS expedition_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  window_start TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  move_start TEXT NOT NULL,
  moves INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS expeditions (
  id TEXT PRIMARY KEY,
  host_id TEXT NOT NULL REFERENCES expedition_profiles(user_id) ON DELETE CASCADE,
  guest_id TEXT REFERENCES expedition_profiles(user_id) ON DELETE CASCADE,
  code TEXT UNIQUE,
  status TEXT NOT NULL CHECK(status IN ('open','active','finished','cancelled','left','expired')),
  expires_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  revision INTEGER NOT NULL,
  config_json TEXT NOT NULL,
  state_json TEXT NOT NULL,
  CHECK (guest_id IS NULL OR host_id <> guest_id),
  CHECK ((status = 'open') = (code IS NOT NULL)),
  CHECK (status <> 'active' OR guest_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_expeditions_host ON expeditions(host_id, status, expires_at);
CREATE INDEX IF NOT EXISTS idx_expeditions_guest ON expeditions(guest_id, status, expires_at);
CREATE INDEX IF NOT EXISTS idx_expeditions_expiry ON expeditions(status, expires_at);

CREATE TABLE IF NOT EXISTS expedition_receipts (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  request_id TEXT NOT NULL,
  expedition_id TEXT NOT NULL REFERENCES expeditions(id) ON DELETE CASCADE,
  digest TEXT NOT NULL,
  PRIMARY KEY(user_id, request_id)
);
CREATE INDEX IF NOT EXISTS idx_expedition_receipts_room ON expedition_receipts(expedition_id);

CREATE TABLE IF NOT EXISTS expedition_rewards (
  user_id TEXT NOT NULL REFERENCES expedition_profiles(user_id) ON DELETE CASCADE,
  mission TEXT NOT NULL,
  clears INTEGER NOT NULL,
  peaceful_clears INTEGER NOT NULL,
  best_turns INTEGER NOT NULL,
  PRIMARY KEY(user_id, mission)
);
`;
