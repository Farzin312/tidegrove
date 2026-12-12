import {
  EXPEDITION_MISSIONS, EXPEDITION_RULES, type ExpeditionConfig, type ExpeditionLobbyView,
  type ExpeditionMission, type ExpeditionStats, type ExpeditionStatus,
} from "@/contracts/expedition";
import type { DbClient } from "./db";

/** Only the engine knows how to interpret the private puzzle state. */
export interface StoredExpedition<State> {
  id: string;
  hostId: string;
  guestId: string | null;
  code: string | null;
  status: ExpeditionStatus;
  expiresAt: string;
  revision: number;
  config: ExpeditionConfig;
  state: State;
}

type RoomRow = {
  id: string; host_id: string; guest_id: string | null; code: string | null;
  status: ExpeditionStatus; expires_at: string; revision: number; config_json: string; state_json: string;
};

function decode<State>(row: RoomRow | null): StoredExpedition<State> | null {
  return row && {
    id: row.id, hostId: row.host_id, guestId: row.guest_id, code: row.code,
    status: row.status, expiresAt: row.expires_at, revision: row.revision,
    config: JSON.parse(row.config_json), state: JSON.parse(row.state_json),
  };
}

const iso = (ms: number) => new Date(ms).toISOString();

/**
 * All mutations run on one transaction client. Lock the caller's profile before
 * checking for another live room (including a concurrent create vs join), then
 * the room before grading. NO KEY UPDATE permits foreign-key references from
 * the other player's reward. SQLite already holds BEGIN IMMEDIATE.
 */
export class ExpeditionStore<State> {
  constructor(private readonly tx: DbClient, private readonly readOnly = false) {}

  private get lock() {
    return !this.readOnly && this.tx.dialect === "postgres" ? " FOR NO KEY UPDATE" : "";
  }

  async lockPlayer(userId: string, now: string, roomId?: string) {
    await this.tx.execute(
      `INSERT INTO expedition_profiles (user_id, window_start, move_start)
       VALUES (?, ?, ?) ON CONFLICT (user_id) DO NOTHING`, [userId, now, now],
    );
    if (this.lock) {
      // Finishing can award both players. Lock the profiles before the room, in a
      // stable order, so a concurrent account reset cannot invert the lock order.
      if (roomId) {
        await this.tx.query(
          `SELECT user_id FROM expedition_profiles
           WHERE user_id = ? OR user_id IN (
             SELECT CASE WHEN host_id = ? THEN guest_id ELSE host_id END FROM expeditions
             WHERE id = ? AND (host_id = ? OR guest_id = ?)
           ) ORDER BY user_id` + this.lock, [userId, userId, roomId, userId, userId],
        );
      } else {
        await this.tx.queryOne("SELECT user_id FROM expedition_profiles WHERE user_id = ?" + this.lock, [userId]);
      }
    }
  }

  async allowAttempt(userId: string, ms: number, joining: boolean) {
    const span = joining ? EXPEDITION_RULES.joinWindowMs : 60_000;
    const max = joining ? EXPEDITION_RULES.joinAttempts : 60;
    const cutoff = iso(ms - span);
    const sql = joining
      ? `UPDATE expedition_profiles SET
           attempts = CASE WHEN window_start <= ? THEN 1 ELSE attempts + 1 END,
           window_start = CASE WHEN window_start <= ? THEN ? ELSE window_start END
         WHERE user_id = ? AND (window_start <= ? OR attempts < ?)`
      : `UPDATE expedition_profiles SET
           moves = CASE WHEN move_start <= ? THEN 1 ELSE moves + 1 END,
           move_start = CASE WHEN move_start <= ? THEN ? ELSE move_start END
         WHERE user_id = ? AND (move_start <= ? OR moves < ?)`;
    const result = await this.tx.execute(sql, [cutoff, cutoff, iso(ms), userId, cutoff, max]);
    return result.changes === 1;
  }

  async receipt(userId: string, requestId: string) {
    return this.tx.queryOne<{ expedition_id: string; digest: string }>(
      "SELECT expedition_id, digest FROM expedition_receipts WHERE user_id = ? AND request_id = ?", [userId, requestId],
    );
  }

  async remember(userId: string, requestId: string, id: string, digest: string) {
    await this.tx.execute(
      "INSERT INTO expedition_receipts (user_id, request_id, expedition_id, digest) VALUES (?, ?, ?, ?)",
      [userId, requestId, id, digest],
    );
  }

  async owned(userId: string, id: string, now: number) {
    return decode<State>(await this.tx.queryOne<RoomRow>(
      `SELECT * FROM expeditions WHERE id = ? AND (host_id = ? OR guest_id = ?)
       AND (CASE WHEN status IN ('open', 'active') THEN expires_at ELSE updated_at END) > ?` + this.lock,
      [id, userId, userId, iso(now - EXPEDITION_RULES.retentionMs)],
    ));
  }

  async current(userId: string, now: number) {
    return decode<State>(await this.tx.queryOne<RoomRow>(
      `SELECT * FROM expeditions WHERE (host_id = ? OR guest_id = ?)
       AND status IN ('open', 'active') AND expires_at > ?` + this.lock,
      [userId, userId, iso(now - EXPEDITION_RULES.retentionMs)],
    ));
  }

  async invited(code: string) {
    return decode<State>(await this.tx.queryOne<RoomRow>(
      `SELECT * FROM expeditions WHERE status = 'open' AND code = ?` + this.lock, [code],
    ));
  }

  async insert(room: StoredExpedition<State>, now: string) {
    const result = await this.tx.execute(
      `INSERT INTO expeditions (id, host_id, code, status, expires_at, updated_at, revision, config_json, state_json)
       VALUES (?, ?, ?, 'open', ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
      [room.id, room.hostId, room.code, room.expiresAt, now, room.revision, JSON.stringify(room.config), JSON.stringify(room.state)],
    );
    return result.changes === 1;
  }

  async save(room: StoredExpedition<State>, now: string) {
    const result = await this.tx.execute(
      `UPDATE expeditions SET guest_id = ?, code = ?, status = ?, expires_at = ?, updated_at = ?,
       revision = revision + 1, state_json = ? WHERE id = ? AND revision = ?`,
      [room.guestId, room.code, room.status, room.expiresAt, now, JSON.stringify(room.state), room.id, room.revision],
    );
    if (result.changes !== 1) throw new Error("Concurrent expedition change");
    room.revision++;
  }

  async award(room: StoredExpedition<State>, turns: number) {
    if (!room.guestId || room.status !== "finished") throw new Error("Incomplete expedition");
    const { mission, mode } = room.config;
    const peaceful = mode === "peaceful" ? 1 : 0;
    await this.tx.execute(
      `INSERT INTO expedition_rewards (user_id, mission, clears, peaceful_clears, best_turns)
       VALUES (?, ?, 1, ?, ?), (?, ?, 1, ?, ?)
       ON CONFLICT(user_id, mission) DO UPDATE SET
         clears = expedition_rewards.clears + 1,
         peaceful_clears = expedition_rewards.peaceful_clears + excluded.peaceful_clears,
         best_turns = CASE WHEN excluded.best_turns < expedition_rewards.best_turns
           THEN excluded.best_turns ELSE expedition_rewards.best_turns END`,
      [room.hostId, mission, peaceful, turns, room.guestId, mission, peaceful, turns],
    );
  }

  async stats(userId: string): Promise<ExpeditionStats> {
    const rows = await this.tx.query<{
      mission: ExpeditionMission; clears: number; peaceful_clears: number; best_turns: number;
    }>("SELECT mission, clears, peaceful_clears, best_turns FROM expedition_rewards WHERE user_id = ? ORDER BY mission", [userId]);
    const stats: ExpeditionStats = { clears: 0, peacefulClears: 0, badges: [], missions: {} };
    for (const row of rows) {
      stats.clears += row.clears;
      stats.peacefulClears += row.peaceful_clears;
      stats.badges.push(EXPEDITION_MISSIONS[row.mission].badge);
      stats.missions[row.mission] = { clears: row.clears, bestTurns: row.best_turns };
    }
    return stats;
  }

  async recent(userId: string, now: number): Promise<ExpeditionLobbyView["recent"]> {
    const rows = await this.tx.query<Pick<RoomRow, "id" | "config_json" | "status"> & {updated_at: string}>(
      `SELECT id, config_json, status, updated_at FROM expeditions WHERE (host_id = ? OR guest_id = ?)
       AND status = 'finished' AND updated_at > ? ORDER BY updated_at DESC, id DESC LIMIT 6`,
      [userId, userId, iso(now - EXPEDITION_RULES.retentionMs)],
    );
    return rows.map(row => ({ id: row.id, config: JSON.parse(row.config_json), status: row.status, endedAt: row.updated_at }));
  }

  /** Only run during matchmaking. Expiry and reads also work without a scheduled worker. */
  async purge(now: number) {
    const cutoff = iso(now - EXPEDITION_RULES.retentionMs);
    const purge = this.tx.dialect === "postgres"
      ? `DELETE FROM expeditions WHERE id IN (
         SELECT id FROM expeditions WHERE (status IN ('open', 'active') AND expires_at <= ?)
           OR (status NOT IN ('open', 'active') AND updated_at <= ?)
         ORDER BY id LIMIT 48 FOR UPDATE SKIP LOCKED
       )`
      : `DELETE FROM expeditions WHERE id IN (
         SELECT id FROM expeditions WHERE (status IN ('open', 'active') AND expires_at <= ?)
           OR (status NOT IN ('open', 'active') AND updated_at <= ?)
         ORDER BY id LIMIT 48
       )`;
    await this.tx.execute(purge, [cutoff, cutoff]);
  }
}
