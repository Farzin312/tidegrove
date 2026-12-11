"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import type { GardenWallet } from "@/contracts/garden-economy";
import type {
  HabitSystemRecord,
  LearningNodeRecord,
  LifeQuestRecord,
  QuestPillar,
  SanctuaryPlayStyle,
  SanctuarySettings,
} from "@/contracts/quests";
import { GardenGlyph, PlantSprite, STAGE_LABELS } from "@/components/art/GardenSprites";
import { JournalDrawer, StoryButton } from "@/components/ui/GardenPrimitives";
import { sanctuaryApi } from "./SanctuaryModals";

const PILLARS: Array<{ id: QuestPillar; label: string }> = [
  { id: "body", label: "Body (Tidemark)" },
  { id: "mind", label: "Mind (Ideas)" },
  { id: "craft", label: "Craft & Work" },
  { id: "calm", label: "Calm & Sleep" },
  { id: "custom", label: "Custom Aim" },
];

const PLAY_STYLES: Array<{ id: SanctuaryPlayStyle; label: string; desc: string }> = [
  { id: "wizard_rpg", label: "3D Fairy-Tale Sanctuary", desc: "Walk all 5 living garden realms, cast actions, and watch the sky respond to your life." },
  { id: "calm_garden", label: "Calm Living Garden", desc: "Soft motion & peaceful tending — gentle atmosphere, zero pressure." },
  { id: "direct_fast", label: "Fast Direct Mode", desc: "Zero walking required — 1-tap cards for aims, habits & ideas." },
];

export interface QuestsAndSettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  quests: LifeQuestRecord[];
  learningNodes: LearningNodeRecord[];
  habits: HabitSystemRecord[];
  settings: SanctuarySettings;
  onQuestsChanged: (nextQuests: LifeQuestRecord[], wallet?: GardenWallet | null, leveledUpTitle?: string) => void;
  onLearningChanged: (nextNodes: LearningNodeRecord[], wallet?: GardenWallet | null) => void;
  onHabitsChanged: (nextHabits: HabitSystemRecord[], wallet?: GardenWallet | null, label?: string) => void;
  onSettingsChanged: (next: SanctuarySettings) => void;
}

export function QuestsAndSettingsDrawer({
  open,
  onClose,
  quests,
  learningNodes,
  habits,
  settings,
  onQuestsChanged,
  onLearningChanged,
  onHabitsChanged,
  onSettingsChanged,
}: QuestsAndSettingsDrawerProps) {
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [pillar, setPillar] = useState<QuestPillar>("body");
  const [unit, setUnit] = useState("sessions");
  const [startValue, setStartValue] = useState("0");
  const [targetValue, setTargetValue] = useState("10");
  const [stepSize, setStepSize] = useState("1");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleLogStep = async (q: LifeQuestRecord, delta?: number) => {
    setError(null);
    setBusyId(q.id);
    try {
      const res = await sanctuaryApi<{ quest: LifeQuestRecord; leveledUp: boolean; wallet: GardenWallet }>(
        "/api/quests",
        { action: "log_metric", input: { questId: q.id, delta: delta ?? q.stepSize, note: "Logged from Sanctuary" } },
      );
      const next = quests.map((item) => (item.id === q.id ? res.quest : item));
      onQuestsChanged(next, res.wallet, res.leveledUp ? res.quest.title : undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log metric.");
    } finally {
      setBusyId(null);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setError(null);
    setBusyId("create");
    try {
      const start = Number(startValue) || 0;
      const target = Number(targetValue) || 10;
      const step = Math.max(0.1, Number(stepSize) || 1);
      const res = await sanctuaryApi<{ quest: LifeQuestRecord; wallet: GardenWallet }>("/api/quests", {
        action: "create",
        input: { title: title.trim(), pillar, unit: unit.trim() || "steps", startValue: start, currentValue: start, targetValue: target, stepSize: step },
      });
      onQuestsChanged([res.quest, ...quests], res.wallet);
      setTitle("");
      setCreating(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create aim.");
    } finally {
      setBusyId(null);
    }
  };

  const changePlayStyle = async (playStyle: SanctuaryPlayStyle) => {
    setError(null);
    setBusyId(`style:${playStyle}`);
    try {
      const res = await sanctuaryApi<{ settings: SanctuarySettings }>("/api/quests", {
        action: "update_settings",
        input: { playStyle },
      });
      onSettingsChanged(res.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update Sanctuary mode.");
    } finally {
      setBusyId(null);
    }
  };

  const advanceLearning = async (node: LearningNodeRecord) => {
    setError(null);
    setBusyId(`learn:${node.id}`);
    try {
      const res = await sanctuaryApi<{ nodes: LearningNodeRecord[]; wallet: GardenWallet }>("/api/quests", {
        action: "advance_learning",
        nodeId: node.id,
      });
      onLearningChanged(res.nodes, res.wallet);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not advance mastery node.");
    } finally {
      setBusyId(null);
    }
  };

  const triggerHabit = async (h: HabitSystemRecord, outcome: "tended" | "noticed" | "composted") => {
    setError(null);
    setBusyId(`hab:${h.id}:${outcome}`);
    try {
      const res = await sanctuaryApi<{ habits: HabitSystemRecord[]; wallet: GardenWallet }>("/api/quests", {
        action: "log_habit",
        input: { habitId: h.id, polarity: h.polarity, pillar: h.pillar, outcome },
      });
      const label = outcome === "composted" ? `Composted thorn: ${h.title}` : outcome === "noticed" ? `Noticed honestly: ${h.title}` : `Tended habit: ${h.title}`;
      onHabitsChanged(res.habits, res.wallet, label);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log habit.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <JournalDrawer
      open={open}
      onClose={onClose}
      title="Life Aims & Sanctuary Mode"
      eyebrow="Measurable Quests · Manual or MCP"
      closeLabel="Close Life Aims"
      width={480}
    >
      <div className="shrine">
        {error ? <p className="shrine__error" role="alert">{error}</p> : null}

        <section className="shrine__block" aria-label="Changeable play style">
          <h3 className="shrine__heading">Play Style (Switch Anytime)</h3>
          <div className="shrine__rituals">
            {PLAY_STYLES.map((st) => (
              <button
                key={st.id}
                type="button"
                className="shrine__choice"
                data-chosen={settings.playStyle === st.id ? "true" : undefined}
                disabled={busyId === `style:${st.id}`}
                onClick={() => void changePlayStyle(st.id)}
              >
                <span className="shrine__choice-head">
                  <strong>{st.label}</strong>
                  {settings.playStyle === st.id ? <span className="shrine__tag">Active</span> : null}
                </span>
                <span className="shrine__muted">{st.desc}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="shrine__block" aria-label="Your Life Aims and metrics">
          <div className="shrine__choice-head">
            <h3 className="shrine__heading">Things You Aim For ({quests.length})</h3>
            <StoryButton size="sm" variant="paper" onClick={() => setCreating((v) => !v)}>
              {creating ? "Cancel" : "+ New Aim"}
            </StoryButton>
          </div>

          {creating ? (
            <form className="shrine__form" onSubmit={(e) => void handleCreate(e)}>
              <label className="shrine__field">
                <span>What are you aiming for?</span>
                <input className="soft-field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Bench 225 lb, Read 12 Books, Save $10k" required />
              </label>
              <div className="shrine__attrs">
                <label className="shrine__field">
                  <span>Pillar</span>
                  <select className="soft-field" value={pillar} onChange={(e) => setPillar(e.target.value as QuestPillar)}>
                    {PILLARS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                </label>
                <label className="shrine__field">
                  <span>Unit</span>
                  <input className="soft-field" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="lbs, essays, hrs" />
                </label>
                <label className="shrine__field">
                  <span>Start</span>
                  <input className="soft-field" type="number" step="any" value={startValue} onChange={(e) => setStartValue(e.target.value)} />
                </label>
                <label className="shrine__field">
                  <span>Target</span>
                  <input className="soft-field" type="number" step="any" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} required />
                </label>
              </div>
              <label className="shrine__field">
                <span>1-Tap Step Size</span>
                <input className="soft-field" type="number" step="any" value={stepSize} onChange={(e) => setStepSize(e.target.value)} />
              </label>
              <StoryButton type="submit" variant="primary" disabled={busyId === "create" || !title.trim()}>
                {busyId === "create" ? "Planting Aim…" : "Plant Living Aim (+15 Sunbeams)"}
              </StoryButton>
            </form>
          ) : null}

          <div className="shrine__rituals">
            {quests.map((q) => {
              const pct = Math.round(q.progressRatio * 100);
              return (
                <article key={q.id} className="shrine__quest">
                  <div className="shrine__quest-top">
                    <PlantSprite stage={q.stage} size={46} sway={false} />
                    <div className="shrine__quest-meta">
                      <strong>{q.title}</strong>
                      <span className="shrine__muted">
                        {q.currentValue} / {q.targetValue} {q.unit} ({pct}%) · {STAGE_LABELS[q.stage]} · {q.pillar}
                      </span>
                      <span className="shrine__bar" aria-hidden="true">
                        <span className="shrine__bar-fill" style={{ width: `${pct}%` }} />
                      </span>
                    </div>
                  </div>
                  <div className="shrine__quest-actions">
                    <StoryButton
                      size="sm"
                      variant="primary"
                      disabled={busyId === q.id}
                      icon={<GardenGlyph name="sparkle" size={16} />}
                      onClick={() => void handleLogStep(q)}
                    >
                      {busyId === q.id ? "Logging…" : `+${q.stepSize} ${q.unit}`}
                    </StoryButton>
                    <span className="shrine__muted">or via mcp://manage_life_quests</span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="shrine__block" aria-label="Good Habits and Bad-Habit Thorns">
          <h3 className="shrine__heading">Daily Systems: Tending &amp; Composting Thorns</h3>
          <p className="shrine__muted">Good habits charge your Sanctuary; bad-habit thorns are tracked honestly without shame, and resisting one composts it into +20 Dewdrops.</p>
          <div className="shrine__rituals">
            {habits.map((h) => (
              <article key={h.id} className="shrine__quest">
                <div className="shrine__choice-head">
                  <strong>{h.title}</strong>
                  <span className="shrine__tag">{h.polarity === "thorn" ? "Thorn" : "Habit"}</span>
                </div>
                <span className="shrine__muted">
                  {h.polarity === "thorn"
                    ? `Composted ${h.compostedCount}× · Noticed ${h.tendedCount}× · ${h.pillar}`
                    : `Tended ${h.tendedCount}× · ${h.pillar}`}
                </span>
                <div className="shrine__quest-actions">
                  {h.polarity === "thorn" ? (
                    <>
                      <StoryButton size="sm" variant="water" disabled={busyId === `hab:${h.id}:composted`} onClick={() => void triggerHabit(h, "composted")}>
                        Compost / Resisted (+20 Dew)
                      </StoryButton>
                      <StoryButton size="sm" variant="paper" disabled={busyId === `hab:${h.id}:noticed`} onClick={() => void triggerHabit(h, "noticed")}>
                        Log Honestly
                      </StoryButton>
                    </>
                  ) : (
                    <StoryButton size="sm" variant="primary" disabled={busyId === `hab:${h.id}:tended`} onClick={() => void triggerHabit(h, "tended")}>
                      Tend Today (+15 Sun)
                    </StoryButton>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="shrine__block" aria-label="Learning Atlas Mastery Constellation">
          <div className="shrine__choice-head">
            <h3 className="shrine__heading">Learning Atlas Expansion</h3>
            <a className="shrine__tag" href="https://learning-atlas-kappa.vercel.app" target="_blank" rel="noopener noreferrer">
              Open Learning Atlas ↗
            </a>
          </div>
          <div className="shrine__rituals">
            {learningNodes.map((node) => (
              <article key={node.id} className="shrine__quest">
                <div className="shrine__choice-head">
                  <strong>{node.topic}</strong>
                  <span className="shrine__tag">{node.level}</span>
                </div>
                <span className="shrine__muted">{node.domain} — {node.evidenceNote || "Connected to Learning Atlas"}</span>
                {node.level !== "mastered" ? (
                  <div className="shrine__quest-actions">
                    <StoryButton size="sm" variant="sun" disabled={busyId === `learn:${node.id}`} onClick={() => void advanceLearning(node)}>
                      Advance Mastery (+25 Sun)
                    </StoryButton>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      </div>
    </JournalDrawer>
  );
}
