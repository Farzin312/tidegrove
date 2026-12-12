import { CHAPTERS, type Lesson, type StarView } from "@/contracts/starfall";
import { prepareGoal, steppingStone } from "@/contracts/study-links";

export function Foundations({ topic, library, view, busy, save }: {
  topic: string; library: Lesson[]; view: StarView; busy: boolean; save: (topics: string[]) => void;
}) {
  const { skills, syllabus } = view.profile;
  const goalId = view.buildingToward ?? syllabus.at(-1);
  const goal = topic === view.next && goalId !== topic && !skills[goalId ?? ""]?.wins && library.find(item => item.id === goalId);
  const chapter = CHAPTERS.find(item => item.id === topic);
  const earlier = steppingStone(topic, library, skills);
  if (chapter) return earlier ? <small className="sf-builds">{earlier.reason}</small> : null;
  const lesson = library.find(item => item.id === topic);
  if (!lesson) return null;
  const route = prepareGoal(topic, library, skills);
  const before = library.find(item => item.id === route[0]);
  return <>
    {goal && <small className="sf-builds">{syllabus.length ? "Step " + (syllabus.indexOf(topic) + 1) + " of " + syllabus.length + " · Your final lesson" : "You’ll use this on the way to"} · {goal.title}</small>}
    {route.length > 1 && before ? <details className="sf-foundations">
      <summary>Build up to this · {route.length - 1} earlier {route.length === 2 ? "lesson" : "lessons"}</summary>
      <p>Each lesson gives you something you’ll need in the next part of the journey.</p>
      <ol>{route.map(id => <li key={id}>{library.find(item => item.id === id)?.title}</li>)}</ol>
      <p><small>{syllabus.length ? "This replaces your current study path." : "Your story and reviews stay saved. Return to the full story from My path in the Atlas."} You can also try this quest now.</small></p>
      <button className="sf-btn" disabled={busy} onClick={() => save(route)}>{syllabus.length ? "Replace my path" : "Start with the basics"}</button>
    </details> : !goal && lesson.needs.length > 0 && <small className="sf-builds">You’ve already studied {lesson.needs.join(" · ")}.</small>}
  </>;
}
