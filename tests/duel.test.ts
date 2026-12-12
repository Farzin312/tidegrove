import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openSqliteDb, type DbClient } from "@/storage/db";
import { registerAccount } from "@/domain/auth-service";
import { DomainError } from "@/domain/base";
import { DuelService, type DuelPlayer } from "@/domain/duel-service";
import type { DuelQuestion } from "@/domain/duel-questions";
import { foundationDuelQuestion, synthesizeNumericChoices, withDuelChoices } from "@/domain/duel-questions";
import { DUEL_SCHEMA_SQL } from "@/storage/duel-schema";
import { recordAnswer } from "@/storage/duel-store";
import {
  DUEL_RULES,
  DuelActionSchema,
  INVITE_CODE_ALPHABET,
  decideDuel,
  formatInviteCode,
  normalizeInviteCode,
  publicDuelName,
  tierForRound,
  type DuelView,
} from "@/contracts/duel";

const T0 = Date.parse("2026-12-12T15:00:00.000Z");

let db: DbClient;
let clock: number;
let seedCounter: number;
let issued: Array<{ tier: number; seed: number }>;

/** Deterministic stand-in for the shared foundation question bank. */
function fakeQuestion(tier: number, seed: number): DuelQuestion {
  issued.push({ tier, seed });
  const answer = String(tier * 10 + (seed % 7));
  const choices = [answer, String(Number(answer) + 1), String(Number(answer) + 2), String(Number(answer) + 3)];
  return { prompt: `Tier ${tier} riddle #${seed}`, choices, answer, hint: "think", explanation: `It is ${answer}.` };
}

function service(): DuelService {
  return new DuelService(db, { now: () => clock, questions: fakeQuestion, randomSeed: () => ++seedCounter });
}

let alice: DuelPlayer;
let bob: DuelPlayer;
let cara: DuelPlayer;

async function expectDomain(promise: Promise<unknown>, status: number, code: string) {
  const err = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(DomainError);
  expect((err as DomainError).code).toBe(code);
  expect((err as DomainError).statusCode).toBe(status);
}

const CORRECT = 0;
const WRONG = 1;

async function startDuel(rounds: 3 | 5 | 7 = 3, roundSeconds: 15 | 20 | 30 = 15) {
  const svc = service();
  const created = await svc.create(alice, { rounds, roundSeconds, band: "sprout" });
  const joined = await svc.join(bob, created.inviteCode!.toLowerCase());
  return { svc, duelId: created.id, created, joined };
}

async function view(svc: DuelService, player: DuelPlayer, duelId?: string): Promise<DuelView> {
  const lobby = await svc.getLobby(player, duelId);
  expect(lobby.duel).not.toBeNull();
  return lobby.duel!;
}

beforeEach(async () => {
  db = await openSqliteDb(":memory:");
  clock = T0;
  seedCounter = 0;
  issued = [];
  const a = await registerAccount({ email: "alice@duel.test", password: "duel-password-A", displayName: "Alice Keeper" }, "vitest", db);
  const b = await registerAccount({ email: "bob@duel.test", password: "duel-password-B", displayName: "Bob Fen" }, "vitest", db);
  const c = await registerAccount({ email: "cara@duel.test", password: "duel-password-C", displayName: "Cara" }, "vitest", db);
  alice = { id: a.user.id, displayName: a.user.displayName };
  bob = { id: b.user.id, displayName: b.user.displayName };
  cara = { id: c.user.id, displayName: c.user.displayName };
});

afterEach(async () => {
  await db.close();
});

describe("duel contracts", () => {
  it("normalizes invite codes and rejects ambiguous symbols", () => {
    expect(normalizeInviteCode(" kq7m-3txa ")).toBe("KQ7M3TXA");
    expect(normalizeInviteCode("KQ7M3TX")).toBeNull();
    expect(normalizeInviteCode("KQ7M3TX0")).toBeNull(); // 0 is not in the alphabet
    expect(normalizeInviteCode("KQ7M3TXI")).toBeNull(); // I is not in the alphabet
    expect(formatInviteCode("KQ7M3TXA")).toBe("KQ7M-3TXA");
  });

  it("scores accuracy first, splits level scores by speed only beyond the fairness margin, else draws", () => {
    // More correct wins even when far slower.
    expect(decideDuel({ correct: 3, correctMs: 40_000 }, { correct: 2, correctMs: 2_000 }, 5)).toEqual({ outcome: "host", decidedBy: "accuracy" });
    // Level score, clear speed gap.
    expect(decideDuel({ correct: 2, correctMs: 9_000 }, { correct: 2, correctMs: 6_000 }, 5)).toEqual({ outcome: "guest", decidedBy: "speed" });
    // Level score inside 250ms × rounds margin → honest draw, nobody favoured.
    const margin = DUEL_RULES.tieToleranceMsPerRound * 5;
    expect(decideDuel({ correct: 2, correctMs: 6_000 + margin }, { correct: 2, correctMs: 6_000 }, 5)).toEqual({ outcome: "draw", decidedBy: "level" });
    // Symmetric: swapping seats swaps the winner (host has no tie advantage).
    expect(decideDuel({ correct: 2, correctMs: 6_000 }, { correct: 2, correctMs: 9_000 }, 5).outcome).toBe("host");
    expect(decideDuel({ correct: 0, correctMs: 0 }, { correct: 0, correctMs: 0 }, 3)).toEqual({ outcome: "draw", decidedBy: "level" });
  });

  it("climbs tiers evenly through each band within 0–5", () => {
    expect([0, 1, 2].map((i) => tierForRound("sprout", i, 3))).toEqual([0, 1, 2]);
    expect([0, 1, 2, 3, 4].map((i) => tierForRound("summit", i, 5))).toEqual([2, 3, 4, 4, 5]);
    expect(tierForRound("grove", 0, 1)).toBe(1);
  });

  it("rejects gear, score, or timing claims in requests (no gear advantage)", () => {
    const duelId = `duel_${"a".repeat(24)}`;
    expect(DuelActionSchema.safeParse({ action: "answer", duelId, round: 0, choice: 1 }).success).toBe(true);
    expect(DuelActionSchema.safeParse({ action: "answer", duelId, round: 0, choice: 1, tool: "astrolabe_staff" }).success).toBe(false);
    expect(DuelActionSchema.safeParse({ action: "answer", duelId, round: 0, choice: 1, elapsedMs: 1 }).success).toBe(false);
    expect(DuelActionSchema.safeParse({ action: "create", config: { rounds: 5, bonus: 2 } }).success).toBe(false);
    expect(DuelActionSchema.safeParse({ action: "create", config: { rounds: 4 } }).success).toBe(false);
    expect(DuelActionSchema.safeParse({ action: "answer", duelId: "duel_../../x", round: 0, choice: 1 }).success).toBe(false);
  });

  it("discloses only a first name", () => {
    expect(publicDuelName("Alice Keeper of the North")).toBe("Alice");
    expect(publicDuelName("   ")).toBe("Wayfarer");
  });

  it("ships dialect-neutral, idempotent DDL", async () => {
    expect(DUEL_SCHEMA_SQL).not.toMatch(/\bREAL\b|AUTOINCREMENT|SERIAL|datetime\(|now\(\)/i);
    await db.execBatch(DUEL_SCHEMA_SQL);
    await db.execBatch(DUEL_SCHEMA_SQL);
  });
});

describe("duel questions from the shared foundation bank", () => {
  it("yields four distinct numeric choices containing the answer for every tier", async () => {
    for (let tier = 0; tier <= 5; tier += 1) {
      for (let seed = 1; seed <= 400; seed += 7) {
        const q = await foundationDuelQuestion(tier, seed * 2_477);
        expect(q.choices).toHaveLength(4);
        expect(new Set(q.choices).size).toBe(4);
        expect(q.choices).toContain(q.answer);
        for (const c of q.choices) expect(c).toMatch(/^-?\d+$/);
      }
    }
  });

  it("keeps bank-provided choices and orders synthesized ones identically for a given seed", () => {
    const given = withDuelChoices({ prompt: "p", choices: ["3", "4"], answer: "4", explanation: "" }, 9);
    expect(given.choices).toEqual(["3", "4"]);
    expect(synthesizeNumericChoices("12", 42)).toEqual(synthesizeNumericChoices("12", 42));
    expect(synthesizeNumericChoices("twelve", 42)).toBeNull();
    expect(synthesizeNumericChoices("0", 5)!.every((c) => Number(c) >= 0)).toBe(true);
  });

  it("redraws a question seen earlier in the duel and keeps a valid fallback for a tiny bank", async () => {
    const svc = new DuelService(db, {
      now: () => clock,
      questions: (tier, seed) => ({ ...fakeQuestion(tier, seed), prompt: seed < 3 ? "First puzzle" : "Other puzzle" }),
      randomSeed: () => ++seedCounter,
    });
    const created = await svc.create(alice, { rounds: 3, roundSeconds: 15, band: "sprout" });
    await svc.join(bob, created.inviteCode!);
    clock += DUEL_RULES.leadInMs;
    for (const [index, prompt] of ["First puzzle", "Other puzzle", "Other puzzle"].entries()) {
      const [a, b] = await Promise.all([view(svc, alice), view(svc, bob)]);
      expect(a.currentRound?.prompt).toBe(prompt);
      expect(b.currentRound?.prompt).toBe(prompt);
      expect(a.currentRound?.choices).toEqual(b.currentRound?.choices);
      await svc.answer(alice, created.id, index, CORRECT);
      await svc.answer(bob, created.id, index, WRONG);
      clock += DUEL_RULES.betweenRoundsMs;
    }
    expect(issued.length).toBeLessThanOrEqual(7);
    expect((await view(svc, alice, created.id)).status).toBe("finished");
  });

  it("opens real verses through the default source", async () => {
    const svc = new DuelService(db, { now: () => clock });
    const created = await svc.create(alice, { rounds: 3, roundSeconds: 15, band: "summit" });
    await svc.join(bob, created.inviteCode!);
    clock += DUEL_RULES.leadInMs;
    const v = await view(svc, alice);
    expect(v.currentRound?.prompt?.length).toBeGreaterThan(5);
    expect(v.currentRound?.choices).toHaveLength(4);
  });
});

describe("duel lifecycle", () => {
  it("plays a full simultaneous, server-timed duel with accuracy-first scoring and minimal disclosure", async () => {
    const svc = service();
    const created = await svc.create(alice, { rounds: 3, roundSeconds: 15, band: "sprout" });
    expect(created.status).toBe("open");
    expect(created.role).toBe("host");
    expect(created.inviteCode).toHaveLength(8);
    for (const ch of created.inviteCode!) expect(INVITE_CODE_ALPHABET).toContain(ch);
    expect(issued).toHaveLength(0); // no question exists before a rival joins

    expect((await svc.getLobby(bob)).duel).toBeNull();

    const joined = await svc.join(bob, formatInviteCode(created.inviteCode!).toLowerCase());
    expect(joined.status).toBe("active");
    expect(joined.role).toBe("guest");
    expect(joined.inviteCode).toBeNull();
    expect(joined.rival.name).toBe("Alice");
    expect(joined.currentRound?.phase).toBe("countdown");
    expect(joined.currentRound?.prompt).toBeNull();
    expect(joined.currentRound?.choices).toBeNull();

    // Nobody may answer during the countdown.
    await expectDomain(svc.answer(alice, created.id, 0, CORRECT), 409, "ROUND_NOT_OPEN");

    clock += DUEL_RULES.leadInMs;
    const aOpen = await view(svc, alice);
    const bOpen = await view(svc, bob);
    expect(aOpen.currentRound?.phase).toBe("open");
    expect(aOpen.currentRound?.prompt).toBe(bOpen.currentRound?.prompt); // identical verse for both
    expect(aOpen.currentRound?.choices).toEqual(bOpen.currentRound?.choices);
    // No seed, answer, or account identifiers leak while the verse is open.
    const openJson = JSON.stringify(await svc.getLobby(bob));
    expect(openJson).not.toMatch(/seed|"answer"|answerIndex|alice@|bob@|usr_/);
    expect(openJson).not.toContain(alice.id);

    clock += 2_000;
    await svc.answer(alice, created.id, 0, CORRECT);
    const bSees = await view(svc, bob);
    expect(bSees.currentRound?.rivalAnswered).toBe(true);
    expect(bSees.currentRound?.yourChoice).toBeNull();
    expect(JSON.stringify(bSees)).not.toMatch(/rivalChoice/);
    await expectDomain(svc.answer(alice, created.id, 0, WRONG), 409, "ALREADY_ANSWERED");

    clock += 3_000;
    await svc.answer(bob, created.id, 0, WRONG); // both answered → verse seals immediately
    let a = await view(svc, alice);
    expect(a.rounds).toHaveLength(1);
    expect(a.rounds[0]).toMatchObject({ index: 0, yourChoice: CORRECT, yourCorrect: true, yourMs: 2_000, rivalCorrect: false, rivalMs: null, answerIndex: 0 });
    expect(a.currentRound).toMatchObject({ index: 1, phase: "countdown", prompt: null });
    const b0 = (await view(svc, bob)).rounds[0];
    expect(b0).toMatchObject({ yourChoice: WRONG, yourCorrect: false, rivalCorrect: true, rivalMs: 2_000 });
    await expectDomain(svc.answer(bob, created.id, 0, CORRECT), 409, "ROUND_CLOSED");

    // Verse II: both correct, Bob faster.
    clock += DUEL_RULES.betweenRoundsMs + 3_000;
    await svc.answer(alice, created.id, 1, CORRECT);
    clock -= 2_000; // (simulate Bob having answered earlier on the server clock)
    await svc.answer(bob, created.id, 1, CORRECT);
    clock += 2_000;

    // Verse III: nobody answers; the server seals it when the window closes.
    a = await view(svc, alice);
    expect(a.currentRound?.index).toBe(2);
    clock += DUEL_RULES.betweenRoundsMs + 15_000;
    a = await view(svc, alice, created.id);
    expect(a.status).toBe("finished");
    expect(a.rounds).toHaveLength(3);
    expect(a.you).toMatchObject({ correct: 2 });
    expect(a.rival).toMatchObject({ correct: 1 });
    expect(a.result).toEqual({ outcome: "win", decidedBy: "accuracy", reason: "finished" });
    const b = await view(svc, bob, created.id);
    expect(b.result).toEqual({ outcome: "loss", decidedBy: "accuracy", reason: "finished" });

    // Each verse drew a fresh seed and climbed the sprout band.
    expect(issued.map((q) => q.tier)).toEqual([0, 1, 2]);
    expect(new Set(issued.map((q) => q.seed)).size).toBe(3);

    // Seats released: both can duel again, and the record shows up in recent history.
    const lobbyA = await svc.getLobby(alice);
    expect(lobbyA.duel).toBeNull();
    expect(lobbyA.recent[0]).toMatchObject({ id: created.id, outcome: "win", yourCorrect: 2, rivalCorrect: 1, rivalName: "Bob" });
    await svc.create(bob, { rounds: 3, roundSeconds: 20, band: "grove" });
  });

  it("measures time on the server and rejects answers at or after the close", async () => {
    const { svc, duelId } = await startDuel(3, 15);
    clock += DUEL_RULES.leadInMs + 14_999;
    await expectDomain(svc.answer(alice, duelId, 0, 9), 400, "CHOICE_OUT_OF_RANGE");
    clock += 1; // exactly at close on the server clock
    await expectDomain(svc.answer(alice, duelId, 0, CORRECT), 409, "ROUND_CLOSED");
    const sealed = await view(svc, alice, duelId);
    expect(sealed.rounds[0]).toMatchObject({ yourChoice: null, yourCorrect: false, yourMs: null });
  });

  it("resumes a live duel from a fresh service instance (page reload)", async () => {
    const { duelId } = await startDuel();
    clock += DUEL_RULES.leadInMs + 1_000;
    await service().answer(bob, duelId, 0, WRONG);
    const resumed = await view(service(), bob);
    expect(resumed.id).toBe(duelId);
    expect(resumed.currentRound).toMatchObject({ index: 0, yourChoice: WRONG, phase: "open" });
  });
});

describe("duel concurrency (atomic conditional SQL)", () => {
  it("lets exactly one of two racing rivals claim an invite", async () => {
    const svc = service();
    const created = await svc.create(alice, { rounds: 3, roundSeconds: 15, band: "grove" });
    const results = await Promise.allSettled([svc.join(bob, created.inviteCode!), service().join(cara, created.inviteCode!)]);
    const won = results.filter((r) => r.status === "fulfilled");
    const lost = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect((lost[0].reason as DomainError).code).toBe("INVITE_NOT_FOUND");
    const rounds = await db.query("SELECT round_index FROM duel_rounds WHERE duel_id = ?", [created.id]);
    expect(rounds).toHaveLength(1);
    // The loser's seat was released, so they can host their own duel.
    const row = await db.queryOne<{ guest_user_id: string }>("SELECT guest_user_id FROM duels WHERE id = ?", [created.id]);
    expect([bob.id, cara.id]).toContain(row!.guest_user_id);
    const loser = row!.guest_user_id === bob.id ? cara : bob;
    await expect(svc.create(loser, { rounds: 3, roundSeconds: 15, band: "grove" })).resolves.toMatchObject({ status: "open" });
  });

  it("seals a verse and opens the next exactly once under concurrent answers and polls", async () => {
    const { svc, duelId } = await startDuel(5, 20);
    clock += DUEL_RULES.leadInMs + 1_500;
    await Promise.all([
      svc.answer(alice, duelId, 0, CORRECT),
      service().answer(bob, duelId, 0, CORRECT),
      svc.getLobby(alice),
      svc.getLobby(bob),
      svc.advance(duelId),
      service().advance(duelId),
      service().advance(duelId),
    ]);
    const rounds = await db.query<{ round_index: number; resolved_at: string | null }>(
      "SELECT round_index, resolved_at FROM duel_rounds WHERE duel_id = ? ORDER BY round_index",
      [duelId],
    );
    expect(rounds.map((r) => Number(r.round_index))).toEqual([0, 1]);
    expect(rounds[0].resolved_at).not.toBeNull();
    expect(rounds[1].resolved_at).toBeNull();
    const duel = await db.queryOne<{ current_round: number }>("SELECT current_round FROM duels WHERE id = ?", [duelId]);
    expect(Number(duel!.current_round)).toBe(1);
  });

  it("accepts only one of two simultaneous submissions from the same wayfarer", async () => {
    const { svc, duelId } = await startDuel();
    clock += DUEL_RULES.leadInMs + 500;
    const results = await Promise.allSettled([svc.answer(alice, duelId, 0, 2), service().answer(alice, duelId, 0, 3)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect((rejected.reason as DomainError).code).toBe("ALREADY_ANSWERED");
    const row = await db.queryOne<{ host_choice: number }>("SELECT host_choice FROM duel_rounds WHERE duel_id = ? AND round_index = 0", [duelId]);
    const winner = results.findIndex((r) => r.status === "fulfilled");
    expect(Number(row!.host_choice)).toBe(winner === 0 ? 2 : 3);
  });

  it("refuses answers written into a seat the caller does not occupy, even at the SQL layer", async () => {
    const { duelId } = await startDuel();
    clock += DUEL_RULES.leadInMs + 500;
    const now = new Date(clock).toISOString();
    const base = { duelId, index: 0, choice: 0, elapsedMs: 1, correct: true, now };
    expect(await recordAnswer(db, { ...base, role: "host", userId: cara.id })).toBe(false);
    expect(await recordAnswer(db, { ...base, role: "guest", userId: alice.id })).toBe(false);
    expect(await recordAnswer(db, { ...base, role: "host", userId: alice.id })).toBe(true);
    expect(await recordAnswer(db, { ...base, role: "host", userId: alice.id })).toBe(false);
  });

  it("prevents a wayfarer from holding two live duels, even when creating concurrently", async () => {
    const svc = service();
    const results = await Promise.allSettled([
      svc.create(alice, { rounds: 3, roundSeconds: 15, band: "grove" }),
      service().create(alice, { rounds: 5, roundSeconds: 20, band: "summit" }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const live = await db.query("SELECT id FROM duels WHERE host_user_id = ? AND status = 'open'", [alice.id]);
    expect(live).toHaveLength(1);
    await expectDomain(svc.create(alice, { rounds: 3, roundSeconds: 15, band: "grove" }), 409, "ALREADY_IN_DUEL");
  });
});

describe("duel access, expiry, abandon & cleanup", () => {
  it("hides duels from non-participants and blocks self-joins", async () => {
    const svc = service();
    const created = await svc.create(alice, { rounds: 3, roundSeconds: 15, band: "grove" });
    await expectDomain(svc.join(alice, created.inviteCode!), 409, "CANNOT_JOIN_OWN");
    await svc.join(bob, created.inviteCode!);
    await expectDomain(svc.getLobby(cara, created.id), 404, "DUEL_NOT_FOUND");
    await expectDomain(svc.answer(cara, created.id, 0, 0), 404, "DUEL_NOT_FOUND");
    await expectDomain(svc.abandon(cara, created.id), 404, "DUEL_NOT_FOUND");
    await expectDomain(svc.getLobby(cara, "duel_nope"), 404, "DUEL_NOT_FOUND");
    // The burned code cannot be reused.
    await expectDomain(svc.join(cara, created.inviteCode!), 404, "INVITE_NOT_FOUND");
  });

  it("lapses unanswered invites and frees the host", async () => {
    const svc = service();
    const created = await svc.create(alice, { rounds: 3, roundSeconds: 15, band: "grove" });
    clock += DUEL_RULES.inviteTtlMs + 1;
    await expectDomain(svc.join(bob, created.inviteCode!), 404, "INVITE_NOT_FOUND");
    const lapsed = await view(svc, alice, created.id);
    expect(lapsed.result).toEqual({ outcome: null, decidedBy: null, reason: "expired" });
    expect(lapsed.inviteCode).toBeNull();
    await expect(svc.create(alice, { rounds: 3, roundSeconds: 15, band: "grove" })).resolves.toMatchObject({ status: "open" });
  });

  it("lapses an active duel when both wayfarers walk away", async () => {
    const { svc, duelId } = await startDuel(3, 15);
    clock += DUEL_RULES.leadInMs + 15_000 + DUEL_RULES.idleGraceMs + 1;
    const after = await view(svc, bob, duelId);
    expect(after.status).toBe("expired");
    expect(after.result?.outcome).toBeNull();
  });

  it("awards a forfeit to the rival when a wayfarer abandons, and cancels open challenges", async () => {
    const { svc, duelId } = await startDuel();
    const left = await svc.abandon(bob, duelId);
    expect(left.result).toEqual({ outcome: "loss", decidedBy: "forfeit", reason: "abandoned" });
    expect((await view(svc, alice, duelId)).result).toEqual({ outcome: "win", decidedBy: "forfeit", reason: "abandoned" });
    await expectDomain(svc.abandon(alice, duelId), 409, "DUEL_NOT_ACTIVE");

    const open = await svc.create(cara, { rounds: 3, roundSeconds: 15, band: "grove" });
    const cancelled = await svc.abandon(cara, open.id);
    expect(cancelled.result).toEqual({ outcome: null, decidedBy: null, reason: "cancelled" });
    await expectDomain(svc.join(bob, open.inviteCode!), 404, "INVITE_NOT_FOUND");
  });

  it("purges sealed duels and their verses after the retention window", async () => {
    const { svc, duelId } = await startDuel();
    await svc.abandon(alice, duelId);
    clock += DUEL_RULES.retentionMs + 1;
    const result = await svc.purge();
    expect(result.deleted).toBe(1);
    expect(await db.query("SELECT 1 FROM duels WHERE id = ?", [duelId])).toHaveLength(0);
    expect(await db.query("SELECT 1 FROM duel_rounds WHERE duel_id = ?", [duelId])).toHaveLength(0);
    expect(await db.query("SELECT 1 FROM duel_seats")).toHaveLength(0);
  });

  it("rate-limits invite guessing per account", async () => {
    const svc = service();
    for (let i = 0; i < DUEL_RULES.joinAttemptsPerWindow; i += 1) {
      await expectDomain(svc.join(cara, "ZZZZ-ZZZZ"), 404, "INVITE_NOT_FOUND");
    }
    await expectDomain(service().join(cara, "ZZZZ-ZZZZ"), 429, "RATE_LIMITED");
    await expectDomain(service().join(alice, "ZZZZ-ZZZZ"), 404, "INVITE_NOT_FOUND");
    clock += DUEL_RULES.joinWindowMs;
    await expectDomain(service().join(cara, "ZZZZ-ZZZZ"), 404, "INVITE_NOT_FOUND");
  });
});
