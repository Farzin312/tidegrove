import { useEffect, useRef, useState } from "react";
import { asTick, dialReading, type LabResult, type LabStage } from "@/contracts/atlas-lab";
import type { DeskMarks, DeskResponse } from "@/contracts/study-desk";
import { LabDial } from "./LabDial";

interface Props {
  stages: LabStage[];
  marks: DeskMarks;
  busy: boolean;
  check: (id: string, tick: number) => Promise<DeskResponse | undefined>;
  study: () => void;
}
type RecordPage = { value: string; result?: LabResult; error?: string };

const initialValue = (item: LabStage) => item.control?.gauge
  ? String(dialReading(item.control, Math.round(item.control.count / 2))) : "";

export function Experiment({ stages, marks, busy, check, study }: Props) {
  const solved = stages.filter(item => marks[item.id] === "solved").length;
  const next = stages.find(item => marks[item.id] !== "solved");
  const [id, setId] = useState(next?.id ?? stages[0].id);
  const [pages, setPages] = useState<Record<string, RecordPage>>({});
  const head = useRef<HTMLDivElement>(null);
  const report = useRef<HTMLDivElement>(null);
  const submitted = useRef(false);
  const item = stages.find(stage => stage.id === id)!;
  const { value, result, error } = pages[id] ?? { value: initialValue(item) };
  const tick = item.control ? asTick(item.control, value) : value === "" ? null : Number(value);
  const change = (page: RecordPage) => setPages(prev => ({ ...prev, [id]: page }));
  const select = (stage: LabStage) => {
    if (busy) return;
    setId(stage.id);
    head.current?.focus({ preventScroll: true });
    head.current?.scrollIntoView({ block: "nearest" });
  };
  useEffect(() => {
    if (!submitted.current || busy || (!result && !error)) return;
    submitted.current = false;
    report.current?.focus({ preventScroll: true });
    report.current?.scrollIntoView({ block: "nearest" });
  }, [result, error, busy]);
  const send = async () => {
    if (tick === null || busy || result?.correct) return;
    submitted.current = true;
    try {
      const reply = await check(id, tick);
      if (reply?.reading) change({ value, result: reply.reading });
    } catch (reason) {
      change({ value, error: reason instanceof Error && !(reason instanceof TypeError)
        ? reason.message : "Your reading is still here. Try sending it again." });
    }
  };

  return <form className="lab-bench" onSubmit={event => { event.preventDefault(); void send(); }}>
    <div className="desk-pages" role="group" aria-label="Experiment stages" ref={head} tabIndex={-1}>
      {stages.map((stage, index) => <button className="sf-btn" type="button" key={stage.id} disabled={busy}
        aria-pressed={id === stage.id} aria-label={"Stage " + (index + 1) + (marks[stage.id] === "solved" ? ", solved" : "")}
        onClick={() => select(stage)}>{index + 1}{marks[stage.id] === "solved" ? " ✓" : ""}</button>)}
      <small>{solved === stages.length ? "✦ Star earned" : "Complete all stages to light a star on the tree."}</small>
    </div>
    <p className="sf-kicker">{item.label}{marks[id] === "solved" && " · Solved"}</p>
    {item.context && <p className="lab-context">{item.context}</p>}
    <p className="desk-prompt">{item.prompt}</p>
    <fieldset disabled={busy}>
      {item.control
        ? <LabDial key={id} control={item.control} value={value} change={value => change({ value })} busy={busy} />
        : <div className="desk-options">{item.choices.map((choice, i) =>
          <button type="button" key={i} className="sf-btn" aria-pressed={tick === i} onClick={() => change({ value: String(i) })}>
            {choice}
          </button>)}</div>}
    </fieldset>
    <div ref={report} className="lab-report" aria-live="polite" tabIndex={-1}>
      {error && <p role="alert" className="sf-error">{error}</p>}
      {result && <p><strong>{result.correct ? "Correct · Saved" : "Try again"}</strong> · {result.message}</p>}
      {solved === stages.length && result?.correct && <div className="desk-earned" role="status">
        <img src="/art/starfall/archive/star.webp" alt="" width={56} height={56} />
        <p><strong>Experiment complete</strong><br />A star shines beside this discovery on the Remembering Tree.</p>
      </div>}
      <div className="sf-row">
        {!result?.correct ? <button type="submit" disabled={busy || tick === null} className="sf-primary">
          {busy ? "Checking…" : item.control?.gauge ? "Check reading" : "Check prediction"}
        </button> : next ? <button type="button" className="sf-primary" onClick={() => select(next)}>Next stage</button>
          : <button type="button" className="sf-primary" onClick={study}>Back to exercises</button>}
        <button className="sf-link" type="button" disabled={busy} onClick={() => change({ value: initialValue(item) })}>Reset control</button>
      </div>
    </div>
    <p className="desk-fine"><small>{item.control?.gauge
      ? "Drag the graph or slider, use the step buttons or enter a value. The last reading is yours to predict."
      : "Make a prediction from the clues. Return to any earlier stage if you need another look."}</small></p>
  </form>;
}
