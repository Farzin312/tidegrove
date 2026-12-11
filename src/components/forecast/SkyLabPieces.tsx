"use client";

/** Small presentational pieces for Bramble's Sky Lab. Styling lives in ./skylab.css. */
import type { CSSProperties } from "react";
import type { EvidenceSourceTag, IdeaSummaryView, OrdinalBand, ScenarioRunRecord, WeatherCoverageSummary, WeatherRating } from "@/contracts/types";
import { GardenGlyph, PlantSprite } from "@/components/art/GardenSprites";
import { StoryButton } from "@/components/ui/GardenPrimitives";

type Vars = CSSProperties & Record<`--${string}`, string | number>;
export type Forecast = ScenarioRunRecord & { coverage: WeatherCoverageSummary; ideaTitle: string };
export interface CompareSide { idea: IdeaSummaryView; latestScenario: Forecast | null }
export type RowField = { label: string; max: number };

export const BANDS: Record<OrdinalBand, string> = { strong: "Strong", mixed: "Mixed", stretch: "Stretch", unknown: "Unknown" };
export const EVIDENCE: Record<EvidenceSourceTag, string> = { from_notes: "From Notes", general_knowledge: "General Knowledge", speculation: "Speculation" };
export const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;
export const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

/** Decorative hero weather: beams for tailwinds, rain for storm clouds, crystals for frost. Stilled in quiet mode by skylab.css. */
export function WeatherLayer({ tailwinds, storms, frost }: { tailwinds: number; storms: number; frost: number }) {
  return (
    <div className="sky-weather" aria-hidden="true">
      {tailwinds > 0 ? [0, 1, 2].map((i) => <span key={i} className="sky-weather__beam" style={{ "--i": i } as Vars} />) : null}
      {storms > 0 ? Array.from({ length: 14 }, (_, i) => <span key={i} className="sky-weather__drop" style={{ "--x": `${(i * 37 + 9) % 100}%`, "--delay": `${-((i * 0.43) % 1.9)}s` } as Vars} />) : null}
      {frost > 0 ? Array.from({ length: 7 }, (_, i) => (
        <span key={i} className="sky-weather__frost anim-twinkle" style={{ "--x": `${(i * 29 + 6) % 92}%`, "--y": `${8 + ((i * 17) % 44)}%`, "--anim-delay": `${-i * 0.6}s`, "--anim-duration": "4.2s" } as Vars}>
          <GardenGlyph name="sparkle" size={12 + (i % 3) * 4} />
        </span>
      )) : null}
    </div>
  );
}

export function BandChip({ band, evidence }: { band: OrdinalBand; evidence?: EvidenceSourceTag }) {
  return (
    <span className="sky-chips">
      <span className="sky-band" data-band={band}>{BANDS[band]}</span>
      {evidence && band !== "unknown" ? <span className="sky-tag">{EVIDENCE[evidence]}</span> : null}
    </span>
  );
}

export function CoverageMeter({ coverage }: { coverage: WeatherCoverageSummary }) {
  const { ratedCount, totalCount } = coverage;
  if (totalCount === 0) return <p className="sky-hint">No rubric dimensions were recorded for this run, so nothing is scored.</p>;
  return (
    <div className="sky-coverage">
      <div className="sky-coverage__bar" role="meter" aria-label="Rubric coverage" aria-valuemin={0} aria-valuemax={totalCount} aria-valuenow={ratedCount} aria-valuetext={`${ratedCount} of ${totalCount} dimensions rated`}>
        {Array.from({ length: totalCount }, (_, i) => <span key={i} data-rated={i < ratedCount || undefined} />)}
      </div>
      <p><strong>{ratedCount} of {totalCount}</strong> dimensions rated — unknowns stay honest, never zeroed!</p>
    </div>
  );
}

export function Ratings({ ratings }: { ratings: WeatherRating[] }) {
  return (
    <ul role="list" className="sky-ratings">
      {ratings.map((rating) => (
        <li key={rating.dimension}>
          <span className="sky-ratings__name">{rating.dimension}</span>
          <BandChip band={rating.band} evidence={rating.evidenceTag} />
          {rating.rationale ? <p>{rating.rationale}</p> : null}
        </li>
      ))}
    </ul>
  );
}

export const Bullets = ({ items, empty }: { items: string[]; empty: string }) =>
  items.length > 0 ? <ul className="sky-bullets">{items.map((item, i) => <li key={i}>{item}</li>)}</ul> : <p className="sky-hint">{empty}</p>;

/** Editable rows of short fields (storm clouds, experiments). Rows stay in the draft, so nothing typed is lost. */
export function RowsEditor({ legend, fields, rows, addLabel, onChange }: { legend: string; fields: RowField[]; rows: string[][]; addLabel: string; onChange: (rows: string[][]) => void }) {
  return (
    <fieldset className="sky-rows">
      <legend>{legend}</legend>
      {rows.map((row, r) => (
        <div key={r} className="sky-rows__row" role="group" aria-label={`${legend} ${r + 1}`}>
          {fields.map((field, c) => (
            <label key={field.label} className="sky-field">{field.label}<input value={row[c]} maxLength={field.max} onChange={(event) => onChange(rows.map((old, i) => (i === r ? old.map((v, j) => (j === c ? event.target.value : v)) : old)))} /></label>
          ))}
          <StoryButton variant="ghost" size="sm" onClick={() => onChange(rows.filter((_, i) => i !== r))}>Remove</StoryButton>
        </div>
      ))}
      <StoryButton variant="paper" size="sm" onClick={() => onChange([...rows, fields.map(() => "")])}>{addLabel}</StoryButton>
    </fieldset>
  );
}

export function CompareCard({ side }: { side: CompareSide }) {
  const { idea, latestScenario: run } = side;
  return (
    <article className="sky-card">
      <header className="sky-card__head">
        <PlantSprite stage={idea.growthStage} size={52} sway={false} isPrivateGreenhouse={!idea.privacy.clientReadable} authorship={idea.authorship} />
        <h3>{idea.title}</h3>
      </header>
      {run ? (
        <>
          <p className="sky-hint">{run.title} · rated by {run.raterLabel} · {day(run.createdAt)}</p>
          <CoverageMeter coverage={run.coverage} />
          <p>{count(run.tailwinds.length, "tailwind")} · {count(run.stormClouds.length, "storm cloud")} · {count(run.frostConstraints.length, "frost constraint")}</p>
          <Ratings ratings={run.ratings} />
        </>
      ) : <p className="sky-hint">No weather pre-mortem yet. Nothing is assumed in its place.</p>}
    </article>
  );
}
