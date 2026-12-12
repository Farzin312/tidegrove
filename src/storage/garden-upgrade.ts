import type { DatabaseSync } from "node:sqlite";
import { LOCAL_OWNER_USER_ID, SQLITE_SCHEMA_SQL } from "./schema";

// These four primary keys became composite keys. Only rebuild the exact tables
// shipped by the single-player application. Preserve any unfamiliar file for
// manual inspection instead of assuming what its extra columns contain.
const legacyKeys = {
  app_meta: "key,value",
  idempotency_keys: "scope_key,payload_hash,response_json,created_at",
  content_dedup: "dedup_key,idea_id,created_at",
  daily_choices: "date_key,prompt_id,option_id,custom_note,chosen_at",
};

function singlePlayer(db: DatabaseSync): boolean {
  const columns = db.prepare("PRAGMA table_info(ideas)").all();
  return columns.length > 0 && !columns.some(row => row.name === "user_id");
}

function checkLayout(db: DatabaseSync) {
  const fields = db.prepare("SELECT name FROM pragma_table_xinfo(?) ORDER BY cid");
  for (const [table, signature] of Object.entries(legacyKeys)) {
    if (fields.all(table).map(row => row.name).join(",") !== signature) throw new Error("Unknown key columns");
  }
  const fts = db.prepare("SELECT sql FROM sqlite_schema WHERE name = 'ideas_fts'").get();
  if (!fts || !/CREATE VIRTUAL TABLE .* USING fts5/i.test(String(fts.sql))) throw new Error("Unknown search index");
  const unexpected = db.prepare(`SELECT 1 FROM sqlite_schema WHERE name IN ('users', 'user_sessions')
    OR (type IN ('index', 'trigger') AND sql IS NOT NULL
      AND tbl_name IN ('app_meta', 'idempotency_keys', 'content_dedup', 'daily_choices'))`).get();
  const dependent = db.prepare(`SELECT 1 FROM sqlite_schema AS parent, pragma_foreign_key_list(parent.name) AS fk
    WHERE parent.type = 'table' AND fk."table" IN ('app_meta', 'idempotency_keys', 'content_dedup', 'daily_choices')`).get();
  if (unexpected || dependent) throw new Error("Mixed or customized schema");
  const extra = db.prepare(`SELECT 1 FROM garden_wallet WHERE id IS NOT 'default'
    UNION ALL SELECT 1 FROM review_preferences WHERE id IS NOT 'default'`).get();
  if (extra) throw new Error("Ambiguous garden owner");
}

/** Upgrade the original local garden in one write transaction, including the search index. */
export function upgradeLocalGarden(db: DatabaseSync) {
  if (!singlePlayer(db)) return;
  db.exec("BEGIN IMMEDIATE");
  try {
    // A second process may already have upgraded the file while we waited.
    if (singlePlayer(db)) {
      checkLayout(db);
      db.exec(addOwner);
      db.exec(SQLITE_SCHEMA_SQL);
      db.exec(restoreKeys);
      // Opening a real garden must never trigger the first-visit demo seeder.
      db.prepare(`INSERT INTO app_meta (user_id, key, value) VALUES (?, 'fixture_preset', 'restored')
        ON CONFLICT (user_id, key) DO NOTHING`).run(LOCAL_OWNER_USER_ID);
      if (db.prepare("PRAGMA foreign_key_check").get()) throw new Error("Unresolved garden links");
    }
    db.exec("COMMIT");
  } catch (cause) {
    db.exec("ROLLBACK");
    throw new Error("Could not upgrade this older garden. Its records were left in place. Check the database format on a copy.", { cause });
  }
}

// Ordinary rows keep their IDs and references. Only the default preferences
// and wallet used the old owner's identity as their primary key.
const addOwner = `
  ALTER TABLE sources ADD COLUMN user_id TEXT NOT NULL DEFAULT 'usr_local_owner';
  ALTER TABLE ideas ADD COLUMN user_id TEXT NOT NULL DEFAULT 'usr_local_owner';
  ALTER TABLE idea_revisions ADD COLUMN user_id TEXT NOT NULL DEFAULT 'usr_local_owner';
  ALTER TABLE idea_edges ADD COLUMN user_id TEXT NOT NULL DEFAULT 'usr_local_owner';
  ALTER TABLE goals ADD COLUMN user_id TEXT NOT NULL DEFAULT 'usr_local_owner';
  ALTER TABLE scenario_runs ADD COLUMN user_id TEXT NOT NULL DEFAULT 'usr_local_owner';
  ALTER TABLE reviews ADD COLUMN user_id TEXT NOT NULL DEFAULT 'usr_local_owner';
  ALTER TABLE drafts ADD COLUMN user_id TEXT NOT NULL DEFAULT 'usr_local_owner';
  ALTER TABLE draft_revisions ADD COLUMN user_id TEXT NOT NULL DEFAULT 'usr_local_owner';
  ALTER TABLE client_connections ADD COLUMN user_id TEXT NOT NULL DEFAULT 'usr_local_owner';
  ALTER TABLE pending_approvals ADD COLUMN user_id TEXT NOT NULL DEFAULT 'usr_local_owner';
  ALTER TABLE operations ADD COLUMN user_id TEXT NOT NULL DEFAULT 'usr_local_owner';
  ALTER TABLE market_items ADD COLUMN user_id TEXT NOT NULL DEFAULT 'usr_local_owner';
  ALTER TABLE vitality_logs ADD COLUMN user_id TEXT NOT NULL DEFAULT 'usr_local_owner';
  ALTER TABLE life_quests ADD COLUMN user_id TEXT NOT NULL DEFAULT 'usr_local_owner';
  ALTER TABLE learning_nodes ADD COLUMN user_id TEXT NOT NULL DEFAULT 'usr_local_owner';
  ALTER TABLE learning_nodes ADD COLUMN source_realm TEXT NOT NULL DEFAULT 'sanctuary';
  ALTER TABLE learning_nodes ADD COLUMN external_node_id TEXT;
  ALTER TABLE habit_systems ADD COLUMN user_id TEXT NOT NULL DEFAULT 'usr_local_owner';
  ALTER TABLE habit_systems ADD COLUMN replacement_habit TEXT NOT NULL DEFAULT '';
  ALTER TABLE habit_systems ADD COLUMN client_readable INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE habit_systems ADD COLUMN noticed_count INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE garden_wallet RENAME COLUMN id TO user_id;
  ALTER TABLE review_preferences RENAME COLUMN id TO user_id;
  UPDATE garden_wallet SET user_id = 'usr_local_owner' WHERE user_id = 'default';
  UPDATE review_preferences SET user_id = 'usr_local_owner' WHERE user_id = 'default';
  ALTER TABLE app_meta RENAME TO single_player_meta;
  ALTER TABLE idempotency_keys RENAME TO single_player_keys;
  ALTER TABLE content_dedup RENAME TO single_player_dedup;
  ALTER TABLE daily_choices RENAME TO single_player_choices;
  DROP TABLE ideas_fts;
`;

const restoreKeys = `
  INSERT INTO app_meta (user_id, key, value)
    SELECT 'usr_local_owner', key, value FROM single_player_meta;
  INSERT INTO idempotency_keys (user_id, scope_key, payload_hash, response_json, created_at)
    SELECT 'usr_local_owner', scope_key, payload_hash, response_json, created_at FROM single_player_keys;
  INSERT INTO content_dedup (user_id, dedup_key, idea_id, created_at)
    SELECT 'usr_local_owner', dedup_key, idea_id, created_at FROM single_player_dedup;
  INSERT INTO daily_choices (user_id, date_key, prompt_id, option_id, custom_note, chosen_at)
    SELECT 'usr_local_owner', date_key, prompt_id, option_id, custom_note, chosen_at FROM single_player_choices;
  INSERT INTO ideas_fts (idea_id, user_id, title, verbatim_text, assistant_summary, tags_text)
    SELECT id, user_id, title, verbatim_text, coalesce(assistant_summary, ''), tags_json
    FROM ideas WHERE embeddable = 1;
  DROP TABLE single_player_meta;
  DROP TABLE single_player_keys;
  DROP TABLE single_player_dedup;
  DROP TABLE single_player_choices;
`;
