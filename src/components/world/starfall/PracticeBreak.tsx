import { CHAPTERS, turnSkill, type Lesson, type StarAction, type StarProfile, type Trial } from "@/contracts/starfall";
import { steppingStone } from "@/contracts/study-links";
import { ChapterNotes, FieldNotes } from "./FieldNotes";

export function PracticeBreak({ battle, library, profile, busy, act }: {
  battle: Trial; library: Lesson[]; profile: StarProfile; busy: boolean;
  act: (action: StarAction) => Promise<boolean>;
}) {
  if (battle.timed || battle.status !== "playing") return null;
  const focus = battle.result?.recalledTopic ?? (battle.question ? turnSkill(battle) : battle.topic);
  const lesson = library.find(entry => entry.id === focus);
  const chapter = CHAPTERS.find(entry => entry.id === focus);
  if (!chapter && !lesson) return null;
  const help = { speaker: battle.familiar, summary: "See how it works" };
  // Feedback already carries its own notes. Beside a live question, one press opens a different example.
  const notes = !battle.question ? null : lesson ? <FieldNotes lesson={lesson} {...help} />
    : chapter && <ChapterNotes topic={focus} label={chapter.skill} level={battle.question.level} {...help} />;
  if (battle.drill) return notes;
  const before = steppingStone(focus, library, profile.skills);
  const pause = (topic: string) => act({ action: "start", topic, timed: false, practice: true, setSize: 3, pace: "foundation", pause: true });
  return <>{notes}<details className="sf-break">
    <summary>Pause and practise</summary>
    <p>Try three problems at Foundations. Your place and health are safe. You can come back at any time.
      {battle.question && " You’ll need to enter your answer again."}</p>
    <button type="button" className="sf-btn" disabled={busy} onClick={() => pause(focus)}>
      Practise · {chapter?.skill ?? lesson?.title}
    </button>
    {before && <>
      <p>{before.reason}</p>
      <button type="button" className="sf-link" disabled={busy} onClick={() => pause(before.id)}>Go back a step · {before.title}</button>
    </>}
  </details></>;
}
