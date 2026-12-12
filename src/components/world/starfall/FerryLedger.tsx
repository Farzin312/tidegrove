import { StoryReveal } from "./StoryPlate";
import { useState } from "react";
import { crossings, ferryRoute, ledgerEntry, storyProgress } from "@/contracts/ferry-ledger";
import { reunion } from "@/contracts/shore-tales";
import { CHAPTERS, type Lesson, type StarAction, type StarProfile } from "@/contracts/starfall";
import { ORIGINS } from "@/contracts/origins";
import type { WayfarerOriginId } from "@/contracts/avatar";

type Props = {
  profile: StarProfile;
  library: Lesson[];
  busy: boolean;
  act: (action: StarAction) => Promise<boolean>;
  choose: (topic: string) => void;
  origin?: WayfarerOriginId;
};

export function Homecoming({ profile, library, busy, act, choose, origin = "wonder" }: Props) {
  const [opened, setOpened] = useState(false);
  const entry = ledgerEntry(profile, library);
  if (!entry) return null;
  const route = ferryRoute(profile, library);
  return <div className="sf-homecoming">
    <h3>The first ferry</h3>
    <p>{reunion}</p>
    {entry.memory && <p>{entry.memory}</p>}
    <p>{ORIGINS[origin].ending}</p>
    <p>Pip slips the hairpin back into Nell’s hair. Nell lays a leaf beside yours. The two halves make a map of the lake.</p>
    {opened || route ? <div className="sf-manifest">
      <span className="sf-kicker">Nell’s map · {entry.done} of {entry.total} stories complete</span>
      <p>{entry.note}</p>
      {route ? <>
        <p role="status">{route.next ? route.reply : route.delivered}</p>
        {route.next && <button type="button" className="sf-primary" disabled={busy} onClick={() => choose(route.next!.id)}>
          {route.next.id === route.goal?.id ? route.title : "Learn this first"} · {route.next.title}
        </button>}
      </> : <>
        <p>Two parcels wait on the pier. Which goes on your first run?</p>
        <div className="sf-row">
          {crossings.map((item, index) => <button key={item.realm} className="sf-btn" disabled={busy}
            onClick={() => act({ action: "decide", topic: "crossing", choice: index === 0 ? 0 : 1 })}>{item.label}</button>)}
        </div>
        <small>Your first delivery stays in the ledger. You can visit both families.{!!profile.syllabus.length && " Your chosen study path stays the same."}</small>
      </>}
    </div> : <button className="sf-btn" type="button" onClick={() => setOpened(true)}>Unfold Nell’s map</button>}
  </div>;
}

export function FerryLedger(props: Props) {
  const done = storyProgress(props.profile);
  if (!done) return null;
  const complete = done === CHAPTERS.length;
  return <details className="sf-ledger-book">
    <summary>{complete ? "The first ferry · Nell’s map" : "The story so far · " + done + " of " + CHAPTERS.length}</summary>
    {complete && <div className="sf-ferry-end">
      <StoryReveal scene="places/homecoming" alt="Nell and Barnaby meet on the landing." />
      <Homecoming {...props} />
    </div>}
    {CHAPTERS.slice(0, done).map(item => <details key={item.id}>
      <summary>{item.title}</summary>
      <p className="sf-quote">“{item.story}”</p><p>{item.outcome}</p>
    </details>)}
  </details>;
}
