import { withFoundations } from "@/contracts/study-links";
import { useState } from "react";
import { movePick, readPath, type AtlasIndex } from "./atlas-index";

interface Props {
  index: AtlasIndex;
  topics: string[];
  saved: string[];
  change: (ids: string[]) => void;
  save: (ids: string[]) => void;
  busy: boolean;
}

export function AtlasPath({ index, topics, saved, change, save, busy }: Props) {
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");
  const preview = () => {
    const picks = readPath(code, index);
    if (!picks) {
      setNotice("This path is incomplete or contains an unknown lesson. Your picks are unchanged.");
      return;
    }
    change(picks);
    setNotice("Path loaded for review. Choose Follow path to save it.");
  };
  const update = (ids: string[], message: string) => {
    change(ids);
    setNotice(message);
  };
  const complete = withFoundations(topics, index.all.filter(item => item.id.startsWith("atlas:")), {});
  const changed = topics.length !== saved.length || topics.some((id, i) => id !== saved[i]);
  return <section id="sf-path" className="sf-atlas-path" aria-label="My path">
    <h3>{saved.length ? "Following a chosen path" : "Following the full story"}</h3>
    <p>Pick lessons below in the order you want to play. Your path sets the next quest, reviews and guardian recalls. All your leaves stay on the tree.</p>
    <div className="sf-row">
      <button className="sf-primary" disabled={busy || !topics.length} onClick={() => save(topics)}>Follow path ({topics.length})</button>
      <button className="sf-btn" disabled={busy || !saved.length} onClick={() => save([])}>Follow full story</button>
      <button className="sf-link" disabled={!topics.length} onClick={() => update([], "Picks cleared. Your saved path is unchanged.")}>Clear picks</button>
      {changed && <button className="sf-link" onClick={() => update(saved, "Restored your saved order.")}>Undo edits</button>}
    </div>
    {complete.join() !== topics.join() && <div className="sf-row">
      <button type="button" className="sf-btn" onClick={() => update(complete, "The earlier skills are in place. Review the order before saving or sharing.")}>
        Include earlier skills ({complete.length - topics.length} new)
      </button>
      <small>Build from the basics for a new learner. This can move a later pick earlier.</small>
    </div>}
    {changed && <small>Unsaved picks stay here until you close the adventure.</small>}
    {topics.length > 0 && <details>
      <summary>Review selected order · {topics.length}</summary>
      <ol>{topics.map((id, i) => {
        const name = index.byId.get(id)?.title ?? id;
        const move = (step: number) => update(movePick(topics, i, i + step), name + " moved to position " + (i + step + 1) + ".");
        return <li key={id}><div className="sf-row">
          <span>{name}</span>
          <button type="button" className="sf-btn" disabled={i === 0} aria-label={"Move " + name + " earlier"} onClick={() => move(-1)}>↑</button>
          <button type="button" className="sf-btn" disabled={i === topics.length - 1} aria-label={"Move " + name + " later"} onClick={() => move(1)}>↓</button>
          <button type="button" className="sf-link" aria-label={"Remove " + name} onClick={() =>
            update(topics.filter(item => item !== id), name + " removed.")}>Remove</button>
        </div></li>;
      })}</ol>
    </details>}
    <details>
      <summary>Share a syllabus or load a class path</summary>
      <p>Only the ordered lesson IDs travel. No names, answers, grades or garden notes. With no picks, the code covers the full story.</p>
      <textarea aria-label="Syllabus code" className="sf-input sf-code" rows={3} maxLength={100000}
        value={code} onChange={event => { setCode(event.target.value); setNotice(""); }}
        placeholder="Paste a Starfall path here" spellCheck={false} onFocus={event => event.currentTarget.select()} />
      <div className="sf-row">
        <button type="button" className="sf-btn" onClick={() => {
          const ids = topics.length ? topics : index.all.filter(item => item.count > 0).map(item => item.id);
          setCode(["starfall-v1", ...ids].join("\n"));
          setNotice("Select and copy the code to share it.");
        }}>Create code</button>
        <button type="button" className="sf-link" disabled={!code.trim()} onClick={preview}>Preview path</button>
      </div>
    </details>
    <div role="status">{notice}</div>
  </section>;
}
