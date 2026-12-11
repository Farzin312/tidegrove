"use client";

import { useMemo, useState } from "react";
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
  { id: "wizard_rpg", label: "3D Living Archipelago", desc: "Walk realms, sail your Sky-Skiff, customize your Wayfarer, and watch the weather mirror real life." },
  { id: "calm_garden", label: "Calm Living Garden", desc: "Soft motion and peaceful tending — gentle atmosphere, zero pressure." },
  { id: "direct_fast", label: "Fast Direct Mode", desc: "Zero walking required — immediate cards for aims, Learning Paths, habits, and ideas." },
];

const LEVEL_RANK: Record<LearningNodeRecord["level"], number> = {
  explored: 1,
  practiced: 2,
  built: 3,
  mastered: 4,
};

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

  const [addingLearning, setAddingLearning] = useState(false);
  const [learnDomain, setLearnDomain] = useState("Systems Architecture");
  const [learnTopic, setLearnTopic] = useState("");
  const [learnEvidence, setLearnEvidence] = useState("");
  const [advancingNodeId, setAdvancingNodeId] = useState<string | null>(null);
  const [evidenceDraft, setEvidenceDraft] = useState("");

  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const learningPaths = useMemo(() => {
    const map = new Map<string, LearningNodeRecord[]>();
    for (const node of learningNodes) {
      const key = node.domain || "General Path";
      const list = map.get(key) ?? [];
      list.push(node);
      map.set(key, list);
    }
    return [...map.entries()].map(([domain, nodes]) => {
      const builtCount = nodes.filter((n) => n.level === "built" || n.level === "mastered").length;
      const avgPct = Math.round(
        (nodes.reduce((sum, n) => sum + LEVEL_RANK[n.level] / 4, 0) / Math.max(1, nodes.length)) * 100,
      );
      return { domain, nodes, builtCount, avgPct };
    });
  }, [learningNodes]);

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

  const handleAddLearning = async (e: FormEvent) => {
    e.preventDefault();
    if (!learnTopic.trim()) return;
    setError(null);
    setBusyId("add_learn");
    try {
      const res = await sanctuaryApi<{ nodes: LearningNodeRecord[]; wallet: GardenWallet }>("/api/quests", {
        action: "add_learning",
        input: {
          domain: learnDomain.trim() || "Learning Path",
          topic: learnTopic.trim(),
          level: "explored",
          evidenceNote: learnEvidence.trim(),
        },
      });
      onLearningChanged(res.nodes, res.wallet);
      setLearnTopic("");
      setLearnEvidence("");
      setAddingLearning(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add learning node.");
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

  const advanceLearning = async (node: LearningNodeRecord, suppliedEvidence?: string) => {
    const needsEvidence = node.level === "practiced" || node.level === "built";
    const combined = (suppliedEvidence ?? node.evidenceNote ?? "").trim();
    if (needsEvidence && advancingNodeId !== node.id) {
      setAdvancingNodeId(node.id);
      setEvidenceDraft(node.evidenceNote || "");
      return;
    }
    if (needsEvidence && combined.length < 6) {
      setError("Record what you actually built, shipped, or taught (at least 6 characters) before advancing.");
      return;
    }
    setError(null);
    setBusyId(`learn:${node.id}`);
    try {
      const res = await sanctuaryApi<{ nodes: LearningNodeRecord[]; wallet: GardenWallet }>("/api/quests", {
        action: "advance_learning",
        nodeId: node.id,
        evidenceNote: combined || undefined,
      });
      setAdvancingNodeId(null);
      setEvidenceDraft("");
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
      const label =
        outcome === "composted"
          ? `Composted thorn: ${h.title}`
          : outcome === "noticed"
            ? `Noticed honestly: ${h.title}`
            : `Tended habit: ${h.title}`;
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
      title="Life Aims, Paths & Habits"
      eyebrow="Measurable Progress · Manual or MCP"
      closeLabel="Close Life Aims"
      width={500}
    >
      <div className="shrine">
        {error ? <p className="shrine__error" role="alert">{error}</p> : null}

        <section className="shrine__block" aria-label="Changeable play style">
          <h3 className="shrine__heading">Sanctuary Mode</h3>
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

        <section className="shrine__block" aria-label="Learning Atlas Paths">
          <div className="shrine__choice-head">
            <h3 className="shrine__heading">Learning Atlas Paths ({learningPaths.length})</h3>
            <div className="shrine__quest-actions">
              <StoryButton size="sm" variant="paper" onClick={() => setAddingLearning((v) => !v)}>
                {addingLearning ? "Cancel" : "+ Add Step"}
              </StoryButton>
              <a className="shrine__tag" href="https://learning-atlas-kappa.vercel.app" target="_blank" rel="noopener noreferrer">
                Learning Atlas ↗
              </a>
            </div>
          </div>

          {addingLearning ? (
            <form className="shrine__form" onSubmit={(e) => void handleAddLearning(e)}>
              <label className="shrine__field">
                <span>Learning Path / Domain</span>
                <input className="sanctum__input" value={learnDomain} onChange={(e) => setLearnDomain(e.target.value)} placeholder="e.g. Systems Architecture, Applied AI" required />
              </label>
              <label className="shrine__field">
                <span>Skill / Milestone Topic</span>
                <input className="sanctum__input" value={learnTopic} onChange={(e) => setLearnTopic(e.target.value)} placeholder="e.g. PostgreSQL Row-Level Security" required />
              </label>
              <label className="shrine__field">
                <span>Initial Note (optional)</span>
                <input className="sanctum__input" value={learnEvidence} onChange={(e) => setLearnEvidence(e.target.value)} placeholder="What are you exploring or building?" />
              </label>
              <StoryButton type="submit" variant="primary" size="sm" disabled={busyId === "add_learn" || !learnTopic.trim()}>
                {busyId === "add_learn" ? "Adding…" : "Add to Learning Path"}
              </StoryButton>
            </form>
          ) : null}

          <div className="shrine__rituals">
            {learningPaths.map((group) => (
              <div key={group.domain} className="shrine__path-group">
                <div className="shrine__choice-head">
                  <strong>{group.domain}</strong>
                  <span className="shrine__tag">{group.builtCount}/{group.nodes.length} Built · {group.avgPct}%</span>
                </div>
                <span className="shrine__bar" aria-hidden="true">
                  <span className="shrine__bar-fill" style={{ width: `${group.avgPct}%` }} />
                </span>
                {group.nodes.map((node) => (
                  <article key={node.id} className="shrine__quest">
                    <div className="shrine__choice-head">
                      <strong>{node.topic}</strong>
                      <span className="shrine__tag">{node.level}</span>
                    </div>
                    <span className="shrine__muted">{node.evidenceNote || "Explored — ship real work to unlock Built."}</span>
                    {advancingNodeId === node.id ? (
                      <div className="shrine__form">
                        <label className="shrine__field">
                          <span>Real-Life Build Evidence (required to unlock Built/Mastered)</span>
                          <input
                            className="sanctum__input"
                            value={evidenceDraft}
                            onChange={(e) => setEvidenceDraft(e.target.value)}
                            placeholder="What did you actually build, ship, or teach?"
                          />
                        </label>
                        <div className="shrine__quest-actions">
                          <StoryButton size="sm" variant="primary" disabled={busyId === `learn:${node.id}`} onClick={() => void advanceLearning(node, evidenceDraft)}>
                            Verify &amp; Advance
                          </StoryButton>
                          <StoryButton size="sm" variant="paper" onClick={() => setAdvancingNodeId(null)}>
                            Cancel
                          </StoryButton>
                        </div>
                      </div>
                    ) : node.level !== "mastered" ? (
                      <div className="shrine__quest-actions">
                        <StoryButton size="sm" variant="sun" disabled={busyId === `learn:${node.id}`} onClick={() => void advanceLearning(node)}>
                          {node.level === "explored" ? "Mark Practiced" : "Log Build Evidence → Advance"}
                        </StoryButton>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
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
                <input className="sanctum__input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Bench 225 lb, Read 12 Books, Ship V1" required />
              </label>
              <div className="shrine__attrs">
                <label className="shrine__field">
                  <span>Pillar</span>
                  <select className="sanctum__input" value={pillar} onChange={(e) => setPillar(e.target.value as QuestPillar)}>
                    {PILLARS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                </label>
                <label className="shrine__field">
                  <span>Unit</span>
                  <input className="sanctum__input" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="lbs, essays, hrs" />
                </label>
                <label className="shrine__field">
                  <span>Start</span>
                  <input className="sanctum__input" type="number" step="any" value={startValue} onChange={(e) => setStartValue(e.target.value)} />
                </label>
                <label className="shrine__field">
                  <span>Target</span>
                  <input className="sanctum__input" type="number" step="any" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} required />
                </label>
              </div>
              <label className="shrine__field">
                <span>1-Tap Step Size</span>
                <input className="sanctum__input" type="number" step="any" value={stepSize} onChange={(e) => setStepSize(e.target.value)} />
              </label>
              <StoryButton type="submit" variant="primary" disabled={busyId === "create" || !title.trim()}>
                {busyId === "create" ? "Planting Aim…" : "Plant Living Aim"}
              </StoryButton>
            </form>
          ) : null}

          <div className="shrine__rituals">
            {quests.map((q) => {
              const pct = Math.round(q.progressRatio * 100);
              return (
                <article key={q.id} className="shrine__quest">
                  <div className="shrine__quest-top">
                    <PlantSprite stage={q.stage} size={44} sway={false} />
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
                      icon={<GardenGlyph name="sparkle" size={15} />}
                      onClick={() => void handleLogStep(q)}
                    >
                      {busyId === q.id ? "Logging…" : `+${q.stepSize} ${q.unit}`}
                    </StoryButton>
                    <span className="shrine__muted">or mcp://manage_life_quests</span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="shrine__block" aria-label="Good Habits and Bad-Habit Thorns">
          <h3 className="shrine__heading">Daily Systems &amp; Thorn Alchemy</h3>
          <p className="shrine__muted">Good habits credit roots once per day; private bad-habit thorns are logged honestly without shame, and redirecting one transforms its Briar Imp into wildroses.</p>
          <div className="shrine__rituals">
            {habits.map((h) => (
              <article key={h.id} className="shrine__quest">
                <div className="shrine__choice-head">
                  <strong>{h.title}</strong>
                  <span className="shrine__tag">{h.polarity === "thorn" ? "Private Thorn" : "Daily Habit"}</span>
                </div>
                <span className="shrine__muted">
                  {h.polarity === "thorn"
                    ? `Composted ${h.compostedCount}× · Noticed ${h.noticedCount}× · ${h.pillar}`
                    : `Tended ${h.tendedCount}× · ${h.pillar}`}
                </span>
                <div className="shrine__quest-actions">
                  {h.polarity === "thorn" ? (
                    <>
                      <StoryButton size="sm" variant="water" disabled={busyId === `hab:${h.id}:composted`} onClick={() => void triggerHabit(h, "composted")}>
                        Redirect / Compost
                      </StoryButton>
                      <StoryButton size="sm" variant="paper" disabled={busyId === `hab:${h.id}:noticed`} onClick={() => void triggerHabit(h, "noticed")}>
                        Notice Honestly
                      </StoryButton>
                    </>
                  ) : (
                    <StoryButton size="sm" variant="primary" disabled={busyId === `hab:${h.id}:tended`} onClick={() => void triggerHabit(h, "tended")}>
                      Tend Today
                    </StoryButton>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </JournalDrawer>
  );
}
