import { useRef, useState } from "react";
import { chapterGuide } from "@/contracts/chapter-guides";
import { LEVELS, paceLabels, type Difficulty, type Lesson, type LessonGuide } from "@/contracts/starfall";
import { sanctuaryApi } from "../SanctuaryModals";
import { ExploreAtlas, ExploreChapter } from "./Explore";
import { explorations, type ChapterId } from "./explorations";
import { LessonWalk, type WalkOptions } from "./LessonWalk";

export function ChapterNotes({ topic, level = "foundation", label, ...walk }: WalkOptions & {
  topic: string; level?: Difficulty; label: string;
}) {
  // A new quest level brings its own example. A level picked here lasts until then.
  const [choice, setChoice] = useState({ level, picked: level });
  const selected = choice.level === level ? choice.picked : level;
  const guide = chapterGuide(topic, selected);
  if (!guide) return null;
  return <LessonWalk id={topic} title={label} guide={guide} version={selected} {...walk}
    explore={Object.hasOwn(explorations, topic) ? () => <ExploreChapter topic={topic as ChapterId} /> : undefined}
    picker={<label className="sf-pace">Example
      <select className="sf-input" value={selected} onChange={event => setChoice({ level, picked: event.target.value as Difficulty })}>
        {LEVELS.map(id => <option key={id} value={id}>{paceLabels[id]}</option>)}
      </select>
    </label>} />;
}

/** Only the selected Atlas lesson's teaching material travels to the player. */
export function FieldNotes({ lesson, explore = true, ...walk }: WalkOptions & { lesson: Lesson; explore?: boolean }) {
  const [guide, setGuide] = useState<LessonGuide>();
  const [error, setError] = useState(false);
  const reading = useRef(false);
  const read = async () => {
    if (guide || reading.current) return;
    reading.current = true;
    setError(false);
    try {
      setGuide(await sanctuaryApi<LessonGuide>("/api/starfall?lesson=" + encodeURIComponent(lesson.id)));
    } catch {
      setError(true);
    } finally {
      reading.current = false;
    }
  };
  return <LessonWalk id={lesson.id} title="Worked example" guide={guide} onOpen={() => void read()} {...walk}
    explore={explore ? (notes, onPick) => <ExploreAtlas id={lesson.id} guide={notes} onPick={onPick} /> : undefined}
    waiting={error ? <button type="button" className="sf-link" onClick={read}>Try loading the example again</button>
      : <p role="status">Opening field notes…</p>}
    footer={<a className="sf-link" href={lesson.url} target="_blank" rel="noopener noreferrer">Full lesson and simulator ↗</a>} />;
}
