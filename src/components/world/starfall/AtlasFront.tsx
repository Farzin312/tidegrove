import { CHAPTERS, type Lesson, type StarView } from "@/contracts/starfall";
import { ferryRoute, ledgerEntry } from "@/contracts/ferry-ledger";
import { realmMission } from "@/contracts/realm-mission";
import { atlasQuest } from "@/contracts/atlas-quests";
import type { AtlasIndex } from "./atlas-index";

interface Props {
  subject: string;
  index: AtlasIndex;
  library: Lesson[];
  view: StarView;
  choose: (id: string) => void;
  save: (topics: string[]) => void;
  tree: (id: string, letter?: boolean) => void;
  vault: (id: string) => void;
  busy: boolean;
}

export function AtlasFront({ subject, index, library, view, busy, choose, tree, vault, save }: Props) {
  const current = view.next && index.byId.get(view.next);
  const region = index.realms.find(item => item.name === (subject || current && current.realm));
  const { profile } = view;
  if (!region) {
    const plan = profile.syllabus;
    const first = view.due[0] ?? plan.at(-1) ?? "pier";
    const home = index.done === index.total;
    return <section className="sf-atlas-front">
      <img src={home ? "/art/starfall/tree.webp" : "/art/starfall/places/cottage.webp"} alt="" />
      <div>
        <span className="sf-kicker">{home ? index.done + " leaves" : plan.length + " chosen lessons"} · Journey complete</span>
        <h2>{home ? "A letter on every branch" : "Your path is complete"}</h2>
        <p>{home ? "Nell has a letter for you beneath the tree. Everyone in the village has written the same word on the envelope. Home." :
          "Your leaves are safe here. Choose another story below or return to the full journey. You can revisit any lesson from its branch."}</p>
        <div className="sf-row">
          {!home && <button className="sf-primary" disabled={busy} onClick={() => save([])}>Continue the full story</button>}
          <button className={home ? "sf-primary" : "sf-link"} onClick={() => tree(first, home)}>{home ? "Read Nell’s letter" : "Visit the tree"}</button>
        </div>
      </div>
    </section>;
  }

  const lesson = region.next;
  const chapter = CHAPTERS.find(entry => entry.id === lesson.id);
  const mission = !chapter && realmMission(lesson, library, profile);
  const finished = region.done === region.total;
  const opening = chapter?.story ?? (mission && (subject ? mission.stage : atlasQuest(lesson.id)?.task));
  const ledger = !subject && !profile.syllabus.length && !chapter ? ledgerEntry(profile, library) : undefined;
  const route = ledger && ferryRoute(profile, library);
  const place = chapter ? chapter.title : region.title;
  const { vault: door } = region;
  const title = finished && chapter ? "The first ferry" : place;
  return <section className="sf-atlas-front">
    <img src={"/art/starfall/" + (chapter ? finished ? "places/homecoming" : chapter.art : region.art) + ".webp"} alt="" />
    <div>
      <span className="sf-kicker">{region.name} · {chapter?.npc ?? (mission && mission.arc.npc)} · {region.done} / {region.total}</span>
      <h2>{title}</h2>
      <p>{finished && chapter ? "Nell has a seat for you, and there’s work to do on the other shore. Every discovery there adds a leaf to the same tree." : opening}</p>
      {ledger && <details><summary>Nell’s map · {ledger.done} of {ledger.total} stories complete</summary>
        <p>{ledger.note}</p>
        {route && route.realm === region.name && <p>{route.next ? route.reply : route.delivered}</p>}
      </details>}
      <div className="sf-row">
        {door ? <button className="sf-primary" disabled={busy} onClick={() => vault(door)}>
          {region.cleared ? "Revisit vault" : "Enter vault"} · {region.name}
        </button> : <button className="sf-primary" disabled={busy} onClick={() => choose(lesson.id)}>
          {finished ? "Revisit" : region.done ? "Continue" : "Begin"} · {lesson.title}
        </button>}
        <button className="sf-link" onClick={() => tree(lesson.id)}>See the branch</button>
      </div>
    </div>
  </section>;
}
