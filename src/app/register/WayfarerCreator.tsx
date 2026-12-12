import dynamic from "next/dynamic";
import { useState } from "react";
import {
  WAYFARER_CLOAKS,
  WAYFARER_FAMILIARS,
  WAYFARER_HEADGEAR,
  WAYFARER_TOOLS,
  applyArchetypePreset,
  type WayfarerProfile,
} from "@/contracts/avatar";
import {
  WayfarerAppearancePicker,
  WayfarerOriginPicker,
  WayfarerPresetPicker,
  WayfarerSummary,
  WayfarerStudies,
} from "@/components/world/WayfarerAppearancePicker";

const WayfarerPortrait = dynamic(() => import("@/components/world/WayfarerPortrait").then(module => module.WayfarerPortrait), { ssr: false });

const STARTER_CLOAKS = WAYFARER_CLOAKS.filter((c) => !c.unlockKey);
const STARTER_HEADGEAR = WAYFARER_HEADGEAR.filter((h) => !h.unlockKey);
const STARTER_TOOLS = WAYFARER_TOOLS.filter((t) => !t.unlockKey);

function GearChoices<T extends string>({ label, items, selected, choose }: {
  label: string;
  items: ReadonlyArray<{ id: T; label: string }>;
  selected: T;
  choose: (id: T) => void;
}) {
  return <div className="wf-field" role="group" aria-label={label}>
    <span className="wf-label">{label}</span>
    <div className="wf-chips">
      {items.map(({ id, label }) => (
        <button type="button" className="wf-chip" key={id}
          aria-pressed={id === selected} onClick={() => choose(id)}>
          {label}
        </button>
      ))}
    </div>
  </div>;
}

export function WayfarerCreator({ wayfarer, onChange }: {
  wayfarer: WayfarerProfile;
  onChange: (next: WayfarerProfile) => void;
}) {
  const [showGear, setShowGear] = useState(false);
  function updateWayfarer(patch: Partial<WayfarerProfile>) {
    onChange({ ...wayfarer, ...patch, customized: true });
  }

  return (
    <div className="auth-creator" role="group" aria-labelledby="register-wayfarer-heading">
      <div className="auth-creator__head">
        <h2 id="register-wayfarer-heading" className="auth-creator__title">1. Your Wayfarer</h2>
        <a className="auth-skip" href="#register-name">Skip to account</a>
      </div>

      <WayfarerPortrait profile={wayfarer} gear={showGear} />
      <WayfarerStudies value={wayfarer} onChange={updateWayfarer} />
      <WayfarerSummary value={wayfarer} />

      <details className="auth-customize">
        <summary>More looks and colours</summary>
        <section className="wf-section" aria-labelledby="register-presets-heading">
          <h3 id="register-presets-heading" className="wf-section__title">Begin from a preset</h3>
          <WayfarerPresetPicker
            value={wayfarer}
            onSelect={(arch) => onChange(applyArchetypePreset(wayfarer, arch))}
          />
        </section>

        <section className="wf-section" aria-labelledby="register-look-heading">
          <h3 id="register-look-heading" className="wf-section__title">Appearance</h3>
          <WayfarerAppearancePicker value={wayfarer} onChange={updateWayfarer} />
        </section>
      </details>

      <section className="wf-section" aria-labelledby="register-origin-heading">
        <h3 id="register-origin-heading" className="wf-section__title">Where your story begins</h3>
        <p className="wf-section__lead">Why did you come to Tidegrove? You can change your story in the Wayfarer studio.</p>
        <WayfarerOriginPicker value={wayfarer.origin} onChange={(origin) => updateWayfarer({ origin })} />
      </section>

      <section className="wf-section" aria-labelledby="register-gear-heading">
        <div className="auth-creator__head">
          <h3 id="register-gear-heading" className="wf-section__title">Starter gear</h3>
          <button
            type="button"
            className="auth-chip"
            aria-expanded={showGear}
            aria-controls="register-gear-panel"
            onClick={() => setShowGear((v) => !v)}
          >
            {showGear ? "Hide gear" : "Choose gear"}
          </button>
        </div>

        {showGear ? (
          <div id="register-gear-panel" className="wf-picker">
            <GearChoices label="Starter cloak" items={STARTER_CLOAKS}
              selected={wayfarer.cloakId} choose={cloakId => updateWayfarer({ cloakId })} />
            <GearChoices label="Headgear" items={STARTER_HEADGEAR}
              selected={wayfarer.headgear} choose={headgear => updateWayfarer({ headgear })} />
            <GearChoices label="Carried tool" items={STARTER_TOOLS}
              selected={wayfarer.tool} choose={tool => updateWayfarer({ tool })} />
            <GearChoices label="Shoulder companion" items={WAYFARER_FAMILIARS}
              selected={wayfarer.familiar} choose={familiar => updateWayfarer({ familiar })} />
          </div>
        ) : null}
      </section>

      <p className="auth-hint">
        You can change your outfit and companion on the island. Your garden and lessons unlock more choices.
      </p>
    </div>
  );
}
