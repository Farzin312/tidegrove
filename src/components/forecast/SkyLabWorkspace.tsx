"use client";

/**
 * Bramble's Sky Lab — honest weather for an idea: tailwinds, named storm clouds,
 * frost constraints and real check-backs. Ordinal bands only, never a percentage.
 */
import { gardenFetch } from "@/components/shell/garden-session";
import { useEffect, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { EVALUATION_PROFILES, GARDEN_COMPANIONS } from "@/contracts/companions";
import type { EvaluationProfileId, EvidenceSourceTag, GoalRecord, IdeaSummaryView, OrdinalBand, OutcomeCheckBack, WeatherRating } from "@/contracts/types";
import { GardenGlyph, IllustratedWorldHero } from "@/components/art/GardenSprites";
import { GARDEN_REFRESH_EVENT, emitGardenRefresh, useGardenShell } from "@/components/shell/GardenShell";
import { EmptyClearing, StoryButton } from "@/components/ui/GardenPrimitives";
import { BANDS, BandChip, Bullets, CompareCard, CoverageMeter, EVIDENCE, Ratings, RowsEditor, WeatherLayer, count, day, type CompareSide, type Forecast, type RowField } from "./SkyLabPieces";
import "./skylab.css";

interface Comparison { left: CompareSide; right: CompareSide; crossRaterWarning: string | null; missingDataNotes: string[] }
type RatingDraft = Pick<WeatherRating, "band" | "evidenceTag" | "rationale">;
interface Draft { ideaId: string; profileId: EvaluationProfileId; title: string; tailwinds: string; frost: string; storms: string[][]; experiments: string[][]; ratings: Record<string, RatingDraft> }
type TabId = "forecasts" | "premortem" | "compare";

const TABS: Array<{ id: TabId; label: string }> = [{ id: "forecasts", label: "Weather Forecasts" }, { id: "premortem", label: "New Pre-Mortem" }, { id: "compare", label: "Honest Compare & Goals" }];
const CALIBRATIONS: Record<OutcomeCheckBack["calibration"], string> = { better_than_expected: "Better than expected", as_expected: "About as expected", hit_storm_cloud: "Hit a storm cloud", pivoted: "Pivoted" };
const PRIORITIES: Record<GoalRecord["priority"], string> = { core: "Core", supporting: "Supporting", exploratory: "Exploratory" };
const PROFILE_IDS = Object.keys(EVALUATION_PROFILES) as EvaluationProfileId[];
const STORM_FIELDS: RowField[] = [{ label: "Storm cloud name", max: 160 }, { label: "How it would unfold", max: 500 }, { label: "Early warning sign", max: 300 }, { label: "Mitigation", max: 400 }];
const EXPERIMENT_FIELDS: RowField[] = [{ label: "Hypothesis", max: 300 }, { label: "Small reversible step", max: 400 }, { label: "Timebox", max: 80 }];
const UNRATED: RatingDraft = { band: "unknown", evidenceTag: "speculation", rationale: "" };
const BRAMBLE_PROMPT = GARDEN_COMPANIONS.find((c) => c.id === "bramble")?.mcpPromptTemplate ?? "Run an honest pre-mortem on this idea.";

const emptyDraft = (ideaId: string): Draft => ({ ideaId, profileId: "product", title: "", tailwinds: "", frost: "", storms: [], experiments: [], ratings: {} });
const lines = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);
const filled = (rows: string[][]) => rows.map((row) => row.map((v) => v.trim())).filter((row) => row.every(Boolean));
const reason = (err: unknown) => (err instanceof Error ? err.message : "The sky went quiet. Please try again.");

async function api<T>(url: string, body?: unknown): Promise<T> {
  const res = await gardenFetch(url, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message ?? `The Sky Lab could not be reached (${res.status}).`);
  return data as T;
}

/* ───────────── Workspace ───────────── */

export function SkyLabWorkspace({ initialIdeaId }: { initialIdeaId: string | null }) {
  const { openGardener, showRewardToast } = useGardenShell();
  const [tab, setTab] = useState<TabId>("forecasts");
  const [ideas, setIdeas] = useState<IdeaSummaryView[]>([]);
  const [forecasts, setForecasts] = useState<Forecast[] | null>(null);
  const [goals, setGoals] = useState<GoalRecord[]>([]);
  const [forecastId, setForecastId] = useState<string | null>(null);
  const [pair, setPair] = useState({ a: initialIdeaId ?? "", b: "" });
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(initialIdeaId ?? ""));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const onRefresh = () => setTick((n) => n + 1);
    window.addEventListener(GARDEN_REFRESH_EVENT, onRefresh);
    return () => window.removeEventListener(GARDEN_REFRESH_EVENT, onRefresh);
  }, []);

  useEffect(() => {
    let live = true;
    Promise.all([api<{ ideas: IdeaSummaryView[] }>("/api/ideas?limit=100"), api<{ scenarios: Forecast[]; goals: GoalRecord[] }>("/api/scenarios")])
      .then(([garden, sky]) => {
        if (!live) return;
        const list = garden.ideas.filter((idea) => idea.state !== "archived");
        setIdeas(list);
        setForecasts(sky.scenarios);
        setGoals(sky.goals);
        setPair((p) => {
          const a = list.some((i) => i.id === p.a) ? p.a : list[0]?.id ?? "";
          return { a, b: list.some((i) => i.id === p.b) ? p.b : list.find((i) => i.id !== a)?.id ?? "" };
        });
      })
      .catch((err) => live && setNote({ tone: "error", text: reason(err) }));
    return () => { live = false; };
  }, [tick]);

  useEffect(() => {
    if (!pair.a || !pair.b || pair.a === pair.b) return setComparison(null);
    let live = true;
    api<Comparison>(`/api/scenarios?${new URLSearchParams({ compareA: pair.a, compareB: pair.b })}`).then((c) => live && setComparison(c)).catch((err) => live && setNote({ tone: "error", text: reason(err) }));
    return () => { live = false; };
  }, [pair, tick]);

  const current = forecasts?.find((f) => f.id === forecastId) ?? forecasts?.find((f) => f.ideaId === initialIdeaId) ?? forecasts?.[0] ?? null;
  const askedIdea = ideas.find((i) => i.id === initialIdeaId);
  const draftIdea = ideas.find((i) => i.id === draft.ideaId) ?? ideas[0];
  const profile = EVALUATION_PROFILES[draft.profileId];
  const patch = (next: Partial<Draft>) => setDraft((d) => ({ ...d, ...next }));
  const rate = (dimension: string, next: Partial<RatingDraft>) => patch({ ratings: { ...draft.ratings, [dimension]: { ...UNRATED, ...draft.ratings[dimension], ...next } } });
  const pick = (id: TabId) => { setTab(id); setNote(null); };
  const sky = tab === "premortem"
    ? { tailwinds: lines(draft.tailwinds).length, storms: draft.storms.length, frost: lines(draft.frost).length }
    : { tailwinds: current?.tailwinds.length ?? 0, storms: current?.stormClouds.length ?? 0, frost: current?.frostConstraints.length ?? 0 };

  const onTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const next = TABS[(TABS.findIndex((t) => t.id === tab) + step + TABS.length) % TABS.length].id;
    pick(next);
    document.getElementById(`sky-tab-${next}`)?.focus();
  };

  /** Runs one write, then toasts (the toast rings the chime), leaves an in-page status line and tells every room to refresh. */
  const act = async (sunbeams: number, run: () => Promise<string>) => {
    setBusy(true);
    setNote(null);
    try {
      const text = await run();
      showRewardToast(text, sunbeams ? { sunbeams } : undefined);
      setNote({ tone: "ok", text: sunbeams ? `${text} +${sunbeams} Sunbeams.` : text });
      emitGardenRefresh({ source: "sky-lab" });
    } catch (err) {
      setNote({ tone: "error", text: reason(err) });
    } finally {
      setBusy(false);
    }
  };

  const savePremortem = (event: FormEvent) => {
    event.preventDefault();
    if (!draftIdea) return;
    if ([...draft.storms, ...draft.experiments].some((row) => row.some((v) => v.trim()) && !row.every((v) => v.trim()))) {
      return setNote({ tone: "error", text: "Finish or remove the half-filled storm cloud or experiment before saving." });
    }
    void act(20, async () => {
      const { scenario } = await api<{ scenario: Forecast }>("/api/scenarios", {
        ideaId: draftIdea.id, profileId: draft.profileId, title: draft.title.trim() || `Pre-mortem: ${draftIdea.title}`.slice(0, 200),
        tailwinds: lines(draft.tailwinds), frostConstraints: lines(draft.frost),
        stormClouds: filled(draft.storms).map(([title, mechanism, earlyWarning, mitigation]) => ({ title, mechanism, earlyWarning, mitigation })),
        experiments: filled(draft.experiments).map(([hypothesis, reversibleStep, timebox]) => ({ hypothesis, reversibleStep, timebox })),
        ratings: profile.dimensions.map((dimension) => ({ dimension, ...UNRATED, ...draft.ratings[dimension] })),
      });
      setDraft(emptyDraft(draftIdea.id));
      setForecastId(scenario.id);
      setTab("forecasts");
      return "Pre-mortem saved to the almanac.";
    });
  };
  const checkBack = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (current) void act(20, async () => { await api(`/api/scenarios/${current.id}/check-back`, { summary: form.get("summary"), calibration: form.get("calibration") }); return "Check-back logged. Honest hindsight earns sunlight."; });
  };
  const addGoal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    void act(0, async () => {
      await api("/api/goals", { title: form.get("title"), description: form.get("description"), priority: form.get("priority"), hardConstraint: String(form.get("hardConstraint") ?? "").trim() || null });
      formEl.reset();
      return "Goal added. Comparisons will weigh it from now on.";
    });
  };
  const ideaOptions = ideas.map((idea) => <option key={idea.id} value={idea.id}>{idea.title}</option>);

  return (
    <main className="garden-page sky-room">
      <IllustratedWorldHero scene="sky-lab" size="room" title="Bramble's Sky Lab" subtitle="Forecast tailwinds, named storm clouds, frost constraints & real check-backs — never fake probabilities.">
        <WeatherLayer {...sky} />
      </IllustratedWorldHero>

      <div className="sky-tabs" role="tablist" aria-label="Sky Lab sections" onKeyDown={onTabKey}>
        {TABS.map((t) => <button key={t.id} id={`sky-tab-${t.id}`} type="button" role="tab" className="sky-tabs__tab" aria-selected={tab === t.id} aria-controls="sky-panel" tabIndex={tab === t.id ? 0 : -1} onClick={() => pick(t.id)}>{t.label}</button>)}
      </div>
      {note ? <p className="sky-note" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p> : null}

      <div id="sky-panel" className="sky-panel" role="tabpanel" aria-labelledby={`sky-tab-${tab}`}>
        {!forecasts && !note ? <p className="sky-hint" role="status">Reading the sky…</p> : null}

        {tab === "forecasts" && forecasts && !current ? <EmptyClearing title="No forecasts in the sky yet" body="Run a pre-mortem on any idea and Bramble will chart its tailwinds, storm clouds and frost." action={<StoryButton onClick={() => pick("premortem")}>Start a pre-mortem</StoryButton>} /> : null}
        {tab === "forecasts" && current ? (
          <>
            {askedIdea && current.ideaId !== askedIdea.id ? <p className="sky-note">“{askedIdea.title}” has no forecast yet. <StoryButton size="sm" variant="paper" onClick={() => pick("premortem")}>Start its pre-mortem</StoryButton></p> : null}
            <div className="sky-card sky-summary">
              <label className="sky-field">Forecast run<select value={current.id} onChange={(event) => setForecastId(event.target.value)}>{forecasts?.map((f) => <option key={f.id} value={f.id}>{f.ideaTitle} — {f.title}</option>)}</select></label>
              <p className="sky-hint">{EVALUATION_PROFILES[current.profileId]?.label ?? current.profileId} rubric · rated by {current.raterLabel} · {day(current.createdAt)}</p>
              <CoverageMeter coverage={current.coverage} />
              <p className="sky-summary__read">Overall read of what is rated: <BandChip band={current.coverage.bandSummary} /> Speculation behind {count(current.ratings.filter((r) => r.band !== "unknown" && r.evidenceTag === "speculation").length, "rating")}.</p>
            </div>

            <div className="sky-almanac">
              <article className="sky-card" data-sky="sun">
                <h2><GardenGlyph name="sun" tone="sun" /> Tailwinds</h2>
                <Bullets items={current.tailwinds} empty="No tailwinds named yet." />
                {current.assumptions.length > 0 ? <><h3>Assumptions riding along</h3><Bullets items={current.assumptions} empty="" /></> : null}
              </article>
              <article className="sky-card" data-sky="storm">
                <h2><GardenGlyph name="cloud" /> Named Storm Clouds</h2>
                {current.stormClouds.length === 0 ? <p className="sky-hint">No storm clouds named. A clear sky is rare, so look again.</p> : null}
                {current.stormClouds.map((cloud) => (
                  <div key={cloud.id} className="sky-storm">
                    <h3>{cloud.title}</h3>
                    <p>{cloud.mechanism}</p>
                    <p><strong>Early warning:</strong> {cloud.earlyWarning}</p>
                    <p><strong>Mitigation:</strong> {cloud.mitigation}</p>
                  </div>
                ))}
              </article>
              <article className="sky-card" data-sky="frost">
                <h2><GardenGlyph name="sparkle" /> Frost &amp; Micro-Experiments</h2>
                <h3>Frost hard-constraints</h3>
                <Bullets items={current.frostConstraints} empty="No hard constraints recorded." />
                <h3>Reversible micro-experiments</h3>
                {current.experiments.length === 0 ? <p className="sky-hint">No experiments planned yet.</p> : null}
                {current.experiments.map((exp) => (
                  <div key={exp.id} className="sky-storm">
                    <p><strong>{exp.hypothesis}</strong></p>
                    <p>{exp.reversibleStep}</p>
                    <p className="sky-hint">{exp.timebox} · {exp.status}{exp.outcomeNote ? ` · ${exp.outcomeNote}` : ""}</p>
                  </div>
                ))}
              </article>
            </div>

            <section className="sky-card">
              <h2>Rubric ratings</h2>
              {current.ratings.length > 0 ? <Ratings ratings={current.ratings} /> : <p className="sky-hint">No dimensions were rated in this run.</p>}
            </section>

            <section className="sky-card" data-sky="sun">
              <h2>What actually happened?</h2>
              {current.outcomeCheckBack ? (
                <p><span className="sky-tag">{CALIBRATIONS[current.outcomeCheckBack.calibration]}</span> {current.outcomeCheckBack.summary} <span className="sky-hint">Checked back {day(current.outcomeCheckBack.checkedAt)}.</span></p>
              ) : (
                <form key={current.id} className="sky-form" onSubmit={checkBack}>
                  {current.checkBackDueAt ? <p className="sky-hint">Check-back planned for {day(current.checkBackDueAt)}.</p> : null}
                  <label className="sky-field">In plain words, what happened?<textarea name="summary" required maxLength={1000} rows={3} /></label>
                  <label className="sky-field">Compared with this forecast<select name="calibration" defaultValue="as_expected">{Object.entries(CALIBRATIONS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
                  <StoryButton type="submit" variant="sun" disabled={busy}>Log check-back (+20 Sunbeams)</StoryButton>
                </form>
              )}
            </section>
          </>
        ) : null}

        {tab === "premortem" && forecasts && !draftIdea ? <EmptyClearing title="Nothing to forecast yet" body="Plant an idea in the Meadow first, then bring it here for its pre-mortem." /> : null}
        {tab === "premortem" && draftIdea ? (
          <form className="sky-card sky-form" onSubmit={savePremortem}>
            <div className="sky-form__grid">
              <label className="sky-field">Idea<select value={draftIdea.id} onChange={(event) => patch({ ideaId: event.target.value })}>{ideaOptions}</select></label>
              <label className="sky-field">Evaluation profile<select value={draft.profileId} onChange={(event) => patch({ profileId: event.target.value as EvaluationProfileId, ratings: {} })}>{PROFILE_IDS.map((id) => <option key={id} value={id}>{EVALUATION_PROFILES[id].label}</option>)}</select></label>
            </div>
            <label className="sky-field">Forecast title<input value={draft.title} maxLength={200} placeholder={`Pre-mortem: ${draftIdea.title}`} onChange={(event) => patch({ title: event.target.value })} /></label>
            <label className="sky-field">Tailwinds, one per line<textarea rows={3} value={draft.tailwinds} onChange={(event) => patch({ tailwinds: event.target.value })} /></label>
            <RowsEditor legend="Named storm clouds" fields={STORM_FIELDS} rows={draft.storms} addLabel="+ Name a storm cloud" onChange={(storms) => patch({ storms })} />
            <label className="sky-field">Frost hard-constraints, one per line<textarea rows={2} value={draft.frost} onChange={(event) => patch({ frost: event.target.value })} /></label>
            <RowsEditor legend="Reversible micro-experiments" fields={EXPERIMENT_FIELDS} rows={draft.experiments} addLabel="+ Add an experiment" onChange={(experiments) => patch({ experiments })} />
            <fieldset className="sky-rows">
              <legend>Honest ordinal ratings: {profile.label}</legend>
              <p className="sky-hint">Leave a dimension on Unknown when you do not know. Unknown is never counted as zero.</p>
              {profile.dimensions.map((dimension) => {
                const rating = draft.ratings[dimension] ?? UNRATED;
                return (
                  <div key={dimension} className="sky-rows__row sky-rows__row--rating" role="group" aria-label={dimension}>
                    <span className="sky-ratings__name">{dimension}</span>
                    <label className="sky-field">Band<select value={rating.band} onChange={(event) => rate(dimension, { band: event.target.value as OrdinalBand })}>{Object.entries(BANDS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
                    <label className="sky-field">Evidence<select value={rating.evidenceTag} onChange={(event) => rate(dimension, { evidenceTag: event.target.value as EvidenceSourceTag })}>{Object.entries(EVIDENCE).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
                    <label className="sky-field">Why<input value={rating.rationale} maxLength={400} onChange={(event) => rate(dimension, { rationale: event.target.value })} /></label>
                  </div>
                );
              })}
            </fieldset>
            <div className="sky-form__actions">
              <StoryButton type="submit" variant="sun" disabled={busy}>Save pre-mortem (+20 Sunbeams)</StoryButton>
              {draftIdea.privacy.clientReadable && <StoryButton variant="paper" icon={<GardenGlyph name="quill" />} onClick={() => openGardener({ companionId: "bramble", prompt: BRAMBLE_PROMPT, focusedIdeaId: draftIdea.id, focusedIdeaTitle: draftIdea.title })}>Ask Bramble via MCP</StoryButton>}
            </div>
          </form>
        ) : null}

        {tab === "compare" && forecasts ? (
          <>
            <div className="sky-card sky-form__grid">
              <label className="sky-field">Left idea<select value={pair.a} onChange={(event) => setPair({ ...pair, a: event.target.value })}>{ideaOptions}</select></label>
              <label className="sky-field">Right idea<select value={pair.b} onChange={(event) => setPair({ ...pair, b: event.target.value })}>{ideaOptions}</select></label>
            </div>
            {!comparison ? <p className="sky-hint">{ideas.length < 2 ? "Plant at least two ideas to compare them." : "Pick two different ideas to compare them side by side."}</p> : null}
            {comparison?.crossRaterWarning ? <p className="sky-note" data-tone="warn" role="note"><GardenGlyph name="shield" /><span><strong>Cross-Rater Warning:</strong> {comparison.crossRaterWarning.replace(/^cross-rater caution:\s*/i, "")}</span></p> : null}
            {comparison && comparison.missingDataNotes.length > 0 ? (
              <div className="sky-card" data-sky="frost">
                <h2>Missing Data Notes</h2>
                <Bullets items={comparison.missingDataNotes} empty="" />
              </div>
            ) : null}
            {comparison ? <div className="sky-compare"><CompareCard side={comparison.left} /><CompareCard side={comparison.right} /></div> : null}

            <section className="sky-card">
              <h2>Active goals</h2>
              {goals.some((g) => g.active) ? null : <p className="sky-hint">No active goals yet. Add one so comparisons have something real to weigh against.</p>}
              <ul role="list" className="sky-ratings">
                {goals.filter((g) => g.active).map((goal) => (
                  <li key={goal.id}>
                    <span className="sky-ratings__name">{goal.title}</span>
                    <span className="sky-tag">{PRIORITIES[goal.priority]}</span>
                    {goal.description ? <p>{goal.description}</p> : null}
                    {goal.hardConstraint ? <p><strong>Frost hard-constraint:</strong> {goal.hardConstraint}</p> : null}
                  </li>
                ))}
              </ul>
              <form className="sky-form sky-form--inset" onSubmit={addGoal}>
                <h3>+ Add Goal</h3>
                <div className="sky-form__grid">
                  <label className="sky-field">Goal<input name="title" required maxLength={160} /></label>
                  <label className="sky-field">Priority<select name="priority" defaultValue="core">{Object.entries(PRIORITIES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
                </div>
                <label className="sky-field">What it means (optional)<input name="description" maxLength={600} /></label>
                <label className="sky-field">Hard constraint it imposes (optional)<input name="hardConstraint" maxLength={300} /></label>
                <StoryButton type="submit" disabled={busy}>Add goal</StoryButton>
              </form>
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
