import { StoryPlate } from "../StoryPlate";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { blankBook, midnightGarden } from "@/contracts/storybook-example";
import type { Book, BookRecord, Shelf, BookAction } from "@/contracts/storybook";
import type { Lesson } from "@/contracts/starfall";
import { sanctuaryApi } from "../../SanctuaryModals";
import { BookEditor } from "./BookEditor";
import { ReadBook } from "./ReadBook";
import { keepLesson, type Course } from "./course";
import { StoryTools } from "./StoryTools";

const endpoint = "/api/starfall/books";
type Page = "shelf" | "edit" | "join" | "play" | "tools";
const target = ({ id, revision }: BookRecord) => ({ id, revision });

export function StoryStudio({ library }: { library: Lesson[] }) {
  const [course, update] = useState<Course>();
  const [reference, cite] = useState<string>();
  const [page, show] = useState<Page>("shelf");
  const [draft, setDraft] = useState<Book>();
  const [shelf, setShelf] = useState<Shelf>();
  const [id, setId] = useState("");
  const [invite, setInvite] = useState("");
  const [preview, setPreview] = useState<Book>();
  const [error, report] = useState("");
  const [busy, wait] = useState(false);
  const [signIn, requireAccount] = useState(false);
  const [notice, announce] = useState("");
  const top = useRef<HTMLElement>(null);
  const book = shelf?.books.find(b => b.id === id);
  const navigate = (next: Page) => { report(""); announce(""); show(next); };
  const home = () => navigate("shelf");
  const edit = (item: Book, source?: string) => { cite(source); setDraft(item); navigate("edit"); };
  const play = (item: BookRecord) => { setId(item.id); navigate("play"); };
  useEffect(() => {
    let live = true;
    void sanctuaryApi<Shelf>(endpoint, { action: "list" }).then(data => { if (live) setShelf(data); })
      .catch(reason => {
        if (!live) return;
        if (reason.status === 401) requireAccount(true);
        else report(reason.message);
      });
    return () => { live = false; };
  }, []);
  const pending = !!(course?.dirty || draft);
  useEffect(() => {
    if (!pending) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending]);
  useEffect(() => {
    const heading = top.current?.querySelector("h2");
    if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
    top.current?.closest("dialog")?.scrollTo(0, 0);
  }, [page, error]);
  async function send(action: BookAction) {
    if (busy) return false;
    report(""); announce(""); wait(true);
    try {
      if (action.action === "preview") {
        setPreview(await sanctuaryApi<Book>(endpoint, action));
        return true;
      }
      const data = await sanctuaryApi<Shelf>(endpoint, action);
      setShelf(data);
      if (action.action === "join" || action.action === "save") {
        if (action.action === "save") {
          if (course && reference !== undefined) update(keepLesson(course, action.book));
          setDraft(undefined); cite(undefined);
        }
        setPreview(undefined); setInvite(""); home();
        announce("On your shelf · " + data.books[0].book.title);
      }
      if (action.action === "restart") play(data.books.find(b => b.id === action.id)!);
      if (action.action === "remove") announce("Story removed from this shelf.");
      if (action.action === "list") home();
      return true;
    } catch (reason) {
      report(reason instanceof Error ? reason.message : "We couldn’t reach your shelf.");
      return false;
    } finally { wait(false); }
  }
  if (signIn) return <section className="book-studio sf-spread">
    <StoryPlate scene="places/cottage" />
    <div className="sf-letter">
      <h2>A shelf of your own</h2>
      <p>Write a side story with Pip or open a class story with a code. Sign in to keep your books and progress separate from everyone else on this device.</p>
      <Link href="/login?next=%2Fworld%23starfall%2Fbooks" className="sf-primary">Sign in for Story studio</Link>
    </div>
  </section>;
  return <section className="book-studio" ref={top} data-unsaved={pending} aria-label="Story studio">
    {error && <p role="alert">{error} {page !== "edit" && <button className="sf-link" disabled={busy} onClick={() => void send({ action: "list" })}>Reload shelf</button>}</p>}
    {notice && <p role="status">{notice}</p>}
    {!shelf ? !error && <p role="status">Opening the story studio…</p> :
      page === "play" && book ? <ReadBook key={id} book={book.book} initial={book.step} repeat={book.finishes > 0} library={library} busy={busy}
        answer={choice => send({ action: "answer", ...target(book), choice })} close={home} /> :
      page === "edit" && draft ? <BookEditor initial={draft} reference={reference}
        keep={course && reference !== undefined ? item => {
          update(keepLesson(course, item)); setDraft(undefined); cite(undefined); navigate("tools");
          announce("Kept “" + item.title + "” in this course. Download to keep it after leaving.");
        } : undefined} library={library} busy={busy}
        save={item => { setDraft(item); void send({ action: "save", book: item }); }} back={item => { setDraft(item); home(); }} /> :
      page === "shelf" ? <>
        <div className="sf-spread book-landing">
          <StoryPlate scene="places/cottage" />
          <div className="sf-letter">
            <span className="sf-kicker">Story studio · Your own adventures</span>
            <h2>What could you teach Pip?</h2>
            <p>Write a side story for a class, a friend or yourself. Your books have their own saves. They won’t change your campaign or XP.</p>
            <div className="sf-row">
              <button className="sf-primary" onClick={() => draft ? edit(draft, reference) : edit(blankBook())}>{draft ? "Resume writing" : "Write a story"}</button>
              <button className="sf-btn" onClick={() => navigate("join")}>Use a class code</button>
            </div>
            {!draft ? <button className="sf-link" onClick={() => navigate("tools")}>{course ? "Continue course · " + course.reviewed.size + " of " + course.sections.length : "Teacher’s desk · Import a textbook or use AI"}</button> :
              <details><summary>Set aside until you leave the studio</summary>
                <button className="sf-btn" onClick={() => setDraft(undefined)}>Discard unfinished story</button>
              </details>}
          </div>
        </div>
        <div className="sf-index-head"><h3>My shelf</h3><small>{shelf.books.length} of 24 books</small></div>
        {shelf.books.map(record => <ShelfRow key={record.id} record={record} busy={busy} send={send} play={play} edit={draft ? undefined : edit} />)}
        <section className="book-row">
          <img src="/art/starfall/places/greenhouse.webp" alt="" />
          <div><small>Sample · 3 scenes</small><h3>{midnightGarden.title}</h3><p>{midnightGarden.goal}</p></div>
          <div className="sf-row">
            <button className="sf-btn" disabled={busy} onClick={() => void send({ action: "save", book: midnightGarden })}>Keep a copy</button>
            {!draft && <button className="sf-link" onClick={() => edit(midnightGarden)}>Use as template</button>}
          </div>
        </section>
      </> : <>
        <button className="sf-link" disabled={busy} onClick={home}>Back to shelf</button>
        {page === "tools" ? <StoryTools downloaded={() => course && update({ ...course, dirty: false })} course={course} update={update} edit={edit} library={library} /> : <section className="book-tools">
          <h2>Open a class story</h2>
          <p>Use a code from someone you trust. You’ll get your own copy. Your answers and progress stay private.</p>
          <label>Class code<input type="text" className="sf-input" value={invite} autoCapitalize="none" autoComplete="off" spellCheck={false}
            onChange={e => { setInvite(e.target.value.trim()); setPreview(undefined); report(""); }} disabled={busy} maxLength={64} /></label>
          {preview ? <>
            <span className="sf-kicker">Shared story · {preview.scenes.length} scenes</span>
            <h3>{preview.title}</h3><p>{preview.goal}</p>
            <p className="sf-quote">“{preview.scenes[0].story}”</p>
            <button className="sf-primary" disabled={busy} onClick={() => void send({ action: "join", code: invite })}>Keep on my shelf</button>
          </> : <button className="sf-primary" disabled={busy || !invite} onClick={() => void send({ action: "preview", code: invite })}>Preview story</button>}
        </section>}
      </>}
  </section>;
}

function ShelfRow({ record, busy, send, play, edit }: {
  record: BookRecord; busy: boolean; send: (action: BookAction) => Promise<boolean>;
  play: (record: BookRecord) => void; edit?: (item: Book) => void;
}) {
  const { book, step, code, expires } = record;
  const input = useRef<HTMLInputElement>(null);
  const [copied, confirm] = useState("");
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      confirm(value);
    } catch {
      input.current?.focus();
      input.current?.select();
    }
  }
  const done = step === book.scenes.length;
  return <section className="book-row">
    <img loading="lazy" src={"/art/starfall/places/" + (book.scenes[step] ?? book.scenes.at(-1)!).place + ".webp"} alt="" />
    <div>
      <small>{record.imported ? "Class copy" : "My story"} · {step} of {book.scenes.length} scenes{record.finishes > 0 && " · Completed " + record.finishes + "×"}</small>
      <h3>{book.title}</h3><p>{book.goal}</p>
    </div>
    <div className="sf-row">
      <button disabled={busy} className="sf-btn" onClick={() => play(record)}>{done ? "Read ending" : step ? "Continue" : "Play"}</button>
      {done && <button className="sf-link" disabled={busy} onClick={() => void send({ action: "restart", ...target(record) })}>Play again</button>}
    </div>
    <details>
      <summary>{code ? "View or revoke code" : "Share"} · Edit a copy · Manage</summary>
      <p>Anyone with the code can keep the story, including its answers, and share their copy. Codes last seven days. Revoking stops new copies. You won’t see who played or how they did.</p>
      {code && expires ? <>
        <label>Class code<input ref={input} readOnly value={code} className="sf-input" onFocus={e => e.currentTarget.select()} /></label>
        <button className="sf-btn" disabled={busy} onClick={() => void copy(code)}>{copied === code ? "Code copied" : "Copy class code"}</button>
        <small>Expires {new Date(expires).toLocaleString()}</small>
        <button className="sf-link" disabled={busy} onClick={() => void send({ action: "revoke", ...target(record) })}>Revoke code</button>
      </> : <button className="sf-btn" disabled={busy} onClick={() => void send({ action: "share", ...target(record) })}>Create class code</button>}
      {edit && <button className="sf-link" disabled={busy} onClick={() => edit(book)}>Edit a copy</button>}
      <details><summary>Export story and answers</summary>
        <label>Copy the text to keep a backup. Import it later in the studio.
          <textarea className="sf-input sf-code" rows={4} readOnly value={JSON.stringify(book)} onFocus={e => e.currentTarget.select()} /></label>
      </details>
      <details><summary>Remove from my shelf</summary>
        <p>This removes your copy, its progress and any active code. Other people keep their copies.</p>
        <button className="sf-btn" disabled={busy} onClick={() => void send({ action: "remove", ...target(record) })}>Remove this book</button>
      </details>
    </details>
  </section>;
}
