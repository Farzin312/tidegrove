import { SPOKEN_TOPICS, SPOKEN_TOPIC_META, type SpokenTopic } from "@/contracts/spoken-study";
import { PIER_REPLIES, pierEnding, type SpokenSummary } from "@/contracts/lantern-pier";
import { loadout, starLevel, type StarProfile, type Trial } from "@/contracts/starfall";
import type { WayfarerProfile } from "@/contracts/avatar";

export function LedgerChoice({ profile, busy, choose }: {
  profile: StarProfile; busy: boolean; choose: (index: 0 | 1) => void;
}) {
  const choice = profile.choices?.keeper;
  return <section className="sf-ledger">
    <strong>Barnaby holds out the rope.</strong>
    <div className="sf-row">
      {([0, 1] as const).map(index => <button key={index} type="button" className="sf-btn"
        aria-pressed={choice === index} onClick={() => choose(index)} disabled={busy}>{PIER_REPLIES[index].label}</button>)}
    </div>
    <p role="status">{choice === undefined ? <small>You can let the moment pass. Your answer is yours alone.</small> : PIER_REPLIES[choice].response}</p>
  </section>;
}

export function PierReward({ battle, profile, wayfarer }: {
  battle: Trial; profile: StarProfile; wayfarer: WayfarerProfile;
}) {
  const first = battle.topic === "pier";
  const skill = profile.skills[battle.topic];
  const stats = loadout(profile, battle.familiar, battle.topic, 1, battle.equipped);
  return <section className="sf-pier-reward">
    {!first && <p>{pierEnding(profile, wayfarer.origin)}</p>}
    <details><summary>{first ? "Tideshell unlocked" : "Nell’s ticket · Ferry works open"}</summary>
    <strong>Level {starLevel(profile.xp)} · {stats.health} HP · {stats.ability.name} {stats.rank}/3</strong>
    <p>{first ? "A leaf on the Remembering Tree shows the way to the pier. The Tideshell in Gear gives you four extra health when equipped." :
      "Two leaves meet above the cottage. Nell’s ticket opens the ferry works in Dungeons and absorbs the extra two damage from your first miss in each future solo battle."}</p>
    <small>{profile.reviewPreferences?.[battle.topic] === "rest" ? "Reminders are paused. Replay whenever you like." : skill.interval ? "Try it from memory on " + new Date(skill.due).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) + "." :
      "Try again whenever you’re ready. Two unaided solves with no misses start your review schedule."}</small></details>
  </section>;
}

export function AwayPractice({ spoken, topic, practice, busy, talk }: {
  spoken: SpokenSummary; topic: SpokenTopic; talk: (prompt: string) => void; practice: (id: string) => void; busy: boolean;
}) {
  const next = SPOKEN_TOPIC_META[spoken.nextTopic] ?? SPOKEN_TOPIC_META.pier;
  const started = spoken.active || spoken.attempts > 0;
  const cue = spoken.active ? "Resume my lesson" : "Practise " + SPOKEN_TOPIC_META[topic].startCue;
  return <section className="sf-away">
    {started && <div className="sf-row">
      <span>Spoken practice{spoken.attempts > 0 && <> · {spoken.solved} of {spoken.attempts} solved · {spoken.guided} with help</>}{spoken.active && " · Session open"}</span>
      <button type="button" disabled={busy} className="sf-link" onClick={() => practice(next.id)}>
        Try {next.name} on your own
      </button>
    </div>}
    <details><summary>Away from the island · Practise by voice</summary>
      <p>Tell your Gardener “Practise {SPOKEN_TOPIC_META[topic].startCue}” or “Resume my lesson”. Ask for a “Lesson hint” or say “My answer is seven”. A campaign session has four short questions. For the Atlas, try “Find Atlas light” or “Practise my next lesson”.</p>
      <button type="button" className="sf-btn" disabled={busy} onClick={() => talk(cue)}>
        {spoken.active ? "Resume with the Gardener" : "Practise " + SPOKEN_TOPIC_META[topic].name + " with the Gardener"}
      </button>
      <p>Type here with the Gardener, or use a connected voice assistant to answer aloud. Both use the same practice record.</p>
      <div className="sf-chapters">
        {SPOKEN_TOPICS.map(id => {
          const data = spoken.byTopic?.[id];
          return <button type="button" key={id} disabled={busy} onClick={() => practice(id)}>
            <div>{SPOKEN_TOPIC_META[id].name}
              <small style={{display:"block"}}>{data?.attempts ? data.solved + " / " + data.attempts + " spoken · " + data.guided + " guided" : "Try on the island"}</small>
            </div>
          </button>;
        })}
      </div>
      <p>For hands-free conversation, connect a trusted voice assistant that supports MCP. Give it its own Visitor Pass with read and cultivate access. These permissions also cover other shared garden data. Keep sensitive notes in the Private Greenhouse.</p>
      <a className="sf-link" href="/gate">Set up a Visitor Pass</a>
      <p>The assistant handles speech. Pause while driving. Only your own in-game trials can earn stars, equipment and badges.</p>
      <p>With the corresponding permissions, you can also ask your assistant to log a meal, plant an idea or connect two seeds. Name both ideas and explain what they have in common.</p>
    </details>
  </section>;
}

export function PierRoute({ profile, topic, choose, now }: {
  profile: StarProfile; topic: string; choose: (id: string) => void; now: number;
}) {
  const { pier, keeper } = profile.skills;
  const stages = [
    { id: "pier", name: "Count the lanterns", skill: pier },
    { id: "keeper", name: "Guard Nell’s seat", skill: keeper },
  ];
  return <nav aria-label="Lantern Pier" className="sf-route">
    {stages.map(({ id, name, skill }, i) => <button key={id} type="button" aria-current={topic === id ? "step" : undefined}
      onClick={() => choose(id)} disabled={id === "keeper" && !pier?.wins}>
      <span>{skill?.wins ? "✦" : i + 1}</span><div>{name}
        <small>{skill?.wins ? profile.reviewPreferences?.[id] !== "rest" && skill.due <= now ? "Review ready" : "Lit · Play again" :
          i ? !pier?.wins ? "After the first light" : "The Bellkeeper" : "Lantern Wisp"}</small>
      </div>
    </button>)}
  </nav>;
}
