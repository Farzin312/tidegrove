"use client";

import { gardenFetch } from "@/components/shell/garden-session";
import { useEffect, useRef, useState } from "react";
import type { WayfarerFamiliar, WayfarerOriginId } from "@/contracts/avatar";
import type { ExpeditionStats } from "@/contracts/expedition";
import { GUESTS, memoryPlant, orchard } from "@/contracts/remembering-tree";
import { FerryLedger } from "./FerryLedger";
import { LETTERS } from "@/contracts/shore-tales";
import { CHAPTERS, type Lesson, type StarProfile, type StarAction } from "@/contracts/starfall";
import type { IdeaSummaryView } from "@/contracts/types";
import { studyLinks } from "@/contracts/study-links";
import { Discoveries } from "./Discoveries";
import { PearBasket } from "./PearBasket";
import { Portrait } from "./Familiar";
import { PairedBadges } from "../expedition/PairedBadges";

interface Props {
  origin?: WayfarerOriginId;
  profile: StarProfile; library: Lesson[]; ideas: IdeaSummaryView[]; busy: boolean;
  act: (action: StarAction) => Promise<boolean>;
  tree: () => void; together: () => void; choose: (skill: string) => void; gear: () => void;
}
const pages = ["Basket", "Memories", "Keepsakes"] as const;
type Page = typeof pages[number];
const date = (day: number) => new Date(day).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export function RootCottage({ profile, origin, library, ideas, act, tree, together, busy, choose, gear }: Props) {
  const fruit = orchard(profile);
  const collected = fruit.filter(item => item.keepsake);
  const basket = collected.filter(item => !item.keepsake?.guest)
    .sort((a, b) => a.keepsake!.pickedAt - b.keepsake!.pickedAt);
  const ripe = fruit.length - collected.length;
  const memories = collected.filter(item => item.keepsake?.guest)
    .sort((a, b) => (a.keepsake!.sharedAt ?? 0) - (b.keepsake!.sharedAt ?? 0));
  const visitors = [...new Set(memories.map(item => item.keepsake!.guest!))];
  const [page, setPage] = useState<Page>(basket.length || !memories.length ? "Basket" : "Memories");
  const [id, setId] = useState("");
  const [guest, setGuest] = useState<WayfarerFamiliar>("barnaby");
  const [stats, setStats] = useState<ExpeditionStats>();
  const [unavailable, setUnavailable] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const sources = page === "Memories" ? memories : basket;
  const current = sources.find(item => item.id === id) ?? sources.at(-1);
  const plant = current && memoryPlant(profile, current);
  const letters = LETTERS.filter(letter => profile.skills[letter.id]?.wins);
  const skillName = (id: string) => CHAPTERS.find(item => item.id === id)?.skill ?? library.find(item => item.id === id)?.title ?? "Discovery";
  useEffect(() => {
    if (page !== "Keepsakes" || stats) return;
    const controller = new AbortController();
    setUnavailable("");
    void gardenFetch("/api/expeditions?statsOnly=1", { signal: controller.signal, cache: "no-store" })
      .then(async res => {
        if (res.status === 401) { if (!controller.signal.aborted) setUnavailable("Sign in to keep paired badges."); return; }
        if (!res.ok) throw new Error();
        const data: { stats: ExpeditionStats } = await res.json();
        if (!controller.signal.aborted) setStats(data.stats);
      }).catch(() => { if (!controller.signal.aborted) setUnavailable("Paired badges are unavailable right now."); });
    return () => controller.abort();
  }, [page, stats]);
  function open(next: Page, selected = "") {
    setPage(next);
    setId(selected);
    if (window.matchMedia("(max-width: 760px)").matches) requestAnimationFrame(() => heading.current?.focus());
  }
  return <section aria-labelledby="home-title" className="sf-home">
    <div className="sf-spread">
      <div>
        <div className="sf-cottage-scene">
          <img className="sf-room" src="/art/starfall/places/cottage.webp" alt="A table by the lamp in the roots of the Remembering Tree." />
          <button type="button" className="sf-window" title="Look out at the tree" aria-label="Look out at the Remembering Tree" onClick={tree} />
          <button type="button" className="sf-press" title="Open your memory book" aria-label="Open memory book" onClick={() => open("Memories")} />
          <button type="button" className="sf-basket" onClick={() => open("Basket")} aria-label={"Fruit basket · " + basket.length + " to share"}>
            <PearBasket count={basket.length} />
          </button>
          <button type="button" className="sf-shelf" title="See keepsakes" aria-label="See keepsakes" onClick={() => open("Keepsakes")}>
            {profile.chest?.opened && <img src="/art/starfall/archive/compass.webp" alt="" />}
          </button>
        </div>
        <p className="sf-home-note">The roots curve round the room like a pair of hands. Tap the window to see the tree, or open the book on the table.</p>
        <div className="sf-row">
          <button type="button" className={ripe ? "sf-primary" : "sf-link"} onClick={tree}>
            {ripe ? "Gather fruit · " + ripe + " ripe" : "Visit the tree"}
          </button>
          <button type="button" className="sf-link" onClick={gear}>Gear &amp; familiar</button>
        </div>
      </div>
      <div className="sf-letter">
        <span className="sf-kicker">Tidegrove · Home</span>
        <h2 id="home-title" ref={heading} tabIndex={-1}>Root Cottage</h2>
        <nav className="sf-home-tabs" aria-label="Inside the cottage">
          {pages.map(tab => <button type="button" className="sf-link" key={tab} aria-current={page === tab ? "page" : undefined} onClick={() => open(tab)}>
            {tab}{tab === "Basket" ? " · " + basket.length : tab === "Memories" ? " · " + memories.length : ""}
          </button>)}
        </nav>
        {page === "Keepsakes" ? <>
          {visitors.length > 0 && <section className="sf-gifts">
            <h3>Gifts at tea · {visitors.length} of 4</h3>
            {visitors.map(pet => {
              const visitor = GUESTS[pet];
              const visits = memories.filter(item => item.keepsake?.guest === pet);
              return <button type="button" className="sf-link" key={pet} onClick={() => open("Memories", visits.at(-1)!.id)}>
                <img src={"/art/starfall/archive/" + visitor.art + ".webp"} width={58} height={58} alt="" />
                <span>{visitor.keepsake}<small>{visitor.name} · {visits.length} {visits.length === 1 ? "visit" : "visits"}</small></span>
              </button>;
            })}
          </section>}
          {profile.chest?.opened && <div className="sf-byline"><img src="/art/starfall/archive/compass.webp" alt="" width={64} height={64} />
            <p>Nell’s compass. When you hold it to the roots, the needle points back at the door.</p></div>}
          {letters.map(letter => <button type="button" className="sf-link" key={letter.id} onClick={() => choose(letter.id)}>{letter.keepsake} · {letter.title}</button>)}
          {!letters.length && !profile.chest?.opened && <p>Read a letter from the shore or open the skiff chest to fill the little shelf.</p>}
          {stats ? <PairedBadges stats={stats} /> : <p role="status">{unavailable || "Opening the badge case…"}</p>}
          <button type="button" className="sf-btn" onClick={together}>Play Together</button>
        </> : current ? <>
          {sources.length > 1 && <select className="sf-input" aria-label={page === "Memories" ? "Saved memory" : "Choose a pear"} value={current.id} onChange={event => setId(event.target.value)}>
            {sources.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>}
          <div className="sf-byline"><img src="/art/starfall/archive/pear.webp" width={52} height={64} alt="" />
            <div><h3>{current.title}</h3><small>{current.source} · Picked {date(current.keepsake!.pickedAt)}</small></div>
          </div>
          <p>{current.memory}</p>
          {current.keepsake?.guest ? <div role="status" key={current.id} className="sf-remember">
            <div className="sf-byline"><Portrait pet={current.keepsake.guest} mood="joy" />
              <img src={"/art/starfall/archive/" + GUESTS[current.keepsake.guest].art + ".webp"} width={58} height={58} alt="" />
              <div><strong>{GUESTS[current.keepsake.guest].keepsake}</strong>
                <small> · {GUESTS[current.keepsake.guest].name} · {date(current.keepsake.sharedAt ?? current.keepsake.pickedAt)}</small></div></div>
            <p>{GUESTS[current.keepsake.guest].scene}</p>
            <p><em>{GUESTS[current.keepsake.guest].question}</em></p>
            {plant && <div className="sf-pip">
              <img width={80} height={90} src={"/art/stage-" + plant.stage + ".webp"} alt={"Pear " + plant.stage} />
              <div><strong>{plant.stage === "bloom" ? "A flower at the door" : plant.stage === "sprout" ? "A sprout on the sill" : "A pip in the soil"}</strong>
                <small>{plant.stage === "bloom" ? "You recalled two different skills. A flower now grows beside the cottage."
                  : plant.stage === "sprout" ? "Finish a scheduled review of another leaf from this pear to open a flower."
                  : "Your guest planted a pip. Complete a clean review of a leaf from this pear when it’s due, and it will sprout."}</small>
              </div>
            </div>}
            <Discoveries key={current.id} topic={current.skills[0]} ideas={ideas} title={current.title}
              links={studyLinks(current.skills[0], library)} reflection={GUESTS[current.keepsake.guest].question} />
          </div> : <>
            <h3>Who would you invite?</h3>
            <div className="sf-home-guests">{(Object.keys(GUESTS) as WayfarerFamiliar[]).map(pet =>
              <button type="button" key={pet} disabled={busy} aria-pressed={guest === pet} onClick={() => setGuest(pet)}>
                <Portrait pet={pet} mood={guest === pet ? "joy" : "listen"} size={54} />
                {GUESTS[pet].name}
              </button>)}</div>
            <small>Each pear makes one lasting memory with the guest you choose. You can read it here any time.</small>
            <button type="button" className="sf-primary" disabled={busy} onClick={async () => {
              if (await act({ action: "share", fruit: current.id, guest })) open("Memories", current.id);
            }}>Share with {GUESTS[guest].name}</button>
          </>}
          <details><summary>What grew this fruit</summary>
            {current.skills.map(skill => <button type="button" className="sf-link" key={skill} onClick={() => choose(skill)}>
              {skillName(skill)}{plant?.recalled.includes(skill) ? " · Recalled" : ""}
            </button>)}
          </details>
        </> : <div className="sf-home-empty">
          <Portrait pet="sproutling" size={98} mood="listen" />
          <p>{page === "Memories" ? "Share a pear with a friend and I’ll press a leaf here to mark the day." :
            ripe ? "There’s a little gold light in the boughs. A pear is waiting for you." :
            memories.length ? "We’ve shared every pear. The stories are safe in the book." :
            "When you use a discovery to help someone in a dungeon, a pear will ripen. Pick it from the tree and bring someone here for tea."}</p>
          <button type="button" className="sf-btn" onClick={page === "Memories" && basket.length ? () => open("Basket") : tree}>
            {page === "Memories" && basket.length ? "Choose a pear" : "Look up into the branches"}
          </button>
        </div>}
      </div>
    </div>
    <FerryLedger profile={profile} library={library} busy={busy} act={act} choose={choose} origin={origin} />
  </section>;
}
