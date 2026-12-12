export const STORYBOOK_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS storybook_books (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_json TEXT NOT NULL,
  step INTEGER NOT NULL DEFAULT 0 CHECK (step >= 0),
  finishes INTEGER NOT NULL DEFAULT 0 CHECK (finishes >= 0),
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  shelf_position BIGINT NOT NULL,
  source_id TEXT,
  invite_code TEXT UNIQUE,
  invite_expires_at TEXT,
  UNIQUE (user_id, shelf_position),
  UNIQUE (user_id, source_id),
  CHECK ((invite_code IS NULL) = (invite_expires_at IS NULL))
);
CREATE TABLE IF NOT EXISTS book_draft_credits (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  used INTEGER NOT NULL DEFAULT 0 CHECK (used >= 0),
  reservation_id TEXT,
  reservation_until TEXT
);
CREATE TABLE IF NOT EXISTS book_draft_attempts (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  request_id TEXT NOT NULL,
  PRIMARY KEY (user_id, request_id)
);
CREATE TABLE IF NOT EXISTS book_draft_recovery (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  request_id TEXT NOT NULL,
  book_json TEXT NOT NULL
);
`;
