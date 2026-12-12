import { useEffect, useRef, useState } from "react";
import { bookPrompt, bookSchema, type Book } from "@/contracts/storybook";
import { CHAPTERS, type Lesson } from "@/contracts/starfall";
import { sanctuaryApi } from "../../SanctuaryModals";

export function StoryTools({ edit, library }: { edit: (book: Book) => void; library: Lesson[] }) {
  const [goal, setGoal] = useState("");
  const [json, setJson] = useState("");
  const [error, report] = useState("");
  const [busy, wait] = useState(false);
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
      const parsed = bookSchema.safeParse(JSON.parse(json.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")));
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        const [key, i, ...fields] = issue.path;
        const where = key === "scenes" && typeof i === "number" ? ["Scene " + (i + 1), ...fields].join(" · ") : key || "Story";
        report("Check " + where + ". " + issue.message);
        return;
      }
      const unknown = parsed.data.scenes.findIndex(s => s.topic && !CHAPTERS.some(c => c.id === s.topic) && !library.some(l => l.id === s.topic));
      if (unknown >= 0) {
        report("Scene " + (unknown + 1) + " links to an unavailable lesson. Set its topic to an empty string.");
        return;
      }
      edit(parsed.data);
    } catch {
      report("Paste the complete JSON, from the opening brace to the closing brace.");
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
    report(""); wait(true);
    const requestId = crypto.randomUUID();
    try {
      const response = await sanctuaryApi<{ book: Book; credits: number }>("/api/starfall/drafts", { goal: goal.trim(), requestId });
      if (!live.current) return;
      setCredits(response.credits);
      edit(response.book);
    } catch (reason) {
      if (!live.current) return;
      try {
        const recovery = await sanctuaryApi<{ latest: typeof latest }>("/api/starfall/drafts?recovery=1");
        if (!live.current) return;
        if (recovery.latest?.requestId === requestId) return edit(recovery.latest.book);
        setLatest(recovery.latest);
      } catch {
        setUnavailable(true);
      }
      report(reason instanceof Error ? reason.message : "Unable to draft a story.");
    } finally { wait(false); }
  }
  return <section className="book-tools">
    <h2>Bring a story or make a draft</h2>
    <p>Paste a saved story below, or describe one skill you want to teach. Leave out names and private information.</p>
    {unavailable && <p role="status">We couldn’t check for a saved draft. Reopen this page to check before using another credit.</p>}
    {latest && <details><summary>Last hosted draft · {latest.book.title}</summary>
      <p>Recover the last draft without using another credit.</p>
      <button className="sf-btn" disabled={busy} onClick={() => edit(latest.book)}>Open draft</button>
      <button className="sf-link" disabled={busy} onClick={forget}>Forget this draft</button>
    </details>}
    <label>Learning goal<input className="sf-input" maxLength={140} placeholder="Compare fractions using equal slices" value={goal}
      onChange={event => setGoal(event.target.value)} /></label>
    {goal.trim() && <>
      <label>Copy these instructions into your own AI
        <textarea readOnly className="sf-input sf-code" rows={4} onFocus={e => e.currentTarget.select()} value={bookPrompt(goal.trim())} />
      </label>
      {credits > 0 && !unavailable && <details><summary>Use a hosted draft · {credits} {credits === 1 ? "credit" : "credits"} left</summary>
        <p>This sends your learning goal and the writing instructions to the configured AI provider. A valid draft uses one credit and replaces your last hosted draft. You can recover it here if you leave. Check the facts before saving.</p>
        <button disabled={busy} className="sf-btn" onClick={draft}>{busy ? "Writing…" : "Make a draft for 1 credit"}</button>
      </details>}
    </>}
    <label>Story JSON<textarea className="sf-input sf-code" rows={5} spellCheck={false} value={json} maxLength={65536}
      onChange={e => { setJson(e.target.value); report(""); }} /></label>
    <p>Read each scene and solve each problem yourself. AI can get the answer wrong.</p>
    <button className="sf-primary" disabled={!json.trim() || busy} onClick={load}>Review in editor</button>
    {error && <p role="alert">{error}</p>}
  </section>;
}
