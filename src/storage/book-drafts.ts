import type { DbClient } from "./db";

import type { Book } from "@/contracts/storybook";

export const attemptsPerCredit = 3;
const reservationMs = 60_000;

export async function availableDraftCredits(db: DbClient, userId: string, allowance: number): Promise<number> {
  const row = await db.transaction((tx) => tx.queryOne<{ used: number; pending: number }>(
    `SELECT used, CASE WHEN reservation_until > ? THEN 1 ELSE 0 END AS pending
     FROM book_draft_credits WHERE user_id = ?`,
    [new Date().toISOString(), userId],
  ), "read");
  return Math.max(0, allowance - (row?.used ?? 0) - (row?.pending ?? 0));
}

export async function reserveDraftCredit(db: DbClient, userId: string, allowance: number, id: string): Promise<boolean> {
  if (!Number.isInteger(allowance) || allowance <= 0) return false;
  // Keep SQLite statements inside its transaction queue. No transaction spans provider I/O.
  return db.transaction(async (tx) => {
    const now = Date.now();
    const row = await tx.queryOne<{ used: number }>(
      `INSERT INTO book_draft_credits (user_id, reservation_id, reservation_until)
       VALUES (?, ?, ?)
       ON CONFLICT (user_id) DO UPDATE
       SET reservation_id = excluded.reservation_id, reservation_until = excluded.reservation_until
       WHERE book_draft_credits.used < ?
         AND (book_draft_credits.reservation_id IS NULL OR book_draft_credits.reservation_until <= ?)
       RETURNING used`,
      [userId, id, new Date(now + reservationMs).toISOString(), allowance, new Date(now).toISOString()],
    );
    if (!row) return false;
    // A rejected output can still cost the operator money. Refund the credit, never the dispatch.
    const count = await tx.queryOne<{ total: number | string }>(
      "SELECT COUNT(*) AS total FROM book_draft_attempts WHERE user_id = ?", [userId],
    );
    const fresh = Number(count?.total ?? 0) < allowance * attemptsPerCredit && (await tx.execute(
      "INSERT INTO book_draft_attempts (user_id, request_id) VALUES (?, ?) ON CONFLICT DO NOTHING", [userId, id],
    )).changes === 1;
    if (!fresh) await releaseDraftCredit(tx, userId, id);
    return fresh;
  });
}

export async function commitDraftCredit(db: DbClient, userId: string, id: string, book: Book): Promise<number | null> {
  return db.transaction(async tx => {
    const row = await tx.queryOne<{ used: number }>(
      `UPDATE book_draft_credits
       SET used = used + 1, reservation_id = NULL, reservation_until = NULL
       WHERE user_id = ? AND reservation_id = ? AND reservation_until > ?
       RETURNING used`,
      [userId, id, new Date().toISOString()],
    );
    if (!row) return null;
    await tx.execute(
      `INSERT INTO book_draft_recovery (user_id, request_id, book_json) VALUES (?, ?, ?)
       ON CONFLICT (user_id) DO UPDATE SET request_id = excluded.request_id, book_json = excluded.book_json`,
      [userId, id, JSON.stringify(book)],
    );
    return row.used;
  });
}

export async function lastDraft(db: DbClient, userId: string) {
  const row = await db.transaction(tx => tx.queryOne<{ request_id: string; book_json: string }>(
    "SELECT request_id, book_json FROM book_draft_recovery WHERE user_id = ?", [userId],
  ), "read");
  return row ? { requestId: row.request_id, book: JSON.parse(row.book_json) as Book } : null;
}

export async function discardDraft(db: DbClient, userId: string, id: string) {
  return db.transaction(tx => tx.execute(
    "DELETE FROM book_draft_recovery WHERE user_id = ? AND request_id = ?", [userId, id],
  ));
}

export async function releaseDraftCredit(db: DbClient, userId: string, id: string): Promise<void> {
  await db.transaction((tx) => tx.execute(
    `UPDATE book_draft_credits SET reservation_id = NULL, reservation_until = NULL
     WHERE user_id = ? AND reservation_id = ?`,
    [userId, id],
  ));
}
