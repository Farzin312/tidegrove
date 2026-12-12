import type { Book, BookRecord, Shelf } from "@/contracts/storybook";
import type { DbClient } from "./db";

interface BookRow {
  id: string;
  book_json: string;
  step: number;
  finishes: number;
  revision: number;
  source_id: string | null;
  invite_code: string | null;
  invite_expires_at: string | null;
}


function present(row: BookRow, now: number): BookRecord {
  const expires = row.invite_expires_at === null ? 0 : Date.parse(row.invite_expires_at);
  return {
    id: row.id,
    book: JSON.parse(row.book_json) as Book,
    step: row.step,
    finishes: row.finishes,
    revision: row.revision,
    imported: row.source_id !== null,
    ...(row.invite_code && expires > now ? { code: row.invite_code, expires } : {}),
  };
}

export class StorybookStore {
  constructor(private readonly db: DbClient, private readonly owner: string) {}

  async lockShelf() {
    // SQLite write transactions already serialize writes. In PostgreSQL, also
    // serialize the count, ordering and mutations for this owner, including empty shelves.
    if (this.db.dialect === "postgres") {
      await this.db.queryOne("SELECT pg_advisory_xact_lock(hashtext('starfall-storybooks'), hashtext(?))", [this.owner]);
    }
  }

  async shelf(now: number): Promise<Shelf> {
    const rows = await this.db.query<BookRow>(
      `SELECT id, book_json, step, finishes, revision, source_id, invite_code, invite_expires_at FROM storybook_books WHERE user_id = ? ORDER BY shelf_position DESC`,
      [this.owner],
    );
    return { books: rows.map(row => present(row, now)) };
  }

  async count(): Promise<number> {
    const row = await this.db.queryOne<{ count: number | string }>(
      "SELECT COUNT(*) AS count FROM storybook_books WHERE user_id = ?", [this.owner],
    );
    return Number(row?.count ?? 0);
  }

  async get(id: string, now: number): Promise<BookRecord | null> {
    const row = await this.db.queryOne<BookRow>(
      `SELECT id, book_json, step, finishes, revision, source_id, invite_code, invite_expires_at FROM storybook_books WHERE user_id = ? AND id = ?`, [this.owner, id],
    );
    return row ? present(row, now) : null;
  }

  async preview(code: string, now: string): Promise<Book | null> {
    const row = await this.db.queryOne<{ book_json: string }>(
      "SELECT book_json FROM storybook_books WHERE invite_code = ? AND invite_expires_at > ?", [code, now],
    );
    return row ? JSON.parse(row.book_json) as Book : null;
  }

  source(code: string, now: string) {
    // Hold the source against concurrent revocation or removal until the copy commits.
    const query = this.db.dialect === "postgres"
      ? "SELECT id, book_json FROM storybook_books WHERE invite_code = ? AND invite_expires_at > ? FOR SHARE"
      : "SELECT id, book_json FROM storybook_books WHERE invite_code = ? AND invite_expires_at > ?";
    return this.db.queryOne<{ id: string; book_json: string }>(
      query,
      [code, now],
    );
  }

  copyOf(sourceId: string) {
    return this.db.queryOne<{ id: string }>(
      "SELECT id FROM storybook_books WHERE user_id = ? AND source_id = ?", [this.owner, sourceId],
    );
  }

  async bringToFront(id: string) {
    await this.db.execute(
      `UPDATE storybook_books SET shelf_position = (SELECT COALESCE(MAX(shelf_position), 0) + 1 FROM storybook_books WHERE user_id = ?) WHERE user_id = ? AND id = ?
       AND shelf_position < (SELECT MAX(shelf_position) FROM storybook_books WHERE user_id = ?)`,
      [this.owner, this.owner, id, this.owner],
    );
  }

  async insert(id: string, json: string, sourceId: string | null) {
    // Copies own their content and progress. source_id only deduplicates joins.
    await this.db.execute(
      `INSERT INTO storybook_books (id, user_id, book_json, source_id, shelf_position)
       VALUES (?, ?, ?, ?, (SELECT COALESCE(MAX(shelf_position), 0) + 1 FROM storybook_books WHERE user_id = ?))`,
      [id, this.owner, json, sourceId, this.owner],
    );
  }

  progress(id: string, revision: number, step: number, finishes: number) {
    return this.db.execute(
      `UPDATE storybook_books SET step = ?, finishes = ?, revision = revision + 1
       WHERE user_id = ? AND id = ? AND revision = ?`,
      [step, finishes, this.owner, id, revision],
    );
  }

  invite(id: string, revision: number, code: string | null, expiresAt: string | null) {
    return this.db.execute(
      `UPDATE storybook_books SET invite_code = ?, invite_expires_at = ?, revision = revision + 1
       WHERE user_id = ? AND id = ? AND revision = ?`,
      [code, expiresAt, this.owner, id, revision],
    );
  }

  remove(id: string, revision: number) {
    return this.db.execute(
      "DELETE FROM storybook_books WHERE user_id = ? AND id = ? AND revision = ?", [this.owner, id, revision],
    );
  }
}
