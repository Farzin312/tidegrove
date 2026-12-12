"use client";

import { gardenFetch } from "@/components/shell/garden-session";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { DraftBlock, DraftBlockOrigin, DraftRecord, DraftRevisionRecord, IdeaSummaryView } from "@/contracts/types";
import { GardenGlyph, IllustratedWorldHero, PlantSprite } from "@/components/art/GardenSprites";
import { EmptyClearing, JournalDrawer, StoryButton } from "@/components/ui/GardenPrimitives";
import { GARDEN_REFRESH_EVENT, useGardenShell } from "@/components/shell/GardenShell";
import { emitGardenRefresh } from "@/components/shell/garden-signals";
import "./studio.css";

interface DraftDetailPayload { draft: DraftRecord; revisions: DraftRevisionRecord[]; sourceIdeas: IdeaSummaryView[]; }

const ORIGIN_META: Record<DraftBlockOrigin, { label: string; pill: string }> = {
  human: { label: "Your ink", pill: "ink-pill--human" },
  quoted_seed: { label: "Verbatim seed", pill: "ink-pill--quoted" },
  human_edited_ai: { label: "Co-written", pill: "ink-pill--edited" },
  ai_suggested: { label: "AI sketch", pill: "ink-pill--ai" },
};
const AI_LEVELS: Array<{ value: DraftRecord["aiContribution"]; label: string }> = [
  { value: "outline_only", label: "Outline only" },
  { value: "critique", label: "Critique only" },
  { value: "light_editing", label: "Light editing" },
  { value: "collaborative", label: "Collaborative" },
  { value: "full_draft", label: "Full draft" },
];
const CRAFT_FIELDS: Array<{ key: "purpose" | "audience" | "tone" | "form"; label: string }> = [
  { key: "purpose", label: "Purpose" },
  { key: "audience", label: "Audience" },
  { key: "tone", label: "Tone" },
  { key: "form", label: "Form" },
];
const makeBlockId = () => `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
const sendJson = (url: string, body: unknown, method: "POST" | "PATCH" = "POST") =>
  gardenFetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export function ConservatoryWorkspace({ initialSeedId }: { initialSeedId?: string }) {
  const { wallet, playGardenChime, refreshWallet, showRewardToast, openGardener } = useGardenShell();
  const [drafts, setDrafts] = useState<DraftRecord[]>([]);
  const [ideas, setIdeas] = useState<IdeaSummaryView[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftRecord | null>(null);
  const [revisions, setRevisions] = useState<DraftRevisionRecord[]>([]);
  const [dirty, setDirty] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);
  const [seedFilter, setSeedFilter] = useState("");
  const [craftOpen, setCraftOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [includeProvenance, setIncludeProvenance] = useState(true);
  const [newForm, setNewForm] = useState({ open: Boolean(initialSeedId), title: "", form: "Essay", seedId: initialSeedId ?? "" });
  const [spawn, setSpawn] = useState({ open: false, title: "", text: "", saving: false });

  const loadDetail = useCallback(async (id: string) => {
    const res = await gardenFetch(`/api/drafts/${id}`, { cache: "no-store" });
    if (!res.ok) throw new Error("Could not open this manuscript.");
    const detail = (await res.json()) as DraftDetailPayload;
    setDraft(detail.draft);
    setRevisions(detail.revisions ?? []);
    setDirty(false);
    setConflictMsg(null);
  }, []);

  const loadRoom = useCallback(async (keepId?: string | null) => {
    try {
      setError(null);
      const [draftsRes, ideasRes] = await Promise.all([
        gardenFetch("/api/drafts", { cache: "no-store" }),
        gardenFetch("/api/ideas?limit=100", { cache: "no-store" }),
      ]);
      if (!draftsRes.ok) throw new Error("Could not load Conservatory manuscripts.");
      const { drafts: list = [] } = (await draftsRes.json()) as { drafts: DraftRecord[] };
      setDrafts(list);
      if (ideasRes.ok) setIdeas(((await ideasRes.json()) as { ideas: IdeaSummaryView[] }).ideas ?? []);
      const nextId = keepId && list.some((d) => d.id === keepId) ? keepId : list[0]?.id ?? null;
      setActiveId(nextId);
      if (nextId) await loadDetail(nextId);
      else { setDraft(null); setRevisions([]); }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load Conservatory.");
    } finally {
      setLoading(false);
    }
  }, [loadDetail]);

  useEffect(() => { void loadRoom(); }, [loadRoom]);
  useEffect(() => {
    const onRefresh = () => { if (!dirty) void loadRoom(activeId); };
    window.addEventListener(GARDEN_REFRESH_EVENT, onRefresh);
    return () => window.removeEventListener(GARDEN_REFRESH_EVENT, onRefresh);
  }, [loadRoom, activeId, dirty]);

  const ideaMap = useMemo(() => new Map(ideas.map((i) => [i.id, i])), [ideas]);
  const sharedSource = (id: string) => ideaMap.get(id)?.privacy.clientReadable === true;
  const canAskGardener = draft?.privacy.clientReadable && draft.linkedIdeaIds.every(sharedSource)
    && draft.blocks.every(block => block.sourceIdeaIds.every(sharedSource));
  const filteredIdeas = useMemo(() => {
    const q = seedFilter.trim().toLowerCase();
    return q ? ideas.filter((i) => i.title.toLowerCase().includes(q) || i.verbatimText.toLowerCase().includes(q)) : ideas;
  }, [ideas, seedFilter]);

  const patchLocal = (fn: (curr: DraftRecord) => DraftRecord) => {
    setDraft((curr) => (curr ? fn(curr) : curr));
    setDirty(true);
  };

  const runGuarded = async (fn: () => Promise<void>, fallback: string) => {
    try { setError(null); await fn(); } catch (err) { setError(err instanceof Error ? err.message : fallback); }
  };

  const selectDraft = async (id: string) => { setActiveId(id); await runGuarded(() => loadDetail(id), "Could not switch manuscript."); };

  const handleCreateDraft = async (e: FormEvent) => {
    e.preventDefault();
    if (!newForm.title.trim() || saving) return;
    setSaving(true);
    await runGuarded(async () => {
      const res = await sendJson("/api/drafts", { title: newForm.title.trim(), form: newForm.form, linkedIdeaIds: newForm.seedId ? [newForm.seedId] : [] });
      if (!res.ok) throw new Error("Could not create manuscript.");
      const { draft: created } = (await res.json()) as { draft: DraftRecord };
      playGardenChime("bloom"); showRewardToast(`Opened "${created.title}" on the writing desk!`, { sunbeams: 40 });
      setNewForm({ open: false, title: "", form: "Essay", seedId: "" });
      await refreshWallet(); await loadRoom(created.id); emitGardenRefresh({ source: "conservatory" });
    }, "Could not create manuscript.");
    setSaving(false);
  };

  const handleCiteVerbatim = (idea: IdeaSummaryView) => {
    if (!draft) return;
    const block: DraftBlock = { id: makeBlockId(), kind: "quote", content: idea.verbatimText, origin: "quoted_seed", sourceIdeaIds: [idea.id], unsupportedClaimFlag: false, note: `Quoted verbatim from '${idea.title}'` };
    patchLocal((c) => ({ ...c, blocks: [...c.blocks, block], linkedIdeaIds: c.linkedIdeaIds.includes(idea.id) ? c.linkedIdeaIds : [...c.linkedIdeaIds, idea.id] }));
    playGardenChime("plant"); showRewardToast(`Pressed "${idea.title}" verbatim into your manuscript.`);
  };

  const handleAddBlock = (kind: DraftBlock["kind"]) =>
    patchLocal((c) => ({ ...c, blocks: [...c.blocks, { id: makeBlockId(), kind, content: "", origin: "human", sourceIdeaIds: [], unsupportedClaimFlag: false, note: null }] }));

  const handleSave = async (overrideRevision?: number) => {
    if (!draft || saving) return;
    setSaving(true); setConflictMsg(null);
    await runGuarded(async () => {
      const res = await sendJson(`/api/drafts/${draft.id}`, {
        expectedRevision: overrideRevision ?? draft.revision, title: draft.title.trim() || "Untitled Manuscript",
        purpose: draft.purpose, audience: draft.audience, tone: draft.tone, form: draft.form, structure: draft.structure,
        aiContribution: draft.aiContribution, linkedIdeaIds: draft.linkedIdeaIds, blocks: draft.blocks, reason: "Saved manuscript revision in The Conservatory",
      }, "PATCH");
      if (res.status === 409) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        setConflictMsg(body?.message ?? "Another revision arrived while you were writing.");
        return;
      }
      if (!res.ok) throw new Error("Could not save revision.");
      playGardenChime("coin"); showRewardToast(`Saved "${draft.title}" — living ink preserved.`);
      await loadRoom(draft.id); emitGardenRefresh({ source: "conservatory" });
    }, "Could not save revision.");
    setSaving(false);
  };

  const handleKeepMineAndSave = async () => {
    if (!draft) return;
    const res = await gardenFetch(`/api/drafts/${draft.id}`, { cache: "no-store" });
    if (res.ok) await handleSave(((await res.json()) as DraftDetailPayload).draft.revision);
  };

  const handleExportMarkdown = async () => {
    if (!draft) return;
    await runGuarded(async () => {
      const res = await gardenFetch(`/api/drafts/${draft.id}?format=markdown&provenance=${includeProvenance}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Could not export Markdown.");
      const url = URL.createObjectURL(new Blob([await res.text()], { type: "text/markdown;charset=utf-8" }));
      Object.assign(document.createElement("a"), { href: url, download: `${draft.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "manuscript"}.md` }).click();
      URL.revokeObjectURL(url);
      showRewardToast(includeProvenance ? "Downloaded Markdown with provenance comments." : "Downloaded clean Markdown.");
    }, "Could not export Markdown.");
  };

  const handleSpawnSeed = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft || !spawn.text.trim() || spawn.saving) return;
    setSpawn((s) => ({ ...s, saving: true }));
    await runGuarded(async () => {
      const res = await sendJson("/api/ideas", { items: [{ title: spawn.title.trim() || `Spark from ${draft.title}`, verbatimText: spawn.text.trim(), tags: ["from-draft"], state: "garden", stance: "spark" }] });
      if (!res.ok) throw new Error("Could not plant seed from manuscript.");
      playGardenChime("bloom"); showRewardToast("Fresh seed planted back into your meadow!", { sunbeams: 10 });
      setSpawn({ open: false, title: "", text: "", saving: false });
      await refreshWallet(); await loadRoom(draft.id); emitGardenRefresh({ source: "conservatory-spawn" });
    }, "Could not plant fresh seed.");
    setSpawn((s) => ({ ...s, saving: false }));
  };

  return (
    <main className="garden-page studio-room">
      <IllustratedWorldHero scene="conservatory" size="ribbon" title="The Conservatory" subtitle="Harvest blooming seeds into voice-authentic writing where every paragraph keeps its living ink." unlockedUpgrades={wallet?.unlockedUpgrades} />

      {error ? <div className="studio-alert" role="alert">{error}</div> : null}

      <div className="studio-desk">
        <aside className="studio-page" aria-label="Manuscripts and seed basket">
          <div className="studio-head">
            <h2 className="studio-heading">Manuscripts</h2>
            <StoryButton variant="primary" size="sm" onClick={() => setNewForm((f) => ({ ...f, open: !f.open }))}>{newForm.open ? "Cancel" : "+ New Manuscript"}</StoryButton>
          </div>
          {newForm.open ? (
            <form className="studio-new-form" onSubmit={handleCreateDraft}>
              <div className="studio-field"><label className="studio-label" htmlFor="new-draft-title">Title</label><input id="new-draft-title" className="studio-input" value={newForm.title} placeholder="e.g. Why Ideas Need Seasons" onChange={(e) => setNewForm((f) => ({ ...f, title: e.target.value }))} required /></div>
              <div className="studio-field"><label className="studio-label" htmlFor="new-draft-form">Form</label><select id="new-draft-form" className="studio-select" value={newForm.form} onChange={(e) => setNewForm((f) => ({ ...f, form: e.target.value }))}>{["Essay", "Story", "Field Note", "Letter", "Manifesto"].map((f) => <option key={f} value={f}>{f}</option>)}</select></div>
              <div className="studio-field"><label className="studio-label" htmlFor="new-draft-seed">Harvest starting seed (optional)</label><select id="new-draft-seed" className="studio-select" value={newForm.seedId} onChange={(e) => setNewForm((f) => ({ ...f, seedId: e.target.value }))}><option value="">Start from blank parchment</option>{ideas.map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}</select></div>
              <StoryButton type="submit" variant="sun" size="sm" disabled={saving || !newForm.title.trim()}>{saving ? "Opening…" : "Open Manuscript (+40 Sun)"}</StoryButton>
            </form>
          ) : null}

          {loading ? <p className="studio-sub">Warming the conservatory lamp…</p> : (
            <ul className="studio-draft-list">
              {drafts.map((item) => (
                <li key={item.id}>
                  <button type="button" className="studio-draft-btn" aria-current={item.id === activeId ? "true" : undefined} onClick={() => void selectDraft(item.id)}>
                    <span className="studio-draft-btn__title">{item.title}</span>
                    <span className="studio-draft-btn__meta">{item.form} · Rev {item.revision} · {item.linkedIdeaIds.length} seed{item.linkedIdeaIds.length === 1 ? "" : "s"}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <hr className="studio-divider" />
          <div className="studio-head"><h2 className="studio-heading">Seed Basket</h2><span className="studio-sub">{ideas.length} seeds</span></div>
          <input id="seed-filter" aria-label="Filter garden seeds" className="studio-input" value={seedFilter} placeholder="Filter seeds to cite verbatim…" onChange={(e) => setSeedFilter(e.target.value)} />
          <ul className="studio-seed-list">
            {filteredIdeas.slice(0, 14).map((idea) => (
              <li key={idea.id} className={`studio-seed-card ${draft?.linkedIdeaIds.includes(idea.id) ? "studio-seed-card--linked" : ""}`}>
                <PlantSprite stage={idea.growthStage} isPrivateGreenhouse={!idea.privacy.clientReadable} authorship={idea.authorship} size={42} sway={false} />
                <div className="studio-seed-card__body">
                  <span className="studio-seed-card__title">{idea.title}</span>
                  <span className="studio-seed-card__snippet">{idea.verbatimText.length > 78 ? `${idea.verbatimText.slice(0, 77).trimEnd()}…` : idea.verbatimText}</span>
                  <div><StoryButton variant="paper" size="sm" disabled={!draft} onClick={() => handleCiteVerbatim(idea)}>Cite Verbatim</StoryButton></div>
                </div>
              </li>
            ))}
          </ul>
        </aside>

        <section className="studio-page studio-page--manuscript" aria-label="Open storybook manuscript">
          {!draft ? (
            <EmptyClearing
              title="Open your first manuscript"
              body="Pick a blooming seed from the basket or start a fresh cream parchment page to weave your notes into writing."
              action={<StoryButton variant="primary" onClick={() => setNewForm((f) => ({ ...f, open: true }))}>+ New Manuscript</StoryButton>}
            />
          ) : (
            <>
              <div className="studio-head">
                <span className="studio-sub">Rev {draft.revision} · {draft.form}{dirty ? " · Unsaved ink" : " · Saved"}</span>
                <div className="studio-toolbar">
                  <StoryButton variant="paper" size="sm" onClick={() => setCraftOpen((o) => !o)} aria-expanded={craftOpen}>{craftOpen ? "Hide Craft" : "Craft Controls"}</StoryButton>
                  <StoryButton variant="primary" size="sm" disabled={saving || !dirty} onClick={() => void handleSave()}>{saving ? "Saving…" : "Save Revision"}</StoryButton>
                </div>
              </div>
              <input id="manuscript-title" aria-label="Manuscript title" className="studio-title-input" value={draft.title} onChange={(e) => patchLocal((c) => ({ ...c, title: e.target.value }))} />

              {conflictMsg ? (
                <div className="studio-alert" role="alert">
                  <span>{conflictMsg}</span>
                  <div className="studio-toolbar">
                    <StoryButton variant="paper" size="sm" onClick={() => void loadDetail(draft.id)}>Reload Latest Revision</StoryButton>
                    <StoryButton variant="danger" size="sm" onClick={() => void handleKeepMineAndSave()}>Save My Edits Over Latest</StoryButton>
                  </div>
                </div>
              ) : null}

              {craftOpen ? (
                <div className="studio-craft">
                  <div className="studio-craft-grid">
                    {CRAFT_FIELDS.map(({ key, label }) => (
                      <div key={key} className="studio-field"><label className="studio-label" htmlFor={`craft-${key}`}>{label}</label><input id={`craft-${key}`} className="studio-input" value={draft[key]} onChange={(e) => patchLocal((c) => ({ ...c, [key]: e.target.value }))} /></div>
                    ))}
                    <div className="studio-field"><label className="studio-label" htmlFor="craft-ai">AI Contribution</label><select id="craft-ai" className="studio-select" value={draft.aiContribution} onChange={(e) => patchLocal((c) => ({ ...c, aiContribution: e.target.value as DraftRecord["aiContribution"] }))}>{AI_LEVELS.map((lv) => <option key={lv.value} value={lv.value}>{lv.label}</option>)}</select></div>
                  </div>
                </div>
              ) : null}

              <div className="studio-legend" aria-label="Living ink legend">
                {(Object.keys(ORIGIN_META) as DraftBlockOrigin[]).map((k) => <span key={k} className={`ink-pill ${ORIGIN_META[k].pill}`}>{ORIGIN_META[k].label}</span>)}
              </div>

              <div className="studio-blocks">
                {draft.blocks.map((block, idx) => {
                  const meta = ORIGIN_META[block.origin];
                  return (
                    <article key={block.id} className={`ink-block ink-block--${block.origin}`}>
                      <div className="ink-block__bar">
                        <div className="ink-block__tags">
                          <span className={`ink-pill ${meta.pill}`}>{meta.label}</span>
                          <span className="studio-sub">{block.kind}</span>
                          {block.sourceIdeaIds.map((sid) => <span key={sid} className="ink-pill ink-pill--quoted">Seed: {ideaMap.get(sid)?.title ?? sid}</span>)}
                        </div>
                        <StoryButton variant="ghost" size="sm" onClick={() => patchLocal((c) => ({ ...c, blocks: c.blocks.filter((b) => b.id !== block.id) }))} aria-label={`Cut block ${idx + 1}`}>Cut</StoryButton>
                      </div>
                      {block.unsupportedClaimFlag ? (
                        <div className="ink-flag" role="status">
                          <span>Not from your notes — verify or cut</span>
                          <div className="studio-toolbar">
                            <StoryButton variant="paper" size="sm" onClick={() => patchLocal((c) => ({ ...c, blocks: c.blocks.map((b) => (b.id === block.id ? { ...b, unsupportedClaimFlag: false } : b)) }))}>Verified / Clear Flag</StoryButton>
                            <StoryButton variant="danger" size="sm" onClick={() => patchLocal((c) => ({ ...c, blocks: c.blocks.filter((b) => b.id !== block.id) }))}>Cut Block</StoryButton>
                          </div>
                        </div>
                      ) : null}
                      <textarea
                        id={`blk-${block.id}`}
                        aria-label={`Block ${idx + 1} (${meta.label})`}
                        className={`ink-block__editor ink-block__editor--${block.kind}`}
                        value={block.content}
                        placeholder={block.kind === "heading" ? "Section heading…" : "Write in your own voice…"}
                        onChange={(e) => patchLocal((c) => ({
                          ...c, blocks: c.blocks.map((b) => (b.id === block.id ? { ...b, content: e.target.value, origin: b.origin === "ai_suggested" ? "human_edited_ai" : b.origin } : b)),
                        }))}
                      />
                    </article>
                  );
                })}
              </div>

              <div className="studio-toolbar">
                <StoryButton variant="paper" size="sm" onClick={() => handleAddBlock("paragraph")}>+ Paragraph</StoryButton>
                <StoryButton variant="paper" size="sm" onClick={() => handleAddBlock("heading")}>+ Heading</StoryButton>
                <StoryButton variant="paper" size="sm" onClick={() => handleAddBlock("callout")}>+ Callout</StoryButton>
              </div>

              {spawn.open ? (
                <form className="studio-spawn" onSubmit={handleSpawnSeed}>
                  <span className="studio-label">Plant a fresh seed spawned while writing &ldquo;{draft.title}&rdquo;</span>
                  <input className="studio-input" value={spawn.title} placeholder="New seed title…" onChange={(e) => setSpawn((s) => ({ ...s, title: e.target.value }))} />
                  <textarea className="studio-textarea" value={spawn.text} placeholder="Capture the new thought verbatim…" onChange={(e) => setSpawn((s) => ({ ...s, text: e.target.value }))} required />
                  <div className="studio-toolbar">
                    <StoryButton type="submit" variant="primary" size="sm" disabled={spawn.saving || !spawn.text.trim()}>{spawn.saving ? "Planting…" : "Plant Seed in Meadow"}</StoryButton>
                    <StoryButton variant="ghost" size="sm" onClick={() => setSpawn((s) => ({ ...s, open: false }))}>Close</StoryButton>
                  </div>
                </form>
              ) : null}

              <footer className="studio-footer">
                <div className="studio-toolbar">
                  <StoryButton variant="paper" size="sm" onClick={() => setHistoryOpen(true)}>Revisions ({revisions.length})</StoryButton>
                  <StoryButton variant="paper" size="sm" onClick={() => setSpawn((s) => ({ ...s, open: !s.open }))}>Spawn Fresh Seed</StoryButton>
                  {canAskGardener && <StoryButton variant="paper" size="sm" icon={<GardenGlyph name="quill" size={16} />} onClick={() => openGardener(`Review my Conservatory manuscript "${draft.title}" for voice consistency and ungrounded claims.`)}>Ask Sproutling</StoryButton>}
                </div>
                <div className="studio-toolbar">
                  <StoryButton
                    type="button"
                    role="switch"
                    aria-checked={includeProvenance}
                    variant={includeProvenance ? "water" : "paper"}
                    size="sm"
                    onClick={() => setIncludeProvenance((v) => !v)}
                  >
                    {includeProvenance ? "Provenance comments: On" : "Provenance comments: Off"}
                  </StoryButton>
                  <StoryButton variant="sun" size="sm" onClick={() => void handleExportMarkdown()}>Download Markdown</StoryButton>
                </div>
              </footer>
            </>
          )}
        </section>
      </div>

      <JournalDrawer open={historyOpen} onClose={() => setHistoryOpen(false)} title="Revision History" eyebrow={draft?.title}>
        {revisions.length === 0 ? <p className="studio-sub">No saved revisions yet.</p> : (
          <ul className="studio-rev-list">
            {revisions.map((rev) => (
              <li key={rev.id} className="studio-rev-item">
                <div className="studio-head"><strong>Revision {rev.revision}</strong><span className="studio-sub">{rev.createdAt.slice(0, 16).replace("T", " ")}</span></div>
                <span className="studio-sub">{rev.actorLabel} · {rev.reason}</span>
                <span className="studio-sub">{rev.blocks.length} block{rev.blocks.length === 1 ? "" : "s"}</span>
              </li>
            ))}
          </ul>
        )}
      </JournalDrawer>
    </main>
  );
}
