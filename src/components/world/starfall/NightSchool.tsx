import { useState } from "react";
import { CHAPTERS, type StarProfile } from "@/contracts/starfall";
import { inquiries, nightSchool, lastSlate, shoreFor, type Inquiry, type Shore } from "@/contracts/far-shores";
import { StorySignature } from "./StoryPlate";

type Travel = { profile: StarProfile; choose: (id: string) => void };

/** Keep both the example and the attempt here. Leaving for another chapter would reset the clue. */
export function FirstClue({ shore }: { shore: Inquiry; review?: (id: string) => void }) {
  const [pick, setPick] = useState<number>();
  const clue = shore.clue;
  const solved = pick === clue.correct;
  const skill = CHAPTERS.find(ch => ch.id === clue.skill)!;
  return <details className="sf-clue">
    <summary>{clue.object}</summary>
    <p>{clue.prompt}</p>
    <div className="sf-row" role="group" aria-label="Try the clue">
      {clue.options.map((option, index) => <button key={option} className="sf-btn" type="button"
        aria-pressed={pick === index} onClick={() => setPick(index)}>{option}</button>)}
    </div>
    <p role="status">{solved ? clue.finding : pick !== undefined ? clue.hint + " Try again." : "You can try as often as you like. This clue is ungraded."}</p>
    {solved ? <>
      <strong>{clue.bridge}</strong>
      <p>{shore.example}</p>
    </> : <>
      <details><summary>Try an example · {skill.skill}</summary><p>{clue.reminder}</p></details>
      <details><summary>Show the solution</summary><p>{clue.finding}</p><strong>{clue.bridge}</strong><p>{shore.example}</p></details>
    </>}
  </details>;
}

export function ShoreChoice({ shore, profile, busy, decide }: {
  shore: Shore; profile: StarProfile; busy: boolean; decide: (choice: 0 | 1) => void;
}) {
  if (!shoreFor(shore.id, profile.skills) || !profile.skills[shore.id]?.wins) return null;
  const choice = profile.choices?.[shore.id];
  const school = nightSchool(profile.choices);
  return <section className="sf-shore-choice">
    {"evidence" in shore && <p>{shore.evidence}</p>}
    <h3>{shore.question}</h3>
    <p><small>Try either path. Your choice changes the story and leaves your score alone.</small></p>
    <div className="sf-row">{([0, 1] as const).map(index => (
      <button key={index} className="sf-btn" aria-pressed={choice === index} disabled={busy}
        onClick={() => decide(index)}>{shore.choices[index].label}</button>
    ))}</div>
    <div role="status">{choice !== undefined && <>
      <p>{shore.choices[choice].outcome}</p>
      {"reflection" in shore && <>
        <p className="sf-quote">{shore.reflection}</p>
        <small>The night school · {school.letters.length} of {inquiries.length} pieces of slate</small>
        {school.ending && <LastSlate />}
      </>}
    </>}</div>
  </section>;
}

function LastSlate() {
  const ending = lastSlate;
  return <details className="sf-last-slate"><summary>{ending.title}</summary>
    <p>{ending.reveal}</p><p>{ending.ending}</p><p className="sf-quote">{ending.question}</p>
  </details>;
}

export function NightSchool({ profile, choose }: Travel) {
  const school = nightSchool(profile.choices);
  const chapter = (id: string) => CHAPTERS.find(c => c.id === id)!.title;
  const ready = inquiries.find(s => profile.skills[s.after]?.wins && profile.choices?.[s.id] === undefined);
  if (!ready && !school.letters.length) return null;
  return <details className="sf-night-school">
    <summary>The night school · {school.letters.length} of {inquiries.length} pieces</summary>
    <div className="sf-byline">
      <StorySignature pet="barnaby" mood="think" />
      <p>“{lastSlate.opening}”</p>
    </div>
    {school.ending && <LastSlate />}
    {inquiries.map(item => {
      const open = !!profile.skills[item.after]?.wins;
      const letter = school.letters.find(note => note.id === item.id);
      return <div key={item.id} className="sf-school-stop">
        <img src={"/art/starfall/" + item.art + ".webp"} loading="lazy" width="88" height="66" alt="" />
        <div><button className="sf-link" disabled={!open} onClick={() => choose(item.id)}>{item.title}</button>
          <small>{!open ? "After “" + chapter(item.after) + "”" : letter?.label ?? item.task}</small>
          {letter && <p>{letter.outcome}</p>}
        </div>
      </div>;
    })}
  </details>;
}
