import type { ReactNode, Ref } from "react";
import type { DeskExercise, DeskResponse } from "@/contracts/study-desk";
import { checkSummary, reviewSummary, verdictCue } from "./desk-flow";

interface Props {
  card: DeskExercise;
  checked?: DeskResponse;
  finished?: boolean;
  review: boolean[];
  toggle: (index: number) => void;
  busy: boolean;
  error: string;
  reward?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

/** Worked maths stays one tap away, in one place, after the learner has had a go. */
function Solution({ card, checked, open }: { card: DeskExercise; checked: DeskResponse; open: string }) {
  const results = checked.results ?? [];
  const steps = results.length > 1;
  return <details className="desk-solution">
    <summary>{open}</summary>
    {steps ? <ol>
      {results.map((part, index) => <li key={index}>
        {card.parts[index]?.prompt && <span>{card.parts[index].prompt}</span>}
        {card.parts[index]?.kind === "choice" ? <strong>{part.reference}</strong> : <code>{part.reference}</code>}
        {part.explanation && <p>{part.explanation}</p>}
      </li>)}
    </ol> : results[0] && <div>
      <code>{results[0].reference}</code>
      {results[0].explanation && <p>{results[0].explanation}</p>}
    </div>}
    {checked.note && <p className="desk-insight">{checked.note}</p>}
  </details>;
}

export function DeskFeedback({ card, checked, finished, review, toggle, busy, error, reward, ref }: Props) {
  const comparison = checked?.comparison;
  const summary = checked?.results && checkSummary(checked.results);
  const self = comparison && reviewSummary(comparison.criteria, review);
  const tone = summary?.tone ?? (finished ? "correct" : comparison ? "review" : undefined);
  return <div className="desk-feedback" tabIndex={-1} ref={ref} aria-live="polite" data-tone={tone}>
    {error && <p className="sf-error" role="alert">{error}</p>}
    {summary && <>
      <p className="desk-verdict">
        <span aria-hidden="true">{verdictCue[summary.tone === "correct" ? "correct" : "miss"].mark}</span>
        <strong>{summary.title}</strong>
        <span>{summary.hint}</span>
      </p>
      {reward}
      <Solution card={card} checked={checked} open={summary.tone === "correct" ? "Compare with the worked solution" : "Show the worked solution"} />
    </>}
    {comparison && self && (finished ? <>
      <p className="desk-verdict">
        <span aria-hidden="true">✓</span><strong>{self.title}</strong>
        {!self.missing.length && <span>You marked every key idea as covered.</span>}
      </p>
      {!!self.missing.length && <div className="desk-missing">
        <p>Worth adding next time</p>
        <ul>{self.missing.map(point => <li key={point}>{point}</li>)}</ul>
      </div>}
      {reward}
      <details className="desk-solution">
        <summary>Read the model answer again</summary>
        <blockquote>{comparison.example}</blockquote>
        <p className="desk-insight">{comparison.note}</p>
      </details>
    </> : <>
      <h3>Model answer</h3>
      <blockquote>{comparison.example}</blockquote>
      <p className="desk-insight">{comparison.note}</p>
      <fieldset className="desk-review" disabled={busy}>
        <legend>Tick the ideas your explanation includes</legend>
        {comparison.criteria.map((point, index) => <label key={point} className="sf-check">
          <input type="checkbox" checked={!!review[index]} onChange={() => toggle(index)} />
          <span>{point}</span>
        </label>)}
      </fieldset>
      <small>This is a self-review. Changing your explanation starts a fresh comparison.</small>
    </>)}
  </div>;
}
