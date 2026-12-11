"use client";

/**
 * `/world` — the 3D Living Sanctuary: the Three.js island (SanctuaryCanvas) under a
 * quiet game HUD — wizard status pill, realm pills, context banner, virtual
 * thumbstick and the four-spell deck. Falls back to a 2D clearing without WebGL.
 */
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MutableRefObject, PointerEvent as ReactPointerEvent } from "react";
import type { GardenerTurnResponse, WateringResult } from "@/contracts/garden-economy";
import type { IdeaSummaryView } from "@/contracts/types";
import { DEFAULT_SANCTUARY_SETTINGS, type HabitSystemRecord, type LearningNodeRecord, type LifeQuestRecord, type SanctuarySettings } from "@/contracts/quests";
import type { TrajectoryBaseline } from "@/contracts/trajectory";
import { VITALITY_META, type LifeSanctuaryState } from "@/contracts/vitality";
import { GARDEN_REALMS, WEATHER_CATALOG, type GardenRealmId, type ResolvedWeather, type WeatherMood } from "@/contracts/weather";
import { CompanionAvatar, GardenGlyph, PlantSprite, STAGE_LABELS } from "@/components/art/GardenSprites";
import { GARDEN_REFRESH_EVENT, emitGardenRefresh, useGardenShell } from "@/components/shell/GardenShell";
import { StoryButton, storyButtonClass } from "@/components/ui/GardenPrimitives";
import { CrossroadsDrawer, PlantInspectorDrawer, SowSeedDrawer, VitalityShrineDrawer, isPrivateIdea, provenanceLabel, sanctuaryApi, type CrossroadsResolved, type VitalityLogged } from "./SanctuaryModals";
import { QuestsAndSettingsDrawer } from "./SanctuaryQuestsModal";
import { TrajectoryAndWeatherDrawer } from "./TrajectoryAndWeatherDrawer";
import { SANCTUARY_STATIONS, computeGardenerRank, type ActiveSpellCast, type HotkeySpellKind, type SanctuaryCanvasProps, type SanctuaryProximity, type SanctuarySceneCallbacks, type SanctuaryStationInfo, type SanctuaryTeleportTarget, type SpellKind } from "./world-types";
import "./world.css";

const SanctuaryCanvas = dynamic<SanctuaryCanvasProps>(() => import("./SanctuaryCanvas").then((m) => m.SanctuaryCanvas), {
  ssr: false,
  loading: () => <div className="sanctuary-loading" role="status">Raising the island…</div>,
});

/** World-unit radii within which a plant or station counts as "near" the Wayfarer. */
const NEAR_IDEA = 3.2;
const NEAR_STATION = 4;

const DEFAULT_WEATHER: ResolvedWeather = { ...WEATHER_CATALOG.sunlit_breeze, reason: "Balanced everyday rhythm across your living terraces." };
const DEFAULT_BASELINE: TrajectoryBaseline = { currentIdeasCount: 0, currentBloomsCount: 0, currentLearningBuilt: 0, currentRootedHabits: 0, currentVitalityAura: 0.35, activeAimsCount: 0 };

const REALM_SHORT_LABELS: Record<GardenRealmId, string> = {
  meadow_hearth: "Meadow",
  sunlit_spring: "Spring",
  starlight_terrace: "Observatory",
  wildrose_hedge: "Hedge",
  lantern_pier: "Pier",
};

const SPELLS: Array<{ kind: Exclude<SpellKind, "vitality">; label: string; art: string; hint: string }> = [
  { kind: "water", label: "Water", art: "/art/spell-rain-cloud.webp", hint: "Rain Cloud: water and grow the chosen plant" },
  { kind: "plant", label: "Plant", art: "/art/spell-sow-seed.webp", hint: "Sow Seed: plant a new thought" },
  { kind: "branch", label: "Branch", art: "/art/spell-arcane-branch.webp", hint: "Arcane Branch: Pip grows a counter-branch via MCP" },
  { kind: "storm", label: "Storm", art: "/art/spell-storm-sight.webp", hint: "Storm Sight: Bramble runs a weather pre-mortem via MCP" },
];

const GARDENER_SPELLS = {
  branch: { companionId: "pip", message: "Create a counterargument branch for this seed", tool: "branch_and_link" },
  storm: { companionId: "bramble", message: "Run a weather pre-mortem on this seed", tool: "manage_goals_and_scenarios" },
} as const;

type Drawer = "vitality" | "crossroads" | "quests" | "weather" | "trajectory" | "sow" | "inspect" | null;
type SpellTrace = { kind: "branch" | "storm"; tool: string; ok: boolean; summary: string; companionId: "pip" | "bramble"; ideaId: string; ideaTitle: string };
type Joystick = MutableRefObject<{ x: number; y: number }>;

const errorText = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

/* ───────────── Virtual thumbstick (zero React state while dragging) ───────────── */

function VirtualThumbstick({ joystickRef }: { joystickRef: Joystick }) {
  const knobRef = useRef<HTMLSpanElement>(null);
  const center = useRef({ x: 0, y: 0, r: 30 });
  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const { x, y, r } = center.current;
    let dx = event.clientX - x;
    let dy = event.clientY - y;
    const len = Math.hypot(dx, dy);
    if (len > r) {
      dx = (dx / len) * r;
      dy = (dy / len) * r;
    }
    joystickRef.current = { x: dx / r, y: -dy / r };
    if (knobRef.current) knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  const release = (event: ReactPointerEvent<HTMLDivElement>) => {
    joystickRef.current = { x: 0, y: 0 };
    delete event.currentTarget.dataset.dragging;
    if (knobRef.current) knobRef.current.style.transform = "translate(0px, 0px)";
  };
  return (
    <div
      className="thumbstick"
      role="application"
      aria-label="Movement thumbstick: drag to walk the wizard"
      onPointerDown={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        center.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, r: (rect.width - 44) / 2 };
        event.currentTarget.setPointerCapture(event.pointerId);
        event.currentTarget.dataset.dragging = "true";
        move(event);
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <span ref={knobRef} className="thumbstick__knob" aria-hidden="true" />
    </div>
  );
}

/* ───────────── Workspace ───────────── */

export function SanctuaryWorldWorkspace() {
  const { wallet: shellWallet, quietMode, refreshWallet, playGardenChime, showRewardToast, openGardener } = useGardenShell();
  const [ideas, setIdeas] = useState<IdeaSummaryView[]>([]);
  const [lifeState, setLifeState] = useState<LifeSanctuaryState | null>(null);
  const [quests, setQuests] = useState<LifeQuestRecord[]>([]);
  const [learningNodes, setLearningNodes] = useState<LearningNodeRecord[]>([]);
  const [habits, setHabits] = useState<HabitSystemRecord[]>([]);
  const [settings, setSettings] = useState<SanctuarySettings>(DEFAULT_SANCTUARY_SETTINGS);
  const [pendingGateCount, setPendingGateCount] = useState(0);
  const [selectedIdeaId, setSelectedIdeaId] = useState<string | null>(null);
  const [selectedStation, setSelectedStation] = useState<SanctuaryStationInfo | null>(null);
  const [near, setNear] = useState<{ idea: IdeaSummaryView | null; station: SanctuaryStationInfo | null }>({ idea: null, station: null });
  const [webglFailed, setWebglFailed] = useState(false);
  const [activeSpell, setActiveSpell] = useState<ActiveSpellCast | null>(null);
  const [busySpell, setBusySpell] = useState<SpellKind | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [trace, setTrace] = useState<SpellTrace | null>(null);
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [weather, setWeather] = useState<ResolvedWeather>(DEFAULT_WEATHER);
  const [trajectoryBaseline, setTrajectoryBaseline] = useState<TrajectoryBaseline>(DEFAULT_BASELINE);
  const [activeRealm, setActiveRealm] = useState<GardenRealmId>("meadow_hearth");
  const [teleportTarget, setTeleportTarget] = useState<SanctuaryTeleportTarget | null>(null);
  const joystickRef = useRef({ x: 0, y: 0 });
  const proximityRef = useRef<SanctuaryProximity | null>(null);
  const spellCounter = useRef(0);
  const spellRef = useRef<(kind: HotkeySpellKind) => void>(() => {});
  const interactRef = useRef<(target: { idea: IdeaSummaryView | null; station: SanctuaryStationInfo | null }) => void>(() => {});

  const wallet = shellWallet ?? lifeState?.wallet ?? null;
  const rank = useMemo(() => computeGardenerRank(wallet, ideas.length, lifeState), [wallet, ideas.length, lifeState]);
  const aura = Math.round((lifeState?.vitalityAura ?? 0.35) * 100);
  const choicePending = Boolean(lifeState && !lifeState.dailyChoice.chosenOptionId);
  const selectedIdea = ideas.find((idea) => idea.id === selectedIdeaId) ?? null;
  const masteryCount = useMemo(
    () => learningNodes.filter((n) => n.level === "built" || n.level === "mastered").length,
    [learningNodes],
  );

  /* ── Data ── */
  const loadAll = useCallback(async () => {
    const [ideaRes, lifeRes, gateRes, questRes] = await Promise.allSettled([
      sanctuaryApi<{ ideas: IdeaSummaryView[] }>("/api/ideas?limit=40"),
      sanctuaryApi<LifeSanctuaryState & { weather?: ResolvedWeather; trajectoryBaseline?: TrajectoryBaseline }>("/api/vitality"),
      sanctuaryApi<{ pendingApprovals?: unknown[] }>("/api/gate"),
      sanctuaryApi<{ quests: LifeQuestRecord[]; learningNodes?: LearningNodeRecord[]; habits?: HabitSystemRecord[]; settings: SanctuarySettings; weather?: ResolvedWeather }>("/api/quests"),
    ]);
    if (ideaRes.status === "fulfilled") setIdeas(ideaRes.value.ideas ?? []);
    if (lifeRes.status === "fulfilled") {
      setLifeState(lifeRes.value);
      if (lifeRes.value.weather) setWeather(lifeRes.value.weather);
      if (lifeRes.value.trajectoryBaseline) setTrajectoryBaseline(lifeRes.value.trajectoryBaseline);
    }
    if (gateRes.status === "fulfilled") setPendingGateCount(gateRes.value.pendingApprovals?.length ?? 0);
    if (questRes.status === "fulfilled") {
      setQuests(questRes.value.quests ?? []);
      if (questRes.value.learningNodes) setLearningNodes(questRes.value.learningNodes);
      if (questRes.value.habits) setHabits(questRes.value.habits);
      if (questRes.value.settings) setSettings(questRes.value.settings);
      if (questRes.value.weather) setWeather(questRes.value.weather);
    }
  }, []);

  useEffect(() => {
    void loadAll();
    const onRefresh = () => void loadAll();
    window.addEventListener(GARDEN_REFRESH_EVENT, onRefresh);
    return () => window.removeEventListener(GARDEN_REFRESH_EVENT, onRefresh);
  }, [loadAll]);

  useEffect(() => {
    if (!hint) return;
    const timer = window.setTimeout(() => setHint(null), 3200);
    return () => window.clearTimeout(timer);
  }, [hint]);

  useEffect(() => {
    if (!trace) return;
    const timer = window.setTimeout(() => setTrace(null), 12000);
    return () => window.clearTimeout(timer);
  }, [trace]);

  /* ── Scene callbacks (stable identity so the canvas never re-initialises) ── */
  const callbacks = useMemo<SanctuarySceneCallbacks>(
    () => ({
      onSelectIdea: (idea) => {
        setSelectedIdeaId(idea?.id ?? null);
        setSelectedStation(null);
      },
      onSelectStation: (station) => {
        setSelectedStation(station);
        setSelectedIdeaId(null);
      },
      onProximityChange: (proximity) => {
        proximityRef.current = proximity;
        const idea = proximity.nearestIdea && proximity.nearestIdeaDistance <= NEAR_IDEA ? proximity.nearestIdea : null;
        const station = proximity.nearestStation && proximity.nearestStationDistance <= NEAR_STATION ? proximity.nearestStation : null;
        setNear((prev) => (prev.idea?.id === idea?.id && prev.station?.id === station?.id ? prev : { idea, station }));
      },
      onWebGLUnavailable: () => setWebglFailed(true),
      onInteractNearest: (target) => interactRef.current(target),
      onHotkeySpell: (kind) => spellRef.current(kind),
      onRealmChange: (realmId) => {
        setActiveRealm(realmId);
        const realm = GARDEN_REALMS.find((r) => r.id === realmId);
        if (realm) setHint(`${realm.name} — ${realm.gardeningStyle}`);
      },
    }),
    [],
  );

  /* ── Spells ── */
  const cast = useCallback((spell: Omit<ActiveSpellCast, "id">) => {
    const next = { ...spell, id: (spellCounter.current += 1) };
    setActiveSpell(next);
    window.setTimeout(() => setActiveSpell((cur) => (cur?.id === next.id ? null : cur)), 4500);
  }, []);

  const spellTarget = (openOnly: boolean) => {
    const nearIdea = near.idea ? ideas.find((i) => i.id === near.idea?.id) ?? near.idea : null;
    const closestIdea = proximityRef.current?.nearestIdea ? ideas.find((i) => i.id === proximityRef.current?.nearestIdea?.id) ?? proximityRef.current.nearestIdea : null;
    const fallback = ideas.find((i) => !openOnly || i.state !== "archived") ?? null;
    const target = selectedIdea ?? nearIdea ?? closestIdea ?? fallback;
    if (!target || (openOnly && target.state === "archived")) return null;
    if (!selectedIdea) setSelectedIdeaId(target.id);
    return target;
  };

  const castWater = async (given?: IdeaSummaryView) => {
    const idea = given ?? spellTarget(false);
    if (!idea) return setHint("Walk near or tap a plant first!");
    if (busySpell) return;
    setBusySpell("water");
    try {
      const result = await sanctuaryApi<WateringResult>(`/api/ideas/${encodeURIComponent(idea.id)}/water`, {});
      cast({ kind: "water", targetIdeaId: idea.id, leveledUp: result.leveledUp, brassTier: result.wallet.wateringCanTier !== "tin" });
      playGardenChime(result.leveledUp ? "bloom" : "water");
      await refreshWallet(result.wallet);
      showRewardToast({ celebrationText: result.reward.celebrationText, dewdrops: result.reward.dewdrops, sunbeams: result.reward.sunbeams, levelUp: result.leveledUp });
      void loadAll();
    } catch (err) {
      setHint(errorText(err, "The rain cloud fizzled. Try again."));
    } finally {
      setBusySpell(null);
    }
  };

  const castGardener = async (kind: "branch" | "storm", given?: IdeaSummaryView) => {
    const idea = given ?? spellTarget(true);
    if (!idea) return setHint("Walk near or tap a plant first!");
    if (busySpell) return;
    const spell = GARDENER_SPELLS[kind];
    setBusySpell(kind);
    cast({ kind, targetIdeaId: idea.id });
    try {
      const turn = await sanctuaryApi<GardenerTurnResponse>("/api/gardener", { companionId: spell.companionId, focusedIdeaId: idea.id, message: spell.message });
      const found = turn.mcpTraces.find((t) => t.toolName === spell.tool) ?? turn.mcpTraces[0];
      setTrace({ kind, tool: found?.toolName ?? spell.tool, ok: found?.ok ?? true, summary: found?.summary || turn.reply, companionId: spell.companionId, ideaId: idea.id, ideaTitle: idea.title });
      playGardenChime("plant");
      await refreshWallet(turn.wallet);
      void loadAll();
    } catch (err) {
      setHint(errorText(err, "The spell lost its thread. Try again."));
    } finally {
      setBusySpell(null);
    }
  };

  const onSpell = (kind: Exclude<SpellKind, "vitality">) => {
    if (kind === "water") return void castWater();
    if (kind === "plant") return setDrawer("sow");
    return void castGardener(kind);
  };
  spellRef.current = onSpell;
  interactRef.current = ({ idea, station }) => {
    if (idea) {
      setSelectedIdeaId(idea.id);
      setDrawer("inspect");
      return;
    }
    if (!station) return;
    if (station.kind === "vitality") return setDrawer("vitality");
    if (station.kind === "choices") return setDrawer("crossroads");
    if (station.kind === "companion") return openGardener({ companionId: station.companionId ?? "bramble" });
    setSelectedStation(station);
  };

  const handleWeatherChange = async (mood: WeatherMood) => {
    const res = await sanctuaryApi<{ settings: SanctuarySettings; weather?: ResolvedWeather }>("/api/quests", {
      action: "update_settings",
      input: { weatherOverride: mood },
    });
    if (res.settings) setSettings(res.settings);
    if (res.weather) setWeather(res.weather);
    setHint(mood === "auto" ? "Weather Compass set to Auto (follows your life)" : `Sky shifted to ${WEATHER_CATALOG[mood].label}`);
  };

  const travelToRealm = (realmId: GardenRealmId) => {
    const realm = GARDEN_REALMS.find((r) => r.id === realmId);
    if (!realm) return;
    setActiveRealm(realmId);
    setTeleportTarget({ id: realmId, pos: realm.anchorPos, nonce: (spellCounter.current += 1) });
  };

  const onPlanted = (idea: IdeaSummaryView) => {
    setDrawer(null);
    cast({ kind: "plant", targetIdeaId: idea.id, worldPos: proximityRef.current?.openPlotPos ?? undefined });
    playGardenChime("plant");
    setSelectedIdeaId(idea.id);
    setIdeas((list) => [idea, ...list.filter((i) => i.id !== idea.id)]);
    void refreshWallet();
    void loadAll();
  };

  const onVitalityLogged = ({ state, category, auraCue }: VitalityLogged) => {
    const meta = VITALITY_META[category];
    setLifeState(state);
    cast({ kind: "vitality", targetIdeaId: null });
    void refreshWallet(state.wallet);
    showRewardToast({ text: `${meta.label} logged — ${auraCue}!`, sunbeams: meta.sunbeams, dewdrops: meta.dewdrops });
  };

  const onCrossroads = ({ state, spawnedIdeaId, sunbeams, dewdrops, label }: CrossroadsResolved) => {
    setLifeState(state);
    cast({ kind: "vitality", targetIdeaId: spawnedIdeaId });
    showRewardToast({ text: label ? `You chose ${label}.` : "Your path is chosen.", sunbeams, dewdrops });
    emitGardenRefresh({ source: "sanctuary", affectedIdeaIds: spawnedIdeaId ? [spawnedIdeaId] : [] });
  };

  /* ── Context banner ── */
  const focusStation = selectedStation ?? (selectedIdea ? null : near.station);
  const focusIdea = selectedIdea ?? (selectedStation ? null : near.idea);
  const clearFocus = () => {
    setSelectedIdeaId(null);
    setSelectedStation(null);
  };

  const stationAction = (station: SanctuaryStationInfo) => {
    switch (station.kind) {
      case "vitality":
        return <StoryButton variant="sun" size="sm" onClick={() => setDrawer("vitality")}>Open Vitality Hearth</StoryButton>;
      case "choices":
        return <StoryButton variant="sun" size="sm" onClick={() => setDrawer("crossroads")}>Make Today&apos;s Choice</StoryButton>;
      case "companion": {
        const id = station.companionId ?? "bramble";
        return <StoryButton variant="primary" size="sm" onClick={() => openGardener({ companionId: id })}>Talk to {station.name || "Bramble"} (MCP)</StoryButton>;
      }
      case "stall":
        return <Link className={storyButtonClass({ variant: "sun", size: "sm" })} href={station.routeHref || "/market"}>Visit Seed Stall</Link>;
      case "gate":
        return <Link className={storyButtonClass({ variant: "primary", size: "sm" })} href={station.routeHref || "/gate"}>Open Garden Gate{pendingGateCount ? ` · ${pendingGateCount} waiting` : ""}</Link>;
    }
  };

  const banner = focusIdea ? (
    <div className="sanctuary-banner" role="region" aria-label="Nearby plant">
      <PlantSprite stage={focusIdea.growthStage} isPrivateGreenhouse={isPrivateIdea(focusIdea)} authorship={focusIdea.authorship} size={44} />
      <div className="sanctuary-banner__text">
        <p className="sanctuary-banner__title">{focusIdea.title}</p>
        <p className="sanctuary-banner__meta">
          <span className="sanctuary-banner__stage">{STAGE_LABELS[focusIdea.growthStage]}</span> {provenanceLabel(focusIdea)}
        </p>
      </div>
      <div className="sanctuary-banner__actions">
        <StoryButton variant="paper" size="sm" onClick={() => { setSelectedIdeaId(focusIdea.id); setDrawer("inspect"); }}>Journal</StoryButton>
        <StoryButton variant="water" size="sm" onClick={() => openGardener({ focusedIdeaId: focusIdea.id, focusedIdeaTitle: focusIdea.title })}>Ask MCP</StoryButton>
      </div>
      {selectedIdea ? <StoryButton variant="ghost" iconOnly aria-label="Clear selection" onClick={clearFocus}><GardenGlyph name="close" size={18} /></StoryButton> : null}
    </div>
  ) : focusStation ? (
    <div className="sanctuary-banner" role="region" aria-label="Nearby station">
      {focusStation.companionId ? <CompanionAvatar companionId={focusStation.companionId} size={44} bob={false} /> : <GardenGlyph name={focusStation.kind === "gate" ? "gate" : focusStation.kind === "stall" ? "stall" : "sun"} tone="sun" size={32} />}
      <div className="sanctuary-banner__text">
        <p className="sanctuary-banner__title">{focusStation.stationTitle}</p>
        <p className="sanctuary-banner__meta">{focusStation.name}</p>
      </div>
      <div className="sanctuary-banner__actions">{stationAction(focusStation)}</div>
      {selectedStation ? <StoryButton variant="ghost" iconOnly aria-label="Clear selection" onClick={clearFocus}><GardenGlyph name="close" size={18} /></StoryButton> : null}
    </div>
  ) : null;

  const directMode = webglFailed || settings.playStyle === "direct_fast";

  return (
    <main className="sanctuary-page" data-webgl={directMode ? "fallback" : "live"}>
      <h1 className="sanctuary-sr-title">Tidegrove Fairy-Tale Living Sanctuary</h1>

      {directMode ? (
        <section className="sanctuary-clearing" aria-label="Sanctuary clearing (Direct Mode)">
          <p className="sanctuary-clearing__note">
            {webglFailed
              ? "Your device is resting its 3D lantern, so Tidegrove opens as a sunlit clearing. Every action still works."
              : "Fast Direct Mode — zero walking needed. Switch back to 3D Fairy-Tale World anytime inside Aims & Mode."}
          </p>
          <ul className="sanctuary-clearing__stations">
            {SANCTUARY_STATIONS.map((station) => (
              <li key={station.id}>
                <button type="button" className="sanctuary-tile sanctuary-tile--station" data-kind={station.kind} aria-pressed={selectedStation?.id === station.id} onClick={() => callbacks.onSelectStation(station)}>
                  {station.companionId ? <CompanionAvatar companionId={station.companionId} size={40} bob={false} /> : <GardenGlyph name={station.kind === "gate" ? "gate" : station.kind === "stall" ? "stall" : "sun"} tone="sun" size={28} />}
                  <span>{station.stationTitle}</span>
                  {station.kind === "choices" && choicePending ? <span className="realm-pill__dot" aria-label="Choice waiting" /> : null}
                </button>
              </li>
            ))}
          </ul>
          <ul className="sanctuary-clearing__plots">
            {ideas.map((idea) => (
              <li key={idea.id}>
                <button type="button" className="sanctuary-tile" aria-pressed={selectedIdeaId === idea.id} onClick={() => callbacks.onSelectIdea(idea)}>
                  <PlantSprite stage={idea.growthStage} isPrivateGreenhouse={isPrivateIdea(idea)} authorship={idea.authorship} hydratedRecently={idea.hydratedRecently} wateringActive={activeSpell?.kind === "water" && activeSpell.targetIdeaId === idea.id} size={64} />
                  <span className="sanctuary-tile__title">{idea.title}</span>
                </button>
              </li>
            ))}
            {ideas.length === 0 ? <li className="sanctuary-clearing__empty">No plants yet — cast Plant to sow your first seed.</li> : null}
          </ul>
        </section>
      ) : (
        <div className="sanctuary-stage">
          <SanctuaryCanvas ideas={ideas} wallet={wallet} lifeState={lifeState} selectedIdeaId={selectedIdeaId} pendingGateCount={pendingGateCount} activeSpell={activeSpell} quietMode={quietMode || settings.playStyle === "calm_garden"} joystickRef={joystickRef} callbacks={callbacks} weather={weather} teleportTarget={teleportTarget} masteryCount={masteryCount} />
        </div>
      )}

      <div className="sanctuary-hud">
        <div className="sanctuary-hud__top">
          <div className="sanctuary-hud__left">
            <button type="button" className="wizard-pill" title={`Rank ${rank.rank} · ${rank.title} (${rank.xp} XP). Open Life Attributes`} onClick={() => setDrawer("vitality")}>
              <span className="wizard-pill__rank">
                Rank {rank.rank} · <span className="wizard-pill__title">{rank.title}</span>
              </span>
              <span className="wizard-pill__xp" aria-hidden="true">
                <span className="wizard-pill__xp-fill" style={{ width: `${Math.round(rank.progress * 100)}%` }} />
              </span>
              <span className="wizard-pill__row">
                <span className="wizard-pill__pips" aria-hidden="true">
                  {Array.from({ length: rank.maxPips }, (_, i) => (
                    <span key={i} className="wizard-pill__pip" data-lit={i < rank.pips || undefined} />
                  ))}
                </span>
                <span className="wizard-pill__aura">Body Tide {aura}%</span>
              </span>
            </button>
            <button type="button" className="realm-pill realm-pill--weather" title={`${weather.label}: ${weather.reason}`} onClick={() => setDrawer("weather")}>
              <img src="/art/weather-compass.webp" width={22} height={22} alt="" />
              <span>{weather.label}</span>
            </button>
          </div>
          <div className="realm-pills">
            <button type="button" className="realm-pill" onClick={() => setDrawer("quests")}>
              <GardenGlyph name="meadow" size={18} /> Aims
            </button>
            <button type="button" className="realm-pill realm-pill--vitality" onClick={() => setDrawer("vitality")}>
              <GardenGlyph name="sun" tone="sun" size={18} /> Vitality
            </button>
            <button type="button" className="realm-pill" onClick={() => setDrawer("trajectory")}>
              <GardenGlyph name="cloud" size={18} /> Horizon
            </button>
            <button type="button" className="realm-pill" onClick={() => setDrawer("crossroads")}>
              <GardenGlyph name="sparkle" size={18} /> Crossroads
              {choicePending ? <span className="realm-pill__dot"><span className="visually-hidden"> — today&apos;s choice is waiting</span></span> : null}
            </button>
          </div>
        </div>

        <div className="sanctuary-hud__center">
          {!directMode ? (
            <nav className="realm-travel" aria-label="Travel across garden realms">
              {GARDEN_REALMS.map((realm) => (
                <button
                  key={realm.id}
                  type="button"
                  className="realm-travel__btn"
                  aria-pressed={activeRealm === realm.id}
                  title={`${realm.name} — ${realm.gardeningStyle}`}
                  onClick={() => travelToRealm(realm.id)}
                >
                  {REALM_SHORT_LABELS[realm.id]}
                </button>
              ))}
            </nav>
          ) : null}
          {hint ? <p className="spell-hint" role="status">{hint}</p> : null}
          {trace ? (
            <div className="spell-trace" role="status" data-ok={trace.ok ? "true" : "false"}>
              <CompanionAvatar companionId={trace.companionId} size={36} bob={false} />
              <div className="spell-trace__text">
                <code className="spell-trace__tool">mcp://{trace.tool}</code>
                <p className="spell-trace__summary">{trace.summary}</p>
              </div>
              <div className="spell-trace__actions">
                <StoryButton variant="paper" size="sm" onClick={() => openGardener({ companionId: trace.companionId, focusedIdeaId: trace.ideaId, focusedIdeaTitle: trace.ideaTitle })}>Open Full MCP Trace</StoryButton>
                <StoryButton variant="ghost" iconOnly aria-label="Dismiss spell trace" onClick={() => setTrace(null)}><GardenGlyph name="close" size={18} /></StoryButton>
              </div>
            </div>
          ) : null}
          {banner}
        </div>

        <div className="sanctuary-hud__bottom">
          {directMode ? <span /> : (
            <div className="sanctuary-move">
              <VirtualThumbstick joystickRef={joystickRef} />
              <span className="sanctuary-move__hint" aria-hidden="true">WASD Move · Shift Glide · Space Hop · Drag Orbit · E Tend · 1–4 Cast</span>
            </div>
          )}
          <nav className="spell-deck" aria-label="Spell deck">
            {SPELLS.map((spell) => (
              <button key={spell.kind} type="button" className="spell-card" data-spell={spell.kind} title={spell.hint} aria-label={`${spell.label} spell — ${spell.hint}`} aria-busy={busySpell === spell.kind || undefined} disabled={Boolean(busySpell) && busySpell !== spell.kind} onClick={() => onSpell(spell.kind)}>
                <img className="spell-card__art" src={spell.art} width={40} height={40} alt="" draggable={false} />
                <span className="spell-card__label">{spell.label}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>

      <VitalityShrineDrawer open={drawer === "vitality"} onClose={() => setDrawer(null)} lifeState={lifeState} onLogged={onVitalityLogged} onStateChange={setLifeState} />
      <CrossroadsDrawer open={drawer === "crossroads"} onClose={() => setDrawer(null)} lifeState={lifeState} onResolved={onCrossroads} />
      <QuestsAndSettingsDrawer
        open={drawer === "quests"}
        onClose={() => setDrawer(null)}
        quests={quests}
        learningNodes={learningNodes}
        habits={habits}
        settings={settings}
        onQuestsChanged={(nextQuests, nextWallet, leveledUpTitle) => {
          setQuests(nextQuests);
          if (nextWallet) void refreshWallet(nextWallet);
          cast({ kind: "vitality", targetIdeaId: null, leveledUp: Boolean(leveledUpTitle) });
          showRewardToast({ text: leveledUpTitle ? `Life Aim leveled up: ${leveledUpTitle}!` : "Life Aim progress logged!", sunbeams: leveledUpTitle ? 35 : 15, dewdrops: leveledUpTitle ? 20 : 10, levelUp: Boolean(leveledUpTitle) });
        }}
        onLearningChanged={(nextNodes, nextWallet) => {
          setLearningNodes(nextNodes);
          if (nextWallet) void refreshWallet(nextWallet);
          cast({ kind: "vitality", targetIdeaId: null, leveledUp: true });
          showRewardToast({ text: "Learning Atlas mastery expanded!", sunbeams: 25, dewdrops: 15, levelUp: true });
        }}
        onHabitsChanged={(nextHabits, nextWallet, label) => {
          setHabits(nextHabits);
          if (nextWallet) void refreshWallet(nextWallet);
          cast({ kind: "vitality", targetIdeaId: null });
          showRewardToast(label ?? "Daily system logged!", { sunbeams: 15, dewdrops: 15 });
        }}
        onSettingsChanged={(next) => {
          setSettings(next);
          showRewardToast(`Switched Sanctuary mode`);
        }}
      />
      <TrajectoryAndWeatherDrawer
        key={drawer === "trajectory" ? "trajectory" : "weather"}
        open={drawer === "weather" || drawer === "trajectory"}
        onClose={() => setDrawer(null)}
        initialTab={drawer === "trajectory" ? "trajectory" : "weather"}
        weather={weather}
        weatherOverride={settings.weatherOverride ?? "auto"}
        onWeatherChange={handleWeatherChange}
        baseline={trajectoryBaseline}
      />
      <SowSeedDrawer open={drawer === "sow"} onClose={() => setDrawer(null)} onPlanted={onPlanted} />
      <PlantInspectorDrawer
        idea={selectedIdea}
        open={drawer === "inspect"}
        onClose={() => setDrawer(null)}
        busy={Boolean(busySpell)}
        onWater={(idea) => void castWater(idea)}
        onBranch={(idea) => { setDrawer(null); void castGardener("branch", idea); }}
        onStorm={(idea) => { setDrawer(null); void castGardener("storm", idea); }}
      />
    </main>
  );
}
