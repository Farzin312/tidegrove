"use client";

/**
 * Live 3D Wayfarer Character Studio & Real-Life Regalia Wardrobe.
 * Opening this drawer activates the 3D close-up portrait camera so every
 * change updates your Wayfarer in real time beside the panel.
 */
import { useEffect, useRef, useState } from "react";
import {
  WAYFARER_CLOAKS,
  WAYFARER_FAMILIARS,
  WAYFARER_HEADGEAR,
  WAYFARER_TOOLS,
  applyArchetypePreset,
  type RealLifeUnlockKey,
  type RealLifeUnlockStatus,
  type WayfarerEmote,
  type WayfarerProfile,
} from "@/contracts/avatar";
import type { SanctuarySettings } from "@/contracts/quests";
import { JournalDrawer, StoryButton } from "@/components/ui/GardenPrimitives";
import {
  WayfarerAppearancePicker,
  WayfarerOriginPicker,
  WayfarerPresetPicker,
  WayfarerStudies,
} from "./WayfarerAppearancePicker";
import { sanctuaryApi } from "./SanctuaryModals";

export interface CharacterStudioDrawerProps {
  initialTab?: StudioTab;
  studioFocus: "face" | "outfit";
  onFocusChange: (frame: "face" | "outfit") => void;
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
  { kind: "lantern", label: "Raise item" },
  { kind: "celebrate", label: "Celebrate" },
];

type StudioTab = "look" | "origin" | "gear" | "unlocks";

export function CharacterStudioDrawer({
  initialTab = "look",
  studioFocus,
  onFocusChange,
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
  // Latest draft, readable synchronously by back-to-back handlers (e.g. a dragged color input).
  const draftRef = useRef<WayfarerProfile>(profile);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      onFocusChange(initialTab === "gear" ? "outfit" : "face");
      draftRef.current = profile;
      setDraft(profile);
      setError(null);
    } else {
      onDraftChange(null);
    }
  }, [open, profile, onDraftChange, initialTab, onFocusChange]);

  // Side effects (lifting the live 3D draft) happen outside the state updater so React
  // can safely re-run or batch updaters without notifying the parent mid-render.
  const commitDraft = (next: WayfarerProfile) => {
    draftRef.current = next;
    setDraft(next);
    onDraftChange(next);
  };

  const updateDraft = (patch: Partial<WayfarerProfile>) => {
    if (patch.tool || patch.cloakId || patch.familiar) onFocusChange("outfit");
    if (patch.headgear) onFocusChange("face");
    commitDraft({ ...draftRef.current, ...patch, customized: true });
  };

  const isUnlocked = (key?: RealLifeUnlockKey) => !key || Boolean(unlocks?.[key]?.unlocked);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await sanctuaryApi<{ settings: SanctuarySettings }>("/api/quests", {
        action: "update_settings",
        input: { wayfarer: { ...draftRef.current, customized: true } },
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
          <button type="button" className="studio-chip" onClick={() => onFocusChange(studioFocus === "face" ? "outfit" : "face")}>
            {studioFocus === "face" ? "Full outfit" : "Face"}
          </button>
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

        <div className="studio-tabs wf-studio-tabs" role="tablist" aria-label="Wayfarer customization sections">
          <button type="button" role="tab" className="studio-tab" aria-selected={tab === "look"} onClick={() => { setTab("look"); onFocusChange("face"); }}>
            Look
          </button>
          <button type="button" role="tab" className="studio-tab" aria-selected={tab === "origin"} onClick={() => setTab("origin")}>
            Origin
          </button>
          <button type="button" role="tab" className="studio-tab" aria-selected={tab === "gear"} onClick={() => { setTab("gear"); onFocusChange("outfit"); }}>
            Gear
          </button>
          <button type="button" role="tab" className="studio-tab" aria-selected={tab === "unlocks"} onClick={() => setTab("unlocks")}>
            Unlocks ({earnedCount}/{unlockList.length || 5})
          </button>
        </div>

        <section className="shrine__block" aria-label="Live Wayfarer actions and emotes">
          <span className="shrine__muted">Drag to turn. Pinch or scroll to zoom. Press R to centre.</span>
          <div className="studio-chip-row">
            {EMOTES.map((em) => (
              <button key={em.kind} type="button" className="studio-chip" onClick={() => {
                  if (em.kind === "lantern" || em.kind === "celebrate") onFocusChange("outfit");
                  onEmote(em.kind);
                }}>
                {em.label}
              </button>
            ))}
          </div>
        </section>

        {tab === "look" ? (
          <>
            <WayfarerStudies value={draft} onChange={updateDraft} />
            <section className="shrine__block">
              <h3 className="shrine__heading">Archetype Presets</h3>
              <WayfarerPresetPicker value={draft} onSelect={(arch) => commitDraft(applyArchetypePreset(draftRef.current, arch))} />
            </section>

            <section className="shrine__block">
              <label className="shrine__field">
                <span>Wayfarer Title</span>
                <input
                  className="sanctum__input"
                  maxLength={48}
                  value={draft.wayfarerTitle}
                  onChange={(e) => updateDraft({ wayfarerTitle: e.target.value })}
                  placeholder="Indigo Wind Mage"
                />
              </label>
            </section>

            <section className="shrine__block">
              <h3 className="shrine__heading">Appearance</h3>
              <WayfarerAppearancePicker value={draft} onChange={updateDraft} />
            </section>
          </>
        ) : null}

        {tab === "origin" ? (
          <section className="shrine__block" aria-label="Wayfarer backstory">
            <h3 className="shrine__heading">Where Your Story Begins</h3>
            <p className="shrine__muted">Choose the reason you came to Tidegrove. You can change it whenever it stops feeling true.</p>
            <WayfarerOriginPicker value={draft.origin} onChange={(origin) => updateDraft({ origin })} />
          </section>
        ) : null}

        {tab === "gear" ? (
          <>
            <section className="shrine__block">
              <h3 className="shrine__heading">Choose what to carry</h3>
              <div className="studio-grid-2">
                {WAYFARER_TOOLS.map((tool) => {
                  const unlocked = isUnlocked(tool.unlockKey);
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      className="shrine__choice"
                      aria-pressed={draft.tool === tool.id}
                      data-chosen={draft.tool === tool.id ? "true" : "false"}
                      disabled={!unlocked}
                      onClick={() => { updateDraft({ tool: tool.id }); onEmote("lantern"); }}
                    >
                      <span className="shrine__choice-head">
                        <strong>{tool.label}</strong>
                        {!unlocked ? <span className="shrine__tag">Locked</span> : draft.tool === tool.id ? <span aria-hidden="true">✓</span> : null}
                      </span>
                      <span className="shrine__muted">{!unlocked && tool.unlockKey ? unlocks?.[tool.unlockKey]?.requirement ?? tool.detail : tool.detail}</span>
                    </button>
                  );
                })}
              </div>
            </section>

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
              <h3 className="shrine__heading">Travelling familiar</h3>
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
              Grow your garden, look after yourself, or practise a skill to earn these keepsakes. Each one shows what to try next.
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
