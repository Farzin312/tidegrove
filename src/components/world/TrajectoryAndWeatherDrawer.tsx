"use client";

import { useMemo, useState } from "react";
import {
  simulateLifeTrajectory,
  type TrajectoryBaseline,
  type TrajectorySelection,
} from "@/contracts/trajectory";
import {
  WEATHER_CATALOG,
  type ActiveWeatherKind,
  type ResolvedWeather,
  type WeatherMood,
} from "@/contracts/weather";
import { JournalDrawer, StoryButton } from "@/components/ui/GardenPrimitives";

const WEATHER_OPTIONS: Array<{ id: WeatherMood; label: string; hint: string }> = [
  { id: "auto", label: "Auto (Follows Your Life)", hint: "Driven honestly by your 7-day Body Tide, Mind watering, Learning & time of day." },
  { id: "golden_sunbreak", label: WEATHER_CATALOG.golden_sunbreak.label, hint: "Honey sunbeams & fluttering butterflies." },
  { id: "sunlit_breeze", label: WEATHER_CATALOG.sunlit_breeze.label, hint: "Balanced warm meadow breeze & gliding clouds." },
  { id: "silver_sunshower", label: WEATHER_CATALOG.silver_sunshower.label, hint: "Sunlit rain streaks & shimmering pond ripples." },
  { id: "amber_twilight", label: WEATHER_CATALOG.amber_twilight.label, hint: "Cozy dusk lanterns, cottage glow & fireflies." },
  { id: "morning_mist", label: WEATHER_CATALOG.morning_mist.label, hint: "Dreamy pearl sea-mist for calm fallow rest." },
  { id: "starlit_aurora", label: WEATHER_CATALOG.starlit_aurora.label, hint: "Shimmering teal-gold ribbons over the observatory." },
];

export function TrajectoryAndWeatherDrawer({
  open,
  onClose,
  initialTab = "weather",
  weather,
  weatherOverride,
  onWeatherChange,
  baseline,
}: {
  open: boolean;
  onClose: () => void;
  initialTab?: "weather" | "trajectory";
  weather: ResolvedWeather;
  weatherOverride: WeatherMood;
  onWeatherChange: (mood: WeatherMood) => Promise<void>;
  baseline: TrajectoryBaseline;
}) {
  const [tab, setTab] = useState<"weather" | "trajectory">(initialTab);
  const [savingWeather, setSavingWeather] = useState(false);
  const [selection, setSelection] = useState<TrajectorySelection>({
    horizonDays: 90,
    weeklyWorkouts: 3,
    sleepHoursAvg: 7.5,
    weeklyIdeasWatered: 4,
    weeklyStudySessions: 3,
    weeklyThornRedirects: 3,
  });

  const projection = useMemo(
    () => simulateLifeTrajectory(baseline, selection),
    [baseline, selection],
  );

  const pickWeather = async (mood: WeatherMood) => {
    setSavingWeather(true);
    try {
      await onWeatherChange(mood);
    } finally {
      setSavingWeather(false);
    }
  };

  const activeWeatherPreview: ActiveWeatherKind =
    weatherOverride === "auto" ? weather.kind : weatherOverride;

  return (
    <JournalDrawer
      open={open}
      onClose={onClose}
      eyebrow="Living Atmosphere & Future Horizon"
      title={tab === "weather" ? "Weather Compass" : "Horizon Simulator"}
      closeLabel="Close Weather & Horizon"
    >
      <div className="shrine">
        <div className="shrine__attrs" role="tablist" aria-label="Weather and Horizon tabs">
          <StoryButton
            variant={tab === "weather" ? "primary" : "paper"}
            size="sm"
            role="tab"
            aria-selected={tab === "weather"}
            onClick={() => setTab("weather")}
          >
            Weather Compass
          </StoryButton>
          <StoryButton
            variant={tab === "trajectory" ? "sun" : "paper"}
            size="sm"
            role="tab"
            aria-selected={tab === "trajectory"}
            onClick={() => setTab("trajectory")}
          >
            Horizon Simulator
          </StoryButton>
        </div>

        {tab === "weather" ? (
          <section className="shrine__block" aria-label="Living weather settings">
            <div className="shrine__quest">
              <div className="shrine__quest-top">
                <img
                  src="/art/weather-compass.webp"
                  width={54}
                  height={54}
                  alt=""
                  className="spell-card__art"
                />
                <div className="shrine__quest-meta">
                  <strong>{weather.label}</strong>
                  <span className="shrine__muted">{weather.poeticLine}</span>
                  <span className="shrine__muted">{weather.reason}</span>
                </div>
              </div>
            </div>

            <div className="shrine__rituals">
              {WEATHER_OPTIONS.map((opt) => {
                const selected = weatherOverride === opt.id;
                const isLive = opt.id !== "auto" && activeWeatherPreview === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className="shrine__choice"
                    data-chosen={selected ? "true" : "false"}
                    disabled={savingWeather}
                    onClick={() => void pickWeather(opt.id)}
                  >
                    <span className="shrine__choice-head">
                      <strong>{opt.label}</strong>
                      {selected ? (
                        <span className="shrine__tag">Active</span>
                      ) : isLive ? (
                        <span className="shrine__tag">Current Sky</span>
                      ) : null}
                    </span>
                    <span className="shrine__muted">{opt.hint}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : (
          <section className="shrine__block" aria-label="Life trajectory what-if simulator">
            <p className="shrine__muted">
              Tune your real-life rhythms across Body, Mind, Learning Atlas &amp; Thorns to preview where your Tidegrove is heading.
            </p>

            <div className="shrine__quest-actions" role="group" aria-label="Simulation horizon">
              {([30, 90, 180] as const).map((days) => (
                <StoryButton
                  key={days}
                  size="sm"
                  variant={selection.horizonDays === days ? "primary" : "paper"}
                  onClick={() => setSelection((s) => ({ ...s, horizonDays: days }))}
                >
                  {days} Days
                </StoryButton>
              ))}
            </div>

            <div className="shrine__form">
              <label className="shrine__field">
                Tidemark movement: {selection.weeklyWorkouts} sessions / week
                <input
                  type="range"
                  min={0}
                  max={7}
                  step={1}
                  value={selection.weeklyWorkouts}
                  onChange={(e) => setSelection((s) => ({ ...s, weeklyWorkouts: Number(e.target.value) }))}
                />
              </label>
              <label className="shrine__field">
                Average sleep: {selection.sleepHoursAvg.toFixed(1)} hrs / night
                <input
                  type="range"
                  min={5}
                  max={9.5}
                  step={0.5}
                  value={selection.sleepHoursAvg}
                  onChange={(e) => setSelection((s) => ({ ...s, sleepHoursAvg: Number(e.target.value) }))}
                />
              </label>
              <label className="shrine__field">
                Idea Branch waterings: {selection.weeklyIdeasWatered} / week
                <input
                  type="range"
                  min={0}
                  max={12}
                  step={1}
                  value={selection.weeklyIdeasWatered}
                  onChange={(e) => setSelection((s) => ({ ...s, weeklyIdeasWatered: Number(e.target.value) }))}
                />
              </label>
              <label className="shrine__field">
                Learning Atlas sessions: {selection.weeklyStudySessions} / week
                <input
                  type="range"
                  min={0}
                  max={12}
                  step={1}
                  value={selection.weeklyStudySessions}
                  onChange={(e) => setSelection((s) => ({ ...s, weeklyStudySessions: Number(e.target.value) }))}
                />
              </label>
              <label className="shrine__field">
                Bad-habit thorns redirected: {selection.weeklyThornRedirects} / week
                <input
                  type="range"
                  min={0}
                  max={10}
                  step={1}
                  value={selection.weeklyThornRedirects}
                  onChange={(e) => setSelection((s) => ({ ...s, weeklyThornRedirects: Number(e.target.value) }))}
                />
              </label>
            </div>

            <div className="shrine__quest">
              <strong>Projected {projection.horizonDays}-Day Grove · {projection.projectedWeatherLabel}</strong>
              <p className="shrine__muted">{projection.storyline}</p>
              <div className="shrine__attrs">
                <div className="shrine__field">
                  <span>Body Tide</span>
                  <strong>{projection.bodyTideScore}%</strong>
                </div>
                <div className="shrine__field">
                  <span>Orchard Blooms</span>
                  <strong>{projection.projectedBlooms} trees</strong>
                </div>
                <div className="shrine__field">
                  <span>Sky Constellations</span>
                  <strong>{projection.projectedMasteredNodes} nodes</strong>
                </div>
                <div className="shrine__field">
                  <span>Habit Roots</span>
                  <strong>{projection.projectedHabitTier}</strong>
                </div>
              </div>
              <div className="shrine__quest-meta">
                <strong>Biggest Lever: {projection.biggestLever.factor} ({projection.biggestLever.shiftLabel})</strong>
                <span className="shrine__muted">{projection.biggestLever.why}</span>
                <span className="shrine__muted">{projection.honestCaveat}</span>
              </div>
              <StoryButton
                size="sm"
                variant="sun"
                onClick={() => void pickWeather(projection.projectedWeather)}
              >
                Preview {projection.projectedWeatherLabel} Sky Now
              </StoryButton>
            </div>
          </section>
        )}
      </div>
    </JournalDrawer>
  );
}
