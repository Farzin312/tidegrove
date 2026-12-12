import { useState } from "react";
import { chapterGuide } from "@/contracts/chapter-guides";
import { LEVELS, paceLabels, type Difficulty, type Lesson, type LessonGuide } from "@/contracts/starfall";
import { sanctuaryApi } from "../SanctuaryModals";

export function ChapterNotes({ topic, level = "foundation", label }: {
  topic: string; level?: Difficulty; label: string;
}) {
  const [selected, setSelected] = useState(level);
  const guide = chapterGuide(topic, selected);
  if (!guide) return null;
  return <details className="sf-notes">
    <summary>Learn first · {label}</summary>
    <label className="sf-pace">Example
      <select className="sf-input" value={selected} onChange={event => setSelected(event.target.value as Difficulty)}>
        {LEVELS.map(id => <option key={id} value={id}>{paceLabels[id]}</option>)}
      </select>
    </label>
    <Example key={topic + selected} guide={guide} />
  </details>;
}

/** Only the selected Atlas lesson's teaching material travels to the player. */
export function FieldNotes({ lesson }: { lesson: Lesson }) {
  const [guide, setGuide] = useState<LessonGuide>();
  const [error, setError] = useState(false);
  const read = async () => {
    setError(false);
    try {
      setGuide(await sanctuaryApi<LessonGuide>("/api/starfall?lesson=" + encodeURIComponent(lesson.id)));
    } catch {
      setError(true);
    }
  };
  return <details className="sf-notes" onToggle={event => {
    if (event.currentTarget.open && !guide) void read();
  }}>
    <summary>Learn first · Worked example</summary>
    {error ? <button className="sf-link" onClick={read}>Try loading the example again</button>
      : !guide ? <p role="status">Opening field notes…</p> : <Example guide={guide} />}
    <a className="sf-link" href={lesson.url} target="_blank" rel="noopener noreferrer">Full lesson and simulator ↗</a>
  </details>;
}

function Example({ guide }: { guide: LessonGuide }) {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [predictions, setPredictions] = useState<Record<number, string>>({});
  const step = guide.steps[index];
  const last = index === guide.steps.length - 1;
  return <div className="sf-example">
    <p>{guide.insight}</p>
    <p>{guide.scenario}</p>
    <div aria-live="polite">
      <span className="sf-kicker">Step {index + 1} of {guide.steps.length}</span>
      <h3>{step.title}</h3>
      {revealed ? <>
        {predictions[index] && <p>Your prediction · {predictions[index]}</p>}
        <div className="sf-trace">{[...new Set([step.formula, step.substitution, step.result])].filter(Boolean).map(line =>
          <div key={line}>{line}</div>)}</div>
        <p>{step.explanation}</p>
      </> : <label className="sf-sequence">What would you try?
        <input className="sf-input" onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); setRevealed(true); } }} placeholder="Optional · stays on this page" maxLength={240}
          value={predictions[index] ?? ""} onChange={event => setPredictions({ ...predictions, [index]: event.target.value })} />
      </label>}
    </div>
    <div className="sf-row">
      <button type="button" className="sf-btn" onClick={() => {
        if (revealed) {
          if (last) setPredictions({});
          setIndex(last ? 0 : index + 1);
        }
        setRevealed(!revealed);
      }}>{!revealed ? "Show how" : last ? "Try the example again" : "Next step"}</button>
      {index > 0 && <button type="button" className="sf-link" onClick={() => {
        setIndex(index - 1);
        setRevealed(true);
      }}>Previous step</button>}
    </div>
    <details><summary>A common mix-up</summary>
      <p><strong>It’s tempting to think</strong> “{guide.misconception}”</p><p>{guide.reality}</p>
    </details>
  </div>;
}
