import { useState } from "react";
import { CHAPTERS, setSizes, type Lesson, type Pace, type SetSize, type StarAction, type Trial } from "@/contracts/starfall";
import { ChapterNotes, FieldNotes } from "./FieldNotes";
import { PacePicker } from "./PacePicker";
import { MachineReadout } from "./Mechanism";

interface Controls {
  act: (action: StarAction) => Promise<boolean>;
  busy: boolean;
}

export function ExtraPractice({ topic, pace, act, busy, initial = 6 }: Controls & {
  topic: string; pace: Pace; initial?: SetSize;
}) {
  const [size, setSize] = useState(initial);
  const [level, setLevel] = useState(pace);
  return <details className="sf-extra">
    <summary>Extra practice · Choose a set</summary>
    <p>Work on this skill without a clock. If you miss a problem or use a hint, you’ll see it once more. Your quest, XP and review dates stay as they are.</p>
    <div className="sf-row">
      <label className="sf-pace">Problems
        <select className="sf-input" value={size} disabled={busy} onChange={event => setSize(Number(event.target.value) as SetSize)}>
          {setSizes.map(n => <option key={n}>{n}</option>)}
        </select>
      </label>
      <PacePicker value={level} onChange={setLevel} busy={busy} />
    </div>
    <p><small>{level === "adaptive" ? "Two correct answers in a row without hints move you up. A mistake takes you back a step." :
      "Stay near this level. If a lesson runs short of examples, we’ll mix in the closest ones."}</small></p>
    <button type="button" className="sf-primary" disabled={busy}
      onClick={() => act({ action: "start", topic, setSize: size, practice: true, timed: false, pace: level })}>Start {size} problems</button>
  </details>;
}

export function Working({ result, compact }: { result: NonNullable<Trial["result"]>; compact?: boolean }) {
  const review = result.review;
  if (!review) return <p>{result.note}</p>;
  const working = <div className="sf-working">
    {review.advice && <p>{review.advice}</p>}
    {review.answer && <p><strong>Answer</strong> · {review.answer}</p>}
    <p>{review.explanation}</p>
  </div>;
  return <>
    {review.event && <p>{review.event}</p>}
    {compact && result.correct ? <details><summary>How the last problem worked</summary>
      <p>{review.prompt}</p>{working}</details> : <>
      {working}<details><summary>Read the question again</summary><p>{review.prompt}</p></details>
    </>}
  </>;
}

export function SetResult({ battle, lesson, busy, act, stretch }: Controls & { battle: Trial; lesson?: Lesson; stretch: () => void }) {
  const { drill, result, topic, status } = battle;
  const [pace, setPace] = useState<Pace>(battle.pace ?? "adaptive");
  if (!drill || !result) return null;
  const finished = status === "won";
  const chapter = CHAPTERS.find(item => item.id === topic);
  return <section className="sf-outcome">
    <div role="status">
      <h2>{finished ? "Practice complete" : result.correct ? "That works" : "Let’s work through it"}</h2>
      {finished && <p>You solved {drill.independent} of {drill.size} on your own{drill.guided > 0 && " and " + drill.guided + " with a hint"}.
        {drill.revisits === 1 && (drill.recovered ? " You got the tricky one on your second try." : " Try the tricky one again after a break.")}
        {drill.revisits > 1 && " On your second try, you solved " + drill.recovered + " of " + drill.revisits + " without help."}</p>}
      {result.trace && <MachineReadout trace={result.trace} />}
      <Working result={result} compact={finished} />
    </div>
    {finished ? <>
      <div className="sf-row">
        <button className="sf-primary" disabled={busy} onClick={() => act({ action: "leave" })}>{drill.resume ? "Resume · " + drill.resume : "Back to this quest"}</button>
        {lesson && !drill.resume && <button className="sf-link" disabled={busy} onClick={stretch}>Try a Stretch exercise</button>}
      </div>
      <ExtraPractice topic={topic} pace={pace} act={act} busy={busy} initial={drill.size} />
    </> : <div className="sf-row">
      <button className="sf-primary" disabled={busy} onClick={() => act({ action: "next", pace })}>Next problem</button>
      <PacePicker value={pace} onChange={setPace} busy={busy} />
    </div>}
    {lesson ? <FieldNotes lesson={lesson} /> : chapter && <ChapterNotes topic={topic} label={chapter.skill} level={result.level} />}
  </section>;
}
