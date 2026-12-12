"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { WayfarerProfile } from "@/contracts/avatar";
import { useGardenShell } from "@/components/shell/GardenShell";
import {
  EXPEDITION_MISSIONS, EXPEDITION_SIGNALS, EXPEDITION_TACTICS,
  type ExpeditionSeat, type ExpeditionSignal, type ExpeditionTactic, type ExpeditionView,
} from "@/contracts/expedition";
import type { PlayTogether } from "./useTogether";
import { MISSION_CHAPTERS, settleAttempt, stepKey, type Attempt, type Step } from "./expedition-review";
import { TeamReview } from "./ExpeditionReview";

const Stage = dynamic(() => import("./stage/ExpeditionStage").then(m => m.ExpeditionStage), {
  ssr: false, loading: () => <p role="status">The mist lifts…</p>,
});
type RoundProps = { room: ExpeditionView; play: PlayTogether; busy: boolean };
const message = { ...EXPEDITION_SIGNALS, hint: "Clue sent" };

function Signals({ room, play, busy }: RoundProps) {
  const options = (room.phase === "find" ? ["help", "hint", "together", "split", "ready"] : ["help", "hint", "ready"]) as ExpeditionSignal[];
  const { you, partner, turn, phase, clueSent } = room;
  return <div className="pair-signals">
    <div className="sf-row" role="group" aria-label="Signal to your partner">
      {options.filter(s => !(s === "help" && (you.ready || room.task?.hint)) && !(s === "hint" && partner?.ready)).map(signal =>
        <button type="button" key={signal} aria-pressed={you.signal === signal}
          className="sf-link" disabled={busy || you.signal === signal || (signal === "hint" && clueSent)}
          onClick={() => play({ action: "signal", expeditionId: room.id, turn, phase, signal })}>
          {signal === "hint" && clueSent ? "Clue sent" : EXPEDITION_SIGNALS[signal]}
        </button>)}
    </div>
    <small>Send a clue to reveal a hint on your partner’s page. Each of you enters your own answer.</small>
  </div>;
}

function Partners({ room }: { room: ExpeditionView }) {
  const tactics = EXPEDITION_TACTICS[room.config.mode];
  const seat = (s: ExpeditionSeat, me: boolean) => <div key={s.name} data-ready={s.ready}>
    <strong>{s.name}{me ? " · You" : ""}</strong>
    <span>{s.ready ? "✓ Solved" : "Thinking"}</span>
    {s.signal && <em>{s.signal === "hint" && !me ? "Sent you a clue" : message[s.signal]}</em>}
    {s.tactic && <small>{tactics[s.tactic].label} · {room.targets.find(t => t.id === s.target)?.name}</small>}
  </div>;
  return <div className="pair-partners" aria-live="polite" aria-atomic="true">
    {seat(room.you, true)}
    {room.partner && seat(room.partner, false)}
  </div>;
}

function Task({ room, busy, play, tactic, target, onAttempt, lastWrong }: RoundProps & {
  tactic: ExpeditionTactic; target: string; onAttempt: (answer: number) => void; lastWrong?: number;
}) {
  const task = room.task!;
  const input = useRef<HTMLInputElement>(null);
  const [answer, setAnswer] = useState("");
  const find = room.phase === "find";
  const valid = /^\d{1,6}$/.test(answer.trim());
  const move = { turn: room.turn, taskId: task.id, expeditionId: room.id };
  useEffect(() => {
    if (task.feedback) input.current?.focus({ preventScroll: true });
  }, [task.feedback]);
  return <form className="pair-task" onSubmit={e => {
    e.preventDefault();
    if (busy || !valid || (find && !target)) return;
    onAttempt(Number(answer));
    if (find) play({ ...move, action: "find", phase: "find", tactic, target, answer: Number(answer) });
    else play({ ...move, action: "link", phase: "link", answer: Number(answer) });
  }}>
    {task.findings.length > 0 && <div className="pair-readings">{task.findings.map(f => <strong key={f}>{f}</strong>)}</div>}
    <label htmlFor="pair-answer">{task.prompt}</label>
    {(task.hint || task.feedback) && <div className="pair-clue" role="status">
      {task.feedback && lastWrong !== undefined && <p className="pair-attempt">You entered {lastWrong} {task.unit}.</p>}
      {task.hint && <p>{task.hint}</p>}{task.feedback && <p>{task.feedback}</p>}
    </div>}
    <div className="pair-answer">
      <input className="sf-input" inputMode="numeric" required type="text" value={answer} maxLength={6}
        id="pair-answer" ref={input} autoComplete="off" readOnly={busy} onChange={e => setAnswer(e.target.value)}
        aria-describedby="pair-unit" aria-invalid={!!answer && !valid} />
      <span id="pair-unit">{task.unit}</span>
      <button type="submit" disabled={busy || !valid || (find && !target)} className="sf-primary">
        {find ? "Check reading" : "Check the link"}
      </button>
    </div>
    {!!answer && !valid && <small>Enter a whole number using digits.</small>}
  </form>;
}

function Departure({ room, play, busy }: RoundProps) {
  const [confirm, setConfirm] = useState(false);
  return <div className="pair-depart">
    {confirm ? <>
      <p>This ends the current expedition for both players. Badges already earned stay with you.</p>
      <button type="button" className="sf-btn" onClick={() => setConfirm(false)}>Keep playing</button>
      <button type="button" className="sf-link" disabled={busy} onClick={() => play({ action: "leave", expeditionId: room.id })}>End for both players</button>
    </> : <>
      <small>Your turn is saved. Come back through Together within 24 hours of the last solve.</small>
      <button type="button" className="sf-link" onClick={() => setConfirm(true)}>Leave expedition</button>
    </>}
  </div>;
}

export function ExpeditionPlay({ room, wayfarer, onChime, back, solo, onPractice, ...controls }: RoundProps & {
  wayfarer: WayfarerProfile; onChime: (won: boolean) => void; back: () => void; solo?: (topic: string) => void;
  onPractice?: (topic: string) => void;
}) {
  const { quietMode } = useGardenShell();
  const [pick, setPick] = useState("");
  const [tactic, setTactic] = useState<ExpeditionTactic>("focus");
  const { config, turn, phase, you, partner, targets, team, task, ending, recap } = room;
  const unlocked = phase === "find" && !you.ready && !controls.busy && !ending;
  const target = you.target ?? targets.find(t => t.id === pick && t.hp)?.id ?? targets.find(t => t.hp)?.id ?? "";
  const selected = targets.find(t => t.id === target);
  const record = useRef({ turn, phase, won: !!ending });
  const mission = EXPEDITION_MISSIONS[config.mission];
  const tactics = EXPEDITION_TACTICS[config.mode];
  const done = targets.filter(t => !t.hp).length;
  useEffect(() => {
    const before = record.current;
    if ((!before.won && ending) || before.turn < turn || before.phase !== phase) onChime(!!ending);
    record.current = { turn, phase, won: !!ending };
  }, [onChime, turn, phase, ending]);
  // Own attempts only, settled against the server's next view; never persisted or shared.
  const [steps, setSteps] = useState<Step[]>([]);
  const attempt = useRef<Attempt | null>(null);
  useEffect(() => {
    const pending = attempt.current;
    const next = pending && settleAttempt(steps, pending, room);
    if (!next) return;
    attempt.current = null;
    setSteps(next);
  }, [room, steps]);
  const onAttempt = (answer: number) => {
    if (task) attempt.current = { turn, phase, taskId: task.id, prompt: task.prompt, unit: task.unit, answer, clued: !!task.hint };
  };
  const current = steps.find(s => s.key === stepKey(turn, phase));
  const lastWrong = task?.feedback && current?.wrong.length ? current.wrong[current.wrong.length - 1] : undefined;
  const topic = MISSION_CHAPTERS[config.mission];
  return <>
    <div className="pair-round">
      <div><span className="sf-kicker">Together · Turn {turn}</span><h2>{mission.title}</h2></div>
      <div className="pair-health">
        {team && <><span>Team · {team.hp} / {team.maxHp} HP</span><progress value={team.hp} max={team.maxHp} aria-label="Team health" /></>}
        <strong>{done} / {targets.length} {team ? "calmed" : "restored"}</strong>
      </div>
    </div>
    <div className="pair-board">
      <div className="pair-arena">
        <div className="pair-stage">
          <Stage expedition={room} wayfarer={wayfarer} quiet={quietMode} selected={ending ? null : target}
            onSelect={id => { if (unlocked) setPick(id); }} />
        </div>
        {!ending && <div className="pair-targets" role="group" aria-label={team ? "Choose a foe" : "Choose a station"}>
          {targets.map(t => <button key={t.id} type="button" aria-pressed={target === t.id} disabled={!unlocked || !t.hp} onClick={() => setPick(t.id)}>
            <strong>{t.name}</strong>
            <span>{t.hp ? t.hp + " / " + t.maxHp + (team ? " HP" : " left") : team ? "Calmed" : "Restored"}</span>
            <progress aria-label={t.name} value={team ? t.hp : t.maxHp - t.hp} max={t.maxHp} />
            {!!t.hp && <small>{t.intent}</small>}
          </button>)}
        </div>}
        {recap && <p className="pair-recap" role="status">{recap}</p>}
        {!ending && <details>
          <summary>How a turn works</summary>
          <p>Pick your targets and solve one reading each. The two readings become measurements you both need. Solve your two checks to release both {team ? "spells" : "repairs"} at once.</p>
          <p>{team ? "Every foe left standing acts after you. A Ward blocks one foe. At zero team health you regroup with full health and each remaining foe recovers up to 1 HP." :
            "Each station you choose gets one bonus per turn, even when you both choose it. Tune doubles that bonus."}</p>
          <p>{mission.story}</p>
        </details>}
      </div>
      {ending ? <section className="pair-victory" role="status">
        <img src={"/art/starfall/together/" + config.mission + ".webp"} width={144} height={144} alt="" />
        <span className="sf-kicker">Paired badge · {ending.turns} turns</span>
        <h2>{ending.badge}</h2>
        <p>{ending.story}</p>
        <p><small>Saved for both players.</small></p>
        <TeamReview steps={steps} />
        <button type="button" className="sf-primary" onClick={back}>Back to Together</button>
        {onPractice && <button type="button" className="sf-btn" data-practice-topic={topic} onClick={() => onPractice(topic)}>
          Practise {mission.skill.toLowerCase()} · 3 problems
        </button>}
        {solo && <button type="button" className="sf-btn" onClick={() => solo(topic)}>
          Explore {mission.skill.toLowerCase()} on your own
        </button>}
        {!onPractice && !solo && <small data-practice="unavailable">Practise {mission.skill.toLowerCase()} once your current story trial ends.</small>}
      </section> : <section className="pair-desk">
        <Partners room={room} />
        <h3 aria-live="polite">{phase === "find" ? "1 · Take a reading" : "2 · Combine your findings"}</h3>
        {turn === 1 && task && <p className="pair-coach">{phase === "find"
          ? `Choose a ${team ? "foe" : "station"} and a tactic, then solve your reading. ${partner?.name ?? "Your partner"} has a different one.`
          : "Use both readings to answer your check."}</p>}
        {phase === "find" && !you.ready ? <>
          <div className="pair-tactics" role="group" aria-label="Tactic">
            {(Object.keys(tactics) as ExpeditionTactic[]).map(id =>
              <button type="button" key={id} className="sf-btn" aria-pressed={tactic === id}
                disabled={!unlocked} onClick={() => setTactic(id)}>{tactics[id].label}</button>)}
          </div>
          <small><strong>{selected?.name}</strong> · {tactics[tactic].effect}</small>
        </> : null}
        {task ? <Task key={task.id} room={room} target={target} tactic={tactic} onAttempt={onAttempt} lastWrong={lastWrong} {...controls} /> :
          <div className="pair-wait" role="status">
            <strong>Your {phase === "find" ? "reading" : "check"} is in.</strong>
            <p>Waiting for {partner?.name}. {room.clueSent ? "They have your clue." : partner?.signal === "help" ? "They’ve asked for a clue." : "You can send them a clue while they work."}</p>
          </div>}
        <Signals room={room} {...controls} />
      </section>}
    </div>
    {!ending && <Departure room={room} {...controls} />}
  </>;
}
