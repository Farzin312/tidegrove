"use client";

/**
 * Live 3D Wayfarer Character Studio & Real-Life Regalia Wardrobe.
 * Opening this drawer activates the 3D close-up portrait camera so every
 * change updates your Wayfarer in real time beside the panel.
 */
import { useEffect, useState } from "react";
import {
  WAYFARER_ARCHETYPES,
  WAYFARER_CLOAKS,
  WAYFARER_FAMILIARS,
  WAYFARER_HAIR_COLORS,
  WAYFARER_HAIR_STYLES,
  WAYFARER_HEADGEAR,
  WAYFARER_SKIN_TONES,
  WAYFARER_TOOLS,
  type RealLifeUnlockKey,
  type RealLifeUnlockStatus,
  type WayfarerEmote,
  type WayfarerProfile,
} from "@/contracts/avatar";
import type { SanctuarySettings } from "@/contracts/quests";
import { JournalDrawer, StoryButton } from "@/components/ui/GardenPrimitives";
import { sanctuaryApi } from "./SanctuaryModals";

export interface CharacterStudioDrawerProps {
  open: boolean;
  onClose: () => void;
  profile: WayfarerProfile;
  unlocks: Record<RealLifeUnlockKey, RealLifeUnlockStatus> | null;
  onDraftChange: (draft: WayfarerProfile | null) => void;
  onSaved: (settings: SanctuarySettings) => void;
  onEmote: (kind: WayfarerEmote) => void;
}

const EMOTES: Array<{ kind: WayfarerEmote; label: string }> = [
  { kind: "wave", label: "Wave (V)" },
  { kind: "reflect", label: "Sit & Reflect" },
  { kind: "lantern", label: "Raise Lantern" },
  { kind: "celebrate", label: "Celebrate" },
];

type StudioTab = "look" | "gear" | "unlocks";

export function CharacterStudioDrawer({
  open,
  onClose,
  profile,
  unlocks,
  onDraftChange,
  onSaved,
  onEmote,
}: CharacterStudioDrawerProps) {
  const [tab, setTab] = useState<StudioTab>("look");
  const [draft, setDraft] = useState<WayfarerProfile>(profile);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(profile);
      setError(null);
    } else {
      onDraftChange(null);
    }
  }, [open, profile, onDraftChange]);

  const updateDraft = (patch: Partial<WayfarerProfile>) => {
    setDraft((cur) => {
      const next = { ...cur, ...patch, customized: true };
      onDraftChange(next);
      return next;
    });
  };

  const isUnlocked = (key?: RealLifeUnlockKey) => !key || Boolean(unlocks?.[key]?.unlocked);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await sanctuaryApi<{ settings: SanctuarySettings }>("/api/quests", {
        action: "update_settings",
        input: { wayfarer: { ...draft, customized: true } },
      });
      onDraftChange(null);
      onSaved(res.settings);
      onEmote("celebrate");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save Wayfarer profile.");
    } finally {
      setSaving(false);
    }
  };

  const unlockList = unlocks ? Object.values(unlocks) : [];
  const earnedCount = unlockList.filter((u) => u.unlocked).length;

  return (
    <JournalDrawer
      open={open}
      onClose={() => {
        onDraftChange(null);
        onClose();
      }}
      eyebrow="Live 3D Character Studio"
      title={draft.wayfarerTitle || "Your Wayfarer"}
      lead={<img src="/art/hud-wayfarer.webp" width={40} height={40} alt="" />}
      width={440}
      clearBackdrop
      footer={
        <div className="studio-foot">
          <StoryButton
            variant="paper"
            size="sm"
            onClick={() => {
              onDraftChange(null);
              onClose();
            }}
          >
            Cancel
          </StoryButton>
          <StoryButton variant="primary" size="sm" disabled={saving} onClick={() => void handleSave()}>
            {saving ? "Saving…" : "Save Wayfarer"}
          </StoryButton>
        </div>
      }
    >
      <div className="shrine">
        {error ? (
          <p className="shrine__error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="studio-tabs" role="tablist" aria-label="Wayfarer customization sections">
          <button type="button" role="tab" className="studio-tab" aria-selected={tab === "look"} onClick={() => setTab("look")}>
            Look &amp; Archetype
          </button>
          <button type="button" role="tab" className="studio-tab" aria-selected={tab === "gear"} onClick={() => setTab("gear")}>
            Cloak &amp; Companion
          </button>
          <button type="button" role="tab" className="studio-tab" aria-selected={tab === "unlocks"} onClick={() => setTab("unlocks")}>
            Real-Life Unlocks ({earnedCount}/{unlockList.length || 5})
          </button>
        </div>

        <section className="shrine__block" aria-label="Live Wayfarer actions and emotes">
          <span className="shrine__muted">Drag the 3D scene to spin your Wayfarer live, or test an animation:</span>
          <div className="studio-chip-row">
            {EMOTES.map((em) => (
              <button key={em.kind} type="button" className="studio-chip" onClick={() => onEmote(em.kind)}>
                {em.label}
              </button>
            ))}
          </div>
        </section>

        {tab === "look" ? (
          <>
            <section className="shrine__block">
              <h3 className="shrine__heading">Archetype Presets</h3>
              <div className="studio-grid-2">
                {WAYFARER_ARCHETYPES.map((arch) => (
                  <button
                    key={arch.id}
                    type="button"
                    className="shrine__choice"
                    data-chosen={draft.archetypeId === arch.id ? "true" : "false"}
                    onClick={() => updateDraft({ ...arch.profile, skinTone: draft.skinTone })}
                  >
                    <strong>{arch.name}</strong>
                    <span className="shrine__muted">{arch.tagline}</span>
                  </button>
                ))}
              </div>
            </section>

            <section className="shrine__block">
              <label className="shrine__field">
                <span>Wayfarer Title</span>
                <input
                  className="sanctum__input"
                  maxLength={48}
                  value={draft.wayfarerTitle}
                  onChange={(e) => updateDraft({ wayfarerTitle: e.target.value })}
                  placeholder="Meadow Botanist"
                />
              </label>

              <div className="shrine__field">
                <span>Skin Tone</span>
                <div className="studio-swatches">
                  {WAYFARER_SKIN_TONES.map((tone) => (
                    <button
                      key={tone.id}
                      type="button"
                      className="studio-swatch"
                      title={tone.label}
                      aria-label={tone.label}
                      aria-pressed={draft.skinTone === tone.hex}
                      style={{ backgroundColor: tone.hex }}
                      onClick={() => updateDraft({ skinTone: tone.hex })}
                    />
                  ))}
                </div>
              </div>

              <div className="shrine__field">
                <span>Hair Style</span>
                <div className="studio-chip-row">
                  {WAYFARER_HAIR_STYLES.map((hs) => (
                    <button
                      key={hs.id}
                      type="button"
                      className="studio-chip"
                      aria-pressed={draft.hairStyle === hs.id}
                      onClick={() => updateDraft({ hairStyle: hs.id })}
                    >
                      {hs.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="shrine__field">
                <span>Hair Color</span>
                <div className="studio-swatches">
                  {WAYFARER_HAIR_COLORS.map((hc) => (
                    <button
                      key={hc.id}
                      type="button"
                      className="studio-swatch"
                      title={hc.label}
                      aria-label={hc.label}
                      aria-pressed={draft.hairColor === hc.hex}
                      style={{ backgroundColor: hc.hex }}
                      onClick={() => updateDraft({ hairColor: hc.hex })}
                    />
                  ))}
                </div>
              </div>
            </section>
          </>
        ) : null}

        {tab === "gear" ? (
          <>
            <section className="shrine__block">
              <h3 className="shrine__heading">Cloak Fabric</h3>
              <div className="studio-grid-2">
                {WAYFARER_CLOAKS.map((cloak) => {
                  const unlocked = isUnlocked(cloak.unlockKey);
                  return (
                    <button
                      key={cloak.id}
                      type="button"
                      className="shrine__choice"
                      data-chosen={draft.cloakId === cloak.id ? "true" : "false"}
                      disabled={!unlocked}
                      onClick={() => updateDraft({ cloakId: cloak.id })}
                    >
                      <span className="shrine__choice-head">
                        <span className="studio-dot" style={{ backgroundColor: cloak.primaryHex }} aria-hidden="true" />
                        <strong>{cloak.label}</strong>
                        {!unlocked ? <span className="shrine__tag">Locked</span> : null}
                      </span>
                      {!unlocked && cloak.unlockKey && unlocks?.[cloak.unlockKey] ? (
                        <span className="shrine__muted">{unlocks[cloak.unlockKey].progressText}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="shrine__block">
              <h3 className="shrine__heading">Headgear &amp; Crown</h3>
              <div className="studio-chip-row">
                {WAYFARER_HEADGEAR.map((hg) => {
                  const unlocked = isUnlocked(hg.unlockKey);
                  return (
                    <button
                      key={hg.id}
                      type="button"
                      className="studio-chip"
                      aria-pressed={draft.headgear === hg.id}
                      disabled={!unlocked}
                      title={!unlocked && hg.unlockKey && unlocks?.[hg.unlockKey] ? unlocks[hg.unlockKey].requirement : hg.label}
                      onClick={() => updateDraft({ headgear: hg.id })}
                    >
                      {hg.label}
                      {!unlocked ? " · Locked" : ""}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="shrine__block">
              <h3 className="shrine__heading">Carried Tool</h3>
              <div className="shrine__rituals">
                {WAYFARER_TOOLS.map((tool) => {
                  const unlocked = isUnlocked(tool.unlockKey);
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      className="shrine__choice"
                      data-chosen={draft.tool === tool.id ? "true" : "false"}
                      disabled={!unlocked}
                      onClick={() => updateDraft({ tool: tool.id })}
                    >
                      <span className="shrine__choice-head">
                        <strong>{tool.label}</strong>
                        {!unlocked ? <span className="shrine__tag">Real-Life Unlock</span> : null}
                      </span>
                      <span className="shrine__muted">{tool.detail}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="shrine__block">
              <h3 className="shrine__heading">Shoulder AI Familiar</h3>
              <div className="studio-grid-2">
                {WAYFARER_FAMILIARS.map((fam) => (
                  <button
                    key={fam.id}
                    type="button"
                    className="shrine__choice"
                    data-chosen={draft.familiar === fam.id ? "true" : "false"}
                    onClick={() => updateDraft({ familiar: fam.id })}
                  >
                    <span className="shrine__choice-head">
                      <img src={fam.art} width={28} height={28} alt="" />
                      <strong>{fam.label}</strong>
                    </span>
                    <span className="shrine__muted">{fam.role}</span>
                  </button>
                ))}
              </div>
            </section>
          </>
        ) : null}

        {tab === "unlocks" ? (
          <section className="shrine__block" aria-label="Real-life progression milestones">
            <p className="shrine__muted">
              Nothing in Tidegrove is bought with fake clicks. Every prestige garment, tool, and flight wing unlocks strictly from verified real-life actions across Ideas, Body Tide, Learning Atlas, and Habits.
            </p>
            <div className="shrine__rituals">
              {unlockList.map((u) => (
                <article key={u.key} className="shrine__quest">
                  <div className="shrine__choice-head">
                    <strong>{u.rewardLabel}</strong>
                    <span className="shrine__tag">{u.unlocked ? "Unlocked" : u.progressText}</span>
                  </div>
                  <span className="shrine__muted">{u.requirement}</span>
                  <span className="shrine__bar" aria-hidden="true">
                    <span className="shrine__bar-fill" style={{ width: `${Math.round(u.ratio * 100)}%` }} />
                  </span>
                </article>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </JournalDrawer>
  );
}
