import { useEffect, useRef, useState } from "react";
import { courseFile, resumeCourse, startCourse, toggleSkip, type Course } from "./course";
import { readTextbook, splitTextbook } from "./textbook";

export function CourseSource({ course, update, excerpt, amend, downloaded }: {
  downloaded: () => void; course?: Course; update: (value?: Course) => void; excerpt: string; amend: (value: string) => void;
}) {
  const [text, paste] = useState("");
  const [message, report] = useState("");
  const [reading, read] = useState(false);
  const picker = useRef<HTMLSelectElement>(null);
  const job = useRef<AbortController | null>(null);
  useEffect(() => { if (!reading) picker.current?.focus({ preventScroll: true }); }, [reading]);
  useEffect(() => () => { job.current?.abort(); }, []);
  async function open(file?: File) {
    const task = new AbortController();
    job.current = task;
    read(true); report("");
    try {
      const sections = file ? await readTextbook(file, task.signal) : splitTextbook(text);
      const loaded = await startCourse(sections);
      if (!task.signal.aborted) { update(loaded); paste(""); }
    } catch (error) {
      if (!task.signal.aborted) report(error instanceof Error ? error.message : "Unable to read that book.");
    } finally { if (job.current === task) read(false); }
  }
  async function restore(file: File) {
    if (!course) return;
    const task = new AbortController();
    job.current = task;
    read(true); report("");
    try {
      if (file.size > 96 * 1024 * 1024) throw Error();
      const loaded = resumeCourse(course, await file.text());
      if (!task.signal.aborted) update(loaded);
    } catch { report("Use the course file saved with this exact textbook. Check that the file is complete."); }
    finally { if (job.current === task) read(false); }
  }
  function download() {
    if (!course) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([courseFile(course)], { type: "application/json" }));
    link.download = "asterweave-course.json";
    link.click(); downloaded();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  const move = (index: number) => {
    if (course) { report(""); update({ ...course, index }); }
  };
  return <section className="book-fields">
    <h3>Teaching material</h3>
    {!course ? <>
      <p>Optional. Choose a chapter or a whole textbook you have permission to use. We’ll separate it into short sections on this device.</p>
      <label>Open a PDF, text or Markdown file
        <input disabled={reading} className="sf-input" type="file" accept=".txt,.md,.markdown,.pdf" onChange={e => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void open(file);
        }} />
      </label>
      <details><summary>Paste a chapter</summary>
        <label>Source text<textarea className="sf-input" rows={6} value={text} onChange={e => paste(e.target.value)} /></label>
        <button className="sf-btn" disabled={reading || !text.trim()} onClick={() => void open()}>Find sections</button>
      </details>
    </> : <>
      <p role="status">{course.reviewed.size} reviewed · {course.skipped.size} skipped · {course.sections.length} sections</p>
      {course.sections[0].omittedPages && <p role="status">No selectable text on these pages. They were left out. Check the original or run OCR. {course.sections[0].omittedPages.join(", ")}</p>}
      <small>Download before leaving. Each story can be shared separately from your shelf.</small>
      <label>Current section
        <select ref={picker} className="sf-input" disabled={reading} value={course.index} onChange={e => move(Number(e.target.value))}>
          {course.sections.map((item, index) => <option key={index} value={index}>{index + 1}. {item.title}{course.reviewed.has(index) ? " ✓" : course.skipped.has(index) ? " (skipped)" : ""}</option>)}
        </select>
      </label>
      <div className="sf-row">
        <button disabled={reading || !course.index} className="sf-link" onClick={() => move(course.index - 1)}>Previous</button>
        <button disabled={reading || course.index + 1 >= course.sections.length} className="sf-link" onClick={() => move(course.index + 1)}>Next section</button>
      </div>
      {!course.reviewed.has(course.index) && <button className="sf-link" disabled={reading} onClick={() => update(toggleSkip(course))}>
        {course.skipped.has(course.index) ? "Restore skipped section" : "Skip this section"}
      </button>}
      {course.restored && !course.excerpts.has(course.index) && <button className="sf-btn" disabled={reading} onClick={() => amend(course.sections[course.index].text)}>Load original for redaction</button>}
      <label>Excerpt for this draft · {excerpt.length} / 6,000
        <textarea className="sf-input" rows={7} value={excerpt} maxLength={6000} onChange={e => amend(e.target.value)} />
      </label>
      <small>Remove private details. Excerpt edits last only until you leave the studio. Check diagrams and formulas against the original page.</small>
      {course.reviewed.size + course.skipped.size > 0 ? <>
        <button className="sf-btn" onClick={download}>Download course and answers</button>
        <small>Keep this file private. Reopen the original textbook to resume with your saved stories.</small>
      </> : <label>Resume from a saved course
        <input type="file" className="sf-input" accept=".json" disabled={reading} onChange={e => {
          const file = e.target.files?.[0]; e.target.value = "";
          if (file) void restore(file);
        }} />
      </label>}
      <details><summary>Close textbook</summary>
        <p>Download your reviewed stories before clearing this session.</p>
        <button className="sf-btn" disabled={reading} onClick={() => { report(""); update(); }}>Clear textbook and course</button>
      </details>
    </>}
    {reading && <div role="status">Reading on this device… <button className="sf-link" onClick={() => {
      job.current?.abort(); read(false);
    }}>Cancel</button></div>}
    {message && <p role="alert">{message}</p>}
  </section>;
}
