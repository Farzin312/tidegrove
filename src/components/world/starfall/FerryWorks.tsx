import { StoryPlate, StorySignature } from "./StoryPlate";
import { hasTicket } from "@/contracts/lantern-pier";
import type { Pace, StarAction, StarProfile, Trial } from "@/contracts/starfall";
import { Portrait } from "./Familiar";
import { MachineReadout } from "./Mechanism";
import { PacePicker } from "./PacePicker";
import { SkiffChest } from "./SkiffChest";

type Controls = { busy: boolean; act: (action: StarAction) => Promise<boolean> };

export function FerryWorks({ profile, act, busy, pace, setPace, back, visitTree }: Controls & {
  profile: StarProfile; pace: Pace; setPace: (pace: Pace) => void; back: () => void; visitTree: () => void;
}) {
  const unlocked = hasTicket(profile);
  return <section className="sf-spread">
    <div className="sf-works-plate">
      <StoryPlate scene="underpier" alt="A copper wheel and a signal relay flank a skiff deep beneath the pier.">Lantern Pier · Three rooms</StoryPlate>
      <SkiffChest profile={profile} busy={busy} act={act} visitTree={visitTree} />
    </div>
    <div className="sf-letter">
      <div className="sf-byline">
        <StorySignature pet="pip" mood="think" />
        <div><span className="sf-kicker">Pip · Dungeon</span><h2>The sunken ferry works</h2></div>
      </div>
      <p className="sf-quote">“Barnaby kept a spare oar under the stairs for eleven years. I found the boat that goes with it. Help me bring her up?”</p>
      <ol>
        <li>Count the lights on the flooded gauge.</li>
        <li>Choose a passage. Fit the mill gears or write a signal program.</li>
        <li>Use your own machine to break three seals on the lift.</li>
      </ol>
      {unlocked ? <>
        <p>Five locks. Carry health and focus between rooms or take the quiet route. Both earn the same seals. Back to world saves your place.</p>
        <PacePicker value={pace} onChange={setPace} busy={busy} />
        <div className="sf-row">
          <button className="sf-primary" disabled={busy} onClick={() => act({ action: "descend", practice: false, pace })}>Enter dungeon</button>
          <button className="sf-btn" disabled={busy} onClick={() => act({ action: "descend", practice: true, pace })}>Quiet expedition</button>
        </div>
        <small>Untimed · The workshop starts with a foundation build. Your first clear reveals a locked chest. Replays keep their own records and leave story reviews untouched.</small>
      </> : <>
        <p>Finish both Lantern Pier quests in battle or quiet practice. Nell’s ticket opens the gate below.</p>
        <button className="sf-primary" disabled={busy} onClick={back}>Return to Lantern Pier</button>
      </>}
      <div className="sf-works-records">{(["gears","program"] as const).map(route => {
        const record = profile.ferryWorks?.[route];
        return <div key={route} className="sf-byline">
          <img src={"/art/starfall/archive/" + (record ? "gold" : "seal") + ".webp"} width="46" height="46" alt={record ? "Earned" : "Locked"} />
          <div><strong>{route === "gears" ? "Millwright" : "Signal keeper"}</strong>
            <small>{record ? " · " + record.clears + " cleared · Best " + record.best + " turns" + (record.independent ? " · Flawless" : "") : " · Clear the " + (route === "gears" ? "mill" : "relay") + " route"}</small></div>
        </div>;
      })}</div>
    </div>
  </section>;
}

export function WorksResult({ battle, busy, act, onPier, onPear }: Controls & { battle: Trial; onPier?: () => void; onPear: () => void }) {
  const { works, result, status, practice } = battle;
  if (!works || !result) return null;
  const finished = status !== "playing";
  const won = status === "won";
  const fork = works.room === 1 && result.correct;
  const seal = works.route === "gears" ? "Millwright" : "Signal keeper";
  const name = works.room === 1 ? "Flooded gauge" : works.room === 2 ? works.route === "gears" ? "Millrace" : "Signal relay" : "Skiff lift";
  return <section data-fork={fork} className={practice ? "sf-outcome" : "sf-play sf-outcome"}>
    <div role="status">
      <span className="sf-kicker">Room {works.room} of 3 · {name}</span>
      <h2>{won ? seal + " seal" : finished ? "The lift settles" : fork ? "Two passages open" : result.correct ? "The chain moves" : "Try another approach"}</h2>
      {!practice && (fork || won) && <img className="sf-answer" src="/art/starfall/underpier.webp" alt="A little boat waits between the mill and the relay." />}
      {result.trace && <MachineReadout trace={result.trace} />}
      <p>{result.note}</p>
      {won && <div className="sf-byline">
        <Portrait pet="barnaby" mood="care" />
        <div><p>Along the oar, in a child’s uneven letters, someone has carved “For my brother, when he’s tall enough.” Barnaby stands the oar beside him. It comes just to his chin.</p>
          <p>{works.route === "gears" ? "Your paddle wheel turns beside the pier." : "Your signal lamp shines beside the pier."} Return to Dungeons to inspect the chest under the seat.</p>
          <small>{works.attempts} turns · {works.assisted ? "With help" : works.attempts === 5 ? "Flawless · Five independent solves" : "Solved without hints"}</small></div>
      </div>}
      {fork && <p>Pip holds the lamp low. “Either passage will wake the lift.”</p>}
      {!practice && <small>{result.damage} dealt · {result.taken} taken · {battle.hp} HP left</small>}
    </div>
    <div className="sf-row">
      {finished ? <>
        <button className="sf-primary" disabled={busy} onClick={() => act({ action: "leave" })}>Return to dungeons</button>
        {won && <button className="sf-btn" disabled={busy} onClick={onPear}>See the fruit on your tree</button>}
        {won && onPier && <button className="sf-btn" disabled={busy} onClick={async () => {
          if (await act({ action: "leave" })) onPier();
        }}>See the skiff</button>}
        <button className="sf-btn" disabled={busy} onClick={() => act({ action: "descend", practice: !won || !!practice, pace: battle.pace })}>
          {won ? "Run again" : "Retry quietly"}</button>
      </> : fork ? <>
        <button className="sf-primary" disabled={busy} onClick={() => act({ action: "next", route: "gears" })}>Fit the mill gears</button>
        <button className="sf-btn" disabled={busy} onClick={() => act({ action: "next", route: "program" })}>Program the relay</button>
      </> : <button className="sf-primary" disabled={busy} onClick={() => act({ action: "next" })}>
        {result.correct ? works.room === 2 ? "Enter the lift" : "Next seal" : "Try again"}</button>}
    </div>
  </section>;
}
