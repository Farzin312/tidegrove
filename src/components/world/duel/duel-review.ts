import { CHAPTERS } from "@/contracts/starfall";
import type { DuelRoundResultView } from "@/contracts/duel";

/**
 * Duel verses come from the shared foundation bank by tier. Each tier is the bank a solo
 * chapter falls back to — keep this order in step with `foundationQuestion` in
 * src/domain/learning-turn.ts (guarded by duel-review.test.ts).
 */
export const TIER_TOPICS = ["pier", "bells", "wings", "crown", "tides", "stars"] as const;

export interface PracticeSuggestion {
  topic: string;
  skill: string;
  misses: number;
}

export interface DuelReview {
  total: number;
  /** Zero-based verse indices the viewer missed or left unanswered. */
  missed: number[];
  unanswered: number;
  /** Weakest chapters first: most misses, then the more basic tier. */
  practice: PracticeSuggestion[];
}

export function topicForTier(tier: number): string | null {
  return TIER_TOPICS[tier] ?? null;
}

/** Review only the viewer's own sealed verses. Never reads rival choices. */
export function reviewDuel(rounds: DuelRoundResultView[], limit = 2): DuelReview {
  const misses = rounds.filter((r) => !r.yourCorrect);
  const byTopic = new Map<string, PracticeSuggestion & { tier: number }>();
  for (const r of misses) {
    const topic = topicForTier(r.tier);
    const skill = topic ? CHAPTERS.find((c) => c.id === topic)?.skill : undefined;
    if (!topic || !skill) continue;
    const entry = byTopic.get(topic) ?? { topic, skill, misses: 0, tier: r.tier };
    entry.misses += 1;
    byTopic.set(topic, entry);
  }
  const practice = [...byTopic.values()]
    .sort((a, b) => b.misses - a.misses || a.tier - b.tier)
    .slice(0, limit)
    .map(({ topic, skill, misses: count }) => ({ topic, skill, misses: count }));
  return {
    total: rounds.length,
    missed: misses.map((r) => r.index),
    unanswered: misses.filter((r) => r.yourChoice === null).length,
    practice,
  };
}
