"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { WayfarerProfile } from "@/contracts/avatar";
import { formatInviteCode, normalizeInviteCode } from "@/contracts/duel";
import { EXPEDITION_DIFFICULTIES, EXPEDITION_MISSIONS, type ExpeditionConfig, type ExpeditionLobbyView,
  type ExpeditionView } from "@/contracts/expedition";
import { useTogether, type PlayTogether } from "./useTogether";
import { ExpeditionPlay } from "./ExpeditionPlay";
import { badge, missions, PairedBadges } from "./PairedBadges";
import { MISSION_CHAPTERS } from "./expedition-review";

const label = ({ mode, difficulty }: ExpeditionConfig) =>
  (mode === "battle" ? "Battle" : "Peaceful") + " · " + EXPEDITION_DIFFICULTIES[difficulty];

function Intro({ lobby, play, busy, recall }: { lobby: ExpeditionLobbyView; play: PlayTogether; busy: boolean; recall: (id: string) => void }) {
  const [code, setCode] = useState("");
  const [config, setConfig] = useState<ExpeditionConfig>({ mission: "gears", mode: "battle", difficulty: "foundation" });
  const mission = EXPEDITION_MISSIONS[config.mission];
  const clean = normalizeInviteCode(code);
  const wins = lobby.recent.filter(item => item.status === "finished");
  return <>
    <div className="pair-intro">
      <div className="pair-invitation">
        <img src="/art/starfall/together/table.webp" alt="Two travellers fit the halves of a brass star together." />
        <div>
          <h2>Meet me by the water</h2>
          <p>Invite one friend. Each of you solves a different part, then you use both findings to finish the turn.</p>
          <form onSubmit={e => { e.preventDefault(); if (clean) play({ action: "join", code: clean }); }}>
            <label htmlFor="pair-code">Have an invite?</label>
            <div className="sf-row">
              <input id="pair-code" className="sf-input" autoComplete="off" autoCapitalize="characters" maxLength={24}
                value={code} onChange={e => setCode(e.target.value)} placeholder="XXXX-XXXX" aria-label="Invitation code" />
              <button className="sf-btn" type="submit" disabled={!clean || busy}>Join</button>
            </div>
            {!!code && !clean && <small>Enter the eight characters from your friend’s code.</small>}
          </form>
        </div>
      </div>
      <section className="pair-create">
        <span className="sf-kicker">Together · Two players</span>
        <h2>Choose an expedition</h2>
        <div className="pair-missions" role="group" aria-label="Mission">{missions.map(id => (
          <button type="button" key={id} aria-pressed={config.mission === id} disabled={busy}
            onClick={() => setConfig({ ...config, mission: id })}>
            <img src={badge(id)} width={48} height={48} alt="" />
            <span>{EXPEDITION_MISSIONS[id].title}<small>{EXPEDITION_MISSIONS[id].skill}</small></span>
          </button>
        ))}</div>
        <p>{mission.story}</p>
        <div className="pair-options">
          <label>Game mode<select className="sf-input" disabled={busy} value={config.mode}
            onChange={e => setConfig({ ...config, mode: e.target.value as ExpeditionConfig["mode"] })}>
            <option value="battle">Battle</option><option value="peaceful">Peaceful</option>
          </select></label>
          <label>Challenge<select className="sf-input" disabled={busy} value={config.difficulty}
            onChange={e => setConfig({ ...config, difficulty: e.target.value as ExpeditionConfig["difficulty"] })}>
            {Object.entries(EXPEDITION_DIFFICULTIES).map(([id, value]) => <option key={id} value={id}>{value}</option>)}
          </select></label>
        </div>
        <small>{config.mode === "battle" ? "Share health, pick tactics and face three foes at once." : "Bring three stations to life together, with no damage or time pressure."}</small>
        <button type="button" className="sf-primary" disabled={busy} onClick={() => play({ action: "create", config })}>Create a private invite</button>
        <small>Two separate accounts. You’ll appear as West and East and can exchange preset signals.</small>
        <a className="sf-link pair-crossroads" data-mode="together" href="#starfall/duels">Rather race head-to-head? Duels</a>
      </section>
    </div>
    <PairedBadges stats={lobby.stats} />
    {wins.length > 0 && <details><summary>Recent crossings</summary>
      {wins.map(item => <div key={item.id} className="sf-lesson">
        <button type="button" className="sf-link" disabled={busy} onClick={() => recall(item.id)}>{EXPEDITION_MISSIONS[item.config.mission].title}</button>
        <small>{label(item.config)} · {new Date(item.endedAt).toLocaleDateString()}</small>
      </div>)}
    </details>}
  </>;
}

function Invitation({ room, now, play, busy }: { room: ExpeditionView; now: () => number; play: PlayTogether; busy: boolean }) {
  const [copy, setCopy] = useState("");
  const [remaining, setRemaining] = useState(0);
  const code = formatInviteCode(room.inviteCode!);
  useEffect(() => {
    const tick = () => setRemaining(Math.max(0, Math.ceil((Date.parse(room.expiresAt) - now()) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [room.expiresAt, now]);
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopy("Code copied");
    } catch { setCopy("Select the code above to copy it."); }
  };
  return <section className="pair-intro">
    <img className="pair-letter" src="/art/starfall/together/table.webp" alt="" />
    <div className="pair-create">
      <span className="sf-kicker">{label(room.config)} · West</span>
      <h2>{EXPEDITION_MISSIONS[room.config.mission].title}</h2>
      <p>Give this code only to your friend. They can join from Journal → Together on their own account.</p>
      <strong className="pair-code">{code}</strong>
      <div className="sf-row"><button className="sf-btn" type="button" onClick={copyCode}>Copy code</button>
        <span role="status">{copy}</span></div>
      <p>{remaining ? "Waiting for East · " + Math.floor(remaining / 60) + ":" + String(remaining % 60).padStart(2, "0") : "Checking the invitation…"}</p>
      <small>Play starts when your friend joins. You can close the journal and come back.</small>
      <button type="button" className="sf-link" disabled={busy} onClick={() => play({ action: "leave", expeditionId: room.id })}>Cancel invitation</button>
    </div>
  </section>;
}

export function Together({ wayfarer, onChime, solo, onMood, onPractice }: {
  onMood?: (mood: "calm" | "study" | "battle" | "return") => void;
  wayfarer: WayfarerProfile; onChime: (won: boolean) => void; solo?: (topic: string) => void;
  /** Starts three Foundations practice problems outside the story; undefined while occupied. */
  onPractice?: (topic: string) => void;
}) {
  const { lobby, problem, offline, locked, retry, pending, auth, open, play, serverNow } = useTogether();
  const room = lobby?.expedition;
  const mood = room?.status === "finished" ? "return" : room?.status !== "active" ? "calm" : room.config.mode === "peaceful" ? "study" : "battle";
  useEffect(() => { onMood?.(mood); }, [onMood, mood]);
  return <div className="pair" aria-busy={pending}>
    {(problem || offline) && <div role="alert" className="pair-error">{offline || problem}{" "}
      {auth ? <Link href="/login?next=%2Fworld%23starfall%2Ftogether">Sign in</Link> : <>
        {retry && <button type="button" className="sf-btn" onClick={retry}>Check my move</button>}
        <button type="button" className="sf-link" disabled={pending} onClick={() => open(room?.id)}>Refresh</button>
      </>}
    </div>}
    {!lobby ? !offline && <p role="status">Setting the table for two…</p> :
      !room ? <Intro lobby={lobby} play={play} busy={locked} recall={open} /> :
      room.status === "open" ? <Invitation key={room.id} room={room} play={play} busy={locked} now={serverNow} /> :
      room.status === "active" || room.status === "finished" ?
        <ExpeditionPlay key={room.id} room={room} wayfarer={wayfarer} play={play} busy={locked}
          onChime={onChime} solo={solo} onPractice={onPractice} back={() => open()} /> :
        <div className="pair-closed">
          <h2>{room.status === "expired" ? "The crossing has closed" : room.status === "left" ? "A traveller left the crossing" : "Invitation cancelled"}</h2>
          <p>Your earlier badges are safe. You can start a fresh expedition whenever you like.</p>
          <button type="button" className="sf-primary" onClick={() => open()}>Back to Together</button>
          {onPractice && <button type="button" className="sf-link" data-practice-topic={MISSION_CHAPTERS[room.config.mission]}
            onClick={() => onPractice(MISSION_CHAPTERS[room.config.mission])}>
            Practise {EXPEDITION_MISSIONS[room.config.mission].skill.toLowerCase()} on your own
          </button>}
        </div>}
  </div>;
}
