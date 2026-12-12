import { z } from "zod";

/**
 * Tidegrove Knowledge Duels — private, two-account, server-authoritative quiz duels.
 *
 * Laws (enforced by the server, mirrored here as pure, testable contracts):
 *  - Both wayfarers receive the identical question and the identical server-timed window.
 *  - Accuracy first: the most correct answers wins. Speed only breaks a level score, and only
 *    when the gap exceeds a per-round fairness margin; otherwise the duel is honestly drawn.
 *  - No gear advantage: cosmetics, unlocks, tools, and wallet never enter scoring.
 *  - Minimal disclosure: a rival sees only a short display name, whether you have answered,
 *    and (after a round is sealed) whether you were correct and how quickly. Never your choice,
 *    account id, email, island, the question seed, or the answer before the round seals.
 */

export const DUEL_STATUSES = ["open", "active", "finished", "abandoned", "expired", "cancelled"] as const;
export type DuelStatus = (typeof DUEL_STATUSES)[number];
export const LIVE_DUEL_STATUSES = ["open", "active"] as const satisfies readonly DuelStatus[];

export type DuelRole = "host" | "guest";
export type DuelBand = "sprout" | "grove" | "summit";
export type DuelOutcomeSide = "host" | "guest" | "draw";
export type DuelDecidedBy = "accuracy" | "speed" | "level" | "forfeit";
export type DuelEndReason = "finished" | "abandoned" | "expired" | "cancelled";

export const DUEL_RULES = {
  /** An unanswered invite code lapses after this long. */
  inviteTtlMs: 10 * 60_000,
  /** Countdown before the first verse opens once the rival joins. */
  leadInMs: 4_000,
  /** Reveal + countdown pause between sealed verse and next verse. */
  betweenRoundsMs: 6_000,
  /** If nobody checks in this long after a verse closes, both wayfarers left: the duel lapses. */
  idleGraceMs: 90_000,
  /** Absolute lifetime of any duel. */
  hardCapMs: 60 * 60_000,
  /** Sealed duels are purged after this long. */
  retentionMs: 14 * 24 * 60 * 60_000,
  /** Level scores are only split by speed when total correct-answer time differs by more than this per verse. */
  tieToleranceMsPerRound: 250,
  roundOptions: [3, 5, 7] as const,
  secondOptions: [15, 20, 30] as const,
  minChoices: 2,
  maxChoices: 6,
  joinAttemptsPerWindow: 20,
  joinWindowMs: 10 * 60_000,
} as const;

export const DUEL_BANDS: Record<DuelBand, { label: string; minTier: number; maxTier: number; blurb: string }> = {
  sprout: { label: "Sprout", minTier: 0, maxTier: 2, blurb: "Arithmetic through fractions" },
  grove: { label: "Grove", minTier: 1, maxTier: 4, blurb: "Number sense into early algebra" },
  summit: { label: "Summit", minTier: 2, maxTier: 5, blurb: "Algebra and computing" },
};

/** Tier for verse `index` in a duel of `roundCount` verses: an even climb across the band. */
export function tierForRound(band: DuelBand, index: number, roundCount: number): number {
  const { minTier, maxTier } = DUEL_BANDS[band];
  if (roundCount <= 1) return minTier;
  const t = minTier + Math.round(((maxTier - minTier) * index) / (roundCount - 1));
  return Math.max(0, Math.min(5, t));
}

/* ── Invite codes ─────────────────────────────────────────────────────────── */

/** Unambiguous alphabet (no I, L, O, U, 0, 1). 8 symbols ≈ 39 bits, single-use, 10-minute life. */
export const INVITE_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789";
export const INVITE_CODE_LENGTH = 8;

export function normalizeInviteCode(raw: string): string | null {
  const cleaned = raw.toUpperCase().replace(/[\s-]/g, "");
  if (cleaned.length !== INVITE_CODE_LENGTH) return null;
  for (const ch of cleaned) {
    if (!INVITE_CODE_ALPHABET.includes(ch)) return null;
  }
  return cleaned;
}

export function formatInviteCode(code: string): string {
  return code.length === INVITE_CODE_LENGTH ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

export const DUEL_ID_PATTERN = /^duel_[a-f0-9]{24}$/;

/** Minimal public name: first word of the display name, trimmed. */
export function publicDuelName(displayName: string | null | undefined): string {
  const first = (displayName ?? "").trim().split(/\s+/)[0] ?? "";
  const clean = first.replace(/[\u0000-\u001f<>]/g, "").slice(0, 24);
  return clean || "Wayfarer";
}

/* ── Request schemas (strict: unknown fields such as gear or score claims are rejected) ── */

const DuelIdSchema = z.string().regex(DUEL_ID_PATTERN, "Unknown duel.");

export const DuelConfigSchema = z
  .object({
    rounds: z.union([z.literal(3), z.literal(5), z.literal(7)]).default(5),
    roundSeconds: z.union([z.literal(15), z.literal(20), z.literal(30)]).default(20),
    band: z.enum(["sprout", "grove", "summit"]).default("grove"),
  })
  .strict();
export type DuelConfig = z.infer<typeof DuelConfigSchema>;

export const DuelActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), config: DuelConfigSchema.default({}) }).strict(),
  z.object({ action: z.literal("join"), code: z.string().trim().min(4).max(24) }).strict(),
  z
    .object({
      action: z.literal("answer"),
      duelId: DuelIdSchema,
      round: z.number().int().min(0).max(6),
      choice: z.number().int().min(0).max(DUEL_RULES.maxChoices - 1),
    })
    .strict(),
  z.object({ action: z.literal("abandon"), duelId: DuelIdSchema }).strict(),
]);
export type DuelAction = z.infer<typeof DuelActionSchema>;

/* ── Server records (never sent to clients directly) ─────────────────────── */

export interface DuelRecord {
  id: string;
  status: DuelStatus;
  hostUserId: string;
  guestUserId: string | null;
  hostName: string;
  guestName: string | null;
  inviteCode: string | null;
  inviteExpiresAt: string;
  expiresAt: string;
  roundCount: number;
  roundMs: number;
  band: DuelBand;
  currentRound: number;
  outcome: DuelOutcomeSide | null;
  decidedBy: DuelDecidedBy | null;
  abandonedBy: DuelRole | null;
  hostCorrect: number;
  guestCorrect: number;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface DuelSeatAnswer {
  choice: number | null;
  elapsedMs: number | null;
  correct: boolean | null;
}

/** A verse as stored. The generator seed is deliberately absent from this shape. */
export interface DuelRoundRecord {
  duelId: string;
  index: number;
  tier: number;
  prompt: string;
  choices: string[];
  answer: string;
  explanation: string;
  opensAt: string;
  closesAt: string;
  resolvedAt: string | null;
  host: DuelSeatAnswer;
  guest: DuelSeatAnswer;
}

/* ── Scoring ──────────────────────────────────────────────────────────────── */

export interface DuelTally {
  correct: number;
  /** Sum of server-measured elapsed ms across correct answers only. */
  correctMs: number;
}

export function tallyRounds(rounds: DuelRoundRecord[]): { host: DuelTally; guest: DuelTally } {
  const host: DuelTally = { correct: 0, correctMs: 0 };
  const guest: DuelTally = { correct: 0, correctMs: 0 };
  for (const r of rounds) {
    if (!r.resolvedAt) continue;
    if (r.host.correct) {
      host.correct += 1;
      host.correctMs += r.host.elapsedMs ?? 0;
    }
    if (r.guest.correct) {
      guest.correct += 1;
      guest.correctMs += r.guest.elapsedMs ?? 0;
    }
  }
  return { host, guest };
}

export function decideDuel(
  host: DuelTally,
  guest: DuelTally,
  roundCount: number,
): { outcome: DuelOutcomeSide; decidedBy: DuelDecidedBy } {
  if (host.correct !== guest.correct) {
    return { outcome: host.correct > guest.correct ? "host" : "guest", decidedBy: "accuracy" };
  }
  if (host.correct === 0) return { outcome: "draw", decidedBy: "level" };
  const margin = DUEL_RULES.tieToleranceMsPerRound * Math.max(1, roundCount);
  const gap = host.correctMs - guest.correctMs;
  if (Math.abs(gap) <= margin) return { outcome: "draw", decidedBy: "level" };
  return { outcome: gap < 0 ? "host" : "guest", decidedBy: "speed" };
}

/* ── Client views (the only duel shapes that ever leave the server) ───────── */

export type DuelRoundPhase = "countdown" | "open" | "sealing";

export interface DuelCurrentRoundView {
  index: number;
  tier: number;
  phase: DuelRoundPhase;
  opensAt: string;
  closesAt: string;
  /** Null until the verse opens on the server clock. */
  prompt: string | null;
  choices: string[] | null;
  yourChoice: number | null;
  rivalAnswered: boolean;
}

export interface DuelRoundResultView {
  index: number;
  tier: number;
  prompt: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
  yourChoice: number | null;
  yourCorrect: boolean;
  yourMs: number | null;
  rivalCorrect: boolean;
  /** Only disclosed when the rival was correct. */
  rivalMs: number | null;
}

export interface DuelView {
  id: string;
  status: DuelStatus;
  role: DuelRole;
  inviteCode: string | null;
  inviteExpiresAt: string | null;
  config: { rounds: number; roundSeconds: number; band: DuelBand };
  you: { name: string } & DuelTally;
  rival: { name: string | null } & DuelTally;
  currentRound: DuelCurrentRoundView | null;
  rounds: DuelRoundResultView[];
  /** Outcome is null when the duel lapsed or was withdrawn before anyone could win. */
  result: null | { outcome: "win" | "loss" | "draw" | null; decidedBy: DuelDecidedBy | null; reason: DuelEndReason };
}

export interface DuelSummaryView {
  id: string;
  endedAt: string;
  reason: DuelEndReason;
  outcome: "win" | "loss" | "draw" | null;
  rivalName: string | null;
  yourCorrect: number;
  rivalCorrect: number;
  rounds: number;
}

export interface DuelLobbyView {
  serverNow: string;
  duel: DuelView | null;
  recent: DuelSummaryView[];
}

export function isLiveDuel(status: DuelStatus): boolean {
  return status === "open" || status === "active";
}

export function duelRoleOf(duel: DuelRecord, userId: string): DuelRole | null {
  if (duel.hostUserId === userId) return "host";
  if (duel.guestUserId !== null && duel.guestUserId === userId) return "guest";
  return null;
}

function sideToResult(outcome: DuelOutcomeSide | null, role: DuelRole): "win" | "loss" | "draw" | null {
  if (!outcome) return null;
  if (outcome === "draw") return "draw";
  return outcome === role ? "win" : "loss";
}

function endReason(status: DuelStatus): DuelEndReason | null {
  return status === "finished" || status === "abandoned" || status === "expired" || status === "cancelled" ? status : null;
}

/**
 * Pure, disclosure-safe projection of a duel for one participant.
 * Returns null for non-participants.
 */
export function buildDuelView(duel: DuelRecord, rounds: DuelRoundRecord[], viewerUserId: string, nowMs: number): DuelView | null {
  const role = duelRoleOf(duel, viewerUserId);
  if (!role) return null;
  const rivalRole: DuelRole = role === "host" ? "guest" : "host";
  const tally = tallyRounds(rounds);

  const results: DuelRoundResultView[] = rounds
    .filter((r) => r.resolvedAt !== null)
    .sort((a, b) => a.index - b.index)
    .map((r) => {
      const mine = r[role];
      const theirs = r[rivalRole];
      return {
        index: r.index,
        tier: r.tier,
        prompt: r.prompt,
        choices: [...r.choices],
        answerIndex: r.choices.indexOf(r.answer),
        explanation: r.explanation,
        yourChoice: mine.choice,
        yourCorrect: mine.correct === true,
        yourMs: mine.choice === null ? null : mine.elapsedMs,
        rivalCorrect: theirs.correct === true,
        rivalMs: theirs.correct === true ? theirs.elapsedMs : null,
      };
    });

  let currentRound: DuelCurrentRoundView | null = null;
  if (duel.status === "active") {
    const r = rounds.find((x) => x.index === duel.currentRound);
    if (r && r.resolvedAt === null) {
      const opened = nowMs >= Date.parse(r.opensAt);
      const closed = nowMs >= Date.parse(r.closesAt);
      currentRound = {
        index: r.index,
        tier: r.tier,
        phase: !opened ? "countdown" : closed ? "sealing" : "open",
        opensAt: r.opensAt,
        closesAt: r.closesAt,
        prompt: opened ? r.prompt : null,
        choices: opened ? [...r.choices] : null,
        yourChoice: r[role].choice,
        rivalAnswered: r[rivalRole].choice !== null,
      };
    }
  }

  const reason = endReason(duel.status);
  return {
    id: duel.id,
    status: duel.status,
    role,
    inviteCode: role === "host" && duel.status === "open" ? duel.inviteCode : null,
    inviteExpiresAt: duel.status === "open" ? duel.inviteExpiresAt : null,
    config: { rounds: duel.roundCount, roundSeconds: Math.round(duel.roundMs / 1000), band: duel.band },
    you: { name: role === "host" ? duel.hostName : (duel.guestName ?? "Wayfarer"), ...tally[role] },
    rival: { name: rivalRole === "host" ? duel.hostName : duel.guestName, ...tally[rivalRole] },
    currentRound,
    rounds: results,
    result: reason ? { outcome: sideToResult(duel.outcome, role), decidedBy: duel.decidedBy, reason } : null,
  };
}

export function buildDuelSummary(duel: DuelRecord, viewerUserId: string): DuelSummaryView | null {
  const role = duelRoleOf(duel, viewerUserId);
  const reason = endReason(duel.status);
  if (!role || !reason) return null;
  return {
    id: duel.id,
    endedAt: duel.finishedAt ?? duel.updatedAt,
    reason,
    outcome: sideToResult(duel.outcome, role),
    rivalName: role === "host" ? duel.guestName : duel.hostName,
    yourCorrect: role === "host" ? duel.hostCorrect : duel.guestCorrect,
    rivalCorrect: role === "host" ? duel.guestCorrect : duel.hostCorrect,
    rounds: duel.roundCount,
  };
}
