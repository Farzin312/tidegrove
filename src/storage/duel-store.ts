/**
 * Knowledge Duel persistence. Every state transition is a single conditional statement
 * (`UPDATE … WHERE <expected state>` / `INSERT … ON CONFLICT DO NOTHING`) whose affected-row
 * count tells the caller whether it won the race. No multi-statement transactions are needed,
 * which keeps behaviour identical on the shared single-connection SQLite client and on pooled
 * Postgres (READ COMMITTED re-evaluates the WHERE clause against the latest row version).
 */
import type {
  DuelBand,
  DuelDecidedBy,
  DuelOutcomeSide,
  DuelRecord,
  DuelRole,
  DuelRoundRecord,
  DuelSeatAnswer,
  DuelStatus,
} from "@/contracts/duel";
import type { DbClient } from "./db";


/** Whitelisted per-seat column names (never interpolate caller strings). */
const SEAT_COLS = {
  host: { user: "host_user_id", choice: "host_choice", ms: "host_elapsed_ms", correct: "host_correct" },
  guest: { user: "guest_user_id", choice: "guest_choice", ms: "guest_elapsed_ms", correct: "guest_correct" },
} as const satisfies Record<DuelRole, Record<string, string>>;

export async function allowJoinAttempt(db: DbClient, userId: string, now: string, cutoff: string, limit: number) {
  const result = await db.execute(
    `INSERT INTO duel_join_limits (user_id, window_start, attempts) VALUES (?, ?, 1)
     ON CONFLICT(user_id) DO UPDATE SET
       attempts = CASE WHEN duel_join_limits.window_start <= ? THEN 1 ELSE duel_join_limits.attempts + 1 END,
       window_start = CASE WHEN duel_join_limits.window_start <= ? THEN excluded.window_start ELSE duel_join_limits.window_start END
     WHERE duel_join_limits.window_start <= ? OR duel_join_limits.attempts < ?`,
    [userId, now, cutoff, cutoff, cutoff, limit],
  );
  return result.changes === 1;
}

type Row = Record<string, unknown>;

function str(v: unknown): string {
  return String(v);
}
function strOrNull(v: unknown): string | null {
  return v === null || v === undefined ? null : String(v);
}
function num(v: unknown): number {
  return Number(v ?? 0);
}
function numOrNull(v: unknown): number | null {
  return v === null || v === undefined ? null : Number(v);
}

function rowToDuel(row: Row): DuelRecord {
  return {
    id: str(row.id),
    status: str(row.status) as DuelStatus,
    hostUserId: str(row.host_user_id),
    guestUserId: strOrNull(row.guest_user_id),
    hostName: str(row.host_name),
    guestName: strOrNull(row.guest_name),
    inviteCode: strOrNull(row.invite_code),
    inviteExpiresAt: str(row.invite_expires_at),
    expiresAt: str(row.expires_at),
    roundCount: num(row.round_count),
    roundMs: num(row.round_ms),
    band: str(row.band) as DuelBand,
    currentRound: num(row.current_round),
    outcome: strOrNull(row.outcome) as DuelOutcomeSide | null,
    decidedBy: strOrNull(row.decided_by) as DuelDecidedBy | null,
    abandonedBy: strOrNull(row.abandoned_by) as DuelRole | null,
    hostCorrect: num(row.host_correct),
    guestCorrect: num(row.guest_correct),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
    startedAt: strOrNull(row.started_at),
    finishedAt: strOrNull(row.finished_at),
  };
}

function seat(row: Row, role: DuelRole): DuelSeatAnswer {
  const c = SEAT_COLS[role];
  const correct = row[c.correct];
  return {
    choice: numOrNull(row[c.choice]),
    elapsedMs: numOrNull(row[c.ms]),
    correct: correct === null || correct === undefined ? null : Number(correct) === 1,
  };
}

function parseChoices(raw: unknown): string[] {
  try {
    const parsed = JSON.parse(String(raw)) as unknown;
    return Array.isArray(parsed) ? parsed.map((c) => String(c)) : [];
  } catch {
    return [];
  }
}

function rowToRound(row: Row): DuelRoundRecord {
  return {
    duelId: str(row.duel_id),
    index: num(row.round_index),
    tier: num(row.tier),
    prompt: str(row.prompt),
    choices: parseChoices(row.choices_json),
    answer: str(row.answer),
    explanation: str(row.explanation ?? ""),
    opensAt: str(row.opens_at),
    closesAt: str(row.closes_at),
    resolvedAt: strOrNull(row.resolved_at),
    host: seat(row, "host"),
    guest: seat(row, "guest"),
  };
}

const DUEL_COLS = `id, status, host_user_id, guest_user_id, host_name, guest_name, invite_code, invite_expires_at,
  expires_at, round_count, round_ms, band, current_round, outcome, decided_by, abandoned_by, host_correct,
  guest_correct, created_at, updated_at, started_at, finished_at`;

/** Seed is intentionally excluded: it never leaves the database. */
const ROUND_COLS = `duel_id, round_index, tier, prompt, choices_json, answer, explanation, opens_at, closes_at,
  resolved_at, host_choice, host_elapsed_ms, host_correct, guest_choice, guest_elapsed_ms, guest_correct`;

/* ── Reads ─────────────────────────────────────────────────────────────── */

export async function getDuel(db: DbClient, duelId: string): Promise<DuelRecord | null> {
  const row = await db.queryOne<Row>(`SELECT ${DUEL_COLS} FROM duels WHERE id = ?`, [duelId]);
  return row ? rowToDuel(row) : null;
}

export async function findOpenDuelByCode(db: DbClient, code: string): Promise<DuelRecord | null> {
  const row = await db.queryOne<Row>(`SELECT ${DUEL_COLS} FROM duels WHERE invite_code = ? AND status = 'open'`, [code]);
  return row ? rowToDuel(row) : null;
}

export async function listLiveDuelsForUser(db: DbClient, userId: string): Promise<DuelRecord[]> {
  const rows = await db.query<Row>(
    `SELECT ${DUEL_COLS} FROM duels
     WHERE (host_user_id = ? OR guest_user_id = ?) AND status IN ('open', 'active')
     ORDER BY created_at DESC`,
    [userId, userId],
  );
  return rows.map(rowToDuel);
}

export async function listRecentDuelsForUser(db: DbClient, userId: string, limit = 6): Promise<DuelRecord[]> {
  const rows = await db.query<Row>(
    `SELECT ${DUEL_COLS} FROM duels
     WHERE (host_user_id = ? OR guest_user_id = ?) AND status IN ('finished', 'abandoned', 'expired', 'cancelled')
     ORDER BY updated_at DESC
     LIMIT ?`,
    [userId, userId, Math.max(1, Math.min(20, limit))],
  );
  return rows.map(rowToDuel);
}

export async function listRounds(db: DbClient, duelId: string): Promise<DuelRoundRecord[]> {
  const rows = await db.query<Row>(`SELECT ${ROUND_COLS} FROM duel_rounds WHERE duel_id = ? ORDER BY round_index ASC`, [duelId]);
  return rows.map(rowToRound);
}

export async function getRound(db: DbClient, duelId: string, index: number): Promise<DuelRoundRecord | null> {
  const row = await db.queryOne<Row>(`SELECT ${ROUND_COLS} FROM duel_rounds WHERE duel_id = ? AND round_index = ?`, [duelId, index]);
  return row ? rowToRound(row) : null;
}

export async function getSeatDuelId(db: DbClient, userId: string): Promise<string | null> {
  const row = await db.queryOne<{ duel_id: string }>("SELECT duel_id FROM duel_seats WHERE user_id = ?", [userId]);
  return row ? String(row.duel_id) : null;
}

/* ── Creation & seats ──────────────────────────────────────────────────── */

export interface NewDuelRow {
  id: string;
  hostUserId: string;
  hostName: string;
  inviteCode: string;
  inviteExpiresAt: string;
  expiresAt: string;
  roundCount: number;
  roundMs: number;
  band: DuelBand;
  now: string;
}

/** Returns false on any uniqueness conflict (id or invite code) so the caller can retry. */
export async function insertDuel(db: DbClient, d: NewDuelRow): Promise<boolean> {
  const res = await db.execute(
    `INSERT INTO duels (id, status, host_user_id, guest_user_id, host_name, guest_name, invite_code, invite_expires_at,
       expires_at, round_count, round_ms, band, current_round, host_correct, guest_correct, created_at, updated_at)
     VALUES (?, 'open', ?, NULL, ?, NULL, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?)
     ON CONFLICT DO NOTHING`,
    [d.id, d.hostUserId, d.hostName, d.inviteCode, d.inviteExpiresAt, d.expiresAt, d.roundCount, d.roundMs, d.band, d.now, d.now],
  );
  return res.changes === 1;
}

/** Removes a never-joined open duel (used when the host's seat claim lost a race). */
export async function deleteUnjoinedDuel(db: DbClient, duelId: string, hostUserId: string): Promise<void> {
  await db.execute(
    "DELETE FROM duels WHERE id = ? AND host_user_id = ? AND status = 'open' AND guest_user_id IS NULL",
    [duelId, hostUserId],
  );
}

/**
 * Atomically claims the caller's single live-duel seat. Stale seats (pointing at sealed duels)
 * are cleared first. Returns true when the seat now belongs to `duelId`.
 */
export async function claimSeat(db: DbClient, userId: string, duelId: string, now: string): Promise<boolean> {
  await db.execute(
    `DELETE FROM duel_seats
     WHERE user_id = ?
       AND NOT EXISTS (SELECT 1 FROM duels d WHERE d.id = duel_seats.duel_id AND d.status IN ('open', 'active'))`,
    [userId],
  );
  const res = await db.execute(
    "INSERT INTO duel_seats (user_id, duel_id, claimed_at) VALUES (?, ?, ?) ON CONFLICT (user_id) DO NOTHING",
    [userId, duelId, now],
  );
  if (res.changes === 1) return true;
  return (await getSeatDuelId(db, userId)) === duelId;
}

export async function releaseSeat(db: DbClient, userId: string, duelId: string): Promise<void> {
  await db.execute("DELETE FROM duel_seats WHERE user_id = ? AND duel_id = ?", [userId, duelId]);
}

export async function releaseDuelSeats(db: DbClient, duelId: string): Promise<void> {
  await db.execute("DELETE FROM duel_seats WHERE duel_id = ?", [duelId]);
}

/** The single winning join flips open → active and burns the invite code. */
export async function activateDuel(
  db: DbClient,
  p: { duelId: string; guestUserId: string; guestName: string; now: string },
): Promise<boolean> {
  const res = await db.execute(
    `UPDATE duels
     SET status = 'active', guest_user_id = ?, guest_name = ?, invite_code = NULL, current_round = 0,
         started_at = ?, updated_at = ?
     WHERE id = ? AND status = 'open' AND guest_user_id IS NULL AND host_user_id <> ? AND invite_expires_at > ?`,
    [p.guestUserId, p.guestName, p.now, p.now, p.duelId, p.guestUserId, p.now],
  );
  return res.changes === 1;
}

/* ── Rounds ────────────────────────────────────────────────────────────── */

export interface NewRoundRow {
  duelId: string;
  index: number;
  tier: number;
  seed: number;
  prompt: string;
  choices: string[];
  answer: string;
  explanation: string;
  opensAt: string;
  closesAt: string;
}

/** First writer wins; concurrent openers of the same verse are no-ops. */
export async function insertRound(db: DbClient, r: NewRoundRow): Promise<boolean> {
  const res = await db.execute(
    `INSERT INTO duel_rounds (duel_id, round_index, tier, seed, prompt, choices_json, answer, explanation, opens_at, closes_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (duel_id, round_index) DO NOTHING`,
    [r.duelId, r.index, r.tier, r.seed, r.prompt, JSON.stringify(r.choices), r.answer, r.explanation, r.opensAt, r.closesAt],
  );
  return res.changes === 1;
}

/**
 * Seals one participant's answer exactly once, only inside the server-timed window of the duel's
 * current verse and only for the seat the caller actually occupies.
 */
export async function recordAnswer(
  db: DbClient,
  p: { duelId: string; index: number; role: DuelRole; userId: string; choice: number; elapsedMs: number; correct: boolean; now: string },
): Promise<boolean> {
  const res = await db.execute(
    p.role === "host" ? `UPDATE duel_rounds
     SET host_choice = ?, host_elapsed_ms = ?, host_correct = ?
     WHERE duel_id = ? AND round_index = ?
       AND host_choice IS NULL AND resolved_at IS NULL
       AND opens_at <= ? AND closes_at > ?
       AND EXISTS (
         SELECT 1 FROM duels d
         WHERE d.id = duel_rounds.duel_id AND d.status = 'active'
           AND d.current_round = duel_rounds.round_index AND d.host_user_id = ?
       )` :
    `UPDATE duel_rounds
     SET guest_choice = ?, guest_elapsed_ms = ?, guest_correct = ?
     WHERE duel_id = ? AND round_index = ?
       AND guest_choice IS NULL AND resolved_at IS NULL
       AND opens_at <= ? AND closes_at > ?
       AND EXISTS (
         SELECT 1 FROM duels d
         WHERE d.id = duel_rounds.duel_id AND d.status = 'active'
           AND d.current_round = duel_rounds.round_index AND d.guest_user_id = ?
       )`,
    [p.choice, p.elapsedMs, p.correct ? 1 : 0, p.duelId, p.index, p.now, p.now, p.userId],
  );
  return res.changes === 1;
}

/** Seals a verse once its window closed or both wayfarers answered. */
export async function resolveRound(db: DbClient, duelId: string, index: number, now: string): Promise<boolean> {
  const res = await db.execute(
    `UPDATE duel_rounds SET resolved_at = ?
     WHERE duel_id = ? AND round_index = ? AND resolved_at IS NULL
       AND (closes_at <= ? OR (host_choice IS NOT NULL AND guest_choice IS NOT NULL))`,
    [now, duelId, index, now],
  );
  return res.changes === 1;
}

export async function advanceCurrentRound(db: DbClient, duelId: string, fromIndex: number, now: string): Promise<boolean> {
  const res = await db.execute(
    `UPDATE duels SET current_round = ?, updated_at = ?
     WHERE id = ? AND status = 'active' AND current_round = ? AND round_count > ?
       AND EXISTS (SELECT 1 FROM duel_rounds r WHERE r.duel_id = duels.id AND r.round_index = ? AND r.resolved_at IS NOT NULL)
       AND EXISTS (SELECT 1 FROM duel_rounds r WHERE r.duel_id = duels.id AND r.round_index = ?)`,
    [fromIndex + 1, now, duelId, fromIndex, fromIndex + 1, fromIndex, fromIndex + 1],
  );
  return res.changes === 1;
}

/* ── Terminal transitions ─────────────────────────────────────────────── */

export async function finishDuel(
  db: DbClient,
  p: { duelId: string; lastIndex: number; outcome: DuelOutcomeSide; decidedBy: DuelDecidedBy; hostCorrect: number; guestCorrect: number; now: string },
): Promise<boolean> {
  const res = await db.execute(
    `UPDATE duels
     SET status = 'finished', outcome = ?, decided_by = ?, host_correct = ?, guest_correct = ?, finished_at = ?, updated_at = ?
     WHERE id = ? AND status = 'active' AND current_round = ?
       AND NOT EXISTS (SELECT 1 FROM duel_rounds r WHERE r.duel_id = duels.id AND r.resolved_at IS NULL)`,
    [p.outcome, p.decidedBy, p.hostCorrect, p.guestCorrect, p.now, p.now, p.duelId, p.lastIndex],
  );
  return res.changes === 1;
}

export async function expireDuel(
  db: DbClient,
  p: { duelId: string; from: "open" | "active"; now: string; hostCorrect?: number; guestCorrect?: number },
): Promise<boolean> {
  const res = await db.execute(
    `UPDATE duels
     SET status = 'expired', invite_code = NULL, host_correct = ?, guest_correct = ?, finished_at = ?, updated_at = ?
     WHERE id = ? AND status = ?`,
    [p.hostCorrect ?? 0, p.guestCorrect ?? 0, p.now, p.now, p.duelId, p.from],
  );
  return res.changes === 1;
}

export async function cancelOpenDuel(db: DbClient, p: { duelId: string; hostUserId: string; now: string }): Promise<boolean> {
  const res = await db.execute(
    `UPDATE duels SET status = 'cancelled', invite_code = NULL, finished_at = ?, updated_at = ?
     WHERE id = ? AND status = 'open' AND host_user_id = ?`,
    [p.now, p.now, p.duelId, p.hostUserId],
  );
  return res.changes === 1;
}

export async function abandonActiveDuel(
  db: DbClient,
  p: { duelId: string; role: DuelRole; userId: string; hostCorrect: number; guestCorrect: number; now: string },
): Promise<boolean> {
  const winner: DuelOutcomeSide = p.role === "host" ? "guest" : "host";
  const res = await db.execute(
    `UPDATE duels
     SET status = 'abandoned', outcome = ?, decided_by = 'forfeit', abandoned_by = ?,
         host_correct = ?, guest_correct = ?, finished_at = ?, updated_at = ?
     WHERE id = ? AND status = 'active' AND CASE WHEN ? = 'host' THEN host_user_id ELSE guest_user_id END = ?`,
    [winner, p.role, p.hostCorrect, p.guestCorrect, p.now, p.now, p.duelId, p.role, p.userId],
  );
  return res.changes === 1;
}

/* ── Cleanup ───────────────────────────────────────────────────────────── */

/**
 * Lapses overdue invites and duels past their hard cap, releases seats of sealed duels,
 * and deletes sealed duels (with their verses) older than the retention window.
 */
export async function purgeDuels(
  db: DbClient,
  p: { now: string; purgeBefore: string },
): Promise<{ expired: number; deleted: number }> {
  let expired = 0;
  expired += (
    await db.execute(
      `UPDATE duels SET status = 'expired', invite_code = NULL, finished_at = ?, updated_at = ?
       WHERE status = 'open' AND invite_expires_at <= ?`,
      [p.now, p.now, p.now],
    )
  ).changes;
  expired += (
    await db.execute(
      `UPDATE duels SET status = 'expired', invite_code = NULL, finished_at = ?, updated_at = ?
       WHERE status = 'active' AND expires_at <= ?`,
      [p.now, p.now, p.now],
    )
  ).changes;
  await db.execute(
    `DELETE FROM duel_seats
     WHERE NOT EXISTS (SELECT 1 FROM duels d WHERE d.id = duel_seats.duel_id AND d.status IN ('open', 'active'))`,
  );
  await db.execute(
    `DELETE FROM duel_rounds
     WHERE duel_id IN (SELECT id FROM duels WHERE status IN ('finished', 'abandoned', 'expired', 'cancelled') AND updated_at < ?)`,
    [p.purgeBefore],
  );
  const deleted = (
    await db.execute(`DELETE FROM duels WHERE status IN ('finished', 'abandoned', 'expired', 'cancelled') AND updated_at < ?`, [p.purgeBefore])
  ).changes;
  return { expired, deleted };
}
