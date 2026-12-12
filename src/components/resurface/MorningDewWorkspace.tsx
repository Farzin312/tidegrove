"use client";

import { gardenFetch } from "@/components/shell/garden-session";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { WateringResult } from "@/contracts/garden-economy";
import type { CrossPollinationPair, IdeaSummaryView, ResurfaceCandidate, ReviewPreferences, ReviewRecord } from "@/contracts/types";
import { GardenGlyph, IllustratedWorldHero, PlantSprite, STAGE_LABELS } from "@/components/art/GardenSprites";
import { EmptyClearing, SpeciesBadge, StoryButton } from "@/components/ui/GardenPrimitives";
import { GARDEN_REFRESH_EVENT, useGardenShell } from "@/components/shell/GardenShell";
import { emitGardenRefresh } from "@/components/shell/garden-signals";
import "./dew.css";

interface UpcomingReminder extends ReviewRecord { ideaTitle: string; }
interface ReviewQueuePayload {
  preferences: ReviewPreferences;
  candidates: ResurfaceCandidate[];
  upcomingReminders: UpcomingReminder[];
  crossPollination: CrossPollinationPair | null;
}

const HOURS = Array.from({ length: 24 }, (_, h) => ({ value: h, label: `${h % 12 || 12}:00 ${h < 12 ? "AM" : "PM"}` }));
const defaultDate = () => new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
const clip = (text: string, max = 210) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
const sendJson = (url: string, body: unknown, method: "POST" | "PATCH" = "POST") =>
  gardenFetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export function MorningDewWorkspace() {
  const { wallet, playGardenChime, refreshWallet, showRewardToast, openGardener } = useGardenShell();
  const [queue, setQueue] = useState<ReviewQueuePayload | null>(null);
  const [ideas, setIdeas] = useState<IdeaSummaryView[]>([]);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wateringId, setWateringId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [graft, setGraft] = useState({ open: false, title: "", text: "", saving: false });
  const [prefs, setPrefs] = useState<ReviewPreferences>({
    dailyBudget: 3, quietHoursStart: 22, quietHoursEnd: 7, timezone: "America/New_York", includeProvisionalAi: false,
  });
  const [prefsSaving, setPrefsSaving] = useState(false);
  const [rem, setRem] = useState({ ideaId: "", date: defaultDate(), reason: "Revisit with fresh morning eyes", saving: false });

  const loadRoom = useCallback(async (serendipityOffset: number) => {
    try {
      setError(null);
      const [revRes, ideasRes] = await Promise.all([
        gardenFetch(`/api/reviews?serendipityOffset=${serendipityOffset}`, { cache: "no-store" }),
        gardenFetch("/api/ideas?limit=100", { cache: "no-store" }),
      ]);
      if (!revRes.ok) throw new Error("Could not gather today's morning dew.");
      const revData = (await revRes.json()) as ReviewQueuePayload;
      setQueue(revData);
      setPrefs(revData.preferences);
      if (ideasRes.ok) {
        const { ideas: list = [] } = (await ideasRes.json()) as { ideas: IdeaSummaryView[] };
        setIdeas(list);
        setRem((r) => (r.ideaId ? r : { ...r, ideaId: list[0]?.id ?? "" }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not gather today's morning dew.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadRoom(offset); }, [loadRoom, offset]);
  useEffect(() => {
    const onRefresh = () => void loadRoom(offset);
    window.addEventListener(GARDEN_REFRESH_EVENT, onRefresh);
    return () => window.removeEventListener(GARDEN_REFRESH_EVENT, onRefresh);
  }, [loadRoom, offset]);

  const runGuarded = async (fn: () => Promise<void>, fallback: string) => {
    try { await fn(); return true; } catch (err) { setError(err instanceof Error ? err.message : fallback); return false; }
  };

  const handleWaterAndRevisit = async (c: ResurfaceCandidate) => {
    const { idea } = c;
    if (busyId) return;
    setBusyId(idea.id); setWateringId(idea.id);
    const ok = await runGuarded(async () => {
      const [waterRes, fbRes] = await Promise.all([
        sendJson(`/api/ideas/${idea.id}/water`, {}),
        sendJson("/api/reviews/feedback", { ideaId: idea.id, reviewId: c.reviewId, status: "revisited", skipReward: true }),
      ]);
      if (!waterRes.ok || !fbRes.ok) throw new Error("Could not finish watering this seed.");
      const res = (await waterRes.json()) as WateringResult;
      playGardenChime(res.leveledUp ? "bloom" : "water");
      await refreshWallet(res.wallet);
      showRewardToast(
        res.leveledUp ? `${idea.title} grew into a ${STAGE_LABELS[res.newStage]}!` : `Watered & revisited "${idea.title}"`,
        { dewdrops: res.reward?.dewdrops ?? 0, sunbeams: res.reward?.sunbeams || undefined },
      );
      window.setTimeout(() => {
        setWateringId((curr) => (curr === idea.id ? null : curr));
        setBusyId((curr) => (curr === idea.id ? null : curr));
        emitGardenRefresh({ affectedIdeaIds: [idea.id], source: "morning-dew" });
      }, 2450);
    }, "Could not water this seed.");
    if (!ok) { setWateringId(null); setBusyId(null); }
  };

  const handleFeedback = async (c: ResurfaceCandidate, status: "snoozed" | "dormant" | "muted" | "wrong_reason", msg: string, snoozeDays?: number) => {
    if (busyId) return;
    setBusyId(c.idea.id);
    await runGuarded(async () => {
      const res = await sendJson("/api/reviews/feedback", { ideaId: c.idea.id, reviewId: c.reviewId, status, snoozeDays });
      if (!res.ok) throw new Error("Could not record your gentle nudge.");
      playGardenChime("plant"); showRewardToast(msg);
      emitGardenRefresh({ affectedIdeaIds: [c.idea.id], source: "morning-dew" });
    }, "Could not record feedback.");
    setBusyId(null);
  };

  const handleSparkHybrid = async (e: FormEvent) => {
    e.preventDefault();
    const pair = queue?.crossPollination;
    if (!pair || !graft.title.trim() || !graft.text.trim() || graft.saving) return;
    setGraft((g) => ({ ...g, saving: true }));
    await runGuarded(async () => {
      const res = await sendJson("/api/edges", { mode: "graft", leftIdeaId: pair.leftIdea.id, rightIdeaId: pair.rightIdea.id, title: graft.title.trim(), verbatimText: graft.text.trim() });
      if (!res.ok) throw new Error("Could not graft this hybrid seed.");
      playGardenChime("bloom");
      showRewardToast(`Cross-pollinated hybrid "${graft.title.trim()}" planted!`, { dewdrops: 25 });
      setGraft({ open: false, title: "", text: "", saving: false });
      await refreshWallet();
      emitGardenRefresh({ source: "cross-pollination" });
    }, "Could not graft this hybrid.");
    setGraft((g) => ({ ...g, saving: false }));
  };

  const handleSavePrefs = async (e: FormEvent) => {
    e.preventDefault();
    setPrefsSaving(true);
    await runGuarded(async () => {
      const res = await sendJson("/api/reviews", prefs, "PATCH");
      if (!res.ok) throw new Error("Could not update your cadence.");
      playGardenChime("coin");
      showRewardToast(`Morning Dew cap set to ${prefs.dailyBudget} calm seed${prefs.dailyBudget === 1 ? "" : "s"} a day.`);
      await loadRoom(offset);
    }, "Could not save cadence.");
    setPrefsSaving(false);
  };

  const handleScheduleReminder = async (e: FormEvent) => {
    e.preventDefault();
    if (!rem.ideaId || !rem.date || rem.saving) return;
    setRem((r) => ({ ...r, saving: true }));
    await runGuarded(async () => {
      const res = await sendJson("/api/reviews", { ideaId: rem.ideaId, dueAt: `${rem.date}T09:00:00`, timezone: prefs.timezone || "America/New_York", reason: rem.reason.trim() || "Gentle reminder" });
      if (!res.ok) throw new Error("Could not schedule reminder.");
      playGardenChime("plant");
      showRewardToast("Gentle reminder tucked into your calendar.");
      setRem((r) => ({ ...r, reason: "Revisit with fresh morning eyes", saving: false }));
      await loadRoom(offset);
    }, "Could not schedule reminder.");
    setRem((r) => ({ ...r, saving: false }));
  };

  const candidates = (queue?.candidates ?? []).slice(0, queue?.preferences.dailyBudget ?? 3);
  const pair = queue?.crossPollination ?? null;

  return (
    <main className="garden-page dew-room">
      <IllustratedWorldHero scene="dew" size="room" title="Morning Dew" subtitle="At most a few calm seeds a day — zero overdue badges, zero wilting, pure curiosity." unlockedUpgrades={wallet?.unlockedUpgrades} />

      {error ? <div className="dew-error" role="alert">{error}</div> : null}

      <section className="dew-section" aria-labelledby="dew-queue-heading">
        <div className="dew-section__head">
          <div className="dew-section__title-wrap">
            <h2 id="dew-queue-heading" className="dew-section__title">Today&apos;s Calm Dew Queue</h2>
            <p className="dew-section__sub">Water a thought to bring it back into focus, snooze it gently, or tuck it underground as a resting bulb.</p>
          </div>
          <span className="dew-cap-pill">
            <GardenGlyph name="droplet" tone="dew" size={16} />
            {candidates.length} of {queue?.preferences.dailyBudget ?? 3} daily cap
          </span>
        </div>

        {loading ? (
          <p className="dew-section__sub">Gathering the morning dew…</p>
        ) : candidates.length === 0 ? (
          <EmptyClearing
            title="The morning dew has settled"
            body="Every surfaced seed for today has been tended. Enjoy the calm, explore Pip's cross-pollination pair below, or schedule a future visit."
            action={<StoryButton variant="primary" onClick={() => openGardener("Suggest one forgotten seed from my meadow worth revisiting today.")}>Ask Sproutling for a gentle pick</StoryButton>}
          />
        ) : (
          <div className="dew-queue">
            {candidates.map((c, idx) => {
              const { idea } = c;
              const isWatering = wateringId === idea.id;
              const isBusy = busyId === idea.id;
              return (
                <article key={idea.id} className={`dew-card ${isWatering ? "dew-card--watering" : ""}`}>
                  <div className="dew-card__sprite">
                    <PlantSprite stage={idea.growthStage} isPrivateGreenhouse={!idea.privacy.clientReadable} authorship={idea.authorship} hydratedRecently={idea.hydratedRecently} wateringActive={isWatering} wateringCanTier={wallet?.wateringCanTier} onWateringEnd={() => setWateringId((curr) => (curr === idea.id ? null : curr))} size={96} swaySeed={idx} />
                    <span className="dew-card__stage">{STAGE_LABELS[idea.growthStage]}</span>
                  </div>
                  <div className="dew-card__body">
                    <div className="dew-card__meta">
                      <SpeciesBadge species={idea.seedSpecies} label="full" />
                      {c.scheduleType === "explicit_reminder" ? <span className="dew-whisper dew-whisper--reminder">Scheduled by you</span> : null}
                    </div>
                    <h3 className="dew-card__title">{idea.title}</h3>
                    <p className="dew-card__excerpt">{clip(idea.verbatimText)}</p>
                    <div className="dew-reasons" aria-label="Why today">
                      <span className="dew-reasons__label">Why today?</span>
                      {c.reasons.map((r) => <span key={r} className="dew-whisper">{r}</span>)}
                    </div>
                    <div className="dew-actions">
                      <StoryButton variant="water" disabled={isBusy} icon={<GardenGlyph name="droplet" tone="dew" size={18} />} onClick={() => void handleWaterAndRevisit(c)}>
                        {isWatering ? "Watering…" : "Water & Revisit"}
                      </StoryButton>
                      <StoryButton variant="paper" size="sm" disabled={isBusy} onClick={() => void handleFeedback(c, "snoozed", `Snoozed "${idea.title}" for 14 quiet days.`, 14)}>Snooze 14d</StoryButton>
                      <StoryButton variant="paper" size="sm" disabled={isBusy} onClick={() => void handleFeedback(c, "dormant", `Tucked "${idea.title}" underground as a resting bulb.`)}>Rest as Bulb</StoryButton>
                      <div className="dew-actions__subtle">
                        <StoryButton variant="ghost" size="sm" disabled={isBusy} onClick={() => void handleFeedback(c, "wrong_reason", "Noted — we'll skip that reason next time.")}>Wrong Reason</StoryButton>
                        <StoryButton variant="ghost" size="sm" disabled={isBusy} onClick={() => void handleFeedback(c, "muted", `Muted resurface nudges for "${idea.title}".`)}>Mute</StoryButton>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="pollen-card" aria-labelledby="pollen-heading">
        <div className="dew-section__head">
          <div className="dew-section__title-wrap">
            <h2 id="pollen-heading" className="dew-section__title">Pip&apos;s Daily Cross-Pollination</h2>
            <p className="dew-section__sub">Two distant seeds from your garden meet across a bridge of golden pollen.</p>
          </div>
          <div className="dew-actions">
            <StoryButton variant="paper" size="sm" onClick={() => { setOffset((n) => n + 1); setGraft((g) => ({ ...g, open: false })); }}>Shuffle Pair</StoryButton>
            {pair ? (
              <StoryButton
                variant="sun"
                size="sm"
                icon={<GardenGlyph name="sparkle" tone="sun" size={16} />}
                onClick={() => setGraft((g) => ({
                  ...g,
                  open: !g.open,
                  title: g.title || `${pair.leftIdea.title.split(" ").slice(0, 3).join(" ")} × ${pair.rightIdea.title.split(" ").slice(0, 3).join(" ")}`,
                }))}
              >
                {graft.open ? "Close Hybrid Form" : "Spark Hybrid (+25 Dew)"}
              </StoryButton>
            ) : null}
          </div>
        </div>

        {pair ? (
          <>
            <div className="pollen-bridge">
              {[pair.leftIdea, pair.rightIdea].map((seed, i) => (
                <div key={seed.id} style={{ order: i === 0 ? 0 : 2 }} className="pollen-seed">
                  <PlantSprite stage={seed.growthStage} isPrivateGreenhouse={!seed.privacy.clientReadable} size={84} swaySeed={i * 3 + 1} />
                  <SpeciesBadge species={seed.seedSpecies} />
                  <h3 className="pollen-seed__title">{seed.title}</h3>
                  <p className="pollen-seed__text">{clip(seed.verbatimText, 120)}</p>
                </div>
              ))}
              <div className="pollen-arc" style={{ order: 1 }}>
                <div className="pollen-arc__track" aria-hidden="true">
                  <span className="pollen-arc__stem" />
                  <span className="pollen-arc__dot" />
                  <span className="pollen-arc__dot pollen-arc__dot--b" />
                  <span className="pollen-arc__bee"><GardenGlyph name="bee" size={22} /></span>
                </div>
                <span className="dew-whisper">{pair.distanceReason}</span>
                <p className="pollen-arc__prompt">{pair.bridgePrompt}</p>
              </div>
            </div>
            {graft.open ? (
              <form className="pollen-form" onSubmit={handleSparkHybrid}>
                <div className="dew-field">
                  <label className="dew-field__label" htmlFor="hybrid-title">Hybrid Seed Title</label>
                  <input id="hybrid-title" className="dew-input" value={graft.title} onChange={(e) => setGraft((g) => ({ ...g, title: e.target.value }))} required />
                </div>
                <div className="dew-field">
                  <label className="dew-field__label" htmlFor="hybrid-text">What new thought blooms when these two meet?</label>
                  <textarea id="hybrid-text" className="dew-textarea" value={graft.text} placeholder="Write the hybrid spark in your own words…" onChange={(e) => setGraft((g) => ({ ...g, text: e.target.value }))} required />
                </div>
                <div>
                  <StoryButton type="submit" variant="primary" disabled={graft.saving || !graft.title.trim() || !graft.text.trim()}>
                    {graft.saving ? "Grafting…" : "Plant Cross-Pollinated Hybrid (+25 Dewdrops)"}
                  </StoryButton>
                </div>
              </form>
            ) : null}
          </>
        ) : (
          <p className="dew-section__sub">Plant at least two non-archived seeds in your meadow and Pip will weave a daily golden pollen bridge between them.</p>
        )}
      </section>

      <section className="dew-lower-grid" aria-label="Gentle cadence and reminders">
        <form className="dew-panel" onSubmit={handleSavePrefs}>
          <div className="dew-section__title-wrap">
            <h2 className="dew-section__title">Gentle Cadence</h2>
            <p className="dew-section__sub">Keep Morning Dew serene and unhurried.</p>
          </div>
          <div className="dew-field">
            <span className="dew-field__label">Daily seed cap (1–5)</span>
            <div className="dew-budget-row" role="group" aria-label="Daily seed cap">
              {[1, 2, 3, 4, 5].map((cap) => (
                <button key={cap} type="button" className="dew-budget-btn" aria-pressed={prefs.dailyBudget === cap} onClick={() => setPrefs((p) => ({ ...p, dailyBudget: cap }))}>{cap}</button>
              ))}
            </div>
          </div>
          <div className="dew-row">
            <div className="dew-field">
              <label className="dew-field__label" htmlFor="quiet-start">Quiet hours start</label>
              <select id="quiet-start" className="dew-select" value={prefs.quietHoursStart} onChange={(e) => setPrefs((p) => ({ ...p, quietHoursStart: Number(e.target.value) }))}>
                {HOURS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div className="dew-field">
              <label className="dew-field__label" htmlFor="quiet-end">Quiet hours end</label>
              <select id="quiet-end" className="dew-select" value={prefs.quietHoursEnd} onChange={(e) => setPrefs((p) => ({ ...p, quietHoursEnd: Number(e.target.value) }))}>
                {HOURS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          </div>
          <div className="dew-field">
            <label className="dew-field__label" htmlFor="dew-tz">Timezone</label>
            <input id="dew-tz" className="dew-input" value={prefs.timezone} onChange={(e) => setPrefs((p) => ({ ...p, timezone: e.target.value }))} />
          </div>
          <div>
            <StoryButton
              type="button"
              role="switch"
              aria-checked={prefs.includeProvisionalAi}
              variant={prefs.includeProvisionalAi ? "water" : "paper"}
              size="sm"
              onClick={() => setPrefs((p) => ({ ...p, includeProvisionalAi: !p.includeProvisionalAi }))}
            >
              {prefs.includeProvisionalAi ? "Including AI sprouts in Dew" : "Human seeds only in Dew"}
            </StoryButton>
          </div>
          <div><StoryButton type="submit" variant="primary" disabled={prefsSaving}>{prefsSaving ? "Saving…" : "Save Cadence"}</StoryButton></div>
        </form>

        <div className="dew-panel">
          <div className="dew-section__title-wrap">
            <h2 className="dew-section__title">Upcoming Reminders</h2>
            <p className="dew-section__sub">Ask the garden to tap you on the shoulder on a specific day.</p>
          </div>
          <form className="dew-section" onSubmit={handleScheduleReminder}>
            <div className="dew-field">
              <label className="dew-field__label" htmlFor="rem-seed">Garden seed</label>
              <select id="rem-seed" className="dew-select" value={rem.ideaId} onChange={(e) => setRem((r) => ({ ...r, ideaId: e.target.value }))} disabled={ideas.length === 0}>
                {ideas.map((idea) => <option key={idea.id} value={idea.id}>{idea.title}</option>)}
              </select>
            </div>
            <div className="dew-row">
              <div className="dew-field">
                <label className="dew-field__label" htmlFor="rem-date">Gentle revisit date</label>
                <input id="rem-date" type="date" className="dew-input" value={rem.date} onChange={(e) => setRem((r) => ({ ...r, date: e.target.value }))} required />
              </div>
              <div className="dew-field">
                <label className="dew-field__label" htmlFor="rem-reason">Note to future you</label>
                <input id="rem-reason" className="dew-input" value={rem.reason} onChange={(e) => setRem((r) => ({ ...r, reason: e.target.value }))} required />
              </div>
            </div>
            <div><StoryButton type="submit" variant="paper" disabled={rem.saving || !rem.ideaId}>{rem.saving ? "Scheduling…" : "Schedule Gentle Reminder"}</StoryButton></div>
          </form>
          {(queue?.upcomingReminders.length ?? 0) > 0 ? (
            <ul className="dew-reminders-list" aria-label="Scheduled reminders">
              {queue!.upcomingReminders.map((r) => (
                <li key={r.id} className="dew-reminder-item">
                  <div className="dew-reminder-item__head"><span>{r.ideaTitle}</span><span className="dew-reminder-item__date">{r.dueAt.slice(0, 10)}</span></div>
                  <p className="dew-section__sub">{r.reason}</p>
                </li>
              ))}
            </ul>
          ) : <p className="dew-section__sub">No explicit reminders scheduled yet — every seed rests calmly until you call it.</p>}
        </div>
      </section>
    </main>
  );
}
