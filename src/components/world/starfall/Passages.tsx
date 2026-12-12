import { StoryPlate, StorySignature } from "./StoryPlate";
import { useState } from "react";
import { CHAPTERS, type Lesson, type Pace, type StarAction, type StarProfile, type Trial } from "@/contracts/starfall";
import { describePassage, passageTopics, VAULTS, type PassageRun } from "@/contracts/passages";
import { REALM_ARCS } from "@/contracts/realm-arcs";
import { hasTicket } from "@/contracts/lantern-pier";
import { FerryWorks } from "./FerryWorks";
import { Portrait } from "./Familiar";
import { PacePicker } from "./PacePicker";
import { MachineReadout } from "./Mechanism";

interface Controls { busy: boolean; act: (action: StarAction) => Promise<boolean> }
interface Props extends Controls {
  profile: StarProfile; library: Lesson[]; pace: Pace; setPace: (pace: Pace) => void;
  choose: (id: string) => void; visitTree: () => void; initial?: string;
}

export function Passages({ profile, library, busy, act, pace, setPace, choose, visitTree, initial }: Props) {
  const realms = Object.keys(REALM_ARCS);
  const [index, setIndex] = useState(initial?.startsWith("realm:") ? "atlas" : initial ?? "works");
  const [realm, setRealm] = useState(() => initial?.startsWith("realm:") ? initial.slice(6) : realms.find(name =>
    !profile.passages?.["realm:" + name] && passageTopics("realm:" + name, library).every(id => profile.skills[id]?.wins)) ??
    realms.find(name => library.some(item => item.realm === name && profile.skills[item.id]?.wins)) ?? realms[0]);
  const [path, setPath] = useState<"rise" | "fall">("rise");
  const id = index === "atlas" ? "realm:" + realm : index;
  const info = describePassage(id);
  const topics = passageTopics(id, library);
  const earned = topics.filter(topic => profile.skills[topic]?.wins);
  const record = profile.passages?.[id];
  const needed = topics.find(topic => !profile.skills[topic]?.wins);
  const title = (key: string) => CHAPTERS.find(chapter => chapter.id === key)?.title ?? library.find(lesson => lesson.id === key)?.title;
  const unlocked = hasTicket(profile);
  const regions = [
    ["works", "Lantern Pier", "underpier"],
    ...Object.entries(VAULTS).map(([key, place]) => [key, place.place, place.art]),
    ["atlas", "Atlas vaults", "shores/archive"],
  ];
  const cleared = Object.keys(profile.passages ?? {}).length + Object.values(profile.ferryWorks ?? {}).filter(route => route?.clears).length;
  return <>
    <div className="sf-row"><h3>Under the island</h3><span>{cleared} of {realms.length + 5} passages cleared</span></div>
    <nav className="sf-passages" aria-label="Dungeon entrances">
      {regions.map(([key, place, art]) => {
        const lit = key === "works" ? unlocked : key === "atlas" ? false : passageTopics(key, library).every(item => profile.skills[item]?.wins);
        return <button type="button" key={key} disabled={busy} onClick={() => setIndex(key)} aria-current={index === key ? "page" : undefined}>
          <img alt="" src={"/art/starfall/" + art + ".webp"} />
          <span>{place}<small>{key === "atlas" ? realms.length + " realms" : profile.passages?.[key] ? "Cleared" : lit ? "Open" : "Sealed"}</small></span>
        </button>;
      })}
    </nav>
    {index === "works" ? <FerryWorks profile={profile} busy={busy} act={act} pace={pace} setPace={setPace} visitTree={visitTree}
      back={() => choose(profile.skills.pier?.wins ? "keeper" : "pier")} /> :
      info && <section className="sf-spread" key={id}>
        <StoryPlate scene={info.art}>{info.place} · {info.guardian}</StoryPlate>
        <div className="sf-letter">
          {index === "atlas" && <label className="sf-vault">Choose a realm<select className="sf-input" value={realm} onChange={event => setRealm(event.target.value)}>
            {realms.map(name => {
              const ids = passageTopics("realm:" + name, library);
              return <option key={name} value={name}>{name} · {ids.filter(topic => profile.skills[topic]?.wins).length}/{ids.length}</option>;
            })}
          </select></label>}
          <div className="sf-byline">
            <StorySignature pet={info.npc} mood={record ? "joy" : "think"} />
            <div><span className="sf-kicker">{info.npc} · {earned.length}/{topics.length} discoveries</span><h2>{info.title}</h2></div>
          </div>
          <p>{info.task}</p>
          {!!record && <div className="sf-byline">
            <img src="/art/starfall/archive/gold.webp" alt="" width={42} height={42} />
            <span>{info.badge} · {record.clears} cleared · Best in {record.best} turns{record.unaided ? " · Flawless" : ""}</span>
          </div>}
          {needed ? <>
            <p>Light every lesson in this branch to open the way. Quiet practice counts too.</p>
            <button className="sf-primary" type="button" onClick={() => choose(needed)}>Visit {title(needed)}</button>
          </> : <>
            <p>Each answer turns a brass dial. Keep the three tiles it releases. The first lock combines your readings and the last uses your result. {index === "atlas" && "Each visit rotates the lessons."}</p>
            <div className="sf-row" role="group" aria-label="Tide path">
              {(["rise", "fall"] as const).map(mode => <button type="button" key={mode} className="sf-btn" aria-pressed={path === mode}
                disabled={busy} onClick={() => setPath(mode)}>{mode === "rise" ? "Rising tide" : "Falling tide"}</button>)}
            </div>
            <small>{path === "rise" ? "Follow the trail inland." : "Start at the far end and follow the water out."} The last lock changes with the tide.</small>
            <PacePicker value={pace} onChange={setPace} busy={busy} />
            <div className="sf-row">
              {[false, true].map(practice => <button type="button" key={String(practice)} className={practice ? "sf-btn" : "sf-primary"} disabled={busy}
                onClick={() => act({ action: "explore", practice, pace, passage: id, path })}>{practice ? "Quiet expedition" : "Enter dungeon"}</button>)}
            </div>
            <small>Both paths share one {info.fruit.toLowerCase()}. Replay for a personal best. No change to your lesson reviews.</small>
          </>}
          <button type="button" className="sf-link" onClick={visitTree}>Visit the Remembering Tree</button>
        </div>
      </section>}
  </>;
}

export function BrassTiles({ run, compact = false }: { run?: PassageRun; compact?: boolean }) {
  if (!run || !run.readings.length) return null;
  const tiles = run.readings.slice(0, 3);
  if (run.id.startsWith("realm:") && run.path === "fall" && run.step >= 3) tiles.reverse();
  return <div className="sf-tiles" data-compact={compact} role="group" aria-label="Brass tiles">
    <small>{run.path === "rise" ? "Rising tide" : "Falling tide"}</small>
    {tiles.map((value, i) => <b key={i}>{value}</b>)}
    {run.readings.length > 3 && <small>Lock four · {run.readings[3]}</small>}
  </div>;
}

export function PassageResult({ battle, profile, busy, act, onPear }: Controls & { battle: Trial; profile: StarProfile; onPear: () => void }) {
  const run = battle.passage!, result = battle.result!, won = battle.status === "won", lost = battle.status === "lost";
  const info = describePassage(run.id)!;
  const record = profile.passages?.[run.id];
  return <section className="sf-play sf-outcome">
    <div role="status">
      <h2>{won ? info.badge : lost ? "A safe return" : !result.correct ? "Try this lock again" :
        run.step < 3 ? "Brass tile " + (run.step + 1) + " recovered" : "One lock left"}</h2>
      {result.trace && <MachineReadout trace={result.trace} />}
      <p>{result.note}</p>
      <BrassTiles run={run} />
      {result.correct && run.step === 0 && <small>The dial repeats 2, 3, 4, 5, 6. It counts whole units in a reading or letters and digits in a written answer.</small>}
      {won && <>
        <div className="sf-byline"><Portrait pet={info.npc} mood="joy" /><p>{info.outcome}</p></div>
        <p>{run.attempts} turns · Best in {record?.best} · {record?.clears === 1 ? info.fruit + " has ripened on the Remembering Tree." : "Your " + info.fruit.toLowerCase() + " is already in the record."}</p>
      </>}
      {lost && <p>Earlier discoveries and personal records are safe. Try the quiet path to explore at your pace.</p>}
    </div>
    <div className="sf-row">
      {!won && !lost ? <button type="button" className="sf-primary" disabled={busy} onClick={() => act({ action: "next" })}>
        {result.correct ? "Continue deeper" : "Try again"}</button> :
        <button type="button" className="sf-primary" disabled={busy} onClick={() => act({ action: "leave" })}>Return to dungeons</button>}
      {won && <button type="button" className="sf-btn" disabled={busy} onClick={onPear}>
        {profile.basket?.[run.id] ? "Visit your tree" : "Find your pear"}
      </button>}
    </div>
  </section>;
}
