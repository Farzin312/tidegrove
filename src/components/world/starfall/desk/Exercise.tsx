import { useEffect, useId, useRef, type ReactNode } from "react";
import { paceLabels } from "@/contracts/starfall";
import { deskLabels, type DeskExercise, type DeskInput, type DeskResponse, type DeskStatus } from "@/contracts/study-desk";
import { DeskFeedback } from "./DeskFeedback";
import { DeskInputs } from "./DeskInputs";
import { firstNumeric, verdictCue } from "./desk-flow";

export type Work = {
  words?: string;
  entries?: DeskInput[];
  review?: boolean[];
  checked?: DeskResponse;
  finished?: boolean;
};

export type NextStep = { label: string; go: () => void };

interface Props {
  card: DeskExercise;
  work: Work;
  patch: (value: Partial<Work>) => void;
  submit: (body: object) => void;
  busy: boolean;
  error: string;
  status?: DeskStatus;
  next?: NextStep;
  reward?: ReactNode;
}

const statusLabels: Record<DeskStatus, string> = { solved: "Solved before", reviewed: "Reviewed before", revisit: "Worth another try" };

/** Linked steps read as one ladder. Each step carries its own mark once checked. */
function Working({ card, work, patch }: Pick<Props, "card" | "work" | "patch">) {
  const entries = work.entries ?? card.parts.map(() => ({ text: "" }));
  const results = work.checked?.results;
  const linked = card.parts.length > 1;
  const sci = firstNumeric(card.parts);
  const fields = card.parts.map((part, index) => {
    const result = linked ? results?.[index] : undefined;
    return <fieldset key={index} className="desk-part" data-verdict={result?.verdict}>
      {part.prompt && <legend>{linked && <b>Step {index + 1}: </b>}<span>{part.prompt}</span></legend>}
      <DeskInputs part={part} value={entries[index]} sci={index === sci} change={newValue => {
        const next = entries.slice();
        next[index] = newValue;
        patch({ entries: next, checked: undefined, finished: false });
      }} />
      {result?.verdict === "correct" ? <span className="visually-hidden">Correct</span> : result && <p className="desk-cue" data-verdict={result.verdict}>
        <span aria-hidden="true">{verdictCue[result.verdict].mark}</span>
        <strong>{verdictCue[result.verdict].label}</strong>
        <span>{result.feedback}</span>
      </p>}
    </fieldset>;
  });
  return linked ? <ol className="desk-steps">{fields.map((field, index) => <li key={index}>{field}</li>)}</ol> : <>{fields}</>;
}

export function Exercise({ card, work, patch, submit, busy, error, status, next, reward }: Props) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const notice = useRef<HTMLDivElement>(null);
  const submitted = useRef(false);
  const fresh = useRef(false);
  const written = card.kind === "written";
  const comparison = work.checked?.comparison;
  const ready = written ? !!work.words?.trim() : !!work.entries?.every(entry => entry.text.trim());
  const review = work.review ?? comparison?.criteria.map(() => false) ?? [];
  useEffect(() => {
    if (!submitted.current || (!error && !work.checked) || busy) return;
    submitted.current = false;
    notice.current?.focus({ preventScroll: true });
    notice.current?.scrollIntoView({ block: "nearest" });
  }, [error, work.checked, work.finished, busy]);
  useEffect(() => {
    if (!fresh.current || work.checked) return;
    fresh.current = false;
    form.current?.querySelector<HTMLElement>(".desk-work :is(textarea, input:not([type=range]), .desk-options button)")
      ?.focus({ preventScroll: true });
    form.current?.scrollIntoView({ block: "nearest" });
  }, [work.checked]);
  // Repetition is the point of practice: one tap clears this page for a clean attempt.
  const again = () => {
    fresh.current = true;
    patch({ entries: undefined, words: undefined, review: undefined, checked: undefined, finished: false });
  };
  const action = busy ? "Checking…" : comparison ? "Save my review" : written ? "Compare with a model answer"
    : work.checked ? "Check again" : "Check my work";

  return <form ref={form} className="desk-exercise" data-finished={!!work.finished} onSubmit={event => {
    event.preventDefault();
    if (!ready || busy || work.finished) return;
    submitted.current = true;
    if (comparison) submit({ action: "review", covered: review });
    else if (written) submit({ action: "compare" });
    else submit({ action: "check", entries: work.entries });
  }}>
    <p className="sf-kicker">{deskLabels[card.kind]} · {paceLabels[card.level]}
      {status && !work.checked && <span className="desk-status" data-status={status}> · {statusLabels[status]}</span>}</p>
    <p className="desk-prompt">{card.prompt}</p>
    <fieldset className="desk-work" disabled={busy}>
      {written ? <>
        <label>Your explanation
          <textarea className="sf-input" rows={5} maxLength={2000} autoComplete="off" spellCheck={false} value={work.words ?? ""} aria-describedby={id}
            onChange={event => patch({ words: event.target.value, checked: undefined, review: undefined, finished: false })} required />
        </label>
        <small id={id}>Your words stay on this page. Leaving the desk clears them. Only the review mark is saved.</small>
      </> : <Working card={card} work={work} patch={patch} />}
    </fieldset>
    {(error || work.checked) && <DeskFeedback ref={notice} card={card} checked={work.checked} finished={work.finished}
      review={review} busy={busy} error={error} reward={reward}
      toggle={index => patch({ review: review.map((value, j) => j === index ? !value : value) })} />}
    <div className="sf-row desk-actions">
      {work.finished && next
        ? <button className="sf-primary" type="button" onClick={next.go}>{next.label}</button>
        : !work.finished && <button className="sf-primary" disabled={!ready || busy} type="submit">{action}</button>}
      {work.finished && <button className="sf-link" type="button" disabled={busy} onClick={again}>
        {written ? "Write a new answer" : "Clear and try again"}
      </button>}
    </div>
  </form>;
}
