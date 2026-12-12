import { useEffect, useState } from "react";
import { createSeedReceipt } from "@/components/garden/seed-receipt";
import type { IdeaSummaryView } from "@/contracts/types";
import type { Connection } from "@/contracts/study-links";
import { CHAPTERS } from "@/contracts/starfall";
import { sanctuaryApi } from "../SanctuaryModals";

type Props = { reflection?: string; links: Connection[]; topic: string; title: string; ideas: IdeaSummaryView[] };
type Results = { ideas: IdeaSummaryView[] };

function lessonTag(topic: string) {
  const name = "study-" + topic.replace(/^atlas:lesson-/, "");
  if (name.length <= 48) return name;
  let hash = 0;
  for (const char of topic) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  return name.slice(0, 40) + "-" + hash.toString(36);
}

const prompts: Record<string, string> = {
  gears: "What could you slow down by changing just one ratio?",
  program: "Which everyday task could you describe in three instructions?",
  wings: "Where else would the same proportions matter?",
  crown: "What would you need to keep in balance?",
  pier: "What could you count to notice something missing?",
  keeper: "Where would you leave room for someone who hasn’t arrived yet?",
};

function CanopyLink({ idea }: { idea: IdeaSummaryView }) {
  return <a className="sf-link" href={"/branches?centerId=" + encodeURIComponent(idea.id)}
    target="_blank" rel="noopener noreferrer">{idea.title} ↗</a>;
}

export function Discoveries({ topic, title, ideas, links, reflection }: Props) {
  const tag = lessonTag(topic);
  const subject = CHAPTERS.find(item => item.id === topic)?.skill ?? title;
  const [open, setOpen] = useState(false);
  const [previous, setPrevious] = useState<IdeaSummaryView[]>([]);
  const [matches, setMatches] = useState(ideas);
  const [query, setQuery] = useState("");
  const [second, setSecond] = useState("");
  const [mode, setMode] = useState("seed");
  const [parent, setParent] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<IdeaSummaryView>();
  const [error, setError] = useState("");
  const [receipt] = useState(createSeedReceipt);
  const water = mode === "water";
  const seed = mode === "seed";
  const selected = matches.find(item => item.id === parent);
  const limit = water ? 400 : 1200;
  useEffect(() => {
    if (!open) return;
    let active = true;
    void sanctuaryApi<Results>("/api/ideas?state=garden&tag=" + encodeURIComponent(tag)).then(result => {
      if (active) setPrevious(result.ideas);
    }).catch(() => { if (active) setError("Unable to load previous discoveries."); });
    return () => { active = false; };
  }, [open, tag]);
  useEffect(() => {
    if (!open || seed) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void sanctuaryApi<Results>("/api/ideas?state=garden&q=" + encodeURIComponent(query)).then(result => {
        if (active) setMatches(result.ideas);
      }).catch(() => { if (active) setError("Unable to search the garden."); });
    }, 200);
    return () => { active = false; window.clearTimeout(timer); };
  }, [open, seed, query]);

  const save = async () => {
    setSaving(true);
    setError("");
    const path = "/api/ideas/" + encodeURIComponent(parent);
    const verbatimText = note.trim();
    const connection = links.find(link => link.id === second);
    const heading = connection ? subject + " ↔ " + connection.title : subject;
    const item = {
      verbatimText, title: (heading + " · " + verbatimText.split("\n")[0].slice(0, 56)).slice(0, 240),
      tags: connection ? ["starfall", tag, lessonTag(connection.id)] : ["starfall", tag],
    };
    try {
      if (seed) {
        const payload = receipt.prepare({
          items: [{ ...item, state: "garden" }], fidelity: "typed",
          privacy: { clientReadable: false, embeddable: false, resurfaceable: false },
        });
        const result = await sanctuaryApi<Results>("/api/ideas", payload);
        if (!result?.ideas?.length) throw new Error("Planting is unconfirmed. Try the same discovery again.");
        receipt.confirm(payload.idempotencyKey);
        setSaved(result.ideas[0]);
      } else if (water) {
        const result = await sanctuaryApi<{ idea: IdeaSummaryView }>(path + "/water", { openQuestion: verbatimText });
        setSaved(result.idea);
      } else {
        const payload = receipt.prepare({
          ...item, parentIdeaId: parent, privateBranch: true, relationType: mode, rationale: "Explored while studying " + subject,
        });
        const result = await sanctuaryApi<{ branch: IdeaSummaryView }>(path + "/branch", payload);
        if (!result?.branch) throw new Error("Planting is unconfirmed. Try the same branch again.");
        receipt.confirm(payload.idempotencyKey);
        setSaved(result.branch);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not tend the garden.");
    } finally {
      setSaving(false);
    }
  };
  return <details className="sf-discoveries" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Connect this discovery to my garden</summary>
    {saved ? <><p role="status">{water ? "Question added to your idea." : "Your garden holds this discovery."}</p><CanopyLink idea={saved} /></> :
      <fieldset className="sf-sequence" disabled={saving}>
        <legend>{reflection ?? prompts[topic] ?? "Where else could you use this idea?"}</legend>
        <select className="sf-input" aria-label="Where to save your discovery" value={mode} onChange={event => setMode(event.target.value)}>
          <option value="seed">New private seed</option>
          <option value="derived_from">Private branch · build on an idea</option>
          <option value="contradicts">Private branch · challenge an idea</option>
          <option value="relates_to">Private branch · find a parallel</option>
          <option value="water">Water an idea with a question</option>
        </select>
        {!water && links.length > 0 && <label>Connect two lessons
          <select className="sf-input" aria-label="Related lesson" value={second} onChange={event => setSecond(event.target.value)}>
            <option value="">This lesson only</option>
            {links.map(link => <option key={link.id} value={link.id}>{link.title}</option>)}
          </select>
          {second && <small>You’ll find this note under both lessons.</small>}
        </label>}
        {!seed && <>
          <input type="search" className="sf-input" aria-label="Find a garden idea" placeholder="Search your garden" value={query}
            onChange={event => { setQuery(event.target.value); setParent(""); }} />
          <select className="sf-input" aria-label="Garden idea" value={parent} onChange={event => setParent(event.target.value)}>
            <option value="">Choose a garden idea</option>
            {matches.filter(item => item.state === "garden" && item.authorship !== "ai_provisional").map(item =>
              <option key={item.id} value={item.id}>{item.title} · {item.privacy.clientReadable ? "agent-readable" : "private"}</option>)}
          </select>
        </>}
        <small>{water ? selected?.privacy.clientReadable ? "Connected agents with read access can see this question. Choose a private branch to keep it to yourself."
          : "Your question joins the existing idea and follows its privacy settings." : "Only you can read this note. Your original idea stays as it was."}</small>
        <textarea className="sf-input" aria-label="Discovery" rows={3} maxLength={limit} placeholder={water ? "What question would move this idea forward?" : "Write in your own words…"}
          value={note} onChange={event => setNote(event.target.value)} />
        {note.length > limit && <small>Shorten your question to {limit} characters.</small>}
        <button className="sf-btn" disabled={!note.trim() || note.length > limit || (!seed && !selected)} onClick={save}>
          {seed ? "Plant privately" : water ? "Water idea" : "Grow private branch"}
        </button>
      </fieldset>}
    {error && <p role="alert">{error}</p>}
    {!!previous.length && <div className="sf-sequence"><strong>Earlier discoveries in {subject}</strong>
      {previous.map(idea => <CanopyLink key={idea.id} idea={idea} />)}</div>}
  </details>;
}
