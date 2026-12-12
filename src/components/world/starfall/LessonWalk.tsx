import { useEffect, useRef, useState, type ReactNode } from "react";
import type { WayfarerFamiliar } from "@/contracts/avatar";
import type { LessonGuide } from "@/contracts/starfall";
import { nudges, sameNumber, shareSteps } from "@/contracts/lesson-walk";
import { lessonSeen, rememberLesson, STOPS, stopLabels, voices, type Stop } from "./teaching";

type Step = LessonGuide["steps"][number];

export interface WalkOptions {
  /** Open by itself on a first visit. A finished or skipped lesson stays folded. */
  fresh?: boolean;
  start?: Stop;
  summary?: string;
  speaker?: WayfarerFamiliar;
  /** Where “I’m ready” leads. Without it, the lesson folds and focus returns to its heading. */
  onReady?: () => void;
  practice?: () => void;
}

interface Props extends WalkOptions {
  id: string;
  title: string;
  guide?: LessonGuide;
  /** A different example replaces the old predictions. */
  version?: string;
  explore?: (guide: LessonGuide, onPick: () => void) => ReactNode;
  picker?: ReactNode;
  footer?: ReactNode;
  waiting?: ReactNode;
  onOpen?: () => void;
}

/** Try it, hear why, watch one, finish one. The player chooses the order and can leave from any stop. */
export function LessonWalk({ id, title, guide, version = "", fresh = false, start = "example", summary, speaker, explore, picker, footer, waiting, onOpen, onReady, practice }: Props) {
  const [open, setOpen] = useState(() => fresh && !lessonSeen(id));
  const [opened, setOpened] = useState(open);
  const [stop, setStop] = useState<Stop>(start === "explore" && !explore ? "why" : start);
  // The instrument is set out on the first visit, then kept as the player left it.
  const [tried, setTried] = useState(stop === "explore");
  const [guessed, setGuessed] = useState(false);
  const root = useRef<HTMLDetailsElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const load = useRef(onOpen);
  load.current = onOpen;
  useEffect(() => { if (open) load.current?.(); }, [open]);
  const stops = STOPS.filter(item => item !== "explore" || explore);
  const at = stops.indexOf(stop);
  const go = (next: Stop) => {
    setStop(next);
    if (next === "explore") setTried(true);
    if (onReady && next === "turn") rememberLesson(id);
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "nearest" });
  };
  const leave = () => {
    if (onReady) rememberLesson(id);
    setOpen(false);
    if (onReady) onReady();
    else root.current?.querySelector("summary")?.focus();
  };
  const next = stops[at + 1];
  const voice = speaker && (speaker === "barnaby" && id === "pier" && stop === "explore"
    ? "Here, take the hook. I’ll hold the light." : voices[speaker][stop]);
  return <details className="sf-notes sf-walk" ref={root} open={open} onToggle={event => {
    if (event.target !== event.currentTarget) return;
    const showing = event.currentTarget.open;
    if (onReady && open && !showing) rememberLesson(id);
    setOpen(showing);
    if (showing) setOpened(true);
  }} onKeyDown={event => {
    // A lesson can open inside a live answer form. Return here must never cast a spell.
    if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault();
  }}>
    <summary>{summary ?? "Learn first"} · {title}</summary>
    {opened && (!guide ? waiting : <div className="lw-page">
      <div className="lw-stops" role="group" aria-label="Parts of this lesson">
        {stops.map(item => <button key={item} type="button" className="sf-link" aria-current={item === stop ? "step" : undefined}
          onClick={() => go(item)}>{stopLabels[item]}</button>)}
        {onReady && <button type="button" className="sf-link lw-skip" onClick={leave}>Skip lesson</button>}
      </div>
      <h3 ref={heading} tabIndex={-1} className={speaker ? "lw-voice" : "visually-hidden"}>
        {voice ? "“" + voice + "”" : stopLabels[stop]}</h3>
      {/* Hidden stops keep their dials and predictions when the player looks back. */}
      {explore && tried && <div hidden={stop !== "explore"}>{explore(guide, () => setGuessed(true))}</div>}
      <div hidden={stop !== "why"}>
        <p className="lw-why">{guide.insight}</p>
        {guessed ? <p>You’ve already met the common mix-up: “{guide.misconception}”</p> : <>
          <p>A common mix-up is “{guide.misconception}” What would you say to that?</p>
          <details key={version}><summary>What’s really going on</summary><p>{guide.reality}</p></details>
        </>}
      </div>
      <div hidden={stop !== "example"}>
        {picker}
        <Example key={version} guide={guide} />
      </div>
      <div hidden={stop !== "turn"}><YourTurn key={version} guide={guide} /></div>
      <div className="sf-row lw-onward">
        {at > 0 && <button type="button" className="sf-link" onClick={() => go(stops[at - 1])}>Back</button>}
        {next ? <button type="button" className={stop === "example" ? "sf-link" : "sf-btn"} onClick={() => go(next)}>Next · {stopLabels[next]}</button> : <>
          <button type="button" className="sf-btn" onClick={leave}>{onReady ? "I’m ready" : "Fold the lesson"}</button>
          {practice && <button type="button" className="sf-link" onClick={() => { rememberLesson(id); practice(); }}>Try three gentle problems</button>}
        </>}
      </div>
    </div>)}
    {opened && footer}
  </details>;
}

function Working({ step, entry }: { step: Step; entry?: string }) {
  return <>
    {entry?.trim() && <p>You said · {entry}</p>}
    <div className="sf-trace">{[...new Set([step.formula, step.substitution, step.result])].filter(Boolean).map(line => <div key={line}>{line}</div>)}</div>
    <p>{step.explanation}</p>
  </>;
}

/** Every step but the last. A prediction is welcome and never required. */
function Example({ guide }: { guide: LessonGuide }) {
  const { shown } = shareSteps(guide);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [predictions, setPredictions] = useState<Record<number, string>>({});
  const title = useRef<HTMLHeadingElement>(null);
  const settle = () => title.current?.focus({ preventScroll: true });
  const step = shown[index];
  const last = index === shown.length - 1;
  return <div className="sf-example">
    <p>{guide.scenario}</p>
    <div aria-live="polite">
      <span className="sf-kicker">Step {index + 1} of {guide.steps.length}</span>
      <h4 ref={title} tabIndex={-1}>{step.title}</h4>
      {revealed ? <Working step={step} entry={predictions[index]} /> : <label className="sf-sequence">What would you try?
        <input className="sf-input" placeholder="Optional · stays on this page" maxLength={240} value={predictions[index] ?? ""}
          onKeyDown={event => { if (event.key === "Enter") { setRevealed(true); settle(); } }}
          onChange={event => setPredictions({ ...predictions, [index]: event.target.value })} />
      </label>}
      {revealed && last && <p>One step is left. It’s waiting for you in Your turn.</p>}
    </div>
    <div className="sf-row">
      {(!revealed || !last) && <button type="button" className="sf-btn" onClick={() => {
        if (revealed) setIndex(index + 1);
        setRevealed(!revealed);
        settle();
      }}>{revealed ? "Next step" : "Show how"}</button>}
      {index > 0 && <button type="button" className="sf-link" onClick={() => { setIndex(index - 1); setRevealed(true); settle(); }}>Previous step</button>}
      {revealed && last && <button type="button" className="sf-link" onClick={() => { setIndex(0); setRevealed(false); setPredictions({}); settle(); }}>Try the example again</button>}
    </div>
  </div>;
}

/** The learner finishes the example. Clues come one at a time, and the working is always one press away. */
function YourTurn({ guide }: { guide: LessonGuide }) {
  const { shown, last } = shareSteps(guide);
  const clues = nudges(last);
  const [entry, setEntry] = useState("");
  const [given, setGiven] = useState(0);
  const [done, setDone] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  // The pressed control can leave with its answer box. Keep keyboard and screen reader players at the step.
  const finish = (value: boolean) => { setDone(value); title.current?.focus({ preventScroll: true }); };
  return <div className="sf-example">
    <p>{guide.scenario}</p>
    <ul className="lw-sofar" aria-label="Worked so far">{shown.map((step, index) => <li key={index}>{step.title} · {step.result}</li>)}</ul>
    <div aria-live="polite">
      <span className="sf-kicker">Step {guide.steps.length} of {guide.steps.length}</span>
      <h4 ref={title} tabIndex={-1}>{last.title}</h4>
      {done ? <>
        {entry.trim() && <p><strong>{!sameNumber(entry, last.result) ? "Put yours beside the example. Where do they meet?"
          : "Your number matches the example." + (/\p{L}/u.test(last.result) ? " Check what it counts or measures, too." : "")}</strong></p>}
        <Working step={last} entry={entry} />
        <p>That was practice, so nothing is scored.</p>
      </> : <>
        {given > 0 && <div className="sf-trace">{clues.slice(0, given).map(line => <div key={line}>{line}</div>)}</div>}
        <label className="sf-sequence">What do you get?
          <input className="sf-input" placeholder="Your answer, in your own words" maxLength={240} value={entry} autoComplete="off"
            onKeyDown={event => { if (event.key === "Enter" && entry.trim()) finish(true); }} onChange={event => setEntry(event.target.value)} />
        </label>
      </>}
    </div>
    <div className="sf-row">
      {done ? <button type="button" className="sf-link" onClick={() => { finish(false); setGiven(0); setEntry(""); }}>Try this step again</button> : <>
        <button type="button" className="sf-btn" disabled={!entry.trim()} onClick={() => finish(true)}>Compare</button>
        {given < clues.length && <button type="button" className="sf-link" onClick={() => {
          setGiven(given + 1);
          if (given + 1 === clues.length) title.current?.focus({ preventScroll: true });
        }}>{given ? "Another clue" : "Give me a clue"}</button>}
        <button type="button" className="sf-link" onClick={() => finish(true)}>Show me</button>
      </>}
    </div>
  </div>;
}
