"use client";

import type { DuelRoundResultView } from "@/contracts/duel";
import { roman } from "./duel-client";
import { reviewDuel } from "./duel-review";

function list(items: string[]): string {
  return items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function timeouts(unanswered: number, missed: number): string {
  if (!unanswered) return "";
  if (unanswered === missed) return missed === 1 ? " It ran out of time." : " All ran out of time.";
  return unanswered === 1 ? " One ran out of time." : ` ${unanswered} ran out of time.`;
}

/** Own-mistake review and a hand-off to a short solo practice set. Rival answers never appear here. */
export function DuelReview({ rounds, onPractice }: { rounds: DuelRoundResultView[]; onPractice?: (topic: string) => void }) {
  const review = reviewDuel(rounds);
  if (review.total === 0) return null;
  if (review.missed.length === 0) {
    return (
      <p className="dh-review dh-note" data-review="clean">
        Every verse correct. Nothing to review.
      </p>
    );
  }
  const verses = list(review.missed.map((i) => roman(i + 1)));
  const timedOut = timeouts(review.unanswered, review.missed.length);
  const skills = list(review.practice.map((p) => p.skill.toLowerCase()));
  return (
    <section className="dh-review" data-review="misses" aria-labelledby="dh-review-title">
      <h4 id="dh-review-title" className="dh-review-title">
        Review your misses
      </h4>
      <p className="dh-note">
        {review.missed.length === 1 ? "Verse" : "Verses"} {verses}.{timedOut} The working is open below.
      </p>
      {review.practice.length > 0 ? (
        onPractice ? (
          <div className="dh-actions">
            {review.practice.map((p) => (
              <button key={p.topic} type="button" className="dh-btn" data-practice-topic={p.topic} onClick={() => onPractice(p.topic)}>
                Practise {p.skill.toLowerCase()}
              </button>
            ))}
            <span className="dh-note">Three Foundations problems, outside your story.</span>
          </div>
        ) : (
          <p className="dh-note" data-practice="unavailable">
            Practise {skills} once your current story trial ends.
          </p>
        )
      ) : null}
    </section>
  );
}
