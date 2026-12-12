"use client";

/**
 * The Living Sanctuary's drawers: Tidemark Vitality Shrine, Daily Crossroads,
 * Quick Sow Seed scroll and the Quick Plant Inspector. Every write hits a real
 * route; the workspace turns the results into 3D spells, chimes and toasts.
 */
import { createSeedReceipt } from "@/components/garden/seed-receipt";
import { gardenFetch } from "@/components/shell/garden-session";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import type { IdeaSummaryView } from "@/contracts/types";
import { VITALITY_META, type LifeAttributes, type LifeSanctuaryState, type VitalityCategory } from "@/contracts/vitality";
import { CompanionAvatar, GardenGlyph, PlantSprite, STAGE_LABELS } from "@/components/art/GardenSprites";
import { GrowthJourneyStrip, JournalDrawer, SpeciesBadge, StoryButton, storyButtonClass } from "@/components/ui/GardenPrimitives";

/* ───────────── Shared helpers ───────────── */

export async function sanctuaryApi<T>(url: string, body?: unknown): Promise<T> {
  const res = await gardenFetch(url, {
    method: body === undefined ? "GET" : "POST",
    cache: "no-store",
    headers: { "x-idea-branch-ui": "1", ...(body === undefined ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { message?: string; error?: string };
  if (!res.ok) throw Object.assign(new Error(data?.message ?? data?.error ?? `The garden could not answer (${res.status}).`), { status: res.status });
  return data;
}

export const isPrivateIdea = (idea: IdeaSummaryView) => !idea.privacy.clientReadable;

export function plantTitle(idea: IdeaSummaryView) {
  if (isPrivateIdea(idea)) return "Private idea";
  return idea.authorship === "ai_provisional" ? idea.title.replace(/^AI Sprout:\s*/i, "") : idea.title;
}

export function provenanceLabel(idea: IdeaSummaryView) {
  if (isPrivateIdea(idea)) return "Private Greenhouse";
  if (idea.authorship === "ai_provisional") return "AI suggestion";
  return "Your words";
}

const ATTRIBUTE_META: Record<keyof LifeAttributes, { label: string; cue: string }> = {
  vitality: { label: "Vitality", cue: "Fuel & training" },
  clarity: { label: "Clarity", cue: "Watering & forecasts" },
  craft: { label: "Craft", cue: "Drafts & upgrades" },
  calm: { label: "Calm", cue: "Water, sleep & walks" },
};

const CATEGORIES = Object.keys(VITALITY_META) as VitalityCategory[];
const DEFAULT_TIDEMARK = "https://tidemark-wheat.vercel.app";

export interface VitalityLogged {
  state: LifeSanctuaryState;
  category: VitalityCategory;
  auraCue: string;
}

/* ───────────── Tidemark Vitality & Habits Shrine ───────────── */

export function VitalityShrineDrawer({
  open,
  onClose,
  lifeState,
  onLogged,
  onStateChange,
}: {
  open: boolean;
  onClose: () => void;
  lifeState: LifeSanctuaryState | null;
  onLogged: (result: VitalityLogged) => void;
  onStateChange: (state: LifeSanctuaryState) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [customCategory, setCustomCategory] = useState<VitalityCategory>("fuel");
  const [customTitle, setCustomTitle] = useState("");
  const [customAmount, setCustomAmount] = useState("");
  const [editingUrl, setEditingUrl] = useState(false);
  const tidemarkUrl = lifeState?.tidemark.baseUrl || DEFAULT_TIDEMARK;
  const [urlDraft, setUrlDraft] = useState(tidemarkUrl);

  useEffect(() => setUrlDraft(tidemarkUrl), [tidemarkUrl]);

  const log = async (category: VitalityCategory, title?: string, amountLabel?: string) => {
    if (busy) return;
    const meta = VITALITY_META[category];
    setBusy(category);
    setNote(null);
    try {
      const input = { category, title: title?.trim() || meta.defaultTitle, amountLabel: amountLabel?.trim() || meta.defaultAmount, source: "sanctuary" };
      const result = await sanctuaryApi<{ state: LifeSanctuaryState; auraCue: string }>("/api/vitality", { action: "log_vitality", input });
      onLogged({ state: result.state, category, auraCue: result.auraCue });
      return true;
    } catch (err) {
      setNote(err instanceof Error ? err.message : "That ritual did not log. Try again.");
      return false;
    } finally {
      setBusy(null);
    }
  };

  const logCustom = async (event: FormEvent) => {
    event.preventDefault();
    if (!customTitle.trim()) return;
    if (await log(customCategory, customTitle, customAmount)) {
      setCustomTitle("");
      setCustomAmount("");
    }
  };

  const saveUrl = async (event: FormEvent) => {
    event.preventDefault();
    setBusy("tidemark");
    setNote(null);
    try {
      const result = await sanctuaryApi<{ state: LifeSanctuaryState }>("/api/vitality", { action: "update_tidemark", input: { baseUrl: urlDraft.trim(), connected: true } });
      onStateChange(result.state);
      setEditingUrl(false);
    } catch (err) {
      setNote(err instanceof Error ? err.message : "That Tidemark address did not take.");
    } finally {
      setBusy(null);
    }
  };

  const aura = Math.round((lifeState?.vitalityAura ?? 0) * 100);

  return (
    <JournalDrawer open={open} onClose={onClose} eyebrow="Tidemark Vitality Shrine" title="Life Attributes & Daily Rituals" lead={<GardenGlyph name="sun" tone="sun" size={36} />} width={480}>
      <div className="sanctum">
        <p className="sanctum__aura" role="status">
          <span className="sanctum__aura-orb" style={{ "--aura": aura / 100 } as CSSProperties} aria-hidden="true" />
          Today&apos;s Vitality Aura <strong>{aura}%</strong>
        </p>

        <section aria-labelledby="sanctum-attrs" className="sanctum__section">
          <h3 id="sanctum-attrs" className="sanctum__heading">Life Attributes</h3>
          <ul className="sanctum__attrs">
            {(Object.keys(ATTRIBUTE_META) as Array<keyof LifeAttributes>).map((key) => {
              const value = Math.round(lifeState?.attributes[key] ?? 0);
              return (
                <li key={key} className="sanctum__attr" data-attr={key}>
                  <span className="sanctum__attr-name">{ATTRIBUTE_META[key].label}</span>
                  <span className="sanctum__attr-cue">{ATTRIBUTE_META[key].cue}</span>
                  <span className="sanctum__bar" role="meter" aria-label={`${ATTRIBUTE_META[key].label} ${value} of 100`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
                    <span className="sanctum__bar-fill" style={{ width: `${value}%` }} />
                  </span>
                  <span className="sanctum__attr-value">{value}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="sanctum-rituals" className="sanctum__section">
          <h3 id="sanctum-rituals" className="sanctum__heading">1-Tap Daily Rituals</h3>
          <div className="sanctum__rituals">
            {CATEGORIES.map((category) => {
              const meta = VITALITY_META[category];
              const count = lifeState?.todayCounts[category] ?? 0;
              return (
                <button key={category} type="button" className="sanctum__ritual" data-category={category} aria-busy={busy === category || undefined} disabled={Boolean(busy)} onClick={() => void log(category)}>
                  <span className="sanctum__ritual-name">{meta.label}</span>
                  <span className="sanctum__ritual-reward">
                    +{meta.sunbeams} Sun · +{meta.dewdrops} Dew
                  </span>
                  {count > 0 ? <span className="sanctum__ritual-count">×{count} today</span> : null}
                </button>
              );
            })}
          </div>
          <form className="sanctum__custom" onSubmit={logCustom}>
            <label className="visually-hidden" htmlFor="sanctum-cat">Ritual kind</label>
            <select id="sanctum-cat" className="sanctum__input" value={customCategory} onChange={(e) => setCustomCategory(e.target.value as VitalityCategory)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{VITALITY_META[c].label}</option>
              ))}
            </select>
            <label className="visually-hidden" htmlFor="sanctum-title">What did you do?</label>
            <input id="sanctum-title" className="sanctum__input" maxLength={160} placeholder="Log your own ritual…" value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} />
            <label className="visually-hidden" htmlFor="sanctum-amount">Amount</label>
            <input id="sanctum-amount" className="sanctum__input sanctum__input--short" maxLength={80} placeholder="Amount" value={customAmount} onChange={(e) => setCustomAmount(e.target.value)} />
            <StoryButton type="submit" variant="sun" size="sm" disabled={Boolean(busy) || !customTitle.trim()}>Log</StoryButton>
          </form>
        </section>

        <section aria-labelledby="sanctum-bridge" className="sanctum__section sanctum__bridge">
          <h3 id="sanctum-bridge" className="sanctum__heading">Live Tidemark Bridge</h3>
          <p className="sanctum__bridge-url">
            <span className="sanctum__dot" data-on={lifeState?.tidemark.connected ? "true" : "false"} aria-hidden="true" />
            {tidemarkUrl.replace(/^https:\/\//, "")}
          </p>
          <div className="sanctum__row">
            <a className={storyButtonClass({ variant: "water", size: "sm" })} href={tidemarkUrl} target="_blank" rel="noopener noreferrer">
              Open Live Tidemark ↗
            </a>
            <StoryButton variant="paper" size="sm" aria-expanded={editingUrl} onClick={() => setEditingUrl((on) => !on)}>
              {editingUrl ? "Cancel" : "Change URL"}
            </StoryButton>
          </div>
          {editingUrl ? (
            <form className="sanctum__custom" onSubmit={saveUrl}>
              <label className="visually-hidden" htmlFor="sanctum-url">Tidemark https address</label>
              <input id="sanctum-url" className="sanctum__input" type="url" inputMode="url" required pattern="https://.*" value={urlDraft} onChange={(e) => setUrlDraft(e.target.value)} />
              <StoryButton type="submit" size="sm" disabled={busy === "tidemark"}>Save</StoryButton>
            </form>
          ) : null}
        </section>

        {note ? <p className="sanctum__note" role="alert">{note}</p> : null}

        <section aria-labelledby="sanctum-log" className="sanctum__section">
          <h3 id="sanctum-log" className="sanctum__heading">Recent Vitality Log</h3>
          {lifeState?.recentLogs.length ? (
            <ul className="sanctum__log">
              {lifeState.recentLogs.slice(0, 8).map((entry) => (
                <li key={entry.id}>
                  <span className="sanctum__log-title">{entry.title}</span>
                  <span className="sanctum__log-meta">
                    {VITALITY_META[entry.category]?.label ?? entry.category} · {entry.amountLabel}
                  </span>
                  <span className="sanctum__badge" data-source={entry.source}>{entry.source === "mcp" ? "MCP" : entry.source === "tidemark_sync" ? "Tidemark" : "Sanctuary"}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="sanctum__empty">No rituals logged yet. One tap above lights the hearth.</p>
          )}
        </section>
      </div>
    </JournalDrawer>
  );
}

/* ───────────── Daily Life Crossroads ───────────── */

export interface CrossroadsResolved {
  state: LifeSanctuaryState;
  spawnedIdeaId: string | null;
  sunbeams: number;
  dewdrops: number;
  label: string;
}

export function CrossroadsDrawer({ open, onClose, lifeState, onResolved }: { open: boolean; onClose: () => void; lifeState: LifeSanctuaryState | null; onResolved: (result: CrossroadsResolved) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const prompt = lifeState?.dailyChoice ?? null;
  const chosen = prompt?.options.find((o) => o.id === prompt.chosenOptionId) ?? null;

  const choose = async (optionId: string) => {
    if (!prompt || busy) return;
    setBusy(optionId);
    setError(null);
    try {
      const input = { promptId: prompt.id, optionId, ...(note.trim() ? { customNote: note.trim() } : {}) };
      const result = await sanctuaryApi<{ state: LifeSanctuaryState; spawnedIdeaId: string | null; option?: { sunbeams: number; dewdrops: number; label: string } }>("/api/vitality", { action: "resolve_choice", input });
      onResolved({ state: result.state, spawnedIdeaId: result.spawnedIdeaId, sunbeams: result.option?.sunbeams ?? 0, dewdrops: result.option?.dewdrops ?? 0, label: result.option?.label ?? "" });
      setNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The crossroads stayed silent. Try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <JournalDrawer
      open={open}
      onClose={onClose}
      eyebrow="Daily Life Crossroads"
      title={prompt?.title ?? "Today's Crossroads"}
      lead={prompt ? <CompanionAvatar companionId={prompt.companionId} size={64} /> : null}
      width={480}
    >
      {!prompt ? (
        <p className="sanctum__empty">The crossroads signpost is still being carved…</p>
      ) : (
        <div className="crossroads">
          <p className="crossroads__story">{prompt.story}</p>
          {chosen ? (
            <div className="crossroads__chosen" role="status">
              <GardenGlyph name="sparkle" tone="sun" size={28} />
              <div>
                <p className="crossroads__chosen-title">You chose: {chosen.label}</p>
                <p className="crossroads__chosen-body">{chosen.whisper} Come back tomorrow for a new fork in the path.</p>
              </div>
            </div>
          ) : (
            <>
              <ul className="crossroads__options">
                {prompt.options.map((option) => (
                  <li key={option.id}>
                    <button type="button" className="crossroads__option" disabled={Boolean(busy)} aria-busy={busy === option.id || undefined} onClick={() => void choose(option.id)}>
                      <span className="crossroads__label">{option.label}</span>
                      <span className="crossroads__whisper">{option.whisper}</span>
                      <span className="crossroads__chips">
                        <span className="crossroads__chip" data-attr={option.attribute}>+{ATTRIBUTE_META[option.attribute].label}</span>
                        <span className="crossroads__chip">+{option.sunbeams} Sun · +{option.dewdrops} Dew</span>
                        {option.autoVitality ? <span className="crossroads__chip">Logs {VITALITY_META[option.autoVitality.category].label}</span> : null}
                        {option.spawnSeedPrompt ? <span className="crossroads__chip">Plants a reflection seed</span> : null}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <label className="crossroads__note-label" htmlFor="crossroads-note">Reflection note (optional)</label>
              <input id="crossroads-note" className="sanctum__input" maxLength={240} placeholder="A line to plant with your choice…" value={note} onChange={(e) => setNote(e.target.value)} />
            </>
          )}
          {error ? <p className="sanctum__note" role="alert">{error}</p> : null}
        </div>
      )}
    </JournalDrawer>
  );
}

/* ───────────── Quick Sow Seed scroll ───────────── */

export function SowSeedDrawer({ open, onClose, onPlanted }: { open: boolean; onClose: () => void; onPlanted: (idea: IdeaSummaryView) => void }) {
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [cloche, setCloche] = useState(false);
  const [receipt] = useState(createSeedReceipt);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const thought = text.trim();
    if (!thought || busy) return;
    setBusy(true);
    setError(null);
    try {
      const item = { verbatimText: thought, ...(title.trim() ? { title: title.trim() } : {}), state: "garden" as const };
      const payload = receipt.prepare({
        items: [item],
        fidelity: "typed",
        ...(cloche ? { privacy: { clientReadable: false, embeddable: false, resurfaceable: false } } : {}),
      });
      const { ideas } = await sanctuaryApi<{ ideas: IdeaSummaryView[] }>("/api/ideas", payload);
      if (!ideas?.[0]) throw new Error("Planting is unconfirmed. Try again with the same thought.");
      receipt.confirm(payload.idempotencyKey);
      onPlanted(ideas[0]);
      setText("");
      setTitle("");
      setCloche(false);
    } catch (err) {
      setError(err instanceof Error && !(err instanceof TypeError) ? err.message : "Planting is unconfirmed. Try the same seed again and it will only grow once.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <JournalDrawer open={open} onClose={onClose} eyebrow="Your garden" title="What would you like to grow?" lead={<img src="/art/spell-sow-seed.webp" width={52} height={52} alt="" />}>
      <form className="sow" onSubmit={submit}>
        <label className="sow__label" htmlFor="sow-text">Your thought</label>
        <textarea disabled={busy} id="sow-text" className="sanctum__input sow__text" rows={4} maxLength={12000} required placeholder="A question I keep coming back to…" value={text} onChange={(e) => setText(e.target.value)} />
        <label className="sow__label" htmlFor="sow-title">Title (optional)</label>
        <input disabled={busy} id="sow-title" className="sanctum__input" maxLength={240} value={title} onChange={(e) => setTitle(e.target.value)} />
        <label className="sow__cloche">
          <input type="checkbox" disabled={busy} checked={cloche} onChange={(e) => setCloche(e.target.checked)} />
          <span>
            <strong>Private Greenhouse</strong> — a glass cloche keeps it hidden from AI clients.
          </span>
        </label>
        {error ? <p className="sanctum__note" role="alert">{error}</p> : null}
        <StoryButton type="submit" block disabled={busy || !text.trim()} aria-busy={busy || undefined}>
          {busy ? "Planting…" : "Plant this thought"}
        </StoryButton>
      </form>
    </JournalDrawer>
  );
}

/* ───────────── Quick Plant Inspector ───────────── */

export function PlantInspectorDrawer({
  idea,
  open,
  onClose,
  busy,
  onWater,
  onBranch,
  onStorm,
}: {
  idea: IdeaSummaryView | null;
  open: boolean;
  onClose: () => void;
  busy: boolean;
  onWater: (idea: IdeaSummaryView) => void;
  onBranch: (idea: IdeaSummaryView) => void;
  onStorm: (idea: IdeaSummaryView) => void;
}) {
  return (
    <JournalDrawer
      open={open && Boolean(idea)}
      onClose={onClose}
      eyebrow={idea ? `${STAGE_LABELS[idea.growthStage]} · ${provenanceLabel(idea)}` : "Plant"}
      className="plant-journal"
      title={idea ? plantTitle(idea) : "A quiet plot"}
      lead={idea ? <PlantSprite stage={idea.growthStage} isPrivateGreenhouse={isPrivateIdea(idea)} authorship={idea.authorship} hydratedRecently={idea.hydratedRecently} size={72} /> : null}
    >
      {idea ? (
        <div className="inspector">
          <div className="inspector__badges">
            <SpeciesBadge species={idea.seedSpecies} label="full" />
          </div>
          <GrowthJourneyStrip stage={idea.growthStage} />
          <blockquote className="inspector__verbatim">{idea.verbatimText}</blockquote>
          {idea.tags.length ? (
            <ul className="inspector__tags" aria-label="Tags">
              {idea.tags.map((tag) => (
                <li key={tag}>#{tag}</li>
              ))}
            </ul>
          ) : null}
          <div className="inspector__actions">
            <StoryButton variant="primary" disabled={busy} onClick={() => onWater(idea)}>Water this idea</StoryButton>
            {isPrivateIdea(idea) ? <p className="sanctum__empty">The cloche keeps this thought private. You can still water it or grow a branch in Canopy.</p> : <>
              <StoryButton variant="ghost" disabled={busy} onClick={() => onBranch(idea)}>Ask Pip for another view</StoryButton>
              <StoryButton variant="ghost" disabled={busy} onClick={() => onStorm(idea)}>Check risks with Bramble</StoryButton>
            </>}
          </div>
          <div className="inspector__links">
            <Link className={storyButtonClass({ variant: "ghost", size: "sm" })} href={`/branches?centerId=${encodeURIComponent(idea.id)}`}>
              Open in Canopy
            </Link>
            <Link className={storyButtonClass({ variant: "ghost", size: "sm" })} href={`/studio?seedId=${encodeURIComponent(idea.id)}`}>
              Write in Conservatory
            </Link>
          </div>
        </div>
      ) : null}
    </JournalDrawer>
  );
}
