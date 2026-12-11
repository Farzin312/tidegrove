"use client";

/**
 * Tidegrove Living Archipelago Sea Chart & Drift Spirits Drawer.
 * Sail your Wooden Sky-Skiff (or fly your earned Cloud-Glider) across
 * Hearth Isle, Tidemark Cove, Atlas Sky-Spire, Wildrose Hollow, and custom
 * User-Founded Idea-Cluster Islands — and confront active real-life Drift Spirits.
 */
import { useState } from "react";
import type { FormEvent } from "react";
import {
  buildArchipelago,
  selectIslandIdeas,
  type ArchipelagoIsland,
  type CustomIslandSpec,
  type IslandBiomeId,
  type TravelVessel,
} from "@/contracts/archipelago";
import type { RealLifeUnlockKey, RealLifeUnlockStatus } from "@/contracts/avatar";
import type { DriftEncounter } from "@/contracts/encounters";
import type { SanctuarySettings } from "@/contracts/quests";
import type { IdeaSummaryView } from "@/contracts/types";
import { JournalDrawer, StoryButton } from "@/components/ui/GardenPrimitives";
import { sanctuaryApi } from "./SanctuaryModals";

export interface ArchipelagoDrawerProps {
  open: boolean;
  onClose: () => void;
  settings: SanctuarySettings;
  ideas: IdeaSummaryView[];
  encounters: DriftEncounter[];
  unlocks: Record<RealLifeUnlockKey, RealLifeUnlockStatus> | null;
  onSailToIsland: (island: ArchipelagoIsland, vessel: TravelVessel, nextSettings?: SanctuarySettings) => void;
  onSettingsUpdated: (next: SanctuarySettings) => void;
  onResolveEncounter: (encounter: DriftEncounter) => void;
}

const BIOME_CHOICES: Array<{ id: IslandBiomeId; label: string }> = [
  { id: "alpine_atelier", label: "Alpine Atelier" },
  { id: "ocean_meadow", label: "Ocean Meadow" },
  { id: "coastal_cove", label: "Coastal Cove" },
  { id: "starlight_spire", label: "Starlight Spire" },
  { id: "wildrose_woods", label: "Wildrose Woods" },
];

export function ArchipelagoDrawer({
  open,
  onClose,
  settings,
  ideas,
  encounters,
  unlocks,
  onSailToIsland,
  onSettingsUpdated,
  onResolveEncounter,
}: ArchipelagoDrawerProps) {
  const islands = buildArchipelago(settings.customIslands);
  const activeIslandId = settings.activeIslandId || "hearth_isle";
  const gliderUnlocked = Boolean(unlocks?.cloud_glider_wings?.unlocked);

  const [vessel, setVessel] = useState<TravelVessel>(
    settings.preferredVessel === "cloud_glider" && gliderUnlocked ? "cloud_glider" : "sky_skiff",
  );
  const [founding, setFounding] = useState(false);
  const [name, setName] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [tagsRaw, setTagsRaw] = useState("");
  const [biome, setBiome] = useState<IslandBiomeId>("alpine_atelier");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sail = async (island: ArchipelagoIsland) => {
    setError(null);
    setBusyId(island.id);
    try {
      const res = await sanctuaryApi<{ settings: SanctuarySettings }>("/api/quests", {
        action: "update_settings",
        input: { activeIslandId: island.id, preferredVessel: vessel },
      });
      onSailToIsland(island, vessel, res.settings);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not launch voyage right now.");
    } finally {
      setBusyId(null);
    }
  };

  const foundIsland = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) return;
    setError(null);
    setBusyId("found");
    try {
      const tags = tagsRaw
        .split(/[,\s#]+/)
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 6);
      const spec: CustomIslandSpec = {
        id: `isle_${Date.now().toString(36)}`,
        name: trimmed,
        subtitle: subtitle.trim() || "Dedicated Venture & Idea Cluster Island",
        biome,
        ideaTagFilter: tags,
      };
      const nextCustom = [...(settings.customIslands ?? []), spec].slice(0, 8);
      const res = await sanctuaryApi<{ settings: SanctuarySettings }>("/api/quests", {
        action: "update_settings",
        input: { customIslands: nextCustom, activeIslandId: spec.id },
      });
      onSettingsUpdated(res.settings);
      const created = buildArchipelago(nextCustom).find((i) => i.id === spec.id);
      if (created) onSailToIsland(created, vessel, res.settings);
      setName("");
      setSubtitle("");
      setTagsRaw("");
      setFounding(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not chart new island.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <JournalDrawer
      open={open}
      onClose={onClose}
      eyebrow="Living Archipelago · Sea Chart"
      title="Islands, Voyages & Drift Spirits"
      lead={<img src="/art/hud-archipelago.webp" width={40} height={40} alt="" />}
      width={500}
    >
      <div className="shrine">
        {error ? (
          <p className="shrine__error" role="alert">
            {error}
          </p>
        ) : null}

        <section className="shrine__block" aria-label="Choose your traversal vessel">
          <div className="shrine__choice-head">
            <h3 className="shrine__heading">Travel Vessel</h3>
            <span className="shrine__muted">Board at Lantern Pier or launch directly</span>
          </div>
          <div className="studio-chip-row">
            <button
              type="button"
              className="studio-chip"
              aria-pressed={vessel === "sky_skiff"}
              onClick={() => setVessel("sky_skiff")}
            >
              Wooden Sky-Skiff
            </button>
            <button
              type="button"
              className="studio-chip"
              aria-pressed={vessel === "lantern_ferry"}
              onClick={() => setVessel("lantern_ferry")}
            >
              Lantern Ferry
            </button>
            <button
              type="button"
              className="studio-chip"
              aria-pressed={vessel === "cloud_glider"}
              disabled={!gliderUnlocked}
              title={gliderUnlocked ? "Soar between islands on Cloud-Glider wings" : unlocks?.cloud_glider_wings?.requirement}
              onClick={() => setVessel("cloud_glider")}
            >
              Cloud-Glider Wings{gliderUnlocked ? "" : " · Real-Life Unlock"}
            </button>
          </div>
        </section>

        <section className="shrine__block" aria-label="Charted Archipelago Islands">
          <div className="shrine__choice-head">
            <h3 className="shrine__heading">Charted Islands ({islands.length})</h3>
            <StoryButton size="sm" variant="paper" onClick={() => setFounding((v) => !v)}>
              {founding ? "Cancel" : "+ Found Idea Island"}
            </StoryButton>
          </div>

          {founding ? (
            <form className="shrine__form" onSubmit={(e) => void foundIsland(e)}>
              <label className="shrine__field">
                <span>Island Name</span>
                <input
                  className="sanctum__input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Founder Ventures Atoll, AI Craft Isle"
                  maxLength={48}
                  required
                />
              </label>
              <label className="shrine__field">
                <span>Idea Branch Tags (comma-separated)</span>
                <input
                  className="sanctum__input"
                  value={tagsRaw}
                  onChange={(e) => setTagsRaw(e.target.value)}
                  placeholder="e.g. startup, architecture, essays"
                />
              </label>
              <label className="shrine__field">
                <span>Short Motto</span>
                <input
                  className="sanctum__input"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Where long-horizon product ideas grow"
                  maxLength={120}
                />
              </label>
              <div className="shrine__field">
                <span>Island Biome</span>
                <div className="studio-chip-row">
                  {BIOME_CHOICES.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      className="studio-chip"
                      aria-pressed={biome === b.id}
                      onClick={() => setBiome(b.id)}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>
              <StoryButton type="submit" variant="primary" size="sm" disabled={busyId === "found" || name.trim().length < 2}>
                {busyId === "found" ? "Charting…" : "Chart & Sail to New Island"}
              </StoryButton>
            </form>
          ) : null}

          <div className="shrine__rituals">
            {islands.map((island) => {
              const isHere = island.id === activeIslandId;
              const { matchedCount } = selectIslandIdeas(island, ideas);
              return (
                <article key={island.id} className="shrine__quest">
                  <div className="shrine__choice-head">
                    <span className="shrine__choice-head">
                      <span className="studio-dot" style={{ backgroundColor: island.biomePalette.meadowTint }} aria-hidden="true" />
                      <strong>{island.name}</strong>
                    </span>
                    <span className="shrine__tag">
                      {isHere ? "Docked Here" : `${matchedCount} seed${matchedCount === 1 ? "" : "s"}`}
                    </span>
                  </div>
                  <span className="shrine__muted">{island.subtitle} — {island.discoveryHint}</span>
                  <div className="shrine__quest-actions">
                    <StoryButton
                      size="sm"
                      variant={isHere ? "paper" : "primary"}
                      disabled={busyId === island.id}
                      onClick={() => void sail(island)}
                    >
                      {busyId === island.id
                        ? "Voyaging…"
                        : isHere
                          ? "Re-Center Here"
                          : vessel === "cloud_glider"
                            ? "Fly Cloud-Glider"
                            : "Sail Sky-Skiff"}
                    </StoryButton>
                    {island.partnerUrl ? (
                      <a className="shrine__tag" href={island.partnerUrl} target="_blank" rel="noopener noreferrer">
                        {island.partnerLabel || "Open Partner ↗"}
                      </a>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="shrine__block" aria-label="Active Drift Spirits in your Sanctuary">
          <div className="shrine__choice-head">
            <h3 className="shrine__heading">Drift Spirits ({encounters.length})</h3>
            <span className="shrine__muted">Calmed strictly by real-life action</span>
          </div>
          {encounters.length === 0 ? (
            <p className="shrine__muted">The horizon is clear — no restless Drift Spirits are lingering across your realms today.</p>
          ) : (
            <div className="shrine__rituals">
              {encounters.map((enc) => (
                <article key={enc.id} className="shrine__quest">
                  <div className="shrine__choice-head">
                    <span className="shrine__choice-head">
                      <span className="studio-dot" style={{ backgroundColor: enc.accentHex }} aria-hidden="true" />
                      <strong>{enc.name}: {enc.title}</strong>
                    </span>
                  </div>
                  <span className="shrine__muted">{enc.whisper}</span>
                  <div className="shrine__quest-actions">
                    <StoryButton
                      size="sm"
                      variant="water"
                      onClick={() => {
                        onClose();
                        onResolveEncounter(enc);
                      }}
                    >
                      {enc.realLifeActionLabel}
                    </StoryButton>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </JournalDrawer>
  );
}
