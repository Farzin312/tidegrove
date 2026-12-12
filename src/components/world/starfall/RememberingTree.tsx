import { DeskLink, type DeskAccess } from "./desk/DeskLink";
import { useState } from "react";
import { CHAPTERS, type Lesson, type StarAction, type StarView } from "@/contracts/starfall";
import type { IdeaSummaryView } from "@/contracts/types";
import { hasTicket } from "@/contracts/lantern-pier";
import type { WayfarerOriginId } from "@/contracts/avatar";
import { completeCanopy, orchard, treeGrowth } from "@/contracts/remembering-tree";
import { REALM_ARCS } from "@/contracts/realm-arcs";
import { describePassage, passageReady } from "@/contracts/passages";
import { studyLinks } from "@/contracts/study-links";
import { atlasQuest } from "@/contracts/atlas-quests";
import { Discoveries } from "./Discoveries";
import { Connections } from "./Connections";
import { NellsLetter } from "./NellsLetter";
import { CROWN_SIZE, GrowthLegend, LivingCrown, stage, type CrownNode } from "./LivingCrown";

interface Props {
  desk: DeskAccess;
  view: StarView; library: Lesson[]; ideas: IdeaSummaryView[]; topic: string;
  fruitId?: string; origin?: WayfarerOriginId; letter?: boolean;
  choose: (id: string) => void; dungeon: (id: string) => void; cottage: () => void;
  act: (action: StarAction) => Promise<boolean>; busy: boolean;
}

function day(timestamp: number) {
  return new Date(timestamp).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

const storySkills = CHAPTERS.map(chapter => String(chapter.id));
const passages = ["works", "works", "cistern", "cistern", "clock", "clock", "lens", "lens", "lens"];
const story = "The first crossing";
const empty = "The night the ferry vanished, the tree lost the leaves that showed the way across. Nell told Barnaby, “If the map goes missing, keep helping people. That’s how we grew the first one.”";

export function RememberingTree({ desk, view, library, ideas, topic, fruitId, origin, letter, choose, dungeon, cottage, act, busy }: Props) {
  const { profile, now, next, due } = view;
  const { skills, syllabus } = profile;
  const fruit = orchard(profile);
  const ripe = fruit.filter(item => !item.keepsake);
  const shared = fruit.filter(item => item.keepsake?.guest);
  const growth = treeGrowth(profile);
  const atlas = library.filter(item => item.count > 0);
  const realms = [...new Set(atlas.map(item => item.realm))];
  const [selected, setSelected] = useState(topic || next || "pier");
  const lesson = atlas.find(item => item.id === selected);
  const branch = lesson?.realm ?? story;
  const ids = lesson ? atlas.filter(item => item.realm === branch).map(item => item.id) : storySkills;
  const won = (id: string) => !!skills[id]?.wins;
  const title = (id: string) => CHAPTERS.find(item => item.id === id)?.skill ?? library.find(item => item.id === id)?.title ?? id;
  const ready = (id: string) => profile.reviewPreferences?.[id] !== "rest" && skills[id]?.due <= now;
  const status = (id: string) => {
    const skill = skills[id];
    if (!skill?.wins) return skill?.attempts ? "Practising" : "Bud";
    const flower = stage(skill) === "bloom" ? "Bloom" : "Leaf";
    return ready(id) ? flower + " · Revisit" : flower;
  };
  const candidates: CrownNode[] = ids.map(id => {
    const star = desk.ledger[id]?.experiment?.complete;
    return { id, name: title(id), text: status(id) + (star ? " · Experiment star" : ""), star, state: stage(skills[id]),
      ready: won(id) && ready(id) };
  });
  const current = ids.includes(selected) ? selected : ids[0];
  const start = Math.floor(ids.indexOf(current) / CROWN_SIZE) * CROWN_SIZE;
  const selectedIndex = storySkills.indexOf(current);
  const entry = lesson ? "realm:" + branch : passages[selectedIndex];
  const route = describePassage(entry);
  const unlocked = entry === "works" ? hasTicket(profile) : passageReady(entry, profile, library);
  const related = fruit.filter(item => item.skills.includes(current));
  const memory = !growth.leaves ? empty : storySkills.every(won) ?
    "Two cups sit in the fork of a branch. Below the last crossing on the timetable, Nell has left a blank line. Where shall we go together?" :
    growth.compass ? "Nell’s needle trembles. There are two sets of initials in the bark. Barnaby has been carving them a little higher every winter." :
    ripe.length ? "There’s a weight on the low bough. You put out your hand. The branch bends down to meet it." :
    shared.length ? "A little lamp burns in the window. Someone at the table has been telling your story." :
    hasTicket(profile) ? "Two leaves touch, and somewhere under the boards a chain begins to move. Pip is waiting by the mill." :
    won("pier") ? "A new leaf uncurls. Held to the light, its veins look just like the lines in Barnaby’s ferry ledger." :
    "A new leaf uncurls in the dusk. Beyond the water a light flickers in reply.";
  const full = completeCanopy(profile, library);
  const skill = skills[current];
  const links = studyLinks(current, library);
  const goal = syllabus.at(-1);
  const trial = !!view.battle;
  const review = due.find(won);
  function selectBranch(name: string) {
    const items = name === story ? storySkills : atlas.filter(item => item.realm === name).map(item => item.id);
    setSelected(items.find(id => won(id) && ready(id)) ?? items.find(id => !won(id)) ?? items[0]);
  }
  return <section aria-labelledby="tree-title">
    <div className="sf-tree-head">
      <h2 id="tree-title">The Remembering Tree</h2>
      <GrowthLegend {...growth} shared={shared.length} />
    </div>
    <div className="sf-spread sf-tree">
      <LivingCrown current={current} nodes={candidates.slice(start, start + CROWN_SIZE)} onPick={setSelected}
        fruit={fruit} initialFruit={fruitId} busy={busy} compass={growth.compass} basket={fruit.length - ripe.length - shared.length}
        harvest={id => act({ action: "harvest", fruit: id })} cottage={cottage} />
      <div className="sf-letter">
        {full ? <NellsLetter origin={origin} profile={profile} library={library} fruit={fruit} open={letter} cottage={cottage} /> :
          <p className="sf-tree-story">{memory}</p>}
        <details className="sf-seasons">
          <summary>How does the tree grow?</summary>
          <p><strong>Bud → Leaf.</strong> Complete any lesson, in a battle or in quiet practice. The leaf stays forever.</p>
          <p><strong>Leaf → Bloom.</strong> Solve at least two questions unaided with no misses. Return when due and repeat that clean finish. A gold halo marks a return visit.</p>
          <p><strong>Fruit.</strong> Apply your knowledge in a dungeon. A pear waits on the branch until you gather it. Share it in the cottage to keep a memory. The two Ferry Works passages each grow one pear. Later dungeons grow one each.</p>
          <p><strong>Star.</strong> Finish every stage of a lesson’s experiment at the study desk. A star shines beside its bud, leaf or flower.</p>
          <p>Spoken practice is a rehearsal. Use the skill here to earn your leaf.</p>
        </details>
        <div className="sf-branch-pick">
          <label htmlFor="tree-branch">Branch · {ids.filter(won).length} / {ids.length} leaves</label>
          <select id="tree-branch" value={branch} onChange={event => selectBranch(event.target.value)} className="sf-input">
            <option>{story}</option>
            <optgroup label="Learning Atlas">{realms.map(name => {
              const group = atlas.filter(item => item.realm === name);
              return <option key={name} value={name}>{name} · {group.filter(item => won(item.id)).length}/{group.length}</option>;
            })}</optgroup>
          </select>
        </div>
        {ids.length > CROWN_SIZE && <div className="sf-row" role="group" aria-label="More branches">
          {Array.from({ length: Math.ceil(ids.length / CROWN_SIZE) }, (_, i) => i * CROWN_SIZE).map(offset =>
            <button key={offset} type="button" className="sf-btn" aria-pressed={start === offset} onClick={() => setSelected(ids[offset])}>
              {offset + 1}–{Math.min(ids.length, offset + CROWN_SIZE)}
            </button>)}
        </div>}
        <section className="sf-selected-leaf" aria-label="Selected discovery">
          <div className="sf-byline">
            <img width={54} height={54} src={"/art/starfall/archive/" + stage(skill) + ".webp"} alt="" />
            <div><span className="sf-kicker">{status(current)}</span><h3>{title(current)}</h3></div>
          </div>
          <p>{lesson ? won(current) ? atlasQuest(current)?.outcome : atlasQuest(current)?.task :
            CHAPTERS[selectedIndex]?.title}</p>
          {skill && <div className="sf-leaf-dates">
            <small>{skill.solved} of {skill.attempts} solved · {skill.wins} completed</small>
            {skill.firstWinAt && <small>First leaf · {day(skill.firstWinAt)}</small>}
            {skill.firstBloomAt && <small>First bloom · {day(skill.firstBloomAt)}</small>}
            {skill.lastWinAt && skill.lastWinAt !== skill.firstWinAt && <small>Last visit · {day(skill.lastWinAt)}</small>}
          </div>}
          <p><small>{!won(current) ? "Finish the trial to open this bud." : profile.reviewPreferences?.[current] === "rest" ? "Reminders are paused. You can revisit this lesson at any time." : !skill.interval ? "Solve twice unaided with no misses to set your next review." :
            skill.due <= now ? "Ready to recall. Try it from memory." : "Next review · " + new Date(skill.due).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</small></p>
          <div className="sf-row">
            <button disabled={busy || trial} className="sf-primary" onClick={() => choose(current)}>
              {won(current) ? ready(current) ? "Review this leaf" : "Revisit lesson" : "Open lesson"}</button>
            {lesson && <DeskLink access={desk} topic={current} />}
            <button type="button" className="sf-link" disabled={busy || trial} onClick={() => dungeon(entry)}>
              {unlocked ? "Explore " : "How to open "}{route?.title ?? "Ferry Works"}</button>
          </div>
          {related.length > 0 && <small>Grew {related.map(item => item.title).join(" · ")}</small>}
        </section>
        <details>
          <summary>All skills on this branch · {ids.length}</summary>
          <div className="sf-twigs">{candidates.map(item => <button key={item.id} className="sf-link" aria-pressed={item.id === current} onClick={() => setSelected(item.id)}>
            {item.name}<small>{item.text}</small>
          </button>)}</div>
        </details>
        <div className="sf-row">
          {review && <button disabled={busy} className="sf-link" onClick={() => setSelected(review)}>Due · {title(review)}</button>}
          {next && next !== current && <button disabled={busy} className="sf-link" onClick={() => setSelected(next)}>Next · {title(next)}</button>}
        </div>
      </div>
    </div>
    <details><summary>My return visits · {due.length} ready on this path</summary>
      {goal && <p>Saved destination · {title(goal)}</p>}
      {due.length ? due.map(id => <button key={id} disabled={busy || trial} className="sf-link" onClick={() => choose(id)}>
        {title(id)} · {won(id) ? "Review" : "Try again"}
      </button>) : <p>Nothing is due. Open any leaf to revisit it early.</p>}
      <p>Return visits follow your saved path. Changing paths keeps every leaf.</p>
    </details>
    <Connections key={current} topic={current} library={library} profile={profile} links={links} choose={choose}
      title={title} busy={busy || trial} save={topics => act({ action: "plan", topics })} />
    <Discoveries key={"idea-" + current} topic={current} links={links} title={title(current)} ideas={ideas}
      reflection={lesson ? REALM_ARCS[branch].question : links.find(link => link.kind === "crossing")?.reason} />
  </section>;
}
