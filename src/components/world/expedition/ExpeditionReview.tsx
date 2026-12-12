"use client";

import { summarize, working, type Step } from "./expedition-review";

const join = (values: number[], unit: string) => values.map((v) => `${v} ${unit}`.trim()).join(", ");

/** The player's own steps this session. Partner answers are never recorded or shown. */
export function TeamReview({ steps }: { steps: Step[] }) {
  const { solved, independent, revisit } = summarize(steps);
  if (!solved) return null;
  return (
    <section className="pair-review" aria-labelledby="pair-review-title">
      <h3 id="pair-review-title">Your part</h3>
      <p>
        {solved} {solved === 1 ? "step" : "steps"} solved · {independent} on your own, first try.
      </p>
      {revisit.length > 0 && (
        <ol>
          {revisit.map((s) => (
            <li key={s.key} data-step={s.wrong.length ? "missed" : "clued"}>
              <span className="pair-review-step">
                Turn {s.turn} · {s.phase === "find" ? "Reading" : "Check"}
              </span>
              <p>{s.prompt}</p>
              <small>
                {s.wrong.length ? `You tried ${join(s.wrong, s.unit)}. ` : "Solved with your partner’s clue. "}
                {s.answer === null ? "Not finished." : s.wrong.length ? `${join([s.answer], s.unit)} was right.` : ""}
              </small>
              {s.feedback && (
                <details>
                  <summary>Working</summary>
                  <p>{working(s.feedback)}</p>
                </details>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
