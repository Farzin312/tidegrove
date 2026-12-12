import { randomInt } from "node:crypto";
import { INVITE_CODE_ALPHABET, INVITE_CODE_LENGTH, normalizeInviteCode } from "@/contracts/duel";
import {
  EXPEDITION_ID_PATTERN, EXPEDITION_RULES, ExpeditionActionSchema,
  type ExpeditionAction, type ExpeditionConfig, type ExpeditionLobbyView,
} from "@/contracts/expedition";
import { getDb, type DbClient } from "@/storage/db";
import { ExpeditionStore } from "@/storage/expedition-store";
import { DomainError, sha256 } from "./base";
import {
  initialState, openTurn, play, presentExpedition, type ExpeditionRoom, type ExpeditionState,
} from "./expedition-engine";
import { token } from "./expedition-puzzles";

type Store = ExpeditionStore<ExpeditionState>;
const iso = (ms: number) => new Date(ms).toISOString();
const missing = () => new DomainError("EXPEDITION_NOT_FOUND", 404, "No such expedition.");
const invalidCode = () => new DomainError("INVITE_NOT_FOUND", 404, "No open expedition matches that code.");
const live = (room: ExpeditionRoom) => room.status === "open" || room.status === "active";

function invite() {
  return Array.from({ length: INVITE_CODE_LENGTH }, () => INVITE_CODE_ALPHABET[randomInt(INVITE_CODE_ALPHABET.length)]).join("");
}

/** Close all paths to further play and discard private puzzles immediately. */
function close(room: ExpeditionRoom, reason: "cancelled" | "left" | "expired") {
  room.status = reason;
  room.code = null;
  room.state.puzzles = null;
  room.state.findings = [];
}

export class ExpeditionService {
  constructor(private readonly db: DbClient, private readonly now: () => number = Date.now) {}

  private async expire(store: Store, room: ExpeditionRoom | null) {
    if (room && live(room) && room.expiresAt <= iso(this.now())) {
      close(room, "expired");
      await store.save(room, room.expiresAt);
    }
    return room;
  }

  private async lobby(store: Store, userId: string, room: ExpeditionRoom | null): Promise<ExpeditionLobbyView> {
    const now = this.now();
    return {
      serverNow: iso(now),
      expedition: room ? presentExpedition(room, userId) : null,
      stats: await store.stats(userId),
      recent: await store.recent(userId, now),
    };
  }

  async getStats(userId: string) {
    return this.db.transaction(tx => new ExpeditionStore<ExpeditionState>(tx, true).stats(userId), "read");
  }

  async getLobby(userId: string, id?: string | null): Promise<ExpeditionLobbyView> {
    if (id != null && !EXPEDITION_ID_PATTERN.test(id)) throw missing();
    // Normal polling takes a consistent snapshot without reserving the writer.
    const snapshot = await this.db.transaction(async tx => {
      const store = new ExpeditionStore<ExpeditionState>(tx, true);
      const room = id ? await store.owned(userId, id, this.now()) : await store.current(userId, this.now());
      if (id && !room) throw missing();
      if (room && live(room) && room.expiresAt <= iso(this.now())) return null;
      return this.lobby(store, userId, room);
    }, "read");
    if (snapshot) return snapshot;
    // Recheck under the write lock in case a partner finished between reads.
    return this.db.transaction(async tx => {
      const store = new ExpeditionStore<ExpeditionState>(tx);
      const room = await this.expire(store, id ? await store.owned(userId, id, this.now()) : await store.current(userId, this.now()));
      if (id && !room) throw missing();
      return this.lobby(store, userId, room);
    });
  }

  /** The receipt, both rewards, and the exact state they follow commit together.
   * Replays return the latest private projection, never an old invite or puzzle. */
  async act(userId: string, input: unknown): Promise<ExpeditionLobbyView> {
    const action = ExpeditionActionSchema.parse(input);
    const digest = sha256(JSON.stringify(action));
    const result = await this.db.transaction(async tx => {
      const store = new ExpeditionStore<ExpeditionState>(tx);
      await store.lockPlayer(userId, iso(this.now()), "expeditionId" in action ? action.expeditionId : undefined);
      const old = await store.receipt(userId, action.requestId);
      if (old) {
        if (old.digest !== digest) throw new DomainError("REQUEST_REUSED", 409, "Use a fresh request ID for a new action.");
        const room = await this.expire(store, await store.owned(userId, old.expedition_id, this.now()));
        if (!room) throw missing();
        return this.lobby(store, userId, room);
      }

      if (!await store.allowAttempt(userId, this.now(), action.action === "join")) {
        throw new DomainError("RATE_LIMITED", 429, "Too many attempts. Please wait before trying again.");
      }
      // Validation failures also consume a throttle slot, even for an unknown
      // invite. Database failures always throw and roll back the entire change.
      let room: ExpeditionRoom | DomainError;
      if (action.action === "create" || action.action === "join") {
        room = await this.match(store, userId, action);
      } else {
        room = await this.move(store, userId, action);
      }
      if (room instanceof DomainError) return room;
      await store.remember(userId, action.requestId, room.id, digest);
      return this.lobby(store, userId, room);
    });
    if (result instanceof DomainError) throw result;
    return result;
  }

  private async match(store: Store, userId: string, action: Extract<ExpeditionAction, { action: "create" | "join" }>) {
    await store.purge(this.now());
    const current = await this.expire(store, await store.current(userId, this.now()));
    if (current && live(current)) {
      return new DomainError("ALREADY_IN_EXPEDITION", 409, "Finish or leave your current expedition first.");
    }
    if (action.action === "create") return this.create(store, userId, action.config);

    const code = normalizeInviteCode(action.code);
    if (!code) return invalidCode();
    const room = await this.expire(store, await store.invited(code));
    if (!room || room.status !== "open" || room.hostId === userId) return invalidCode();
    const now = this.now();
    room.guestId = userId;
    room.code = null;
    room.status = "active";
    room.expiresAt = iso(now + EXPEDITION_RULES.idleMs);
    openTurn(room);
    await store.save(room, iso(now));
    return room;
  }

  private async create(store: Store, userId: string, config: ExpeditionConfig) {
    const now = this.now();
    for (let i = 0; i < 6; i++) {
      const room: ExpeditionRoom = {
        id: "exp_" + token(), hostId: userId, guestId: null, code: invite(),
        status: "open", expiresAt: iso(now + EXPEDITION_RULES.inviteTtlMs), revision: 1,
        config, state: initialState(config),
      };
      if (await store.insert(room, iso(now))) return room;
    }
    throw new DomainError("INVITE_UNAVAILABLE", 503, "Could not issue an invite. Try again shortly.");
  }

  private async move(store: Store, userId: string, action: Extract<ExpeditionAction, { expeditionId: string }>) {
    const room = await this.expire(store, await store.owned(userId, action.expeditionId, this.now()));
    if (!room) return missing();
    if (!live(room)) return new DomainError("EXPEDITION_CLOSED", 409, "This expedition has ended.");
    const now = this.now();
    if (action.action === "leave") {
      close(room, room.status === "open" ? "cancelled" : "left");
    } else {
      const role = room.hostId === userId ? "host" : "guest";
      try {
        // Only verified progress extends the idle cutoff. Polls, signals and
        // repeated guesses cannot hold an absent partner's seat indefinitely.
        const progress = play(room, role, action);
        if (progress === null) return room;
        if (progress) room.expiresAt = iso(now + EXPEDITION_RULES.idleMs);
      } catch (err) {
        if (err instanceof DomainError) return err;
        throw err;
      }
    }
    await store.save(room, iso(now));
    if (room.status === "finished") await store.award(room, room.state.turn);
    return room;
  }
}

export async function getExpeditionService() {
  return new ExpeditionService(await getDb());
}
