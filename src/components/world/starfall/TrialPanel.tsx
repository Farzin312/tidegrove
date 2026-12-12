import { resolveArcPalette } from "./story-performance";
import { StoryPlate, StoryReveal } from "./StoryPlate";
import { WorkshopRun } from "./WorkshopRun";
import { TrialContext } from "./TrialContext";
import { counterFor, exchangeTimeline } from "../battle/battle-clock";
import { BattleStage } from "../battle/BattleStage";
import { useEffect, useRef, useState } from "react";
import { useGardenShell } from "@/components/shell/GardenShell";
import { atlasQuest } from "@/contracts/atlas-quests";
import { describePassage } from "@/contracts/passages";
import { BrassTiles, PassageResult } from "./Passages";
import { WorksResult } from "./FerryWorks";
import { PierReward } from "./PierStory";
import { PacePicker } from "./PacePicker";
import { PracticeBreak } from "./PracticeBreak";
import { ExtraPractice, SetResult, Working } from "./PracticeSet";
import { ChapterNotes, FieldNotes } from "./FieldNotes";
import { Homecoming } from "./FerryLedger";
import { storyFor } from "@/contracts/shore-tales";
import { CHAPTERS, RELICS, loadout, turnSkill, weave, paceLabels, type Pace, type Lesson, type Cast, type StarAction, type StarProfile, type Trial } from "@/contracts/starfall";
import type { Mission } from "@/contracts/realm-mission";
import type { Connection } from "@/contracts/study-links";
import type { WayfarerProfile } from "@/contracts/avatar";
import type { IdeaSummaryView } from "@/contracts/types";
import { Discoveries } from "./Discoveries";
import { shoreFor } from "@/contracts/far-shores";
import { MachineReadout, Mechanism, machines } from "./Mechanism";
import { Puzzle } from "./Puzzle";
import { Familiar, Portrait } from "./Familiar";

interface Props {
  battle: Trial;
  mission?: Mission;
  library: Lesson[];
  profile: StarProfile;
  wayfarer: WayfarerProfile;
  ideas: IdeaSummaryView[];
  links: Connection[];
  act: (action: StarAction) => Promise<boolean>;
  offset: number;
  busy: boolean;
  onClose: () => void;
  onPier?: () => void;
  refresh: () => Promise<boolean>;
  onward?: { text: string; open: () => void };
  onPear: () => void;
  choose: (topic: string) => void;
  stretch: () => void;
}

const spells = { bolt: "Bolt", ward: "Ward", nova: "Nova" };
const actionsFor = (topic: string) => topic === "gears" || topic === "program" ? machines[topic] : spells;
function machineFor(battle: Trial) {
  const interaction = battle.question?.interaction?.kind ?? battle.result?.trace?.kind;
  return interaction === "gears" || interaction === "program" ? interaction : undefined;
}
const handFor = (battle: Trial) => actionsFor(machineFor(battle) ?? "");

function Turn({ battle, profile, act, busy, offset, refresh, library }: Props) {
  const [answer, setAnswer] = useState("");
  const [spell, setSpell] = useState<Cast | null>(null);
  const [time, setTime] = useState(() => Date.now());
  const submitted = useRef(false);
  const [retry, setRetry] = useState(false);
  const { question, deadline } = battle;
  const stats = loadout(profile, battle.familiar, battle.topic, battle.intent, battle.equipped);
  const left = deadline ? Math.max(0, Math.ceil((deadline - time - offset) / 1000)) : null;
  useEffect(() => {
    if (!deadline) return;
    const timer = window.setInterval(() => setTime(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [deadline]);
  useEffect(() => {
    if (left !== 0 || busy || retry || submitted.current) return;
    submitted.current = true;
    void act({ action: "cast", answer: "", spell: "bolt" }).then(ok => { if (!ok) setRetry(true); });
  }, [left, busy, act, retry]);

  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (spell) {
      const control = form.current?.querySelector<HTMLElement>("input:not([type=range]),textarea,select,.sf-choices button,.sf-sequence button");
      const touch = window.matchMedia("(pointer: coarse)").matches;
      // A long prompt opens at the beginning. Do not send focus to a control below the fold.
      const reading = form.current?.querySelector(".sf-reading");
      if (reading) reading.scrollTop = 0;
      const inView = control && reading && control.getBoundingClientRect().bottom <= reading.getBoundingClientRect().bottom;
      (!touch && inView ? control : form.current)?.focus({ preventScroll: true });
    }
  }, [spell]);

  if (!question) return null;
  if (left === 0) return <div className="sf-hand" role="status">
    <strong>{retry ? "The bell rang. We couldn’t confirm the save." : "Time’s up. Recording the turn…"}</strong>
    {retry && <button type="button" className="sf-primary" disabled={busy} onClick={async () => {
      // A lost response can hide a committed turn. Read it before retrying the cast.
      if (await refresh()) {
        submitted.current = false;
        setRetry(false);
      }
    }}>Retry timed turn</button>}
  </div>;
  const names = handFor(battle);
  const technical = machineFor(battle);
  const chosen = spell && weave(battle.thread, spell);
  return <>
    <div className="sf-intent" role="timer">
      <strong>{battle.passage ? "Lock " + (battle.passage.step + 1) + "/5" : battle.works ? "Room " + battle.works.room + "/3" : "Turn " + battle.turn}</strong>{left !== null && <span data-urgent={left < 10}>{left}s</span>}
    </div>
    {!spell && <div className="sf-hand" data-machine={machineFor(battle)}>
      <div className="sf-hand-title">{battle.thread ? "Follow " + names[battle.thread] : technical ? machineFor(battle) === "gears" ? "Set the mill drive" : "Route the signal" : "Choose a spell"}</div>
      <div className="sf-cards" role="group" aria-label={technical ? "Mechanisms" : "Spell hand"}>
        {(["bolt", "ward", "nova"] as const).map(kind => {
          const locked = kind === "nova" && battle.focus < 2;
          const link = weave(battle.thread, kind);
          return <button key={kind} className="sf-card" type="button" data-spell={kind}
            disabled={busy || locked || left === 0} onClick={() => setSpell(kind)}>
            {technical ? <Mechanism kind={technical} action={kind} /> : <img src={"/art/starfall/cards/" + kind + ".webp"} alt="" />}
            <strong>{names[kind]}</strong>
            {link && <b className="sf-braid">{link.name} +{link.heal ? link.heal + " HP" : link.extra}</b>}
            <span>{stats[kind] + (link?.extra ?? 0)} damage</span>
            <small>{kind === "nova" ? locked ? "Needs 2 focus" : "−2 focus" : kind === "ward" ? "Block · +1 focus" : "+1 focus"}</small>
          </button>;
        })}
      </div>
    </div>}
    <form className="sf-turn sf-play" aria-labelledby="sf-question" ref={form} tabIndex={-1} hidden={!spell} onSubmit={event => {
      event.preventDefault();
      if (spell && answer.trim() && !busy && left !== 0) void act({ action: "cast", answer, spell });
    }}>
      <div className="sf-reading">
        <div className="sf-byline">
          {spell && (technical ? <Mechanism kind={technical} action={spell} /> : <img className="sf-emblem" src={"/art/starfall/cards/" + spell + ".webp"} alt="" />)}
          <div>
            <div className="sf-kicker">{question.level ? paceLabels[question.level] : "Story task"} · {chosen?.name ?? (spell && names[spell])} · {spell && stats[spell] + (chosen?.extra ?? 0)} {spell === "ward" ? "dmg · Block" : "damage"}{chosen?.heal ? " · Restore up to " + chosen.heal + " HP" : ""}</div>
            {question.recall && <p>Recall · {question.recall}</p>}
            <h2 id="sf-question">{question.prompt}</h2>
          </div>
        </div>
        <BrassTiles run={battle.passage} compact />
        <Puzzle question={question} answer={answer} onChange={setAnswer} />
        <Familiar pet={battle.familiar} mood={question.hint ? "think" : "listen"}
          advice={question.hint ?? (stats.rank ? stats.ability.name + " " + stats.rank + "/3 · " + stats.ability.perk + ". " : "") + (battle.intent >= 4 ? "A heavy strike is coming. A correct " + names.ward + " blocks it." : stats.ability.coaching)}
          onHint={!busy && question.hint === undefined ? () => void act({ action: "hint" }) : undefined} />
        <PracticeBreak battle={battle} profile={profile} library={library} act={act} busy={busy} />
      </div>
      <div className="sf-cast-row">
        <button type="button" className="sf-link" disabled={busy} onClick={() => setSpell(null)}>{technical === "program" ? "Change signal" : technical ? "Change drive" : "Change spell"}</button>
        <button className="sf-primary" disabled={busy || !answer.trim() || left === 0}>{technical === "program" ? "Send" : technical ? "Engage" : "Cast"} {spell && names[spell]}</button>
      </div>
    </form>
  </>;
}

function Practice(props: Props) {
  const { battle, act, busy, profile, offset } = props;
  const { topic, question, practice, status, drill } = battle;
  const [answer, setAnswer] = useState("");
  const chapter = CHAPTERS.find(item => item.id === topic);
  const shore = shoreFor(topic, profile.skills);
  const tale = storyFor(topic, profile);
  const unlocked = !chapter || CHAPTERS.slice(0, CHAPTERS.indexOf(chapter)).every(item => profile.skills[item.id]?.wins);
  const scene = battle.passage ? describePassage(battle.passage.id)?.art : battle.works ? "underpier" : !drill && status === "won" && topic === "keeper" && unlocked ? "answer" : shore ? shore.art : unlocked && (tale?.art ?? props.mission?.arc.art);
  if (!practice) return null;
  return <section className="sf-book sf-practice" aria-label="Independent practice">
    <div className="sf-index-head">
      <h3>{battle.passage ? "Lock " + (battle.passage.step + 1) + "/5" : battle.works ? "Room " + battle.works.room + " of 3 · Ferry works" : chapter?.skill ?? battle.title}</h3>
      <span role="status">{drill ? drill.answered + " of " + drill.size + " answered" : practice.solved + " / " + practice.target + " solved"}</span>
      {status === "playing" && <button className="sf-link" disabled={busy} onClick={() => act({ action: "leave" })}>{drill?.resume ? "Resume quest" : "End practice"}</button>}
    </div>
    <div className="sf-spread">
      <StoryPlate scene={scene || undefined} calm={status !== "won" || !!drill} won={!drill && status === "won"}>
        {battle.works || battle.passage ? battle.title : shore?.title ?? tale?.title ?? props.mission?.arc.title ?? battle.title}
      </StoryPlate>
      <div className="sf-letter">
        {question ? <>
          <form className="sf-practice-form" onSubmit={event => {
            event.preventDefault();
            if (answer.trim() && !busy) void act({ action: "check", answer });
          }}>
            <span className="sf-kicker">{question.recall ? "Recall · " + question.recall : (question.level ? paceLabels[question.level] : "Story task") + (drill?.revisiting ? " · Try it again from memory" : " · Take your time")}</span>
            <h2 id="sf-question">{question.prompt}</h2>
            <BrassTiles run={battle.passage} compact />
            <Puzzle question={question} answer={answer} onChange={setAnswer} />
            <button className="sf-primary" disabled={busy || !answer.trim()}>Check answer</button>
          </form>
          <Familiar pet={battle.familiar} mood={question.hint ? "think" : "listen"} skill={drill || battle.works || battle.passage ? undefined : profile.skills[turnSkill(battle)]} now={profile.reviewPreferences?.[turnSkill(battle)] === "rest" ? undefined : Date.now() + offset}
            advice={question.hint ?? (drill ? "Try a first step on your own. I can help if you get stuck." : "Work at your own pace. I’ll keep your place if you leave for the world.")}
            onHint={!busy && question.hint === undefined ? () => void act({ action: "hint" }) : undefined} />
          <PracticeBreak {...props} />
        </> : drill ? <SetResult {...props} lesson={props.library.find(item => item.id === topic)} /> : <Resolution {...props} />}
      </div>
    </div>
  </section>;
}

function Resolution({ battle, profile, act, busy, ideas, links, offset, wayfarer, onPier, onPear, mission, library, onward, choose }: Props) {
  const { status, result, topic, practice } = battle;
  const [pace, setPace] = useState<Pace>(battle.pace ?? "adaptive");
  if (!result) return null;
  if (battle.passage) return <PassageResult battle={battle} profile={profile} busy={busy} act={act} onPear={onPear} />;
  if (battle.works) return <WorksResult battle={battle} busy={busy} act={act} onPier={onPier} onPear={onPear} />;
  const shore = shoreFor(topic, profile.skills);
  const subject = result.recalledTopic ?? topic;
  const notes = library.find(item => item.id === subject);
  const chapter = CHAPTERS.find(item => item.id === subject);
  const won = status === "won";
  const finished = status !== "playing";
  const tale = storyFor(topic, profile);
  const unlocked = CHAPTERS.slice(0, CHAPTERS.findIndex(item => item.id === topic)).every(item => profile.skills[item.id]?.wins);
  const controls = <div className="sf-row">
      {!finished && <PacePicker value={pace} onChange={setPace} busy={busy} />}
      {!finished ? <button className="sf-primary" disabled={busy} onClick={() => act({ action: "next", pace })}>{practice ? "Next problem" : "Next turn"}</button> : <>
        {onward && <button className="sf-primary" disabled={busy} onClick={onward.open}>{onward.text}</button>}
        <button className={onward || (won && chapter && profile.choices?.crossing !== undefined && profile.skills[topic]?.wins === 1) ? "sf-btn" : "sf-primary"} disabled={busy} onClick={() => act({ action: "leave" })}>
          {won && shore ? "Choose what happens next" : won && topic === "pier" && !profile.skills.keeper?.wins && !profile.syllabus.length ? "Open the ledger" : "Return to story"}</button>
        {status === "lost" && <button className="sf-btn" disabled={busy} onClick={() => act({ action: "start", topic, timed: false, practice: true, pace: "foundation" })}>Try gentle practice</button>}
      </>}
    </div>;
  return <section className={practice ? "sf-outcome" : "sf-play sf-outcome"}>
    <div className={!practice && !finished ? "sf-reading" : undefined}>
      <div role="status">
        {won ? <header className="sf-won-head">
          <Portrait pet={shore?.npc ?? tale?.npc ?? mission?.arc.npc ?? battle.familiar} size={52} mood="joy" />
          <div>
            <span className="sf-kicker">{battle.reward === 100 ? "A star rekindled" : battle.reward ? "Review complete" : "Quest complete"}</span>
            <h2>{shore?.title ?? tale?.title ?? mission?.arc.title ?? battle.title}</h2>
          </div>
          {!!battle.reward && <span className="sf-earned-xp">+{battle.reward} XP</span>}
        </header> : <h2>{finished ? "Rest at the hearth" : result.correct ? practice || result.trace ? "That works" : "A true cast" : "Try a different approach"}</h2>}
        {won && !practice && topic === "keeper" && unlocked && <StoryReveal scene="answer" alt="A light answers Barnaby’s bell across the lake." />}
        {won && tale && (unlocked || "keepsake" in tale) && <p className="sf-story-text">
          {"keepsake" in tale && <strong>{tale.keepsake} · </strong>}{tale.outcome}
        </p>}
        {won && unlocked && (topic === "pier" || topic === "keeper") && <PierReward battle={battle} profile={profile} wayfarer={wayfarer} />}
        {won && shore && <p className="sf-story-text">{"evidence" in shore ? shore.evidence : shore.question}</p>}
        {won && mission && <div className="sf-story-text">
          {!shore && <p>{atlasQuest(topic)?.outcome}</p>}
          {mission.complete && <p>{mission.arc.outcome}</p>}
          <small>{mission.done} of {mission.total} lessons complete{!mission.complete && !mission.next ? " · Your chosen path ends here" : ""}</small>
        </div>}
        {won && chapter && profile.skills[topic]?.wins === 1 && CHAPTERS.every(item => profile.skills[item.id]?.wins) &&
          <div className="sf-reunion">
            <StoryReveal scene="places/homecoming" alt="Barnaby and Nell meet again on Lantern Pier." />
            <Homecoming profile={profile} library={library} busy={busy} act={act} choose={choose} origin={wayfarer.origin} />
          </div>}
        {result.trace && <MachineReadout trace={result.trace} />}
        <Working result={result} compact={won} />
        {status === "playing" && result.correct && unlocked && battle.foe === "keeper" && <p className="sf-quote">
          {battle.guardian?.solved === 1 ? "A page turns by itself. One small thumbprint, in faded blue ink." :
            battle.guardian?.solved === 2 ? "A second print appears beside it. Barnaby’s paw fits over both." : "The bell is nearly still. Hold the count a little longer."}</p>}
        {!practice && !won && <small className="sf-turn-summary">{!finished && battle.focus >= 2 && result.correct && <b>{actionsFor(topic).nova} ready · </b>}{result.damage} dealt · {result.effect === "ward" && battle.enemyHp > 0 ? "Attack blocked" : result.taken + " taken"}{status === "lost" && " · Your progress is safe."}</small>}
      </div>
      {!finished && <TrialContext lesson={notes} profile={profile} />}
      {!result.correct && (notes ? <FieldNotes lesson={notes} /> : chapter &&
        <ChapterNotes topic={subject} label={chapter.skill} level={result.level} />)}
      {(finished || practice) && controls}
      {!finished && !result.correct && <PracticeBreak battle={battle} profile={profile} library={library} act={act} busy={busy} />}
      {finished && <details className="sf-replay">
        <summary>{won ? "Play again or revisit the pier" : "Retry this trial"}</summary>
        <div className="sf-row">
          <button className="sf-btn" disabled={busy} onClick={() => act({ action: "start", topic, pace, timed: battle.timed, practice: !!practice })}>{practice ? "Practice again" : "Retry trial"}</button>
          {won && onPier && <button className="sf-link" disabled={busy} onClick={async () => {
            if (await act({ action: "leave" })) onPier();
          }}>Visit the lanterns</button>}
        </div>
        {won && (topic === "gears" || topic === "program") && <p>Equip your {RELICS[topic].name} in Gear to use your winning design.</p>}
      </details>}
      {finished && <ExtraPractice topic={topic} pace={pace} busy={busy} act={act} />}
      {!won && (practice || !result.correct || finished) && <Familiar pet={battle.familiar} mood={result.correct ? "joy" : "care"} skill={profile.skills[result.recalledTopic ?? topic]} now={profile.reviewPreferences?.[turnSkill(battle)] === "rest" ? undefined : Date.now() + offset}
        advice={!result.correct ? "Let’s try a smaller step. You can open the worked example or practise first." : practice ? "Can you predict the next result before you test it?" : battle.focus >= 2 ? actionsFor(topic).nova + " is charged. You can spend two focus on your next turn." : "That worked. Try to predict the next result before you test it."} />}
      {finished && <Discoveries reflection={mission?.arc.question} links={links} topic={topic} ideas={ideas} title={battle.title} />}
    </div>
    {!finished && !practice && controls}
  </section>;
}

// The server settles the turn once. This timeline only reveals the settled events.
function useExchange(battle: Trial) {
  const { quietMode } = useGardenShell();
  const [reduced, setReduced] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(query.matches);
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  const quiet = reduced || quietMode;
  const { result, status, turn } = battle;
  const attack = result?.effect;
  const counter = !!result && counterFor(result.effect, result.taken, battle.enemyHp);
  const workshop = !!result?.trace;
  const [progress, setProgress] = useState({ at: 0, turn });
  useEffect(() => {
    if (!attack) { setProgress({ at: 0, turn }); return; }
    if (quiet) { setProgress({ at: Infinity, turn }); return; }
    const clock = exchangeTimeline(attack, counter, status, workshop);
    const timers = clock.marks.filter(at => workshop || !clock.isContact(at)).map(at => window.setTimeout(() => {
      setProgress(previous => ({ at: Math.max(at, previous.turn === turn ? previous.at : 0), turn }));
    }, Math.round(at * 1000)));
    return () => timers.forEach(timer => window.clearTimeout(timer));
  }, [attack, counter, status, quiet, turn, workshop]);
  const at = quiet ? Infinity : progress.turn === turn ? progress.at : 0;
  const phase = attack ? exchangeTimeline(attack, counter, status, workshop).at(at) : {
    effect: "idle" as const, done: true, playerHit: false, enemyHit: false, impact: false,
  };
  const land = () => {
    if (!attack || phase.done) return;
    const contact = exchangeTimeline(attack, counter, status, workshop).contactFor(phase.effect === "hurt");
    setProgress(previous => previous.turn === turn && previous.at >= contact ? previous : { at: contact, turn });
  };
  return { ...phase, land, quiet, skip: () => setProgress({ at: Infinity, turn }) };
}

export function TrialPanel(props: Props) {
  return props.battle.practice ? <Practice key={(props.battle.drill ? "set-" : "quest-") + props.battle.turn} {...props} /> : <Combat {...props} />;
}

function Combat(props: Props) {
  const { battle, profile, wayfarer, busy, act, onClose } = props;
  const { result, status } = battle;
  const [retreat, setRetreat] = useState(false);
  const stats = loadout(profile, battle.familiar, battle.topic, battle.intent, battle.equipped);
  const { effect, done, land, impact, playerHit, enemyHit, quiet, skip } = useExchange(battle);
  const playing = result && !done;
  const hurt = effect === "hurt";
  const art = battle.passage ? describePassage(battle.passage.id)?.art : battle.works ? "underpier"
    : shoreFor(battle.topic, profile.skills)?.art ?? storyFor(battle.topic, profile)?.art ?? props.mission?.arc.art;
  const hp = battle.hp + (playing && !playerHit ? result.taken : 0);
  const enemyHp = battle.enemyHp + (playing && !enemyHit ? result.damage : 0);
  const output = result?.trace && (result.trace.kind === "program" ? "Signal received" : "Sluice engaged");
  const caption = () => {
    if (!result || effect === "idle") return "";
    if (effect === "won") return "Victory";
    if (effect === "lost") return "The stars dim";
    if (hurt) {
      if (result.trace && !result.correct) return "Check the output";
      if (impact && !result.taken) return handFor(battle).ward + " holds";
      return battle.enemy + " strikes";
    }
    if (output) return impact ? output : result.trace?.kind === "program" ? "Running the signal" : "Driving the mill";
    return result.weave ?? spells[effect];
  };
  const change = playing && impact && <b key={effect} className="sf-impact" data-hurt={hurt}>
    {hurt ? result.taken ? "−" + result.taken : "Blocked" : result.damage ? "−" + result.damage : "Held"}
  </b>;
  return <section className="sf-duel" data-scene={playing ? "exchange" : result ? "review" : "turn"} aria-label={battle.title}>
    {result?.trace ? <WorkshopRun trace={result.trace} correct={result.correct} quiet={quiet} />
      : machineFor(battle) ? <div className="battle-stage sf-workshop-view" data-machine={machineFor(battle)}>
        <StoryPlate scene={machineFor(battle) === "gears" ? "engine" : "places/signal"} calm={quiet} />
      </div> : <BattleStage onContact={land}
      still={quiet && result && status === "playing" ? result.effect : undefined}
      blocked={hurt && result?.taken === 0} palette={resolveArcPalette(art, battle.familiar)} timed={battle.timed} quiet={quiet}
      wayfarer={battle.equipped ? { ...wayfarer, tool: battle.equipped.tool, familiar: battle.familiar } : wayfarer}
      foe={battle.foe} effect={effect} nonce={battle.turn * 10 + ["idle","bolt","ward","nova","hurt","won","lost"].indexOf(effect)} />}
    <div className="sf-vitals">
      <div className="sf-combatant">
        {hurt && change}
        <strong>{wayfarer.wayfarerTitle}</strong>
        <div className="sf-life"><i style={{ width: hp / battle.vitality * 100 + "%" }} /></div>
        <span>{hp}/{battle.vitality} HP</span>
        <span className="sf-focus" aria-label={battle.focus + " of 3 focus"}>{[1,2,3].map(n => <i key={n} data-lit={n <= battle.focus} />)} <span>Focus</span></span>
        {!playing && <small className="sf-equipped">{stats.detail || RELICS[profile.relic].name}{battle.ticket && " · Ticket ready"}</small>}
      </div>
      <div className="sf-combatant sf-opponent">
        {!hurt && change}
        <strong>{battle.enemy}</strong>
        {battle.guardian && <small className="sf-seals">{battle.guardian.solved >= 3 ? "Seals broken" : battle.guardian.solved + " / 3 seals" + (battle.question?.recall ? " · Recall" : "")}</small>}
        <div className="sf-life"><i style={{ width: enemyHp / battle.maxEnemyHp * 100 + "%" }} /></div>
        <span>{enemyHp}/{battle.maxEnemyHp} HP</span>
        {!result && <small className="sf-incoming">
          <span>{battle.foe === "stag" && battle.enemyHp <= battle.maxEnemyHp / 2 ? "Eclipse · " : ""}</span>Incoming {Math.max(0, battle.intent - stats.armor)}<span> damage</span>
        </small>}
      </div>
    </div>
    {!result ? <Turn key={battle.turn + ":" + battle.deadline} {...props} /> : playing ? <>
      <div key={effect} className="sf-flourish" role="status">{caption()}</div>
      <button className="sf-link sf-skip" onClick={skip}>Skip animation</button>
    </> : <Resolution {...props} />}
    {!playing && <div className="sf-exit">
      {retreat && status === "playing" ? <>
        <button className="sf-link" disabled={busy} onClick={() => act({ action: "leave" })}>End this encounter</button>
        <button className="sf-link" onClick={() => setRetreat(false)}>Stay</button>
      </> : <>
        <button className="sf-link" onClick={onClose}>Back to world</button>
        {status === "playing" && <button className="sf-link" onClick={() => setRetreat(true)}>Retreat</button>}
      </>}
    </div>}
  </section>;
}
