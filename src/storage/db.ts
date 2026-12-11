import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Pool, type PoolClient } from "pg";
import { LOCAL_OWNER_USER_ID, POSTGRES_SCHEMA_SQL, SQLITE_SCHEMA_SQL, USER_DATA_TABLES } from "./schema";

export type SqlParam = string | number | null | boolean;

export interface DbClient {
  readonly dialect: "sqlite" | "postgres";
  query<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T[]>;
  queryOne<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T | null>;
  execute(sql: string, params?: SqlParam[]): Promise<{ changes: number }>;
  execBatch(sql: string): Promise<void>;
  transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T>;
  searchIdeasFts(userId: string, rawQuery: string, limit?: number): Promise<Array<{ idea_id: string; rank: number }>>;
  syncIdeaFts(
    userId: string,
    idea: {
      id: string;
      title: string;
      verbatimText: string;
      assistantSummary: string | null;
      tags: string[];
      embeddable: boolean;
    },
  ): Promise<void>;
  clearUserData(userId: string): Promise<void>;
  close(): Promise<void>;
}

/**
 * Quote-aware SQL placeholder translator (`?` -> `$1, $2, ...`) for PostgreSQL.
 * Preserves `?` inside single-quoted string literals and `--` comments.
 */
export function convertPlaceholdersToPg(sql: string): string {
  let out = "";
  let idx = 0;
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (!inDouble && ch === "'") {
      out += ch;
      if (inSingle && next === "'") {
        out += next;
        i += 1;
      } else {
        inSingle = !inSingle;
      }
      continue;
    }
    if (!inSingle && ch === '"') {
      inDouble = !inDouble;
      out += ch;
      continue;
    }
    if (!inSingle && !inDouble && ch === "?") {
      idx += 1;
      out += `$${idx}`;
      continue;
    }
    out += ch;
  }
  return out;
}

function normalizeSqliteParams(params: SqlParam[]): Array<string | number | null> {
  return params.map((p) => (typeof p === "boolean" ? (p ? 1 : 0) : p));
}

function normalizePgParams(params: SqlParam[]): Array<string | number | null> {
  return params.map((p) => (typeof p === "boolean" ? (p ? 1 : 0) : p));
}

function buildSafeFtsMatch(rawQuery: string): string {
  const tokens = rawQuery
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/["'*^():-]/g, "").trim())
    .filter(Boolean);
  if (tokens.length === 0) return "";
  return tokens.map((t) => `"${t}"*`).join(" ");
}

class SqliteDbClient implements DbClient {
  readonly dialect = "sqlite" as const;

  constructor(public readonly sqlite: DatabaseSync) {}

  async query<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T[]> {
    const stmt = this.sqlite.prepare(sql);
    return stmt.all(...normalizeSqliteParams(params)) as T[];
  }

  async queryOne<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T | null> {
    const stmt = this.sqlite.prepare(sql);
    const row = stmt.get(...normalizeSqliteParams(params)) as T | undefined;
    return row ?? null;
  }

  async execute(sql: string, params: SqlParam[] = []): Promise<{ changes: number }> {
    const stmt = this.sqlite.prepare(sql);
    const info = stmt.run(...normalizeSqliteParams(params)) as { changes?: number | bigint };
    return { changes: Number(info.changes ?? 0) };
  }

  async execBatch(sql: string): Promise<void> {
    this.sqlite.exec(sql);
  }

  async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
    this.sqlite.exec("BEGIN IMMEDIATE");
    try {
      const result = await fn(this);
      this.sqlite.exec("COMMIT");
      return result;
    } catch (err) {
      try {
        this.sqlite.exec("ROLLBACK");
      } catch {
        // ignore rollback error
      }
      throw err;
    }
  }

  async searchIdeasFts(
    userId: string,
    rawQuery: string,
    limit = 60,
  ): Promise<Array<{ idea_id: string; rank: number }>> {
    const matchExpr = buildSafeFtsMatch(rawQuery);
    if (!matchExpr) return [];
    try {
      return await this.query<{ idea_id: string; rank: number }>(
        `SELECT idea_id, bm25(ideas_fts) AS rank
         FROM ideas_fts
         WHERE user_id = ? AND ideas_fts MATCH ?
         ORDER BY rank ASC
         LIMIT ?`,
        [userId, matchExpr, limit],
      );
    } catch {
      const like = `%${rawQuery.trim().toLowerCase()}%`;
      return await this.query<{ idea_id: string; rank: number }>(
        `SELECT id AS idea_id, 0 AS rank
         FROM ideas
         WHERE user_id = ? AND embeddable = 1
           AND (lower(title) LIKE ? OR lower(verbatim_text) LIKE ? OR lower(tags_json) LIKE ?)
         ORDER BY updated_at DESC
         LIMIT ?`,
        [userId, like, like, like, limit],
      );
    }
  }

  async syncIdeaFts(
    userId: string,
    idea: {
      id: string;
      title: string;
      verbatimText: string;
      assistantSummary: string | null;
      tags: string[];
      embeddable: boolean;
    },
  ): Promise<void> {
    await this.execute("DELETE FROM ideas_fts WHERE idea_id = ?", [idea.id]);
    if (!idea.embeddable) return;
    await this.execute(
      `INSERT INTO ideas_fts (idea_id, user_id, title, verbatim_text, assistant_summary, tags_text)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [idea.id, userId, idea.title, idea.verbatimText, idea.assistantSummary ?? "", idea.tags.join(" ")],
    );
  }

  async clearUserData(userId: string): Promise<void> {
    await this.execute("DELETE FROM ideas_fts WHERE user_id = ?", [userId]);
    for (const table of USER_DATA_TABLES) {
      await this.execute(`DELETE FROM ${table} WHERE user_id = ?`, [userId]);
    }
  }

  async close(): Promise<void> {
    try {
      this.sqlite.close();
    } catch {
      // ignore close errors
    }
  }
}

class PostgresQueryRunner implements DbClient {
  readonly dialect = "postgres" as const;

  constructor(
    private readonly runner: Pool | PoolClient,
    private readonly pool: Pool,
    private readonly inTx: boolean,
  ) {}

  async query<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T[]> {
    const pgSql = convertPlaceholdersToPg(sql);
    const res = await this.runner.query(pgSql, normalizePgParams(params));
    return res.rows as T[];
  }

  async queryOne<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows[0] ?? null;
  }

  async execute(sql: string, params: SqlParam[] = []): Promise<{ changes: number }> {
    const pgSql = convertPlaceholdersToPg(sql);
    const res = await this.runner.query(pgSql, normalizePgParams(params));
    return { changes: res.rowCount ?? 0 };
  }

  async execBatch(sql: string): Promise<void> {
    await this.runner.query(sql);
  }

  async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
    if (this.inTx) return fn(this);
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const txRunner = new PostgresQueryRunner(client, this.pool, true);
      const result = await fn(txRunner);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // ignore rollback error
      }
      throw err;
    } finally {
      client.release();
    }
  }

  async searchIdeasFts(
    userId: string,
    rawQuery: string,
    limit = 60,
  ): Promise<Array<{ idea_id: string; rank: number }>> {
    const trimmed = rawQuery.trim();
    if (!trimmed) return [];
    const like = `%${trimmed.toLowerCase()}%`;
    const rows = await this.query<{ idea_id: string; rank: number }>(
      `SELECT id AS idea_id,
              -ts_rank(
                to_tsvector('english', coalesce(title,'') || ' ' || coalesce(verbatim_text,'') || ' ' || coalesce(assistant_summary,'') || ' ' || coalesce(tags_json,'')),
                plainto_tsquery('english', ?)
              ) AS rank
       FROM ideas
       WHERE user_id = ?
         AND embeddable = 1
         AND (
           to_tsvector('english', coalesce(title,'') || ' ' || coalesce(verbatim_text,'') || ' ' || coalesce(assistant_summary,'') || ' ' || coalesce(tags_json,''))
             @@ plainto_tsquery('english', ?)
           OR lower(title) LIKE ?
           OR lower(verbatim_text) LIKE ?
           OR lower(tags_json) LIKE ?
         )
       ORDER BY rank ASC, updated_at DESC
       LIMIT ?`,
      [trimmed, userId, trimmed, like, like, like, limit],
    );
    return rows;
  }

  async syncIdeaFts(): Promise<void> {
    // PostgreSQL GIN index on tidegrove.ideas updates automatically on INSERT/UPDATE.
  }

  async clearUserData(userId: string): Promise<void> {
    for (const table of USER_DATA_TABLES) {
      await this.execute(`DELETE FROM ${table} WHERE user_id = ?`, [userId]);
    }
  }

  async close(): Promise<void> {
    if (!this.inTx) {
      await this.pool.end();
    }
  }
}

function migrateLegacySqliteIfNeeded(sqlite: DatabaseSync): void {
  // If an older pre-multi-tenant SQLite file exists without user_id, recreate cleanly.
  const tables = sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='ideas'")
    .all() as Array<{ name: string }>;
  if (tables.length === 0) return;
  const cols = sqlite.prepare("PRAGMA table_info(ideas)").all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === "user_id")) {
    sqlite.exec("PRAGMA foreign_keys = OFF;");
    const allTables = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
      .all() as Array<{ name: string }>;
    for (const t of allTables) {
      sqlite.exec(`DROP TABLE IF EXISTS "${t.name}"`);
    }
    sqlite.exec("PRAGMA foreign_keys = ON;");
  }
}

export function resolveSqlitePath(): string {
  if (process.env.IDEA_BRANCH_DB_PATH) return process.env.IDEA_BRANCH_DB_PATH;
  if (process.env.TIDEGROVE_DB_PATH) return process.env.TIDEGROVE_DB_PATH;
  if (process.env.VERCEL === "1") return "/tmp/tidegrove.db";
  return path.join(process.cwd(), "data", "tidegrove.db");
}

export function isPostgresConfigured(): boolean {
  if (process.env.TIDEGROVE_FORCE_SQLITE === "1") return false;
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && (url.startsWith("postgres://") || url.startsWith("postgresql://")));
}

export async function openSqliteDb(dbPath: string = resolveSqlitePath()): Promise<DbClient> {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec("PRAGMA foreign_keys = ON;");
  sqlite.exec("PRAGMA busy_timeout = 5000;");
  if (dbPath !== ":memory:") {
    sqlite.exec("PRAGMA journal_mode = WAL;");
  }
  migrateLegacySqliteIfNeeded(sqlite);
  sqlite.exec(SQLITE_SCHEMA_SQL);
  const client = new SqliteDbClient(sqlite);
  await ensureUserDefaults(client, LOCAL_OWNER_USER_ID);
  return client;
}

export async function openPostgresDb(connectionString: string): Promise<DbClient> {
  const sslEnabled = process.env.DATABASE_SSL !== "disable";
  const pool = new Pool({
    connectionString,
    max: 6,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
    ssl: sslEnabled ? { rejectUnauthorized: false } : undefined,
    options: "-c search_path=tidegrove,public",
  });
  const runner = new PostgresQueryRunner(pool, pool, false);
  await runner.execBatch(POSTGRES_SCHEMA_SQL);
  return runner;
}

export async function ensureUserDefaults(db: DbClient, userId: string): Promise<void> {
  await db.execute(
    `INSERT INTO review_preferences (user_id, daily_budget, quiet_hours_start, quiet_hours_end, timezone, include_provisional_ai)
     VALUES (?, 3, 22, 7, 'America/New_York', 0)
     ON CONFLICT (user_id) DO NOTHING`,
    [userId],
  );
  await db.execute(
    `INSERT INTO garden_wallet (user_id, sunbeams, dewdrops, watering_can_tier, unlocked_upgrades_json, total_waterings)
     VALUES (?, 85, 60, 'tin', '["firefly_chorus"]', 0)
     ON CONFLICT (user_id) DO NOTHING`,
    [userId],
  );
}

let cachedPromise: Promise<DbClient> | null = null;
let cachedKey: string | null = null;

export async function getDb(): Promise<DbClient> {
  const usePg = isPostgresConfigured();
  const key = usePg ? `pg:${process.env.DATABASE_URL}` : `sqlite:${resolveSqlitePath()}`;
  if (cachedPromise && cachedKey === key) {
    return cachedPromise;
  }
  cachedKey = key;
  cachedPromise = usePg
    ? openPostgresDb(process.env.DATABASE_URL!)
    : openSqliteDb(resolveSqlitePath());
  try {
    return await cachedPromise;
  } catch (err) {
    cachedPromise = null;
    cachedKey = null;
    throw err;
  }
}

export async function resetDbForTests(): Promise<void> {
  if (cachedPromise) {
    try {
      const db = await cachedPromise;
      await db.close();
    } catch {
      // ignore
    }
  }
  cachedPromise = null;
  cachedKey = null;
}
