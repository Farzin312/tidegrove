"use client";

import { useEffect, useRef, useState } from "react";
import { atlasQuest } from "@/contracts/atlas-quests";
import { REALM_ARCS } from "@/contracts/realm-arcs";
import type { Lesson } from "@/contracts/starfall";
import {
  deskKinds, deskLabels, deskRecord, type DeskExercise, type DeskMarks, type DeskPage,
  type DeskRecord, type DeskResponse,
} from "@/contracts/study-desk";
import { sanctuaryApi } from "../../SanctuaryModals";
import { FieldNotes } from "../FieldNotes";
import { Experiment } from "./Experiment";
import { Exercise, type NextStep, type Work } from "./Exercise";
import { nextCard, orderCards, sealTrack, settled } from "./desk-flow";

interface Props {
  lesson: Lesson;
  stretch?: boolean;
  lab: boolean;
  setLab: (open: boolean) => void;
  back: string;
  close: () => void;
  onRecord: (progress: DeskRecord) => void;
  onSeal: () => void;
  quest?: () => void;
}

const endpoint = "/api/starfall/desk";
const shortLabels = { expression: "Formula", multi_step: "Steps", written: "Explain", numeric: "Measure" };

export function StudyDesk({ lesson, stretch, lab, setLab, back, close, onRecord, onSeal, quest }: Props) {
  const [book, setBook] = useState<DeskPage>();
  const [id, setId] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Work>>({});
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [earned, setEarned] = useState(false);
  const header = useRef<HTMLHeadingElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const reward = useRef<HTMLDivElement>(null);
  const active = useRef(true);
  const arc = REALM_ARCS[lesson.realm];

  useEffect(() => {
    active.current = true;
    let cancelled = false;
    setError("");
    void sanctuaryApi<DeskPage>(endpoint + "?topic=" + encodeURIComponent(lesson.id)).then(data => {
      if (cancelled) return;
      if (!data.cards?.length) throw new Error("No exercises here yet.");
      const ordered = orderCards(data.cards);
      setBook({ ...data, cards: ordered });
      const advanced = stretch ? ordered.filter(item => item.level === "synthesis") : [];
      setId((nextCard(advanced, data.marks) ?? advanced[0] ?? nextCard(ordered, data.marks) ?? ordered[0]).id);
      header.current?.focus({ preventScroll: true });
    }).catch(() => { if (!cancelled) setError("Your exercises couldn’t be opened. Your saved marks are safe."); });
    return () => { cancelled = true; active.current = false; };
  }, [lesson.id, stretch, version]);

  useEffect(() => {
    if (earned) reward.current?.scrollIntoView({ block: "nearest" });
  }, [earned]);

  const progress = book && deskRecord(book.cards, book.marks, book.stages);
  const card = book?.cards.find(item => item.id === id);
  const work = drafts[id] ?? {};
  const patch = (value: Partial<Work>) => setDrafts(prev => ({ ...prev, [id]: { ...prev[id], ...value } }));
  const enter = (entry: DeskExercise) => {
    if (busy) return;
    setError("");
    setEarned(false);
    setId(entry.id);
    page.current?.focus({ preventScroll: true });
    if ((page.current?.getBoundingClientRect().top ?? 0) < 0) page.current?.scrollIntoView({ block: "start" });
  };

  const update = (marks: DeskMarks) => {
    if (!book) return;
    const saved = deskRecord(book.cards, marks, book.stages);
    setBook({ ...book, marks });
    onRecord(saved);
    if (saved.sealed && !progress?.sealed) setEarned(true);
    if ((saved.sealed && !progress?.sealed) || (saved.experiment?.complete && !progress?.experiment?.complete)) onSeal();
  };
  const read = async (id: string, tick: number) => {
    if (busy || !book) return;
    setBusy(true);
    try {
      const response = await sanctuaryApi<DeskResponse>(endpoint, { action: "read", topic: lesson.id, id, tick });
      if (!active.current) return;
      update(response.marks);
      return response;
    } finally { setBusy(false); }
  };

  const submit = async (body: object) => {
    if (busy || !book || !card) return;
    setBusy(true);
    setError("");
    try {
      const result = await sanctuaryApi<DeskResponse>(endpoint, { ...body, topic: lesson.id, id });
      if (!active.current) return;
      const finished = card.kind === "written" ? !result.comparison : !!result.results?.every(item => item.verdict === "correct");
      patch({ checked: card.kind === "written" && finished ? work.checked : result, finished });
      update(result.marks);
    } catch (reason) {
      setError(reason instanceof Error && !(reason instanceof TypeError)
        ? reason.message : "No reply reached the desk. You can safely check the same work again.");
    } finally { setBusy(false); }
  };

  const show = (experiment: boolean) => {
    if (busy) return;
    setLab(experiment);
    page.current?.focus({ preventScroll: true });
    if ((page.current?.getBoundingClientRect().top ?? 0) < 0) page.current?.scrollIntoView({ block: "start" });
  };
  const upcoming = book && nextCard(book.cards, book.marks);
  // Exactly one forward move after a finished page: another activity, then the experiment, then home.
  const next: NextStep | undefined = !book ? undefined
    : upcoming && upcoming.id !== id ? { label: "Next · " + deskLabels[upcoming.kind], go: () => enter(upcoming) }
      : book.stages.length && !progress?.experiment?.complete ? { label: "Try the experiment", go: () => show(true) }
        : { label: "Back to " + back, go: close };
  const group = book?.cards.filter(item => item.kind === card?.kind) ?? [];
  const track = book ? sealTrack(book.cards, book.marks) : [];
  return <section className="study-desk" aria-label="Study desk">
    <header className="desk-heading">
      <button className="sf-link" type="button" onClick={close}>← {back}</button>
      <div className="desk-sections" role="group" aria-label="Study desk activities">
        <button type="button" className="sf-link" aria-pressed={!lab} disabled={busy || !book} onClick={() => show(false)}>
          <img src="/art/starfall/archive/press.webp" alt="" width={28} height={28} />Exercises
        </button>
        <button type="button" className="sf-link" aria-pressed={lab} disabled={busy || !book} onClick={() => show(true)}>
          <img src="/art/starfall/archive/compass.webp" alt="" width={28} height={28} />Experiment
        </button>
      </div>
      {progress && <strong>{lab ? progress.experiment?.solved ?? 0 : progress.finished} / {lab ? book?.stages.length : book?.cards.length}<span className="desk-long"> done</span></strong>}
    </header>
    <div className="desk-spread">
      <aside>
        <div className="desk-image">
          <img src={"/art/starfall/" + arc.art + ".webp"} alt="" />
          <img key={String(progress?.sealed)} className="desk-wax" data-earned={earned}
            src={"/art/starfall/archive/" + (progress?.sealed ? "gold" : "seal") + ".webp"} alt={progress?.sealed ? "Desk seal earned" : ""} />
        </div>
        <div className="desk-context">
          <span className="sf-kicker">{arc.title}</span>
          <h2 tabIndex={-1} ref={header}>{lesson.title}</h2>
          <p>{atlasQuest(lesson.id)?.task}</p>
          {!!track.length && !earned && <div className="desk-seal" data-sealed={!!progress?.sealed}>
            <p>{progress?.sealed ? "Desk seal earned" : "Toward the desk seal"}</p>
            <ul aria-label="Seal progress">
              {track.map(item => <li key={item.kind} data-done={item.done}>
                <span aria-hidden="true">{item.done ? "✓" : "○"}</span>{item.label}
                <span className="visually-hidden">{item.done ? ", done" : ", not yet"}</span>
              </li>)}
            </ul>
          </div>}
          <div className="desk-links">
            <FieldNotes lesson={lesson} explore={false} />
            {quest && <button className="sf-link" type="button" onClick={quest} aria-label="Go to this quest">
              <span className="desk-long">Go to this quest</span><span className="desk-short">Quest →</span>
            </button>}
          </div>
        </div>
      </aside>
      <div className="desk-sheet" ref={page} tabIndex={-1}>
        {!book || !card ? error ? <p role="alert">{error} <button className="sf-link" onClick={() => setVersion(version + 1)}>Try again</button></p>
          : <p role="status">Opening the exercise book…</p> : <>
          <div hidden={!lab}>
            <Experiment stages={book.stages} marks={book.marks} busy={busy} check={read} study={() => show(false)} />
          </div>
          <div hidden={lab}>
            <div className="desk-kinds" role="group" aria-label="Exercise type">
              {deskKinds.map(kind => {
                const options = book.cards.filter(item => item.kind === kind);
                if (!options.length) return null;
                const done = options.some(item => settled(item, book.marks));
                return <button key={kind} type="button" className="sf-link" disabled={busy}
                  aria-label={deskLabels[kind] + (done ? ", completed" : "")} aria-pressed={kind === card.kind}
                  onClick={() => enter(options.find(item => !settled(item, book.marks)) ?? options[0])}>
                  <span className="desk-long">{deskLabels[kind]}</span><span className="desk-short">{shortLabels[kind]}</span>
                  {done && <span className="desk-done" aria-hidden="true">✓</span>}
                </button>;
              })}
            </div>
            {group.length > 1 && <div className="desk-pages" role="group" aria-label={"More " + deskLabels[card.kind] + " exercises"}>
              {group.map((item, i) => <button type="button" className="sf-btn" key={item.id} aria-pressed={item.id === id} disabled={busy}
                aria-label={deskLabels[item.kind] + " " + (i + 1) + (book.marks[item.id] ? ", " + book.marks[item.id] : "")}
                onClick={() => enter(item)}>{i + 1}{settled(item, book.marks) && " ✓"}</button>)}
            </div>}
            <Exercise card={card} key={card.id} status={book.marks[id]} work={work} busy={busy} patch={patch}
              submit={submit} error={error} next={next} reward={earned && <div ref={reward} className="desk-earned" role="status">
                <img width={48} height={48} src="/art/starfall/archive/gold.webp" alt="" />
                <p><strong>Desk seal earned</strong></p>
              </div>} />
            {!work.checked && <p className="desk-fine"><small>Take your time. Desk practice leaves your XP and review dates unchanged.</small></p>}
          </div>
        </>}
      </div>
    </div>
  </section>;
}
