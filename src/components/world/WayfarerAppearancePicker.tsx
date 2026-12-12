"use client";

/**
 * Shared Wayfarer creation & editing controls.
 * Used by the registration screen and the live 3D Character Studio so both surfaces
 * offer the same presets, appearance options, and backstory with identical behavior.
 */
import { useId } from "react";
import {
  WAYFARER_ARCHETYPES,
  WAYFARER_CLOAKS,
  WAYFARER_EYE_COLORS,
  WAYFARER_HAIR_COLORS,
  WAYFARER_HAIR_STYLES,
  WAYFARER_ORIGIN_IDS,
  WAYFARER_PRESENTATIONS,
  WAYFARER_SKIN_TONES,
  findSwatch,
  normalizeHexColor,
  sameHexColor,
  type WayfarerArchetype,
  type WayfarerOriginId,
  type WayfarerProfile,
  type WayfarerSwatch,
} from "@/contracts/avatar";
import { ORIGINS } from "@/contracts/origins";
import "./wayfarer-picker.css";

type Patch = Partial<WayfarerProfile>;

const STUDIES = [
  { presentation: "male", skinTone: "#E6B98E", hairStyle: "windswept", hairColor: "#1E1B2E", eyeColor: "#AD6E28", title: "Night wind" },
  { presentation: "female", skinTone: "#A96C49", hairStyle: "long_flow", hairColor: "#C8CCD4", eyeColor: "#217E7A", title: "Moon tide" },
  { presentation: "neutral", skinTone: "#69432E", hairStyle: "curly_crown", hairColor: "#482B22", eyeColor: "#6E5BA8", title: "Ember sky" },
] as const;

export function WayfarerStudies({ value, onChange }: { value: WayfarerProfile; onChange: (patch: Patch) => void }) {
  return <div className="wf-section">
    <h3 className="wf-section__title">Portrait collection</h3>
    <div className="wf-studies">
      {STUDIES.map(({ title, ...look }) => <button type="button" key={title} className="wf-study"
        aria-pressed={look.presentation === value.presentation && look.hairStyle === value.hairStyle &&
          sameHexColor(value.hairColor, look.hairColor) && sameHexColor(value.skinTone, look.skinTone) &&
          sameHexColor(value.eyeColor, look.eyeColor) && value.cloakId === "cobalt_indigo" && value.headgear === "none"}
        onClick={() => onChange({ ...look, cloakId: "cobalt_indigo", headgear: "none" })}>
        <img src={"/art/starfall/wayfarers/" + look.presentation + ".webp"} alt="" />
        {title}
      </button>)}
    </div>
    <p className="wf-note">Choose a portrait for your face, hair and cloak. You can change the details later.</p>
  </div>;
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

/* ------------------------------------------------------------------------- */
/* Presets                                                                    */
/* ------------------------------------------------------------------------- */

export function WayfarerPresetPicker({
  value,
  onSelect,
}: {
  value: WayfarerProfile;
  onSelect: (archetype: WayfarerArchetype) => void;
}) {
  return (
    <div className="wf-presets-wrap">
    <div className="wf-presets" role="group" aria-label="Archetype presets">
      {WAYFARER_ARCHETYPES.map((arch, index) => {
        const cloak = WAYFARER_CLOAKS.find((c) => c.id === arch.profile.cloakId);
        return (
          <button
            key={arch.id}
            type="button"
            className="wf-preset"
            aria-pressed={value.archetypeId === arch.id}
            onClick={() => onSelect(arch)}
          >
            <span className="wf-preset__head">
              <span className="wf-preset__numeral" aria-hidden="true">
                {ROMAN[index] ?? index + 1}
              </span>
              <span className="wf-preset__name">{arch.name}</span>
              <span className="wf-preset__palette" aria-hidden="true">
                <span className="wf-dot" style={{ backgroundColor: arch.profile.hairColor }} />
                {cloak ? <span className="wf-dot" style={{ backgroundColor: cloak.primaryHex }} /> : null}
              </span>
            </span>
            <span className="wf-preset__desc">{arch.tagline}</span>
          </button>
        );
      })}
    </div>
    <p className="wf-note">Presets swap hair, cloak and gear. Your skin tone, presentation, eyes and backstory stay yours.</p>
    </div>
  );
}

/* ------------------------------------------------------------------------- */
/* Appearance                                                                 */
/* ------------------------------------------------------------------------- */

function SwatchField({
  label,
  swatches,
  value,
  customLabel,
  allowCustom,
  onPick,
}: {
  label: string;
  swatches: readonly WayfarerSwatch[];
  value: string | undefined;
  customLabel?: string;
  allowCustom?: boolean;
  onPick: (hex: string) => void;
}) {
  const labelId = useId();
  const named = findSwatch(swatches, value);
  const isCustom = Boolean(value) && !named;
  const current = normalizeHexColor(value) ?? swatches[0]?.hex ?? "#000000";
  return (
    <div className="wf-field">
      <div className="wf-field__head">
        <span className="wf-label" id={labelId}>
          {label}
        </span>
        <span className="wf-field__value">
          {named ? named.label : isCustom ? (
            <>
              Custom <span className="wf-hex">{current}</span>
            </>
          ) : null}
        </span>
      </div>
      <div className="wf-swatches" role="group" aria-labelledby={labelId}>
        {swatches.map((swatch) => (
          <button
            key={swatch.id}
            type="button"
            className="wf-swatch"
            title={swatch.label}
            aria-label={swatch.label}
            aria-pressed={sameHexColor(value, swatch.hex)}
            style={{ backgroundColor: swatch.hex }}
            onClick={() => onPick(swatch.hex)}
          />
        ))}
        {allowCustom ? (
          <span className="wf-custom" data-active={isCustom ? "true" : "false"}>
            <input
              type="color"
              className="wf-custom__input"
              aria-label={customLabel ?? `Custom ${label.toLowerCase()}`}
              title={customLabel ?? `Custom ${label.toLowerCase()}`}
              value={current.toLowerCase()}
              onChange={(event) => {
                const hex = normalizeHexColor(event.target.value);
                if (hex) onPick(hex);
              }}
            />
            <span className="wf-custom__mark" aria-hidden="true">
              +
            </span>
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function WayfarerAppearancePicker({
  value,
  onChange,
}: {
  value: WayfarerProfile;
  onChange: (patch: Patch) => void;
}) {
  const presentationLabel = useId();
  const hairStyleLabel = useId();
  const presentation = value.presentation ?? "neutral";

  return (
    <div className="wf-picker">
      <div className="wf-field">
        <span className="wf-label" id={presentationLabel}>
          Presentation
        </span>
        <div className="wf-presentations" role="group" aria-labelledby={presentationLabel}>
          {WAYFARER_PRESENTATIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className="wf-option"
              aria-pressed={presentation === option.id}
              onClick={() => onChange({ presentation: option.id })}
            >
              <span className="wf-option__label">{option.label}</span>
              <span className="wf-option__detail">{option.detail}</span>
            </button>
          ))}
        </div>
      </div>

      <SwatchField
        label="Skin tone"
        swatches={WAYFARER_SKIN_TONES}
        value={value.skinTone}
        onPick={(hex) => onChange({ skinTone: hex })}
      />

      <div className="wf-field">
        <span className="wf-label" id={hairStyleLabel}>
          Hair style
        </span>
        <div className="wf-chips" role="group" aria-labelledby={hairStyleLabel}>
          {WAYFARER_HAIR_STYLES.map((style) => (
            <button
              key={style.id}
              type="button"
              className="wf-chip"
              aria-pressed={value.hairStyle === style.id}
              onClick={() => onChange({ hairStyle: style.id })}
            >
              {style.label}
            </button>
          ))}
        </div>
      </div>

      <SwatchField
        label="Hair color"
        swatches={WAYFARER_HAIR_COLORS}
        value={value.hairColor}
        allowCustom
        customLabel="Choose a custom hair color"
        onPick={(hex) => onChange({ hairColor: hex })}
      />

      <SwatchField
        label="Eye color"
        swatches={WAYFARER_EYE_COLORS}
        value={value.eyeColor ?? WAYFARER_EYE_COLORS[0]?.hex}
        allowCustom
        customLabel="Choose a custom eye color"
        onPick={(hex) => onChange({ eyeColor: hex })}
      />
    </div>
  );
}

/* ------------------------------------------------------------------------- */
/* Backstory                                                                  */
/* ------------------------------------------------------------------------- */

export function WayfarerOriginPicker({
  value,
  onChange,
}: {
  value: WayfarerOriginId | undefined;
  onChange: (origin: WayfarerOriginId) => void;
}) {
  return (
    <div className="wf-origins" role="group" aria-label="Backstory">
      {WAYFARER_ORIGIN_IDS.map((id, index) => {
        const origin = ORIGINS[id];
        return (
          <button
            key={id}
            type="button"
            className="wf-origin"
            aria-pressed={value === id}
            onClick={() => onChange(id)}
          >
            <span className="wf-origin__numeral" aria-hidden="true">
              {ROMAN[index]}
            </span>
            <span className="wf-origin__body">
              <span className="wf-origin__title">{origin.title}</span>
              <span className="wf-origin__opening">{origin.opening}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------------- */
/* Summary plate (used where no live 3D preview exists)                      */
/* ------------------------------------------------------------------------- */

export function WayfarerSummary({ value }: { value: WayfarerProfile }) {
  const cloak = WAYFARER_CLOAKS.find((c) => c.id === value.cloakId);
  const presentation = WAYFARER_PRESENTATIONS.find((p) => p.id === (value.presentation ?? "neutral"));
  const hairStyle = WAYFARER_HAIR_STYLES.find((s) => s.id === value.hairStyle);
  const origin = value.origin ? ORIGINS[value.origin] : null;
  const palette: Array<{ label: string; hex: string | undefined }> = [
    { label: "Skin", hex: value.skinTone },
    { label: "Hair", hex: value.hairColor },
    { label: "Eyes", hex: value.eyeColor ?? WAYFARER_EYE_COLORS[0]?.hex },
    { label: "Cloak", hex: cloak?.primaryHex },
  ];
  return (
    <div className="wf-summary">
      <span className="wf-summary__palette" aria-hidden="true">
        {palette.map((p) => (
          <span key={p.label} className="wf-summary__chip" style={{ backgroundColor: p.hex }} />
        ))}
      </span>
      <span className="wf-summary__text">
        <span className="wf-summary__title">{value.wayfarerTitle || "Your Wayfarer"}</span>
        <span className="wf-summary__meta">
          {[presentation?.label, hairStyle?.label, cloak?.label].filter(Boolean).join(" · ")}
        </span>
        {origin ? <span className="wf-summary__origin">{origin.title}</span> : null}
      </span>
    </div>
  );
}
