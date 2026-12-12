import { DeskLink, type DeskAccess } from "./desk/DeskLink";
import { useMemo, useRef } from "react";
import { atlasQuest } from "@/contracts/atlas-quests";
import type { SpokenSummary } from "@/contracts/spoken-study";
import { CHAPTERS, type Lesson, type StarView } from "@/contracts/starfall";
import { atlasIndex, initialBrowser, matchingLessons, type AtlasBrowser } from "./atlas-index";
import { AtlasFront } from "./AtlasFront";
import { AtlasPath } from "./AtlasPath";

interface Props {
  desk: DeskAccess;
  spoken?: SpokenSummary["atlas"];
  talk: (prompt: string) => void;
  library: Lesson[];
  view: StarView;
  state: AtlasBrowser;
  update: (state: AtlasBrowser) => void;
  choose: (id: string) => void;
  save: (topics: string[]) => void;
  tree: (id: string, letter?: boolean) => void;
  vault: (id: string) => void;
  busy: boolean;
}

export function Codex({ desk, spoken, talk, library, view, state, update, choose, busy, save, tree, vault }: Props) {
  const head = useRef<HTMLHeadingElement>(null);
  const heard = spoken && library.find(item => item.id === spoken.lesson);
  const index = useMemo(() => atlasIndex(library, view), [library, view]);
  const { subject, scope, query, editing, limit } = state;
  const stars = Object.values(desk.ledger).filter(mark => mark.experiment?.complete).length;
  const seals = Object.values(desk.ledger).filter(mark => mark.sealed).length;
  const change = (patch: Partial<AtlasBrowser>) => update({ ...state, limit: initialBrowser.limit, ...patch });
  const topics = state.draft ?? view.profile.syllabus;
  const order = new Map(topics.map((id, i) => [id, i + 1]));
  const filtered = matchingLessons(index, state, topics);
  const match = new Set(filtered.map(item => item.realm));
  const doors = index.realms.filter(region => region.vault);
  const vaults = scope === "vaults";
  const realms = vaults ? doors.filter(region => match.has(region.name)).sort((a, b) => Number(a.cleared) - Number(b.cleared)) : index.realms;
  const front = scope === "browse" && !query.trim() && !editing;
  const browse = vaults || scope === "browse" && !subject && !query.trim();
  const picks = filtered.filter(item => item.count && !order.has(item.id)).map(item => item.id);
  const jump = (patch: Partial<AtlasBrowser>) => {
    change(patch);
    head.current?.focus({ preventScroll: true });
    head.current?.closest("dialog")?.scrollTo(0, 0);
  };
  const browseAll = () => jump({ subject: "", scope: "browse", query: "" });
  const setTopics = (draft: string[]) => update({ ...state, draft });
  const toggle = (id: string) => setTopics(order.has(id) ? topics.filter(item => item !== id) : [...topics, id]);
  return <section className="sf-atlas" aria-labelledby="atlas-title">
    <header className="sf-atlas-head">
      <div>
        <h2 id="atlas-title" ref={head} tabIndex={-1}>{subject || (vaults ? "Open vaults" : "The island’s stories")}</h2>
        <small>{index.done} of {index.total} leaves · {index.realms.length - 1} realms{seals > 0 && " · " + seals + (seals === 1 ? " desk seal" : " desk seals")}
          {stars > 0 && " · " + stars + (stars === 1 ? " experiment star" : " experiment stars")}</small>
      </div>
      <div className="sf-row">
        {!editing && !!index.due.size && <button className="sf-link" onClick={() => jump({ scope: "due", subject: "", query: "" })}>Review ({index.due.size})</button>}
        <button className="sf-btn" aria-expanded={editing} onClick={() => jump({ editing: !editing })}>
          {editing ? "Close editor" : "My path" + (topics.length ? " · " + topics.length : "")}
        </button>
      </div>
    </header>
    {front && !subject && heard && spoken && <section className="sf-heard" aria-label="Spoken practice">
      <img src="/art/starfall/archive/press.webp" alt="" width={54} height={54} />
      <div>
        <small>{spoken.active ? "Spoken practice in progress" : "From your spoken practice"}
          {spoken.attempts ? <> · {spoken.solved} of {spoken.attempts} solved overall{spoken.guided > 0 && <> · {spoken.guided} guided</>}</> : " · First question"}
        </small>
        <h3>{heard.title}</h3>
      </div>
      <div className="sf-row">
        {spoken.active && <button type="button" className="sf-link" onClick={() => talk("Resume my lesson")}>Resume</button>}
        <DeskLink access={desk} topic={heard.id} short />
        <button type="button" className="sf-btn" disabled={busy} onClick={() => choose(heard.id)}>Try quest</button>
      </div>
    </section>}
    {editing && <AtlasPath index={index} topics={topics} saved={view.profile.syllabus} busy={busy} save={save} change={setTopics} />}
    {front && <AtlasFront subject={subject} library={library} view={view} index={index} choose={choose}
      save={save} busy={busy} tree={tree} vault={vault} />}
    <div className="sf-atlas-find" role="search" aria-label="Find a lesson">
      <input type="search" className="sf-input" aria-label="Search lessons" placeholder="Find a lesson or story" value={query}
        onChange={event => change({ query: event.target.value })} />
      <select className="sf-input" aria-label="Subject" value={subject}
        onChange={event => jump({ subject: event.target.value, scope: vaults ? "browse" : scope })}>
        <option value="">All subjects</option>
        {index.realms.map(region => <option key={region.name}>{region.name}</option>)}
      </select>
      <select className="sf-input" aria-label="Browse by" value={scope} onChange={event => {
        const scope = event.target.value as AtlasBrowser["scope"];
        jump({ scope, subject: scope === "vaults" ? "" : subject });
      }}>
        <option value="browse">Stories</option>
        <option value="lessons">All lessons</option>
        <option value="due">Reviews ({index.due.size})</option>
        <option value="path">My picks ({topics.length})</option>
        <option value="vaults">Vaults ({doors.length})</option>
      </select>
    </div>
    {(editing || !browse || vaults) && <div className="sf-row sf-atlas-actions">
      {(subject || query || scope !== "browse") && <button className="sf-link" onClick={browseAll}>All stories</button>}
      <small role="status">{browse ? realms.length + " stories" : filtered.length + (filtered.length === 1 ? " lesson" : " lessons")}</small>
      {!vaults && scope !== "path" && <button className="sf-link" disabled={!picks.length}
        onClick={() => jump({ draft: [...topics, ...picks], editing: true })}>Add playable results</button>}
    </div>}
    {browse && !realms.length && <p role="status">{doors.length ? "No open vault matches your search." :
      "Finish a realm to open its vault. You can earn every leaf in quiet practice or in battle."}</p>}
    {browse ? <div className="sf-atlas-grid">
      {realms.map(region => {
        const pass = region.vault;
        const mark = region.cleared ? "pear" : pass ? "gold" : region.done ? "leaf" : "bud";
        return <button key={region.name} type="button" className="sf-atlas-realm" disabled={vaults && busy}
          onClick={() => vaults && pass ? vault(pass) : jump({ subject: region.name, scope: "browse", query: "" })}>
          <img loading="lazy" width={360} height={200} src={"/art/starfall/" + region.art.replace(/^realms\//, "realms/index/") + ".webp"} alt="" />
          <b>{region.name}</b>
          <em>{region.title}</em>
          <small className="sf-atlas-caption">
            <img width={24} height={24} alt="" src={"/art/starfall/archive/" + mark + ".webp"} />
            {region.cleared ? "Vault cleared" : pass ? "Vault open" : region.done + " / " + region.total + " leaves"}
            {!!region.due && " · " + region.due + " due"}
          </small>
        </button>;
      })}
    </div> : <>
      {!filtered.length && <p role="status">{scope === "path" && !topics.length ? "Pick a lesson from All stories to begin a path." :
        scope === "due" && !view.due.length ? "No reviews are due on your path." : "No lessons match. Try another subject or a shorter search."}</p>}
      {filtered.slice(0, limit).map(item => {
        const skill = view.profile.skills[item.id];
        const number = order.get(item.id);
        const due = index.due.has(item.id);
        const quest = atlasQuest(item.id);
        return <div className="sf-lesson" key={item.id}>
          <div>
            <small>{item.realm}{skill ? " · " + skill.solved + "/" + skill.attempts + " solved" : ""}{due && " · Review ready"}</small>
            <h3>{item.title}</h3>
            <span>{quest?.task ?? CHAPTERS.find(chapter => chapter.id === item.id)?.title}</span>
          </div>
          <div className="sf-row">
            {item.url && <a className="sf-link" href={item.url} target="_blank" rel="noopener noreferrer">Lesson ↗</a>}
            {item.url && <DeskLink access={desk} topic={item.id} short />}
            {!!item.count && <>
              <button className="sf-link" aria-pressed={!!number} onClick={() => toggle(item.id)}>{number ? "№ " + number + " · Remove" : "+ Path"}</button>
              <button className="sf-btn" disabled={busy} onClick={() => choose(item.id)}>{due ? "Review" : skill?.wins ? "Replay" : "Trial"}</button>
            </>}
          </div>
        </div>;
      })}
      {limit < filtered.length && <button className="sf-btn" onClick={() => change({ limit: limit + initialBrowser.limit })}>More lessons</button>}
    </>}
  </section>;
}
