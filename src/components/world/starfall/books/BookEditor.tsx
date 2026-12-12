import { useRef, useState } from "react";
import { CHAPTERS, type Lesson } from "@/contracts/starfall";
import { bookSchema, type Book, type Scene } from "@/contracts/storybook";
import { places, blankScene } from "@/contracts/storybook-example";
import { prepareGoal } from "@/contracts/study-links";
import { Portrait } from "../Familiar";
import { ReadBook } from "./ReadBook";

function Writing({ label, text, limit, write }: { label: string; text: string; limit: number; write: (text: string) => void }) {
  return <label>{label}
    {limit > 150 ? <textarea rows={3} className="sf-input" value={text} maxLength={limit}
      onChange={e => write(e.target.value.replace(/[\r\n]+/g, " "))} />
      : <input className="sf-input" value={text} maxLength={limit} onChange={e => write(e.target.value)} />}
  </label>;
}

export function BookEditor({ initial, library, busy, save, back, reference, keep }: {
  reference?: string; keep?: (book: Book) => void;
  initial: Book; library: Lesson[]; busy: boolean; save: (book: Book) => void; back: (draft: Book) => void;
}) {
  const [draft, edit] = useState(initial);
  const [page, open] = useState(-1);
  const [preview, play] = useState<Book>();
  const [error, warn] = useState("");
  const [reviewed, sign] = useState(false);
  const top = useRef<HTMLElement>(null);
  const scenes = draft.scenes;
  const scene = scenes[page];
  const move = (to: number) => {
    open(to);
    top.current?.closest("dialog")?.scrollTo(0, 0);
  };
  const change = (patch: Partial<Book>) => {
    sign(false); warn(""); edit({ ...draft, ...patch });
  };
  const patch = (values: Partial<Scene>) => change({ scenes: scenes.map((s, i) => i === page ? { ...s, ...values } : s) });
  const check = (test: boolean, local = false) => {
    const result = bookSchema.safeParse(draft);
    if (!result.success) {
      const issue = result.error.issues[0];
      const [key, i, field, choice] = issue.path;
      const step = key === "scenes" && typeof i === "number" ? i : -1;
      move(step);
      const name = field === "choices" && typeof choice === "number" ? "answer " + (choice + 1) : field ?? key;
      warn((step >= 0 ? "Scene " + (step + 1) : "Cover") + " · Check " + name + ". " +
        (issue.code === "too_small" ? "Write something here before continuing." : issue.message));
      return;
    }
    const missing = draft.scenes.findIndex(item => item.topic && !names.has(item.topic));
    if (missing !== -1) {
      move(missing);
      warn("That example has retired. Choose another or use just your own example.");
      return;
    }
    if (test) play(result.data);
    else if (local && keep) keep(result.data);
    else save(result.data);
  };
  const path = scene?.topic ? prepareGoal(scene.topic, library, {}) : [];
  const names = new Map([...CHAPTERS.map(item => [item.id as string, item.skill] as const),
    ...library.map(item => [item.id, item.title] as const)]);
  if (preview) return <ReadBook book={preview} preview library={library} busy={false} initial={0} answer={async () => true} close={() => play(undefined)} />;
  const last = page === scenes.length;
  return <section className="book-editor" ref={top}>
    <header className="sf-row">
      <h2>{draft.title || "A new side story"}</h2>
      <button className="sf-link" disabled={busy} onClick={() => back(draft)}>Set aside</button>
    </header>
    <nav className="sf-row" aria-label="Edit story pages">
      {["Cover", ...scenes.map((_, i) => "Scene " + (i + 1)), "Review"].map((label, i) =>
        <button key={label} className="sf-link" aria-current={page === i - 1 ? "page" : undefined} onClick={() => move(i - 1)}>{label}</button>)}
    </nav>
    {error && <p role="alert">{error}</p>}
    <div className="book-paper">
      <aside>
        <img src={"/art/starfall/places/" + (scene?.place ?? scenes[0].place) + ".webp"} alt="" />
        <div className="sf-byline">
          <Portrait pet={scene?.guide ?? "bramble"} size={66} />
          <p>{last ? "Play through it once. Could a friend solve it with only the clues you gave?" :
            !scene ? "Who needs a hand? Give them a reason to care about the answer." : !page ? "Start small. Show how it works with a different example." :
              page === scenes.length - 1 ? "Let the player apply what they learned to a new situation." : "Use what the player just figured out. Add one new idea."}</p>
        </div>
        {reference && <details><summary>Check the source</summary><p className="book-reference" tabIndex={0}>{reference}</p></details>}
      </aside>
      <div className="book-fields">
        {!scene && !last && <>
          <Writing label="Story title" text={draft.title} limit={80} write={title => change({ title })} />
          <Writing label="What will the player learn?" text={draft.goal} limit={140} write={goal => change({ goal })} />
          <Writing label="How does their help change the ending?" text={draft.ending} limit={360} write={ending => change({ ending })} />
          <small>Write two to eight connected scenes. Use plain text and leave out personal details. Save the finished story from Review. Unfinished drafts last until you leave the studio.</small>
        </>}
        {scene && <>
          <div className="sf-row">
            <label>Guide<select className="sf-input" value={scene.guide} onChange={e => patch({ guide: e.target.value as Scene["guide"] })}>
              {["Pip", "Barnaby", "Bramble", "Sproutling"].map(name => <option key={name} value={name.toLowerCase()}>{name}</option>)}
            </select></label>
            <label>Place<select className="sf-input" value={scene.place} onChange={e => patch({ place: e.target.value as Scene["place"] })}>
              {Object.entries(places).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select></label>
          </div>
          <Writing label="What does the guide say?" text={scene.story} limit={360} write={story => patch({ story })} />
          <Writing label="Teach one idea with an example" text={scene.lesson} limit={320} write={lesson => patch({ lesson })} />
          <label>Link a worked example from the game
            <select className="sf-input" value={scene.topic} onChange={e => patch({ topic: e.target.value })}>
              {scene.topic && !names.has(scene.topic) && <option value={scene.topic}>Example unavailable</option>}
              <option value="">Use just my example</option>
              {Array.from(names, ([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          {path.length > 1 && <details><summary>Skills leading up to this</summary>
            <ol>{path.map(id => <li key={id}>{names.get(id)}</li>)}</ol></details>}
          <Writing label="Ask a question" text={scene.question} limit={240} write={question => patch({ question })} />
          <fieldset><legend>Mark the one correct answer</legend>
            {scene.choices.map((option, i) => <div key={i}>
              <label><input type="radio" name="key" aria-label={"Mark answer " + (i + 1) + " correct"} checked={scene.correct === i} onChange={() => patch({ correct: i })} /></label>
              <input className="sf-input" aria-label={"Answer " + (i + 1)} maxLength={120} value={option}
                onChange={event => patch({ choices: scene.choices.map((a, j) => i === j ? event.target.value : a) })} />
            </div>)}
          </fieldset>
          <Writing label="A hint that leaves room to think" text={scene.hint} limit={180} write={hint => patch({ hint })} />
          <Writing label="Why does the answer work?" text={scene.explanation} limit={320} write={explanation => patch({ explanation })} />
        </>}
        {last && <>
          <h3>Check the story and answers</h3>
          <p>{draft.goal}</p>
          {scenes.map((item, i) => <details key={i}>
            <summary>{i + 1}. {item.question || "Question missing"}</summary>
            <p>{item.story}</p><p>{item.lesson}</p>
            <p><strong>{item.choices[item.correct]}</strong> · {item.explanation}</p>
            <p>Hint · {item.hint}</p>
            <button className="sf-link" onClick={() => move(i)}>Edit scene {i + 1}</button>
          </details>)}
          <p>{draft.ending}</p>
          <button className="sf-btn" onClick={() => check(true)}>Playtest my story</button>
          <label className="sf-check"><input type="checkbox" checked={reviewed} onChange={e => sign(e.target.checked)} />
            I checked the facts, answers and explanations, and removed personal information.</label>
          {keep && <>
            <p>Keep in this course to work locally. Saving to the shelf also stores a playable copy in your account. Either choice updates this section.</p>
            <button className="sf-btn" disabled={busy || !reviewed} onClick={() => check(false, true)}>Keep in course only</button>
          </>}
          <button className="sf-primary" disabled={busy || !reviewed} onClick={() => check(false)}>Save to my shelf</button>
        </>}
        {!last && <div className="sf-row">
          <button className="sf-primary" onClick={() => move(page + 1)}>{page === scenes.length - 1 ? "Review story" : "Write scene " + (page + 2)}</button>
          {scene && scenes.length < 8 && <button className="sf-link" onClick={() => {
            change({ scenes: [...scenes, blankScene()] }); move(scenes.length);
          }}>Add scene</button>}
          {scene && scenes.length > 2 && <details><summary>Remove scene</summary>
            <button className="sf-btn" onClick={() => {
              change({ scenes: scenes.filter((_, i) => i !== page) }); move(Math.min(page, scenes.length - 2));
            }}>Remove scene {page + 1}</button></details>}
        </div>}
      </div>
    </div>
  </section>;
}
