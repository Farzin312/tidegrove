import { useEffect, useRef, useState } from "react";
import { bookGuides, bookSchema, type Book } from "@/contracts/storybook";
import { CHAPTERS, type Lesson } from "@/contracts/starfall";
import { sanctuaryApi } from "../../SanctuaryModals";
import { declinedBrief, insufficientSource, storyBriefSchema, storyPrompt } from "@/contracts/story-brief";
import { blankBook } from "@/contracts/storybook-example";
import { priorLesson, selectedText, type Course } from "./course";
import { CourseSource } from "./CourseSource";

export function StoryTools({ edit, library, course, update, downloaded }: {
  downloaded: () => void;
  edit: (book: Book, excerpt?: string) => void; library: Lesson[]; course?: Course; update: (course?: Course) => void;
}) {
  const excerpt = course ? selectedText(course) : "";
  function amend(value: string) {
    if (course) update({ ...course, excerpts: new Map(course.excerpts).set(course.index, value) });
  }
  const [audience, teach] = useState("");
  const [instructions, direct] = useState("");
  const [guide, choose] = useState("");
  const [copied, confirm] = useState("");
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const previous = course && priorLesson(course);
  const current = course?.reviewed.get(course.index);
  function select(next?: Course) {
    update(next);
    setGoal(""); setJson(""); explain(""); report(""); confirm(""); direct("");
  }
  function review(book: Book) { edit(book, course ? excerpt : undefined); }

  const [goal, setGoal] = useState("");
  const [json, setJson] = useState("");
  const [error, report] = useState("");
  const [importError, explain] = useState("");
  const [busy, wait] = useState(false);
  const brief = storyBriefSchema.safeParse({
    goal, audience: audience.trim() || undefined, instructions: instructions.trim() || undefined,
    guide: guide || undefined, excerpt: excerpt.trim() || undefined,
  });
  const prompt = brief.success ? storyPrompt(brief.data) : "";
  const live = useRef(true);
  const [latest, setLatest] = useState<{ requestId: string; book: Book } | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [credits, setCredits] = useState(0);
  useEffect(() => {
    live.current = true;
    let current = true;
    void sanctuaryApi<{ credits: number }>("/api/starfall/drafts").then(data => { if (current) setCredits(data.credits); }).catch(() => {});
    void sanctuaryApi<{ latest: typeof latest }>("/api/starfall/drafts?recovery=1")
      .then(data => { if (current) setLatest(data.latest); })
      .catch(() => { if (current) setUnavailable(true); });
    return () => { current = false; live.current = false; };
  }, []);
  function load() {
    try {
      const raw = JSON.parse(json.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""));
      if (declinedBrief(raw)) {
        explain(insufficientSource);
        return;
      }
      const parsed = bookSchema.safeParse(raw);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        const [key, i, ...fields] = issue.path;
        const where = key === "scenes" && typeof i === "number" ? ["Scene " + (i + 1), ...fields].join(" · ") : key || "Story";
        explain("Check " + where + ". " + issue.message);
        return;
      }
      const unknown = parsed.data.scenes.findIndex(s => s.topic && !CHAPTERS.some(c => c.id === s.topic) && !library.some(l => l.id === s.topic));
      if (unknown >= 0) {
        explain("Scene " + (unknown + 1) + " links to an unavailable lesson. Set its topic to an empty string.");
        return;
      }
      review(parsed.data);
    } catch {
      explain("Paste the complete JSON, from the opening brace to the closing brace.");
    }
  }
  async function forget() {
    if (!latest) return;
    wait(true);
    try {
      await sanctuaryApi("/api/starfall/drafts", { discard: latest.requestId });
      setLatest(null);
    } catch { report("We couldn’t remove that draft. Reopen the studio to check."); }
    finally { wait(false); }
  }
  async function draft() {
    if (!brief.success) return;
    report(""); wait(true);
    const requestId = crypto.randomUUID();
    try {
      const response = await sanctuaryApi<{ book: Book; credits: number }>("/api/starfall/drafts", { ...brief.data, requestId });
      if (!live.current) return;
      setCredits(response.credits);
      review(response.book);
    } catch (reason) {
      if (!live.current) return;
      try {
        const recovery = await sanctuaryApi<{ latest: typeof latest }>("/api/starfall/drafts?recovery=1");
        if (!live.current) return;
        if (recovery.latest?.requestId === requestId) return review(recovery.latest.book);
        setLatest(recovery.latest);
      } catch {
        setUnavailable(true);
      }
      report(reason instanceof Error ? reason.message : "Unable to draft a story.");
    } finally { wait(false); }
  }
  return <section className="book-paper book-brief">
    <div className="book-fields">
      <div><span className="sf-kicker">Story studio · Teacher’s desk</span>
        <h2>Turn a lesson into a journey</h2></div>
      <fieldset className="book-fields" disabled={busy}>
        <CourseSource downloaded={downloaded} course={course} update={select} excerpt={excerpt} amend={amend} />
      </fieldset>
      {current && <button className="sf-btn" disabled={busy} onClick={() => review(current)}>Review {current.title}</button>}
      <details>
        <summary>Import a story from your AI or a backup</summary>
        <label>Story JSON<textarea className="sf-input sf-code" rows={5} spellCheck={false} value={json} maxLength={65536}
          onChange={e => { setJson(e.target.value); explain(""); }} /></label>
        <p>Check the facts and solve each problem before sharing.</p>
        <button className="sf-primary" disabled={!json.trim() || busy} onClick={load}>Review in editor</button>
        {importError && <p role="alert">{importError}</p>}
      </details>
      {unavailable && <p role="status">Reopen the studio to check your last draft before using another credit.</p>}
      {latest && <details><summary>Last hosted draft · {latest.book.title}</summary>
        <p>Recover without another credit. Check the selected section before adding it to a course.</p>
        <button className="sf-btn" disabled={busy} onClick={() => review(latest.book)}>Open draft</button>
        <button className="sf-link" disabled={busy} onClick={forget}>Forget this draft</button>
      </details>}
    </div>
    <fieldset className="book-fields" disabled={busy}>
      <h3>Shape the story</h3>
      <label>Learning goal<input className="sf-input" maxLength={140} placeholder="Compare fractions using equal slices" value={goal}
        onChange={event => setGoal(event.target.value)} /></label>
      <label>Who is learning?<input className="sf-input" maxLength={100} value={audience} placeholder="Readers who can halve but haven’t met thirds" onChange={e => teach(e.target.value)} /></label>
      <label>Opening guide<select className="sf-input" value={guide} onChange={e => choose(e.target.value)}>
        <option value="">Let the story decide</option>
        {bookGuides.map(id => <option key={id} value={id}>{id[0].toUpperCase() + id.slice(1)}</option>)}
      </select></label>
      <label>Direction for your AI<textarea className="sf-input" rows={3} maxLength={600} value={instructions} onChange={e => direct(e.target.value)}
        placeholder="Pip has one apple left. Show how the ferry crew share it fairly, then let us try." /></label>
      {previous && !instructions.includes(previous.ending) && <button className="sf-link" disabled={instructions.length + previous.ending.length + 18 > 600}
        onClick={() => direct((instructions + "\nContinue from “" + previous.ending + "”").trim())}>Include the last ending</button>}
      {!brief.success && goal.trim() && <p role="status">Check the learning goal and audience. Use plain text without contact details or links.</p>}
      {course && !excerpt.trim() && <p role="status">No source included. Review the excerpt before drafting from this book.</p>}
      <small>Leave out names and private information. Your brief includes only the details entered here and the current excerpt. Review it before sending.</small>
      {prompt && (!course || excerpt.trim()) && <>
        <details><summary>Use my own AI</summary>
          <label>Writing brief<textarea ref={promptRef} readOnly className="sf-input sf-code" rows={6} onFocus={e => e.currentTarget.select()} value={prompt} /></label>
          <button className="sf-btn" onClick={async () => {
            try { await navigator.clipboard.writeText(prompt); confirm(prompt); }
            catch { promptRef.current?.focus(); promptRef.current?.select(); }
          }}>{copied === prompt ? "Copied" : "Copy brief"}</button>
          <p>Send the brief to your AI. Paste its reply under “Import a story”.</p>
          <p>Using MCP? Connect the local classroom server with <code>npm run --silent mcp:classroom</code> from Asterweave. Ask for <code>classroom_story_brief</code> and <code>classroom_validate_book</code>. No game sign-in needed.</p>
        </details>
        {credits > 0 && !unavailable && <details><summary>Use hosted AI · {credits} credits left</summary>
          <p>Sends the brief below to the approved provider. A valid draft costs one credit and replaces your last hosted draft.</p>
          <label>What will be sent<textarea readOnly className="sf-input" rows={6} value={prompt} /></label>
          <button className="sf-primary" onClick={draft}>{busy ? "Writing…" : "Make a draft for 1 credit"}</button>
        </details>}
      </>}
      <button className="sf-btn" onClick={() => {
        const book = blankBook(); book.goal = goal;
        if (guide) book.scenes[0].guide = guide as Book["scenes"][number]["guide"];
        review(book);
      }}>Write it myself</button>
    </fieldset>
    {error && <p role="alert">{error}</p>}
  </section>;
}
