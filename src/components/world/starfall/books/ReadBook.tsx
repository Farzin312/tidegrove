import { useEffect, useRef, useState } from "react";
import type { Book } from "@/contracts/storybook";
import { places } from "@/contracts/storybook-example";
import { CHAPTERS, type Lesson } from "@/contracts/starfall";
import { prepareGoal, steppingStone } from "@/contracts/study-links";
import { FieldNotes, ChapterNotes } from "../FieldNotes";
import { StoryPlate, StorySignature } from "../StoryPlate";

export function ReadBook({ book, library, initial, answer, close, busy, preview, repeat = false }: {
  repeat?: boolean;
  book: Book; library: Lesson[]; initial: number; busy: boolean; preview?: boolean;
  answer: (choice: number) => Promise<boolean>; close: () => void;
}) {
  const [index, setIndex] = useState(initial);
  const [recall, fromMemory] = useState(false);
  const [choice, select] = useState<number>();
  const [hint, showHint] = useState(false);
  const [checked, setChecked] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); heading.current?.closest("dialog")?.scrollTo(0, 0); }, [index]);
  useEffect(() => { if (checked) feedback.current?.focus(); }, [checked]);
  const scene = book.scenes[index];
  const final = !scene;
  const plate = scene ?? book.scenes.at(-1)!;
  const correct = checked && choice === scene?.correct;
  const back = preview ? "Back to editor" : "Back to shelf";
  return <section className="story-reader">
    <header className="sf-row">
      <div>
        <span className="sf-kicker">{preview ? "Playtest" : "Side story"} · {final ? "The ending" : "Scene " + (index + 1) + " of " + book.scenes.length}</span>
        <h2 ref={heading} tabIndex={-1}>{book.title}</h2>
      </div>
      <button className="sf-link" disabled={busy} onClick={close}>{back}</button>
    </header>
    <div className="sf-spread" key={index}>
      <StoryPlate scene={"places/" + plate.place} calm={!final && !checked}>
        {places[plate.place]}
      </StoryPlate>
      <div className="sf-letter">
        <div className="sf-byline">
          <StorySignature pet={plate.guide} mood={correct || final ? "joy" : checked ? "care" : "listen"} />
          <h3>{final ? "The last page" : plate.guide}</h3>
        </div>
        {final ? <>
          <p className="sf-story-text">{book.ending}</p>
          <details><summary>What you used along the way</summary>
            {book.scenes.map((step, i) => <p key={i}><strong>{i + 1}.</strong> {step.explanation}</p>)}
          </details>
          <button className="sf-primary" onClick={close}>{preview ? "Finish playtest" : "Keep on my shelf"}</button>
        </> : <>
          <p className="sf-quote">“{scene.story}”</p>
          {repeat && <label className="sf-check">
            <input type="checkbox" checked={recall} onChange={e => fromMemory(e.target.checked)} />
            Try this story from memory
          </label>}
          {recall && !checked ? <details><summary>Remind me how</summary><p>{scene.lesson}</p></details> : <p>{scene.lesson}</p>}
          {index > 0 && <details><summary>How we got here</summary>
            <p>{book.scenes[index - 1].story}</p>
            <p>{book.scenes[index - 1].explanation}</p>
          </details>}
          {scene.topic && <ReadingHelp topic={scene.topic} library={library} />}
          <h3>{scene.question}</h3>
          <div className="sf-sequence" role="group" data-missed={checked && !correct} aria-label="Choose one answer">
            {scene.choices.map((text, i) => <button className="sf-btn" disabled={busy || checked} key={i}
              aria-pressed={choice === i} onClick={() => select(i)}>{text}</button>)}
          </div>
          {!checked && <div className="sf-row">
            <button className="sf-primary" disabled={busy || choice === undefined} onClick={async () => {
              if (choice !== undefined && (preview || choice !== scene.correct || await answer(choice))) setChecked(true);
            }}>Check answer</button>
            {!hint && <button className="sf-link" onClick={() => showHint(true)}>Ask for a hint</button>}
          </div>}
          {hint && !checked && <p role="status">{scene.hint}</p>}
          {checked && <div className="book-feedback" ref={feedback} tabIndex={-1} role="status">
            <h3>{correct ? "That works" : "Try another way"}</h3>
            <p>{correct ? scene.explanation : scene.hint}</p>
            {!correct && <details><summary>Walk me through it</summary><p>{scene.explanation}</p></details>}
            <button className="sf-primary" onClick={() => {
              if (correct) setIndex(index + 1);
              else heading.current?.focus();
              select(undefined); showHint(false); setChecked(false);
            }}>{correct ? index === book.scenes.length - 1 ? "Read the ending" : "Next scene" : "Try again"}</button>
          </div>}
        </>}
      </div>
    </div>
  </section>;
}

/** Reading a worked example never opens a solo quest or changes its place. */
function ReadingHelp({ topic, library }: { topic: string; library: Lesson[] }) {
  if (!library.some(item => item.id === topic) && !CHAPTERS.some(item => item.id === topic)) return null;
  const before = steppingStone(topic, library, {});
  const route = prepareGoal(topic, library, {});
  const earlier = topic.startsWith("atlas:") && route.length > 1 ? route[0] : before?.id;
  return <details>
    <summary>Explore this skill</summary>
    {Array.from(new Set([earlier, topic])).map(id => {
      const lesson = library.find(item => item.id === id);
      const chapter = CHAPTERS.find(item => item.id === id);
      if (!lesson && !chapter) return null;
      return <div key={id}>
        <small>{id === topic ? "For this scene" : "Start here"} · {lesson?.title ?? chapter?.title}</small>
        {lesson ? <FieldNotes lesson={lesson} /> : chapter && <ChapterNotes topic={chapter.id} label={chapter.skill} />}
      </div>;
    })}
  </details>;
}
