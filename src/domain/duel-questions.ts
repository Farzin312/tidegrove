/**
 * Question source for Knowledge Duels: the shared foundation question bank
 * (tier 0–5, arithmetic through algebra & computing; numeric-string answers).
 * Loaded lazily so the duel engine stays injectable and testable.
 *
 * The bank may return free-response items (empty `choices`). Duels are timed multiple choice,
 * so plausible numeric distractors are synthesized from the answer and shuffled with a PRNG keyed
 * on the (server-secret) seed — both wayfarers see the same order.
 */
export interface DuelQuestion {
  prompt: string;
  choices: string[];
  answer: string;
  hint?: string;
  explanation: string;
}

export type DuelQuestionSource = (tier: number, seed: number) => DuelQuestion | Promise<DuelQuestion>;

const DUEL_CHOICE_COUNT = 4;

function prng(seed: number): () => number {
  let a = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Returns four distinct numeric choices (answer included) or null if the answer is not numeric. */
export function synthesizeNumericChoices(answer: string, seed: number): string[] | null {
  const n = Number(answer);
  if (!answer.trim() || !Number.isFinite(n) || !Number.isInteger(n)) return null;
  const rand = prng(seed);
  const near = [n + 1, n - 1, n + 2, n - 2];
  const far = [n + 10, n - 10, n * 2, Math.floor(n / 2), n + 5, n - 5, n + 3, n * 3];
  const pool: number[] = [];
  const push = (v: number) => {
    if (Number.isInteger(v) && (v >= 0 || n < 0) && v !== n && !pool.includes(v)) pool.push(v);
  };
  // One or two close neighbours (catch off-by-one slips), the rest from typical mistakes.
  const shuffledNear = shuffle(near, rand);
  shuffledNear.slice(0, 2).forEach(push);
  shuffle(far, rand).forEach(push);
  shuffledNear.slice(2).forEach(push);
  for (let k = 4; pool.length < DUEL_CHOICE_COUNT - 1; k += 1) push(n + k);
  return shuffle([String(n), ...pool.slice(0, DUEL_CHOICE_COUNT - 1).map(String)], rand);
}

/** Ensures a question carries a usable choice list. */
export function withDuelChoices(q: DuelQuestion, seed: number): DuelQuestion {
  const answer = String(q.answer ?? "").trim();
  const given = Array.isArray(q.choices) ? q.choices.map((c) => String(c).trim()) : [];
  if (given.length >= 2 && given.includes(answer)) return { ...q, answer, choices: given };
  return { ...q, answer, choices: synthesizeNumericChoices(answer, seed) ?? [] };
}

export const foundationDuelQuestion: DuelQuestionSource = async (tier, seed) => {
  const { foundationQuestion } = await import("./star-questions");
  return withDuelChoices(foundationQuestion(tier, seed), seed);
};
