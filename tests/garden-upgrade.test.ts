import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GardenService, getGardenService } from "@/domain/garden-service";
import { openSqliteDb } from "@/storage/db";
import { LOCAL_OWNER_USER_ID } from "@/storage/schema";
import { openDatabase } from "@/storage/sqlite";

let dir: string;
let file: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "tidegrove-upgrade-"));
  file = path.join(dir, "garden.db");
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

function oldGarden() {
  const db = openDatabase(file);
  try {
    db.exec(`
      CREATE TABLE field_notes (note TEXT);
      INSERT INTO field_notes VALUES ('Keep the pressed leaf.');
      INSERT INTO sources (id, fidelity, raw_text, claimed_client_label, captured_at)
        VALUES ('s', 'typed', 'Island sketch', 'Garden', '2026-03-01');
      INSERT INTO ideas (id, source_id, title, verbatim_text, state, authorship, stance, client_readable,
        embeddable, source_fidelity, claimed_client_label, last_user_engaged_at, created_at, updated_at)
      VALUES ('p', 's', 'Moonwash', 'A ferry', 'garden', 'human', 'considering', 0, 1,
        'typed', 'Garden', '2026-03-01', '2026-03-01', '2026-03-01'),
        ('q', 's', 'Unindexed', 'Private', 'garden', 'human', 'considering', 0, 0,
        'typed', 'Garden', '2026-03-01', '2026-03-01', '2026-03-01');
      INSERT INTO idea_edges VALUES ('e', 'p', 'q', 'supports', 'Same walk', 'active', 'human', NULL, '2026-03-01');
      INSERT INTO idempotency_keys VALUES ('once', 'receipt', '{}', '2026-03-01');
      INSERT INTO content_dedup VALUES ('dedup', 'p', '2026-03-01');
      INSERT INTO daily_choices VALUES ('2026-03-01', 'tide', 'low', 'a walk', '2026-03-01');
      INSERT INTO learning_nodes (id, domain, topic, updated_at) VALUES ('star', 'Math', 'Clocks', '2026-03-01');
      INSERT INTO habit_systems (id, title, tended_count) VALUES ('habit', 'Read', 7);
      UPDATE garden_wallet SET sunbeams = 471, total_waterings = 20;
      UPDATE review_preferences SET daily_budget = 6;
      INSERT INTO app_meta VALUES ('memento', 'brass bell');
    `);
  } finally {
    db.close();
  }
}

describe("first visits and local save continuity", () => {
  it("upgrades the single-player garden once without reseeding it or assigning it to new accounts", async () => {
    oldGarden();
    for (let visit = 0; visit < 2; visit++) {
      const db = await openSqliteDb(file);
      try {
        const owner = await getGardenService(LOCAL_OWNER_USER_ID, db);
        expect((await owner.getWallet()).sunbeams).toBe(471);
        expect(await db.query("SELECT id, user_id, client_readable FROM ideas ORDER BY id")).toEqual(
          ["p", "q"].map(id => ({ id, user_id: LOCAL_OWNER_USER_ID, client_readable: 0 })),
        );
        expect(await db.searchIdeasFts(LOCAL_OWNER_USER_ID, "Moonwash", 4)).toMatchObject([{ idea_id: "p" }]);
        expect(await db.searchIdeasFts(LOCAL_OWNER_USER_ID, "Unindexed", 4)).toHaveLength(0);
        expect(await db.searchIdeasFts("second", "Moonwash", 4)).toHaveLength(0);
        expect(await db.queryOne("SELECT * FROM field_notes")).toEqual({ note: "Keep the pressed leaf." });
        expect(await db.queryOne("SELECT * FROM app_meta WHERE key = 'memento'")).toMatchObject({ value: "brass bell" });
        expect(await db.queryOne("SELECT * FROM learning_nodes")).toMatchObject({ topic: "Clocks", source_realm: "sanctuary" });
        expect(await db.queryOne("SELECT * FROM habit_systems")).toMatchObject({ tended_count: 7, noticed_count: 0 });
        expect(await db.queryOne("SELECT * FROM idea_edges")).toMatchObject({ user_id: LOCAL_OWNER_USER_ID, to_idea_id: "q" });
        expect(await db.queryOne("SELECT * FROM review_preferences WHERE user_id = ?", [LOCAL_OWNER_USER_ID]))
          .toMatchObject({ daily_budget: 6 });
        expect(await db.queryOne("SELECT * FROM content_dedup WHERE user_id = ?", [LOCAL_OWNER_USER_ID]))
          .toMatchObject({ dedup_key: "dedup", idea_id: "p" });
        expect(await db.queryOne("SELECT * FROM daily_choices WHERE user_id = ?", [LOCAL_OWNER_USER_ID]))
          .toMatchObject({ custom_note: "a walk" });
        expect(await db.query("PRAGMA foreign_key_check")).toEqual([]);
        if (!visit) {
          await getGardenService("second", db);
          await db.execute("INSERT INTO idempotency_keys VALUES ('second', 'once', 'new', '{}', '2026-04-01')");
        }
        expect(await db.query("SELECT payload_hash FROM idempotency_keys ORDER BY payload_hash"))
          .toEqual([{ payload_hash: "new" }, { payload_hash: "receipt" }]);
      } finally { await db.close(); }
    }
  });

  it("leaves all old tables intact if part of the file has an unknown layout", async () => {
    oldGarden();
    const db = new DatabaseSync(file);
    db.exec("ALTER TABLE daily_choices ADD COLUMN extra_note TEXT DEFAULT 'do not lose'");
    db.close();
    const result = await openSqliteDb(file).then(async opened => { await opened.close(); return null; }, error => error);
    expect(result).toBeInstanceOf(Error);
    const original = new DatabaseSync(file, { readOnly: true });
    try {
      expect(original.prepare("SELECT extra_note FROM daily_choices").get()).toEqual({ extra_note: "do not lose" });
      expect(original.prepare("SELECT sunbeams FROM garden_wallet WHERE id = 'default'").get()).toEqual({ sunbeams: 471 });
      expect(original.prepare("PRAGMA table_info(ideas)").all().some(row => row.name === "user_id")).toBe(false);
      expect(original.prepare("SELECT id FROM ideas ORDER BY id").all()).toEqual([{ id: "p" }, { id: "q" }]);
    } finally { original.close(); }
  });

  it("restores the original schema if a later step cannot rebuild the search index", async () => {
    oldGarden();
    const old = new DatabaseSync(file);
    old.exec("ALTER TABLE ideas RENAME COLUMN embeddable TO local_search_setting");
    old.close();
    await expect(openSqliteDb(file)).rejects.toThrow("Could not upgrade");
    const original = new DatabaseSync(file, { readOnly: true });
    try {
      expect(original.prepare("PRAGMA table_info(ideas)").all().some(row => row.name === "user_id")).toBe(false);
      expect(original.prepare("SELECT value FROM app_meta WHERE key='memento'").get()).toEqual({ value: "brass bell" });
      expect(original.prepare("SELECT COUNT(*) AS total FROM ideas_fts").get()).toEqual({ total: 0 });
    } finally { original.close(); }
  });

  it("lets only the first request prepare a new player's garden", async () => {
    const db = await openSqliteDb(file);
    try {
      const services = Array.from({ length: 4 }, () => new GardenService(db, "newcomer"));
      const boots = await Promise.all(services.map(s => s.ensureBootstrapped("empty")));
      expect(boots.filter(result => result.seeded)).toHaveLength(1);
      expect(boots.every(result => result.preset === "empty")).toBe(true);
      await services[0].captureIdeas({ rawText: "Save my lantern." });
      expect((await services[1].ensureBootstrapped()).seeded).toBe(false);
      expect((await services[2].searchIdeas({ query: "lantern" })).ideas).toHaveLength(1);
    } finally { await db.close(); }
  });
});
