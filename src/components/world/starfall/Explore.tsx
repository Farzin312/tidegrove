import { useEffect, useState } from "react";
import { asTick, dialReading, type LabDial as Dial, type LabStage } from "@/contracts/atlas-lab";
import type { LessonGuide } from "@/contracts/starfall";
import type { DeskPage } from "@/contracts/study-desk";
import { sanctuaryApi } from "../SanctuaryModals";
import { LabDial } from "./desk/LabDial";
import { ceiling, explorations, opening, turnKnob, type ChapterId } from "./explorations";
import { Stepper, Workspace } from "./InstrumentParts";
import { LessonScene } from "./LessonScene";
import { describeTurn, openDial, twoIdeas } from "@/contracts/lesson-walk";

/** Turn the knobs, read the sentence, look for a pattern. There is no answer box here. */
export function ExploreChapter({ topic }: { topic: ChapterId }) {
  const [now, setNow] = useState(() => opening(topic));
  const { knobs, wonder, answer, read } = explorations[topic];
  const turn = (id: string, value: number) => setNow(turnKnob(topic, now, id, value));
  const { line, detail } = read(now);
  return <>
    <p className="lw-wonder">{wonder}</p>
    <Workspace scene={topic} stage={<LessonScene topic={topic} now={now} turn={turn} />}
      status={<><b>{line}</b><br />{detail}</>}>
      {knobs.map(knob => !knob.options
        ? <Stepper key={knob.id} label={knob.label} value={now[knob.id]} min={knob.min ?? 0} max={ceiling(knob, now)} onChange={value => turn(knob.id, value)} />
        : knob.id === "swapped"
          ? <button key={knob.id} type="button" className="si-key" aria-pressed={!!now.swapped} onClick={() => turn(knob.id, 1 - now.swapped)}>{knob.label}</button>
          : <div key={knob.id} className="lw-options" role="group" aria-label={knob.label}>
            <span aria-hidden="true">{knob.label}</span>
            <div className="si-choice">{knob.options.map(value => <button key={value} type="button" className="si-key"
              aria-pressed={now[knob.id] === value} onClick={() => turn(knob.id, value)}>{value}</button>)}</div>
          </div>)}
    </Workspace>
    <details><summary>What changed, and why</summary><p>{answer}</p></details>
  </>;
}

function FreeDial({ stage }: { stage: LabStage & { control: Dial } }) {
  const { control } = stage;
  const start = Math.round(control.count / 2);
  const [value, setValue] = useState(() => String(dialReading(control, start)));
  const tick = asTick(control, value);
  const moved = tick !== null && tick !== start ? describeTurn(control, start, tick) : null;
  return <>
    <p className="lw-wonder">Turn the dial both ways and follow the curve. Does the reading rise, fall or turn back?</p>
    <div className="lab-bench"><LabDial control={control} value={value} change={setValue} busy={false} /></div>
    <p className="lw-found" role="status">{moved ? <>{moved.dial}<br />{moved.reading}</> : "Nothing is scored here. Move the dial either way."}</p>
    <details><summary>Something to look for</summary>
      <p>{stage.label} · {stage.prompt}</p>{stage.context && <p>{stage.context}</p>}
      <p><small>This one is just for you. You can have it checked in the study desk’s Experiment.</small></p>
    </details>
  </>;
}

/** Some lessons have no open dial. A guess between two ideas still gives the reason something to answer. */
export function TwoIdeas({ id, guide, onPick }: { id: string; guide: LessonGuide; onPick: () => void }) {
  const [pick, setPick] = useState<number>();
  const ideas = twoIdeas(id, guide);
  return <>
    <p className="lw-wonder">Two ideas. Only one holds up. Which would you bet on?</p>
    <div className="lw-ideas" role="group" aria-label="Two ideas">
      {ideas.map((idea, index) => <button key={idea.text} type="button" className="sf-btn" aria-pressed={pick === index}
        onClick={() => { setPick(index); onPick(); }}>{idea.text}</button>)}
    </div>
    <p className="lw-found" role="status">{pick === undefined ? "A hunch is enough. Nothing is scored here."
      : <><strong>{ideas[pick].holds ? "Good hunch." : "That’s a common mix-up, and a useful one to catch."}</strong> This is the one that holds: {guide.reality}</>}</p>
  </>;
}

const dials = new Map<string, (LabStage & { control: Dial }) | null>();

/** Borrow the study desk’s public dial. Reading it here saves no mark and sends no answer. */
export function ExploreAtlas({ id, guide, onPick }: { id: string; guide: LessonGuide; onPick: () => void }) {
  const [stage, setStage] = useState(() => dials.get(id));
  useEffect(() => {
    if (dials.has(id)) return;
    let gone = false;
    void sanctuaryApi<DeskPage>("/api/starfall/desk?topic=" + encodeURIComponent(id)).then(page => {
      dials.set(id, openDial(page.stages) ?? null);
      if (!gone) setStage(dials.get(id));
    }).catch(() => { if (!gone) setStage(null); }); // The two ideas need nothing from the desk.
    return () => { gone = true; };
  }, [id]);
  if (stage === undefined) return <p role="status">Setting out the instrument…</p>;
  return stage ? <FreeDial stage={stage} /> : <TwoIdeas id={id} guide={guide} onPick={onPick} />;
}
