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
import type { IslandPlace } from "@/contracts/island-interaction";
import { GARDEN_REALMS, WEATHER_CATALOG, type ResolvedWeather, type WeatherMood } from "@/contracts/weather";
import { CompanionAvatar, GardenGlyph, PlantSprite } from "@/components/art/GardenSprites";
import { GARDEN_REFRESH_EVENT, emitGardenRefresh, useGardenShell } from "@/components/shell/GardenShell";
import { ArchipelagoDrawer } from "./ArchipelagoDrawer";
import { CharacterStudioDrawer } from "./CharacterStudioDrawer";
import type { GuideTabId, TutorialTourStep } from "./FieldGuideData";
import { FieldGuideDrawer } from "./FieldGuideDrawer";
import { graphics, savedGraphics, setGraphics, type Graphics } from "./graphics";
import { WorldMusic } from "./WorldMusic";
import { islandCue } from "./island-music";
import { useIslandView } from "./IslandViewMenu";
import { IslandHud, IslandMap, type AdventurePage } from "./IslandHud";
import { SanctuarySelectionPlate, keepCanvasFocus } from "./SanctuaryHudParts";
import { CrossroadsDrawer, PlantInspectorDrawer, SowSeedDrawer, VitalityShrineDrawer, isPrivateIdea, sanctuaryApi, type CrossroadsResolved, type VitalityLogged } from "./SanctuaryModals";
import { QuestsAndSettingsDrawer } from "./SanctuaryQuestsModal";
import { TrajectoryAndWeatherDrawer } from "./TrajectoryAndWeatherDrawer";
import { SANCTUARY_STATIONS, computeGardenerRank, type ActiveSpellCast, type HotkeySpellKind, type SanctuaryCanvasProps, type SanctuaryProximity, type SanctuarySceneCallbacks, type SanctuaryStationInfo, type SanctuaryTeleportTarget, type SpellKind } from "./world-types";
import "./world.css";
import "./adventure.css";

const Starfall = dynamic(() => import("./starfall/Starfall").then(module => module.Starfall), { ssr: false });

const SanctuaryCanvas = dynamic<SanctuaryCanvasProps>(() => import("./SanctuaryCanvas").then((m) => m.SanctuaryCanvas), {
  ssr: false,
  loading: () => <div className="sanctuary-loading" role="status">Raising the island…</div>,
});

const DEFAULT_WEATHER: ResolvedWeather = { ...WEATHER_CATALOG.sunlit_breeze, reason: "Balanced everyday rhythm across your living terraces." };
const DEFAULT_BASELINE: TrajectoryBaseline = { currentIdeasCount: 0, currentBloomsCount: 0, currentLearningBuilt: 0, currentRootedHabits: 0, currentVitalityAura: 0.35, activeAimsCount: 0 };

const GARDENER_SPELLS = {
  branch: { companionId: "pip", message: "Create a counterargument branch for this seed", tool: "branch_and_link" },
  storm: { companionId: "bramble", message: "Run a weather pre-mortem on this seed", tool: "manage_goals_and_scenarios" },
} as const;

const TUTORIAL_DONE_STORAGE_KEY = "tidegrove_tutorial_done_v1";

type Drawer = "vitality" | "crossroads" | "quests" | "weather" | "trajectory" | "sow" | "inspect" | "character" | "archipelago" | "guide" | "starfall" | null;
type SpellTrace = { kind: "branch" | "storm"; tool: string; ok: boolean; summary: string; companionId: "pip" | "bramble"; ideaId: string; ideaTitle: string };

const errorText = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

/* ───────────── Workspace ───────────── */

export function SanctuaryWorldWorkspace() {
  const router = useRouter();
  const { wallet: shellWallet, quietMode, refreshWallet, playGardenChime, showRewardToast, openGardener, gardenerOpen } = useGardenShell();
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
  const [nearPrompt, setNearPrompt] = useState("");

  const [quality, setQuality] = useState<Graphics>("auto");
  useEffect(() => { setQuality(savedGraphics()); }, []);
  const [webglFailed, setWebglFailed] = useState(false);
  const [activeSpell, setActiveSpell] = useState<ActiveSpellCast | null>(null);
  const [busySpell, setBusySpell] = useState<SpellKind | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [trace, setTrace] = useState<SpellTrace | null>(null);
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [guideTab, setGuideTab] = useState<GuideTabId>("tour");
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [landed, setLanded] = useState(false);
  const [vista, setVista] = useState(false);
  const lens = useIslandView();
  const [objectivePage, setObjectivePage] = useState<AdventurePage>("story");
  const [objective, setObjective] = useState("");
  const [resume, setResume] = useState("");
  const [starCount, setStarCount] = useState(0);
  const [storyLights, setStoryLights] = useState(0);
  const [beacon, setBeacon] = useState<import("@/contracts/workshop").Beacon>();
  const [guideName, setGuideName] = useState<string | null>(null);
  const [treeFocus, setTreeFocus] = useState<import("@/contracts/remembering-tree").TreeFocus>();
  const [questGiver, setQuestGiver] = useState<string>();
  const [returnToStory, setReturnToStory] = useState<"origin" | "gear">();
  const closeStarfall = () => {
    setTreeFocus(undefined);
    if (/^#starfall(?:\/|$)/.test(window.location.hash)) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    setDrawer(null);
    void loadAll();
    void refreshWallet();
  };
  const openStarfall = (station?: SanctuaryStationInfo) => {
    setVista(false);
    setQuestGiver(station?.companionId);
    setDrawer("starfall");
  };
  const openPage = (page: AdventurePage) => {
    const hash = page === "story" ? "#starfall" : "#starfall/" + page;
    window.history.replaceState(window.history.state, "", hash);
    openStarfall();
  };
  const [weather, setWeather] = useState<ResolvedWeather>(DEFAULT_WEATHER);
  const [trajectoryBaseline, setTrajectoryBaseline] = useState<TrajectoryBaseline>(DEFAULT_BASELINE);
  const [activeRealm, setActiveRealm] = useState<IslandPlace>("meadow_hearth");
  const [teleportTarget, setTeleportTarget] = useState<SanctuaryTeleportTarget | null>(null);
  const [studioFocus, setStudioFocus] = useState<"face" | "outfit">("face");
  const [draftWayfarer, setDraftWayfarer] = useState<WayfarerProfile | null>(null);
  const [activeEmote, setActiveEmote] = useState<{ kind: WayfarerEmote; nonce: number } | null>(null);
  const [voyage, setVoyage] = useState<{ islandId: string; vessel: TravelVessel; nonce: number } | null>(null);
  const joystickRef = useRef({ x: 0, y: 0 });
  const plantingAt = useRef<[number, number, number] | null>(null);
  const proximityRef = useRef<SanctuaryProximity | null>(null);
  const spellCounter = useRef(0);
  const spellRef = useRef<(kind: HotkeySpellKind) => void>(() => {});
  const interactRef = useRef<(target: { idea: IdeaSummaryView | null; station: SanctuaryStationInfo | null }) => void>(() => {});

  const wallet = shellWallet ?? lifeState?.wallet ?? null;
  const rank = useMemo(() => computeGardenerRank(wallet, ideas.length, lifeState), [wallet, ideas.length, lifeState]);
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
        starfall?: { victories: number; storyLights: number; guide: string | null; objective?: string; objectivePage?: AdventurePage; resume?: string; beacon?: import("@/contracts/workshop").Beacon };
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
      setObjectivePage(questRes.value.starfall?.objectivePage ?? "story");
      setObjective(questRes.value.starfall?.objective ?? "");
      setResume(questRes.value.starfall?.resume ?? "");
      setStarCount(questRes.value.starfall?.victories ?? 0);
      setStoryLights(questRes.value.starfall?.storyLights ?? 0);
      setBeacon(questRes.value.starfall?.beacon);
      setGuideName(questRes.value.starfall?.guide ?? null);
      if (questRes.value.weather) setWeather(questRes.value.weather);
      if (questRes.value.unlocks) setUnlocks(questRes.value.unlocks);
    }
    setSettingsLoaded(true);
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

  // A direct adventure link should not build a second, hidden WebGL scene.
  // Once the island is visible, keep its camera and position across journal visits.
  useEffect(() => {
    if (drawer === "character" || !/^#starfall(?:\/|$)/.test(location.hash)) setLanded(true);
  }, [drawer]);

  useEffect(() => {
    if (!settingsLoaded) return;
    const sync = () => {
      const adventure = /^#starfall(?:\/|$)/.test(window.location.hash);
      setDrawer(active => adventure ? "starfall" : active === "starfall" ? null : active);
    };
    if (window.location.hash.startsWith("#starfall")) sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [settingsLoaded]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (drawer === "starfall" || gardenerOpen || document.querySelector(".bound-journal[open], .island-chart[open]")) return;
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
  }, [drawer, gardenerOpen]);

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
        setNearPrompt(proximity.prompt);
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
    const closestIdea = proximityRef.current?.nearestIdea ? ideas.find((i) => i.id === proximityRef.current?.nearestIdea?.id) ?? proximityRef.current.nearestIdea : null;
    const fallback = islandIdeas.find((i) => !openOnly || i.state !== "archived") ?? ideas.find((i) => !openOnly || i.state !== "archived") ?? null;
    const target = selectedIdea ?? closestIdea ?? fallback;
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
    if (isPrivateIdea(idea)) return setHint("This plant is private. Choose a shared plant for a Gardener spell.");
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

  const travelToRealm = (realmId: IslandPlace) => {
    clearFocus();
    if (directMode) setActiveRealm(realmId);
    if (realmId === "crossroads") {
      if (directMode) return setDrawer("crossroads");
      setTeleportTarget({ id: realmId, pos: SANCTUARY_STATIONS[1].worldPos, nonce: ++spellCounter.current });
      return;
    }
    const realm = GARDEN_REALMS.find((r) => r.id === realmId);
    if (!realm) return;
    if (directMode) {
      if (realmId === "meadow_hearth") return openPage("cottage");
      const station = SANCTUARY_STATIONS.find(item => item.worldPos[0] === realm.anchorPos[0] && item.worldPos[2] === realm.anchorPos[2]);
      if (station) callbacks.onSelectStation(station);
      return;
    }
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
    cast({ kind: "plant", targetIdeaId: idea.id, worldPos: plantingAt.current ?? proximityRef.current?.openPlotPos ?? undefined });
    plantingAt.current = null;
    playGardenChime("plant");
    if (!ideas.length) setHint("Your first seed. Choose Water to help it grow.");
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
    setHint((skipped ? "Tour skipped." : "Tour complete.") + " Press ? or find the Field guide under Journal → Island.");
    void sanctuaryApi<{ settings?: SanctuarySettings }>("/api/quests", {
      action: "update_settings",
      input: { tutorialCompleted: true },
    }).then((res) => { if (res.settings) setSettings(res.settings); }).catch(() => {});
  }, []);

  const handleGuideTryAction = useCallback((action: NonNullable<TutorialTourStep["tryAction"]>["id"]) => {
    if (action === "starfall") {
      completeOrSkipTutorial(false);
      setQuestGiver(undefined);
      setDrawer("starfall");
      return;
    }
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

  const illustrated = landed && graphics(quality) === "paper";
  const directMode = illustrated || webglFailed || settings.playStyle === "direct_fast";
  const selectionPlate = (
    <SanctuarySelectionPlate
      selectedIdea={selectedIdea}
      selectedStation={selectedStation}
      selectedEncounter={selectedEncounter}
      nearPrompt={directMode ? "" : nearPrompt}
      pendingGateCount={pendingGateCount}
      onInspectIdea={() => setDrawer("inspect")}
      onAskMcp={(idea) => openGardener({ companionId: "sproutling", focusedIdeaId: idea.id, focusedIdeaTitle: idea.title })}
      onResolveEncounter={resolveEncounter}
      onOpenDrawer={(next) => setDrawer(next)}
      onTalkCompanion={(companionId) => openGardener({ companionId, focusedIdeaId: null })}
      onAdventure={openStarfall}
      onInteractNearest={() => proximityRef.current?.interact()}
      onClear={clearFocus}
    />
  );
  return (
    <WorldMusic location={islandCue(activeIsland.biome, activeRealm)}><main className="sanctuary-page" data-webgl={directMode ? "fallback" : "live"}>
      <h1 className="sanctuary-sr-title">Asterweave · Tidegrove Island</h1>

      {directMode ? (
        <section className="sanctuary-clearing" aria-label="Sanctuary clearing (Direct Mode)">
          <div className="island-atlas">
            <IslandMap realm={activeRealm} visit={travelToRealm} />
            <div className="island-atlas__intro">
              <h2>{activeIsland.name}</h2>
              <p>Choose a place on the map, or tend the ideas growing here.</p>
              <button type="button" className="hud-btn hud-btn--primary" onClick={() => openPage("tree")}>Remembering Tree</button>
              <button type="button" className="hud-btn" onClick={() => setDrawer("archipelago")}>Sail to other islands</button>
              {encounters.map(spirit => <button type="button" key={spirit.id} className="hud-btn"
                onClick={() => callbacks.onSelectEncounter?.(spirit)}>{spirit.name}</button>)}
              <p className="sanctuary-clearing__note">{webglFailed ? "3D is unavailable here. All activities are still open." : illustrated ? "Change graphics in Journal → Settings." : "Choose 3D in Paths & Aims."}</p>
            </div>
          </div>
          <ul className="sanctuary-clearing__plots">
            {islandIdeas.map((idea) => (
              <li key={idea.id}>
                <button type="button" className="sanctuary-tile" aria-pressed={selectedIdeaId === idea.id} onClick={() => callbacks.onSelectIdea(idea)}>
                  <PlantSprite stage={idea.growthStage} isPrivateGreenhouse={isPrivateIdea(idea)} authorship={idea.authorship} hydratedRecently={idea.hydratedRecently} wateringActive={activeSpell?.kind === "water" && activeSpell.targetIdeaId === idea.id} size={58} />
                  <span className="sanctuary-tile__title">{idea.title}</span>
                </button>
              </li>
            ))}
            {islandIdeas.length === 0 ? <li className="sanctuary-clearing__empty">Choose Plant to start with a thought or question.</li> : null}
          </ul>
        </section>
      ) : (
        <div className="sanctuary-stage">
          {landed && settingsLoaded && <SanctuaryCanvas key={quality}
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
            masteryCount={masteryCount + starCount}
            storyLights={storyLights}
            beacon={beacon}
            adventureOpen={drawer === "starfall"}
            controlsBlocked={!!drawer || gardenerOpen}
            guideOpen={drawer === "guide"}
            viewRequest={lens.view} vista={vista} leaveVista={() => setVista(false)}
            onEnterCottage={() => openPage("cottage")}
            onOpenPlot={pos => { plantingAt.current = pos; setDrawer("sow"); }}
            questGuide={!quietMode && settings.playStyle !== "calm_garden" ? SANCTUARY_STATIONS.find(station => station.companionId === guideName) : undefined}
            onFollowGuide={() => openStarfall()}
            onVisitTree={target => { setTreeFocus(target); openPage("tree"); }}
            wayfarer={liveWayfarer}
            activeEmote={activeEmote}
            portraitFocus={drawer === "character" && studioFocus}
            activeIsland={activeIsland}
            voyage={voyage}
            encounters={encounters}
          />}
        </div>
      )}

      <div className="sanctuary-hud">
        <IslandHud quality={quality} adjust={value => {
          setGraphics(value); setQuality(value); setWebglFailed(false);
        }} island={activeIsland.name} realm={activeRealm} weather={weather.label} rank={rank.title} empty={settingsLoaded && !ideas.length}
          resume={resume} objectivePage={objectivePage} objective={objective} encounterCount={encounters.length} choicePending={choicePending}
          pending={pendingGateCount} direct={directMode} blocked={!!drawer || gardenerOpen} busy={busySpell}
          joystick={joystickRef} visit={travelToRealm} spell={onSpell} show={setDrawer} play={openPage}
          guide={() => { setGuideTab("tour"); setDrawer("guide"); }}
          vista={vista} setVista={open => { clearFocus(); setVista(open); }}
          lens={lens} emote={triggerEmote}
          selection={!!(selectedIdea || selectedStation || selectedEncounter)} />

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
          {!vista && selectionPlate}
        </div>

      </div>

      <CharacterStudioDrawer
        open={drawer === "character"}
        initialTab={returnToStory}
        studioFocus={studioFocus} onFocusChange={setStudioFocus}
        onClose={() => {
          setDrawer(returnToStory ? "starfall" : null);
          setReturnToStory(undefined);
        }}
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
      <SowSeedDrawer open={drawer === "sow"} onClose={() => { plantingAt.current = null; setDrawer(null); }} onPlanted={onPlanted} />
      <PlantInspectorDrawer
        idea={selectedIdea}
        open={drawer === "inspect"}
        onClose={() => setDrawer(null)}
        busy={Boolean(busySpell)}
        onWater={(idea) => void castWater(idea)}
        onBranch={(idea) => { setDrawer(null); void castGardener("branch", idea); }}
        onStorm={(idea) => { setDrawer(null); void castGardener("storm", idea); }}
      />
      {drawer === "starfall" && <Starfall wayfarer={liveWayfarer} canUseAstrolabe={!!unlocks?.idea_canopy_grown.unlocked}
        carry={async tool => {
          const res = await sanctuaryApi<{ settings: SanctuarySettings }>("/api/quests", {
            action: "update_settings", input: { wayfarer: { tool, customized: true } },
          });
          setSettings(res.settings);
        }} questGiver={questGiver} treeFocus={treeFocus} ideas={ideas}
        onPier={directMode ? undefined : () => {
          closeStarfall();
          clearFocus();
          setTeleportTarget({ id: "starfall-pier", pos: [0, 0, 15.4], nonce: ++spellCounter.current });
        }}
        onStudio={tab => { setReturnToStory(tab); setDrawer("character"); }}
        onClose={closeStarfall}
        onChime={won => playGardenChime(won ? "bloom" : "water")} />}
      <FieldGuideDrawer
        open={drawer === "guide"}
        initialTab={guideTab}
        direct={directMode}
        tutorialCompleted={settings.tutorialCompleted}
        unlocks={unlocks}
        onClose={() => setDrawer(null)}
        onCompleteOrSkipTour={completeOrSkipTutorial}
        onTryAction={handleGuideTryAction}
      />
    </main></WorldMusic>
  );
}
