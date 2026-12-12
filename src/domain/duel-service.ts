/**
 * Knowledge Duel engine — server-authoritative, simultaneous, timed verses between two signed-in
 * accounts. All timing uses the server clock; clients only ever submit a choice index.
 *
 * State advances lazily and idempotently on every read or write (`advance`), so any participant's
 * poll moves the duel forward and a crash between steps self-heals on the next call.
 */
import crypto from "node:crypto";
import {
  DUEL_ID_PATTERN,
  DUEL_RULES,
  INVITE_CODE_ALPHABET,
  INVITE_CODE_LENGTH,
  buildDuelSummary,
  buildDuelView,
  decideDuel,
  duelRoleOf,
  isLiveDuel,
  normalizeInviteCode,
  publicDuelName,
  tallyRounds,
  tierForRound,
  type DuelConfig,
  type DuelLobbyView,
  type DuelRecord,
  type DuelView,
} from "@/contracts/duel";
import { getDb, type DbClient } from "@/storage/db";
import {
  abandonActiveDuel,
  activateDuel,
  advanceCurrentRound,
  cancelOpenDuel,
  claimSeat,
  deleteUnjoinedDuel,
  allowJoinAttempt,
  expireDuel,
  findOpenDuelByCode,
  finishDuel,
  getDuel,
  getRound,
  getSeatDuelId,
  insertDuel,
  insertRound,
  listLiveDuelsForUser,
  listRecentDuelsForUser,
  listRounds,
  purgeDuels,
  recordAnswer,
  releaseDuelSeats,
  releaseSeat,
  resolveRound,
} from "@/storage/duel-store";
import { DomainError } from "./base";
import { foundationDuelQuestion, type DuelQuestion, type DuelQuestionSource } from "./duel-questions";

/** The only identity the duel engine accepts: a signed-in human account. */
export interface DuelPlayer {
  id: string;
  displayName: string;
}

export interface DuelServiceOptions {
  now?: () => number;
  questions?: DuelQuestionSource;
  randomSeed?: () => number;
  randomCode?: () => string;
}

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

function randomInviteCode(): string {
  let out = "";
  for (let i = 0; i < INVITE_CODE_LENGTH; i += 1) {
    out += INVITE_CODE_ALPHABET[crypto.randomInt(INVITE_CODE_ALPHABET.length)];
  }
  return out;
}

function randomSeed(): number {
  return crypto.randomInt(1, 1_000_001);
}

const notFound = () => new DomainError("DUEL_NOT_FOUND", 404, "No duel of yours matches that request.");

function sanitizeQuestion(q: DuelQuestion): DuelQuestion | null {
  if (!q || typeof q.prompt !== "string" || !Array.isArray(q.choices)) return null;
  const choices = q.choices.map((c) => String(c).trim().slice(0, 80));
  const answer = String(q.answer ?? "").trim();
  if (choices.length < DUEL_RULES.minChoices || choices.length > DUEL_RULES.maxChoices) return null;
  if (new Set(choices).size !== choices.length) return null;
  if (!choices.includes(answer)) return null;
  const prompt = q.prompt.trim().slice(0, 600);
  if (!prompt) return null;
  return { prompt, choices, answer, explanation: String(q.explanation ?? "").trim().slice(0, 800) };
}

export class DuelService {
  private readonly now: () => number;
  private readonly questions: DuelQuestionSource;
  private readonly seed: () => number;
  private readonly code: () => string;

  constructor(
    private readonly db: DbClient,
    opts: DuelServiceOptions = {},
  ) {
    this.now = opts.now ?? Date.now;
    this.questions = opts.questions ?? foundationDuelQuestion;
    this.seed = opts.randomSeed ?? randomSeed;
    this.code = opts.randomCode ?? randomInviteCode;
  }

  /* ── Public operations ──────────────────────────────────────────────── */

  /** Lobby + resume: the caller's live duel (or a specific one they took part in) and recent record. */
  async getLobby(player: DuelPlayer, duelId?: string | null): Promise<DuelLobbyView> {
    let view: DuelView | null = null;
    if (duelId) {
      view = await this.viewFor(player, duelId);
    } else {
      let justSealed: DuelRecord | null = null;
      for (const live of await listLiveDuelsForUser(this.db, player.id)) {
        const after = await this.advance(live.id);
        if (!after) continue;
        if (isLiveDuel(after.status)) {
          view = await this.project(after, player.id);
          break;
        }
        justSealed ??= after;
      }
      if (!view && justSealed) view = await this.project(justSealed, player.id);
    }
    const recent = (await listRecentDuelsForUser(this.db, player.id, 6))
      .map((d) => buildDuelSummary(d, player.id))
      .filter((s): s is NonNullable<typeof s> => s !== null);
    return { serverNow: iso(this.now()), duel: view, recent };
  }

  async create(player: DuelPlayer, config: DuelConfig): Promise<DuelView> {
    const now = this.now();
    await this.purge();
    await this.assertNoLiveDuel(player.id);

    const id = `duel_${crypto.randomBytes(12).toString("hex")}`;
    let inserted = false;
    for (let attempt = 0; attempt < 6 && !inserted; attempt += 1) {
      inserted = await insertDuel(this.db, {
        id,
        hostUserId: player.id,
        hostName: publicDuelName(player.displayName),
        inviteCode: this.code(),
        inviteExpiresAt: iso(now + DUEL_RULES.inviteTtlMs),
        expiresAt: iso(now + DUEL_RULES.hardCapMs),
        roundCount: config.rounds,
        roundMs: config.roundSeconds * 1000,
        band: config.band,
        now: iso(now),
      });
    }
    if (!inserted) throw new DomainError("INVITE_UNAVAILABLE", 503, "Could not mint a fresh invite code. Please try again.");

    if (!(await claimSeat(this.db, player.id, id, iso(now)))) {
      await deleteUnjoinedDuel(this.db, id, player.id);
      throw await this.alreadyInDuel(player.id);
    }
    const duel = await getDuel(this.db, id);
    if (!duel) throw notFound();
    return (await this.project(duel, player.id))!;
  }

  async join(player: DuelPlayer, rawCode: string): Promise<DuelView> {
    const now = this.now();
    if (!await allowJoinAttempt(this.db, player.id, iso(now), iso(now - DUEL_RULES.joinWindowMs), DUEL_RULES.joinAttemptsPerWindow)) {
      throw new DomainError("RATE_LIMITED", 429, "Too many invite attempts. Please wait a few minutes.");
    }
    const code = normalizeInviteCode(rawCode);
    if (!code) throw new DomainError("INVITE_INVALID", 400, "Invite codes are eight letters and digits, like KQ7M-3TXA.");
    await this.purge();

    const found = await findOpenDuelByCode(this.db, code);
    const duel = found ? await this.advance(found.id) : null;
    if (!duel || duel.status !== "open") {
      throw new DomainError("INVITE_NOT_FOUND", 404, "No open challenge matches that code. It may have lapsed or been accepted.");
    }
    if (duel.hostUserId === player.id) {
      throw new DomainError("CANNOT_JOIN_OWN", 409, "That is your own challenge. Share the code with your rival.");
    }

    if (!(await claimSeat(this.db, player.id, duel.id, iso(now)))) {
      throw await this.alreadyInDuel(player.id);
    }
    const won = await activateDuel(this.db, {
      duelId: duel.id,
      guestUserId: player.id,
      guestName: publicDuelName(player.displayName),
      now: iso(now),
    });
    if (!won) {
      await releaseSeat(this.db, player.id, duel.id);
      throw new DomainError("INVITE_NOT_FOUND", 404, "No open challenge matches that code. It may have lapsed or been accepted.");
    }
    const active = await getDuel(this.db, duel.id);
    if (active) await this.openRound(active, 0, this.now() + DUEL_RULES.leadInMs);
    return this.viewFor(player, duel.id);
  }

  async answer(player: DuelPlayer, duelId: string, roundIndex: number, choice: number): Promise<DuelView> {
    const duel = await this.loadOwned(player, duelId);
    const role = duelRoleOf(duel, player.id)!;
    if (duel.status !== "active") throw new DomainError("DUEL_NOT_ACTIVE", 409, "This duel is no longer in play.");
    if (roundIndex !== duel.currentRound) throw new DomainError("ROUND_CLOSED", 409, "That verse has already been sealed.");

    const round = await getRound(this.db, duel.id, roundIndex);
    if (!round) throw new DomainError("ROUND_NOT_OPEN", 409, "The next verse has not opened yet.");
    if (!Number.isInteger(choice) || choice < 0 || choice >= round.choices.length) {
      throw new DomainError("CHOICE_OUT_OF_RANGE", 400, "Pick one of the offered answers.");
    }

    const now = this.now();
    const opensAt = Date.parse(round.opensAt);
    const elapsedMs = Math.max(0, Math.min(duel.roundMs, now - opensAt));
    const accepted = await recordAnswer(this.db, {
      duelId: duel.id,
      index: roundIndex,
      role,
      userId: player.id,
      choice,
      elapsedMs,
      correct: round.choices[choice] === round.answer,
      now: iso(now),
    });

    if (!accepted) {
      const latest = await getRound(this.db, duel.id, roundIndex);
      if (latest && latest[role].choice !== null) {
        throw new DomainError("ALREADY_ANSWERED", 409, "Your answer for this verse is already sealed.");
      }
      if (now < opensAt) throw new DomainError("ROUND_NOT_OPEN", 409, "The verse has not opened yet.");
      throw new DomainError("ROUND_CLOSED", 409, "Time ran out on that verse.");
    }
    return this.viewFor(player, duel.id);
  }

  async abandon(player: DuelPlayer, duelId: string): Promise<DuelView> {
    const duel = await this.loadOwned(player, duelId);
    const role = duelRoleOf(duel, player.id)!;
    const now = iso(this.now());
    if (duel.status === "open") {
      await cancelOpenDuel(this.db, { duelId: duel.id, hostUserId: player.id, now });
    } else if (duel.status === "active") {
      const tally = tallyRounds(await listRounds(this.db, duel.id));
      await abandonActiveDuel(this.db, {
        duelId: duel.id,
        role,
        userId: player.id,
        hostCorrect: tally.host.correct,
        guestCorrect: tally.guest.correct,
        now,
      });
    } else {
      throw new DomainError("DUEL_NOT_ACTIVE", 409, "This duel has already been sealed.");
    }
    const after = await getDuel(this.db, duel.id);
    if (after && !isLiveDuel(after.status)) await releaseDuelSeats(this.db, duel.id);
    return this.viewFor(player, duel.id);
  }

  /** Opportunistic cleanup; safe to call from any request or a scheduled job. */
  async purge(): Promise<{ expired: number; deleted: number }> {
    const now = this.now();
    return purgeDuels(this.db, { now: iso(now), purgeBefore: iso(now - DUEL_RULES.retentionMs) });
  }

  /**
   * Idempotently moves a duel forward to the state implied by the server clock.
   * Each step is a single conditional statement; losing a race simply re-reads.
   */
  async advance(duelId: string): Promise<DuelRecord | null> {
    for (let step = 0; step < 32; step += 1) {
      const now = this.now();
      const at = iso(now);
      const duel = await getDuel(this.db, duelId);
      if (!duel || !isLiveDuel(duel.status)) return duel;

      if (duel.status === "open") {
        if (now < Date.parse(duel.inviteExpiresAt)) return duel;
        await expireDuel(this.db, { duelId, from: "open", now: at });
        await releaseDuelSeats(this.db, duelId);
        continue;
      }

      if (now >= Date.parse(duel.expiresAt)) {
        await this.expireActive(duel, at);
        continue;
      }

      const round = await getRound(this.db, duelId, duel.currentRound);
      if (!round) {
        await this.openRound(duel, duel.currentRound, now + DUEL_RULES.leadInMs);
        continue;
      }

      if (!round.resolvedAt) {
        const closes = Date.parse(round.closesAt);
        const bothAnswered = round.host.choice !== null && round.guest.choice !== null;
        if (!bothAnswered && now >= closes + DUEL_RULES.idleGraceMs) {
          await this.expireActive(duel, at);
          continue;
        }
        if (bothAnswered || now >= closes) {
          await resolveRound(this.db, duelId, round.index, at);
          continue;
        }
        return duel;
      }

      const next = round.index + 1;
      if (next < duel.roundCount) {
        if (!(await getRound(this.db, duelId, next))) {
          await this.openRound(duel, next, now + DUEL_RULES.betweenRoundsMs);
        }
        await advanceCurrentRound(this.db, duelId, round.index, at);
        continue;
      }

      const tally = tallyRounds(await listRounds(this.db, duelId));
      const decision = decideDuel(tally.host, tally.guest, duel.roundCount);
      await finishDuel(this.db, {
        duelId,
        lastIndex: round.index,
        outcome: decision.outcome,
        decidedBy: decision.decidedBy,
        hostCorrect: tally.host.correct,
        guestCorrect: tally.guest.correct,
        now: at,
      });
      await releaseDuelSeats(this.db, duelId);
    }
    return getDuel(this.db, duelId);
  }

  /* ── Internals ──────────────────────────────────────────────────────── */

  private async expireActive(duel: DuelRecord, at: string): Promise<void> {
    const tally = tallyRounds(await listRounds(this.db, duel.id));
    await expireDuel(this.db, {
      duelId: duel.id,
      from: "active",
      now: at,
      hostCorrect: tally.host.correct,
      guestCorrect: tally.guest.correct,
    });
    await releaseDuelSeats(this.db, duel.id);
  }

  private async openRound(duel: DuelRecord, index: number, opensAtMs: number): Promise<void> {
    const tier = tierForRound(duel.band, index, duel.roundCount);
    const earlier = new Set(index ? (await listRounds(this.db, duel.id)).map(round => round.prompt) : []);
    let question: DuelQuestion | null = null;
    let seed = 0;
    // Avoid revealing the answer to a later verse. A very small bank can still finish a duel.
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const draw = this.seed();
      const candidate = sanitizeQuestion(await this.questions(tier, draw));
      if (!candidate) continue;
      question = candidate;
      seed = draw;
      if (!earlier.has(question.prompt)) break;
    }
    if (!question) throw new DomainError("QUESTION_UNAVAILABLE", 503, "The question bank could not prepare a verse. Try again.");
    await insertRound(this.db, {
      duelId: duel.id,
      index,
      tier,
      seed,
      prompt: question.prompt,
      choices: question.choices,
      answer: question.answer,
      explanation: question.explanation,
      opensAt: iso(opensAtMs),
      closesAt: iso(opensAtMs + duel.roundMs),
    });
  }

  private async loadOwned(player: DuelPlayer, duelId: string): Promise<DuelRecord> {
    if (!DUEL_ID_PATTERN.test(duelId)) throw notFound();
    const current = await getDuel(this.db, duelId);
    if (!current || !duelRoleOf(current, player.id)) throw notFound();
    const duel = await this.advance(duelId);
    if (!duel || !duelRoleOf(duel, player.id)) throw notFound();
    return duel;
  }

  private async viewFor(player: DuelPlayer, duelId: string): Promise<DuelView> {
    const duel = await this.loadOwned(player, duelId);
    return (await this.project(duel, player.id))!;
  }

  private async project(duel: DuelRecord, userId: string): Promise<DuelView | null> {
    return buildDuelView(duel, await listRounds(this.db, duel.id), userId, this.now());
  }

  private async assertNoLiveDuel(userId: string): Promise<void> {
    for (const live of await listLiveDuelsForUser(this.db, userId)) {
      const after = await this.advance(live.id);
      if (after && isLiveDuel(after.status)) {
        throw new DomainError("ALREADY_IN_DUEL", 409, "Finish or withdraw from your current duel first.", { duelId: after.id });
      }
    }
  }

  private async alreadyInDuel(userId: string): Promise<DomainError> {
    const seatDuel = await getSeatDuelId(this.db, userId);
    return new DomainError(
      "ALREADY_IN_DUEL",
      409,
      "Finish or withdraw from your current duel first.",
      seatDuel ? { duelId: seatDuel } : undefined,
    );
  }
}

/** Request-scoped duel service over the shared database. */
export async function getDuelService(opts: DuelServiceOptions = {}): Promise<DuelService> {
  const db = await getDb();
  return new DuelService(db, opts);
}
