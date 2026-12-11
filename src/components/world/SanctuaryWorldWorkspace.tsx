"use client";

/**
 * `/world` — Tidegrove Living Archipelago & 3D Sanctuary.
 * Flat matte smoked-walnut HUD over the handcrafted Three.js island, with live 3D
 * Wayfarer Character Studio, Multi-Island Sea Chart & Sky-Skiff voyages, real-life
 * Drift Spirits, Learning Atlas Paths, and zero static speech-bubble clutter.
 */
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildArchipelago, selectIslandIdeas, type ArchipelagoIsland, type TravelVessel } from "@/contracts/archipelago";
import type { RealLifeUnlockKey, RealLifeUnlockStatus, WayfarerEmote, WayfarerProfile } from "@/contracts/avatar";
import { deriveDriftEncounters, type DriftEncounter } from "@/contracts/encounters";
import type { GardenerTurnResponse, WateringResult } from "@/contracts/garden-economy";
import type { IdeaSummaryView } from "@/contracts/types";
import { DEFAULT_SANCTUARY_SETTINGS, type HabitSystemRecord, type LearningNodeRecord, type LifeQuestRecord, type SanctuarySettings } from "@/contracts/quests";
import type { TrajectoryBaseline } from "@/contracts/trajectory";
import { VITALITY_META, type LifeSanctuaryState } from "@/contracts/vitality";
import { GARDEN_REALMS, WEATHER_CATALOG, type GardenRealmId, type ResolvedWeather, type WeatherMood } from "@/contracts/weather";
import { CompanionAvatar, GardenGlyph, PlantSprite } from "@/components/art/GardenSprites";
import { GARDEN_REFRESH_EVENT, emitGardenRefresh, useGardenShell } from "@/components/shell/GardenShell";
import { ArchipelagoDrawer } from "./ArchipelagoDrawer";
import { CharacterStudioDrawer } from "./CharacterStudioDrawer";
import type { GuideTabId, TutorialTourStep } from "./FieldGuideData";
import { FieldGuideDrawer } from "./FieldGuideDrawer";
import { REALM_SHORT_LABELS, SPELLS, SanctuarySelectionPlate, VirtualThumbstick, keepCanvasFocus } from "./SanctuaryHudParts";
import { CrossroadsDrawer, PlantInspectorDrawer, SowSeedDrawer, VitalityShrineDrawer, isPrivateIdea, sanctuaryApi, type CrossroadsResolved, type VitalityLogged } from "./SanctuaryModals";
import { QuestsAndSettingsDrawer } from "./SanctuaryQuestsModal";
import { TrajectoryAndWeatherDrawer } from "./TrajectoryAndWeatherDrawer";
import { SANCTUARY_STATIONS, computeGardenerRank, type ActiveSpellCast, type HotkeySpellKind, type SanctuaryCanvasProps, type SanctuaryProximity, type SanctuarySceneCallbacks, type SanctuaryStationInfo, type SanctuaryTeleportTarget, type SpellKind } from "./world-types";
import "./world.css";

const SanctuaryCanvas = dynamic<SanctuaryCanvasProps>(() => import("./SanctuaryCanvas").then((m) => m.SanctuaryCanvas), {
  ssr: false,
  loading: () => <div className="sanctuary-loading" role="status">Raising the island…</div>,
});

const NEAR_IDEA = 3.2;
const NEAR_STATION = 4;

const DEFAULT_WEATHER: ResolvedWeather = { ...WEATHER_CATALOG.sunlit_breeze, reason: "Balanced everyday rhythm across your living terraces." };
const DEFAULT_BASELINE: TrajectoryBaseline = { currentIdeasCount: 0, currentBloomsCount: 0, currentLearningBuilt: 0, currentRootedHabits: 0, currentVitalityAura: 0.35, activeAimsCount: 0 };

const GARDENER_SPELLS = {
  branch: { companionId: "pip", message: "Create a counterargument branch for this seed", tool: "branch_and_link" },
  storm: { companionId: "bramble", message: "Run a weather pre-mortem on this seed", tool: "manage_goals_and_scenarios" },
} as const;

const TUTORIAL_DONE_STORAGE_KEY = "tidegrove_tutorial_done_v1";

type Drawer = "vitality" | "crossroads" | "quests" | "weather" | "trajectory" | "sow" | "inspect" | "character" | "archipelago" | "guide" | null;
type SpellTrace = { kind: "branch" | "storm"; tool: string; ok: boolean; summary: string; companionId: "pip" | "bramble"; ideaId: string; ideaTitle: string };

const errorText = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

/* ───────────── Workspace ───────────── */

export function SanctuaryWorldWorkspace() {
  const router = useRouter();
  const { wallet: shellWallet, quietMode, refreshWallet, playGardenChime, showRewardToast, openGardener } = useGardenShell();
  const [ideas, setIdeas] = useState<IdeaSummaryView[]>([]);
  const [lifeState, setLifeState] = useState<LifeSanctuaryState | null>(null);
  const [quests, setQuests] = useState<LifeQuestRecord[]>([]);
  const [learningNodes, setLearningNodes] = useState<LearningNodeRecord[]>([]);
  const [habits, setHabits] = useState<HabitSystemRecord[]>([]);
  const [settings, setSettings] = useState<SanctuarySettings>(DEFAULT_SANCTUARY_SETTINGS);
  const [unlocks, setUnlocks] = useState<Record<RealLifeUnlockKey, RealLifeUnlockStatus> | null>(null);
  const [pendingGateCount, setPendingGateCount] = useState(0);

  const [selectedIdeaId, setSelectedIdeaId] = useState<string | null>(null);
  const [selectedStation, setSelectedStation] = useState<SanctuaryStationInfo | null>(null);
  const [selectedEncounter, setSelectedEncounter] = useState<DriftEncounter | null>(null);
  const [near, setNear] = useState<{ idea: IdeaSummaryView | null; station: SanctuaryStationInfo | null }>({ idea: null, station: null });

  const [webglFailed, setWebglFailed] = useState(false);
  const [activeSpell, setActiveSpell] = useState<ActiveSpellCast | null>(null);
  const [busySpell, setBusySpell] = useState<SpellKind | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [trace, setTrace] = useState<SpellTrace | null>(null);
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [guideTab, setGuideTab] = useState<GuideTabId>("tour");
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [weather, setWeather] = useState<ResolvedWeather>(DEFAULT_WEATHER);
  const [trajectoryBaseline, setTrajectoryBaseline] = useState<TrajectoryBaseline>(DEFAULT_BASELINE);
  const [activeRealm, setActiveRealm] = useState<GardenRealmId>("meadow_hearth");
  const [teleportTarget, setTeleportTarget] = useState<SanctuaryTeleportTarget | null>(null);
  const [draftWayfarer, setDraftWayfarer] = useState<WayfarerProfile | null>(null);
  const [activeEmote, setActiveEmote] = useState<{ kind: WayfarerEmote; nonce: number } | null>(null);
  const [voyage, setVoyage] = useState<{ islandId: string; vessel: TravelVessel; nonce: number } | null>(null);
  const joystickRef = useRef({ x: 0, y: 0 });
  const proximityRef = useRef<SanctuaryProximity | null>(null);
  const spellCounter = useRef(0);
  const tourAutoPromptedRef = useRef(false);
  const spellRef = useRef<(kind: HotkeySpellKind) => void>(() => {});
  const interactRef = useRef<(target: { idea: IdeaSummaryView | null; station: SanctuaryStationInfo | null }) => void>(() => {});

  const wallet = shellWallet ?? lifeState?.wallet ?? null;
  const rank = useMemo(() => computeGardenerRank(wallet, ideas.length, lifeState), [wallet, ideas.length, lifeState]);
  const aura = Math.round((lifeState?.vitalityAura ?? 0.35) * 100);
  const choicePending = Boolean(lifeState && !lifeState.dailyChoice.chosenOptionId);
  const archipelago = useMemo(() => buildArchipelago(settings.customIslands), [settings.customIslands]);
  const activeIsland = useMemo(() => archipelago.find((i) => i.id === settings.activeIslandId) ?? archipelago[0], [archipelago, settings.activeIslandId]);
  const islandIdeas = useMemo(() => selectIslandIdeas(activeIsland, ideas).ideas, [activeIsland, ideas]);
  const selectedIdea = ideas.find((idea) => idea.id === selectedIdeaId) ?? null;
  const liveWayfarer = draftWayfarer ?? settings.wayfarer;
  const encounters = useMemo(() => deriveDriftEncounters({ ideas, lifeState, learningNodes, habits }), [ideas, lifeState, learningNodes, habits]);
  const masteryCount = useMemo(() => learningNodes.filter((n) => n.level === "built" || n.level === "mastered").length, [learningNodes]);

  /* ── Data ── */
  const loadAll = useCallback(async () => {
    const [ideaRes, lifeRes, gateRes, questRes] = await Promise.allSettled([
      sanctuaryApi<{ ideas: IdeaSummaryView[] }>("/api/ideas?limit=40"),
      sanctuaryApi<LifeSanctuaryState & { weather?: ResolvedWeather; trajectoryBaseline?: TrajectoryBaseline }>("/api/vitality"),
      sanctuaryApi<{ pendingApprovals?: unknown[] }>("/api/gate"),
      sanctuaryApi<{
        quests: LifeQuestRecord[];
        learningNodes?: LearningNodeRecord[];
        habits?: HabitSystemRecord[];
        settings: SanctuarySettings;
        weather?: ResolvedWeather;
        unlocks?: Record<RealLifeUnlockKey, RealLifeUnlockStatus>;
      }>("/api/quests"),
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
      if (questRes.value.unlocks) setUnlocks(questRes.value.unlocks);
      setSettingsLoaded(true);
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

  useEffect(() => {
    if (!settingsLoaded || tourAutoPromptedRef.current) return;
    tourAutoPromptedRef.current = true;
    const localDone = typeof window !== "undefined" && window.localStorage.getItem(TUTORIAL_DONE_STORAGE_KEY) === "1";
    if (settings.tutorialCompleted || localDone) return;
    const timer = window.setTimeout(() => {
      setGuideTab("tour");
      setDrawer((cur) => cur ?? "guide");
    }, 450);
    return () => window.clearTimeout(timer);
  }, [settingsLoaded, settings.tutorialCompleted]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !drawer) {
        setSelectedIdeaId(null);
        setSelectedStation(null);
        setSelectedEncounter(null);
        return;
      }
      if (e.key === "?" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const el = e.target as HTMLElement | null;
        if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
        e.preventDefault();
        setGuideTab("controls");
        setDrawer((cur) => (cur === "guide" ? null : "guide"));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);

  /* ── Scene callbacks (stable identity so the canvas never re-initialises) ── */
  const callbacks = useMemo<SanctuarySceneCallbacks>(
    () => ({
      onSelectIdea: (idea) => {
        setSelectedIdeaId(idea?.id ?? null);
        setSelectedStation(null);
        setSelectedEncounter(null);
      },
      onSelectStation: (station) => {
        setSelectedStation(station);
        setSelectedIdeaId(null);
        setSelectedEncounter(null);
      },
      onSelectEncounter: (encounter) => {
        setSelectedEncounter(encounter);
        setSelectedIdeaId(null);
        setSelectedStation(null);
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
      onRealmChange: (realmId) => setActiveRealm(realmId),
    }),
    [],
  );

  /* ── Spells & Emotes ── */
  const cast = useCallback((spell: Omit<ActiveSpellCast, "id">) => {
    const next = { ...spell, id: (spellCounter.current += 1) };
    setActiveSpell(next);
    window.setTimeout(() => setActiveSpell((cur) => (cur?.id === next.id ? null : cur)), 4500);
  }, []);

  const triggerEmote = useCallback((kind: WayfarerEmote) => {
    setActiveEmote({ kind, nonce: (spellCounter.current += 1) });
  }, []);

  const spellTarget = (openOnly: boolean) => {
    const nearIdea = near.idea ? ideas.find((i) => i.id === near.idea?.id) ?? near.idea : null;
    const closestIdea = proximityRef.current?.nearestIdea ? ideas.find((i) => i.id === proximityRef.current?.nearestIdea?.id) ?? proximityRef.current.nearestIdea : null;
    const fallback = islandIdeas.find((i) => !openOnly || i.state !== "archived") ?? ideas.find((i) => !openOnly || i.state !== "archived") ?? null;
    const target = selectedIdea ?? nearIdea ?? closestIdea ?? fallback;
    if (!target || (openOnly && target.state === "archived")) return null;
    if (!selectedIdea) setSelectedIdeaId(target.id);
    return target;
  };

  const castWater = async (given?: IdeaSummaryView) => {
    const idea = given ?? spellTarget(false);
    if (!idea) return setHint("Walk near or tap a plant first.");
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
    if (!idea) return setHint("Walk near or tap a plant first.");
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
    setHint(mood === "auto" ? "Weather Compass follows your real life" : `Sky shifted to ${WEATHER_CATALOG[mood].label}`);
  };

  const travelToRealm = (realmId: GardenRealmId) => {
    const realm = GARDEN_REALMS.find((r) => r.id === realmId);
    if (!realm) return;
    setActiveRealm(realmId);
    setTeleportTarget({ id: realmId, pos: realm.anchorPos, nonce: (spellCounter.current += 1) });
  };

  const sailToIsland = (island: ArchipelagoIsland, vessel: TravelVessel, nextSettings?: SanctuarySettings) => {
    if (nextSettings) setSettings(nextSettings);
    setSelectedIdeaId(null);
    setSelectedStation(null);
    setSelectedEncounter(null);
    setVoyage({ islandId: island.id, vessel, nonce: (spellCounter.current += 1) });
    playGardenChime("bloom");
    setHint(vessel === "cloud_glider" ? `Soaring on Cloud-Glider to ${island.name}` : `Sailing Sky-Skiff to ${island.name}`);
  };

  const resolveEncounter = (encounter: DriftEncounter) => {
    setSelectedEncounter(null);
    if (encounter.resolveDrawer === "inspect" && encounter.targetIdeaId) {
      setSelectedIdeaId(encounter.targetIdeaId);
      setDrawer("inspect");
      return;
    }
    setDrawer(encounter.resolveDrawer);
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
    void loadAll();
  };

  const onCrossroads = ({ state, spawnedIdeaId, sunbeams, dewdrops, label }: CrossroadsResolved) => {
    setLifeState(state);
    cast({ kind: "vitality", targetIdeaId: spawnedIdeaId });
    showRewardToast({ text: label ? `You chose ${label}.` : "Your path is chosen.", sunbeams, dewdrops });
    emitGardenRefresh({ source: "sanctuary", affectedIdeaIds: spawnedIdeaId ? [spawnedIdeaId] : [] });
  };

  const completeOrSkipTutorial = useCallback((skipped: boolean) => {
    if (typeof window !== "undefined") window.localStorage.setItem(TUTORIAL_DONE_STORAGE_KEY, "1");
    setSettings((cur) => (cur.tutorialCompleted ? cur : { ...cur, tutorialCompleted: true }));
    setHint(skipped ? "Tour skipped — open Guide (?) anytime." : "Tour complete — open Guide (?) anytime.");
    void sanctuaryApi<{ settings?: SanctuarySettings }>("/api/quests", {
      action: "update_settings",
      input: { tutorialCompleted: true },
    }).then((res) => { if (res.settings) setSettings(res.settings); }).catch(() => {});
  }, []);

  const handleGuideTryAction = useCallback((action: NonNullable<TutorialTourStep["tryAction"]>["id"]) => {
    if (action === "wave") {
      triggerEmote("wave");
      setHint("Your Wayfarer waved! Click Next Step when ready.");
      return;
    }
    if (action === "gate") {
      completeOrSkipTutorial(false);
      setDrawer(null);
      router.push("/gate");
      return;
    }
    setDrawer(action);
  }, [completeOrSkipTutorial, router, triggerEmote]);

  const clearFocus = () => {
    setSelectedIdeaId(null);
    setSelectedStation(null);
    setSelectedEncounter(null);
  };

  const selectionPlate = (
    <SanctuarySelectionPlate
      selectedIdea={selectedIdea}
      selectedStation={selectedStation}
      selectedEncounter={selectedEncounter}
      nearIdea={near.idea}
      nearStation={near.station}
      pendingGateCount={pendingGateCount}
      onInspectIdea={() => setDrawer("inspect")}
      onAskMcp={(idea) => openGardener({ focusedIdeaId: idea.id, focusedIdeaTitle: idea.title })}
      onResolveEncounter={resolveEncounter}
      onOpenDrawer={(next) => setDrawer(next)}
      onTalkCompanion={(companionId) => openGardener({ companionId })}
      onInteractNearest={() => interactRef.current({ idea: near.idea, station: near.idea ? null : near.station })}
      onClear={clearFocus}
    />
  );

  const directMode = webglFailed || settings.playStyle === "direct_fast";

  return (
    <main className="sanctuary-page" data-webgl={directMode ? "fallback" : "live"}>
      <h1 className="sanctuary-sr-title">Tidegrove Living Archipelago &amp; Sanctuary</h1>

      {directMode ? (
        <section className="sanctuary-clearing" aria-label="Sanctuary clearing (Direct Mode)">
          <p className="sanctuary-clearing__note">
            {webglFailed
              ? "3D lantern resting — Tidegrove opened in fast sunlit clearing mode. Every real-life action works identically."
              : `Fast Direct Mode on ${activeIsland.name} — switch back to 3D Living Archipelago anytime inside Paths & Aims.`}
          </p>
          <ul className="sanctuary-clearing__stations">
            {SANCTUARY_STATIONS.map((station) => (
              <li key={station.id}>
                <button type="button" className="sanctuary-tile sanctuary-tile--station" data-kind={station.kind} aria-pressed={selectedStation?.id === station.id} onClick={() => callbacks.onSelectStation(station)}>
                  {station.companionId ? <CompanionAvatar companionId={station.companionId} size={36} bob={false} /> : <GardenGlyph name={station.kind === "gate" ? "gate" : station.kind === "stall" ? "stall" : "sun"} tone="sun" size={24} />}
                  <span>{station.stationTitle}</span>
                  {station.kind === "choices" && choicePending ? <span className="realm-pill__dot" aria-label="Choice waiting" /> : null}
                </button>
              </li>
            ))}
          </ul>
          <ul className="sanctuary-clearing__plots">
            {islandIdeas.map((idea) => (
              <li key={idea.id}>
                <button type="button" className="sanctuary-tile" aria-pressed={selectedIdeaId === idea.id} onClick={() => callbacks.onSelectIdea(idea)}>
                  <PlantSprite stage={idea.growthStage} isPrivateGreenhouse={isPrivateIdea(idea)} authorship={idea.authorship} hydratedRecently={idea.hydratedRecently} wateringActive={activeSpell?.kind === "water" && activeSpell.targetIdeaId === idea.id} size={58} />
                  <span className="sanctuary-tile__title">{idea.title}</span>
                </button>
              </li>
            ))}
            {islandIdeas.length === 0 ? <li className="sanctuary-clearing__empty">No plants on this island yet — cast Plant to sow your first seed.</li> : null}
          </ul>
        </section>
      ) : (
        <div className="sanctuary-stage">
          <SanctuaryCanvas
            ideas={islandIdeas}
            wallet={wallet}
            lifeState={lifeState}
            selectedIdeaId={selectedIdeaId}
            pendingGateCount={pendingGateCount}
            activeSpell={activeSpell}
            quietMode={quietMode || settings.playStyle === "calm_garden"}
            joystickRef={joystickRef}
            callbacks={callbacks}
            weather={weather}
            teleportTarget={teleportTarget}
            masteryCount={masteryCount}
            wayfarer={liveWayfarer}
            activeEmote={activeEmote}
            portraitFocus={drawer === "character"}
            activeIsland={activeIsland}
            voyage={voyage}
            encounters={encounters}
          />
        </div>
      )}

      <div className="sanctuary-hud">
        <div className="sanctuary-hud__top">
          <div className="hud-bar hud-status" aria-label="Current island, weather, and body tide">
            <button type="button" className="hud-status__btn" title={`${activeIsland.name} — ${activeIsland.subtitle}`} onMouseDown={keepCanvasFocus} onClick={() => setDrawer("archipelago")}>
              <img src="/art/hud-archipelago.webp" width={20} height={20} alt="" />
              <span className="hud-status__island">{activeIsland.name}</span>
            </button>
            <span className="hud-divider" aria-hidden="true" />
            <button type="button" className="hud-status__btn hud-status__weather" title={`${weather.label} — ${weather.reason}`} onMouseDown={keepCanvasFocus} onClick={() => setDrawer("weather")}>
              <img src="/art/weather-compass.webp" width={18} height={18} alt="" />
              <span>{weather.label}</span>
            </button>
            <span className="hud-divider" aria-hidden="true" />
            <button type="button" className="hud-status__btn hud-status__tide" title={`Body Tide ${aura}% · ${rank.title}. Open Tidemark Vitality`} onMouseDown={keepCanvasFocus} onClick={() => setDrawer("vitality")}>
              Tide {aura}%
            </button>
          </div>

          <div className="hud-bar hud-actions" role="toolbar" aria-label="Sanctuary tools">
            <button type="button" className="hud-action" title="Customize Your Wayfarer & View Real-Life Unlocks" onMouseDown={keepCanvasFocus} onClick={() => setDrawer("character")}>
              <img className="hud-action__icon" src="/art/hud-wayfarer.webp" width={20} height={20} alt="" />
              <span className="hud-action__label">Wayfarer</span>
            </button>
            <button type="button" className="hud-action" title="Living Archipelago Sea Chart, Sky-Skiff Voyages & Drift Spirits" onMouseDown={keepCanvasFocus} onClick={() => setDrawer("archipelago")}>
              <img className="hud-action__icon" src="/art/hud-archipelago.webp" width={20} height={20} alt="" />
              <span className="hud-action__label">Islands</span>
              {encounters.length > 0 ? <span className="hud-action__badge" aria-label={`${encounters.length} active Drift Spirits`}>{encounters.length}</span> : null}
            </button>
            <button type="button" className="hud-action" title="Learning Atlas Paths, Life Aims & Daily Habits" onMouseDown={keepCanvasFocus} onClick={() => setDrawer("quests")}>
              <img className="hud-action__icon" src="/art/hud-aims.webp" width={20} height={20} alt="" />
              <span className="hud-action__label">Paths &amp; Aims</span>
            </button>
            <button type="button" className="hud-action" title="Horizon Trajectory Simulator & Weather" onMouseDown={keepCanvasFocus} onClick={() => setDrawer("trajectory")}>
              <img className="hud-action__icon" src="/art/hud-horizon.webp" width={20} height={20} alt="" />
              <span className="hud-action__label">Horizon</span>
            </button>
            <button type="button" className="hud-action" title="Daily Crossroads" onMouseDown={keepCanvasFocus} onClick={() => setDrawer("crossroads")}>
              <img className="hud-action__icon" src="/art/hud-crossroads.webp" width={20} height={20} alt="" />
              <span className="hud-action__label">Crossroads</span>
              {choicePending ? <span className="hud-action__dot" aria-label="Choice waiting" /> : null}
            </button>
            <button type="button" className="hud-action" title="Visual Tutorial & Field Guide (?)" onMouseDown={keepCanvasFocus} onClick={() => { setGuideTab("tour"); setDrawer("guide"); }}>
              <img className="hud-action__icon" src="/art/hud-guide.webp" width={20} height={20} alt="" />
              <span className="hud-action__label">Guide</span>
            </button>
          </div>
        </div>

        <div className="sanctuary-hud__center">
          {hint ? <p className="spell-hint" role="status">{hint}</p> : null}
          {trace ? (
            <div className="spell-trace" role="status" data-ok={trace.ok ? "true" : "false"}>
              <CompanionAvatar companionId={trace.companionId} size={34} bob={false} />
              <div className="spell-trace__text">
                <code className="spell-trace__tool">mcp://{trace.tool}</code>
                <p className="spell-trace__summary">{trace.summary}</p>
              </div>
              <div className="spell-trace__actions">
                <button type="button" className="hud-btn hud-btn--primary" onMouseDown={keepCanvasFocus} onClick={() => openGardener({ companionId: trace.companionId, focusedIdeaId: trace.ideaId, focusedIdeaTitle: trace.ideaTitle })}>Inspect Trace</button>
                <button type="button" className="hud-btn hud-btn--close" aria-label="Dismiss spell trace" onMouseDown={keepCanvasFocus} onClick={() => setTrace(null)}><GardenGlyph name="close" size={16} /></button>
              </div>
            </div>
          ) : null}
          {selectionPlate}
        </div>

        <div className="sanctuary-hud__bottom">
          {directMode ? <span /> : (
            <div className="sanctuary-move">
              <VirtualThumbstick joystickRef={joystickRef} />
              <span className="sanctuary-move__hint" aria-hidden="true">WASD · Shift · Space · E · V Wave · R Reset · Drag</span>
            </div>
          )}
          <div className="sanctuary-dock">
            {!directMode ? (
              <>
                <nav className="realm-travel" aria-label="Travel across island realms">
                  {GARDEN_REALMS.map((realm) => (
                    <button
                      key={realm.id}
                      type="button"
                      className="realm-travel__btn"
                      aria-pressed={activeRealm === realm.id}
                      title={`${realm.name} — ${realm.gardeningStyle}`}
                      onMouseDown={keepCanvasFocus}
                      onClick={() => travelToRealm(realm.id)}
                    >
                      {REALM_SHORT_LABELS[realm.id]}
                    </button>
                  ))}
                </nav>
                <span className="hud-divider" aria-hidden="true" />
              </>
            ) : null}
            <nav className="spell-deck" aria-label="Garden actions">
              {SPELLS.map((spell) => (
                <button
                  key={spell.kind}
                  type="button"
                  className="spell-card"
                  data-spell={spell.kind}
                  title={spell.hint}
                  aria-label={`${spell.label} — ${spell.hint}`}
                  aria-busy={busySpell === spell.kind || undefined}
                  disabled={Boolean(busySpell) && busySpell !== spell.kind}
                  onMouseDown={keepCanvasFocus}
                  onClick={() => onSpell(spell.kind)}
                >
                  <span className="spell-card__key" aria-hidden="true">{spell.keyHint}</span>
                  <img className="spell-card__art" src={spell.art} width={32} height={32} alt="" draggable={false} />
                  <span className="spell-card__label">{spell.label}</span>
                </button>
              ))}
            </nav>
          </div>
        </div>
      </div>

      <CharacterStudioDrawer
        open={drawer === "character"}
        onClose={() => setDrawer(null)}
        profile={settings.wayfarer}
        unlocks={unlocks}
        onDraftChange={setDraftWayfarer}
        onSaved={(next) => {
          setSettings(next);
          showRewardToast("Wayfarer updated across your Archipelago.");
        }}
        onEmote={triggerEmote}
      />

      <ArchipelagoDrawer
        open={drawer === "archipelago"}
        onClose={() => setDrawer(null)}
        settings={settings}
        ideas={ideas}
        encounters={encounters}
        unlocks={unlocks}
        onSailToIsland={sailToIsland}
        onSettingsUpdated={setSettings}
        onResolveEncounter={resolveEncounter}
      />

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
          void loadAll();
        }}
        onLearningChanged={(nextNodes, nextWallet) => {
          setLearningNodes(nextNodes);
          if (nextWallet) void refreshWallet(nextWallet);
          cast({ kind: "vitality", targetIdeaId: null, leveledUp: true });
          showRewardToast({ text: "Learning Atlas path verified!", sunbeams: 25, dewdrops: 15, levelUp: true });
          void loadAll();
        }}
        onHabitsChanged={(nextHabits, nextWallet, label) => {
          setHabits(nextHabits);
          if (nextWallet) void refreshWallet(nextWallet);
          cast({ kind: "vitality", targetIdeaId: null });
          showRewardToast(label ?? "Daily system logged!");
          void loadAll();
        }}
        onSettingsChanged={(next) => {
          setSettings(next);
          showRewardToast("Sanctuary mode updated.");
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
      <FieldGuideDrawer
        open={drawer === "guide"}
        initialTab={guideTab}
        tutorialCompleted={settings.tutorialCompleted}
        unlocks={unlocks}
        onClose={() => setDrawer(null)}
        onCompleteOrSkipTour={completeOrSkipTutorial}
        onTryAction={handleGuideTryAction}
      />
    </main>
  );
}
