"use client";

/**
 * The Meadow — Idea Branch's living home. Up to six awake ideas grow out of the painted terrace
 * beds, the Seed Pouch sits on the sunny bottom edge, and every plant rests in the calm beds below.
 * An optional Reflection Nook keeps private notes under the greenhouse cloche, apart from the ideas on show.
 * This workspace owns the garden data, the JSON transport and the watering ritual.
 */
import { gardenFetch } from "@/components/shell/garden-session";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { WateringResult } from "@/contracts/garden-economy";
import type { GrowthStage, IdeaSummaryView } from "@/contracts/types";
import { GardenGlyph, IllustratedWorldHero, PlantSprite, STAGE_ART_SIZE, WORLD_SCENES } from "@/components/art/GardenSprites";
import { EmptyClearing, StoryButton, WoodStakeLabel } from "@/components/ui/GardenPrimitives";
import { GARDEN_REFRESH_EVENT, useGardenShell } from "@/components/shell/GardenShell";
import { PlantJournalDrawer, isPrivate, plantWhisper, provenanceClass, waterVerb } from "./PlantJournalDrawer";
import { isReflection } from "./reflection";
import { ReflectionNook } from "./ReflectionNook";
import { SeedPouchBar } from "./SeedPouchBar";
import "./meadow.css";

/* ───────────── Transport ───────────── */

/** JSON over fetch. A failure carries `status`; 0 means the network itself was out of reach. */
async function gardenApi<T>(path: string, method: "GET" | "POST" | "PATCH" = "GET", body?: unknown): Promise<T> {
  const init: RequestInit = { method, cache: "no-store" };
  if (body !== undefined) Object.assign(init, { headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const res = await gardenFetch(path, init).catch(() => null);
  const data = res ? ((await res.json().catch(() => null)) as (T & { message?: string }) | null) : null;
  if (res?.ok && data !== null) return data;
  const message = !res ? "The garden is out of reach right now." : (data?.message ?? `The garden could not do that (${res.status}).`);
  throw Object.assign(new Error(message), { status: res?.status ?? 0 });
}

/* ───────────── The painted beds ───────────── */

/** Where plants can stand in the meadow painting (x, y as fractions of the 1376×768 art), front-of-mind first. */
const ART = { w: 1376, h: 768 };
/** Central terrace, front terrace right, bench bed, front terrace left, west bed, greenhouse border. */
const WIDE_BEDS = [[0.432, 0.632], [0.535, 0.752], [0.65, 0.582], [0.335, 0.772], [0.242, 0.658], [0.745, 0.7]];
/** A phone's 4:5 crop keeps only the middle of the painting: four beds, spaced for 44px touch targets. */
const NARROW_BEDS = [[0.448, 0.636], [0.556, 0.75], [0.667, 0.582], [0.34, 0.772]];
const STAKE_TILT = [-2, 1.5, -1, 2, -1.5, 1];
/** Room a plot keeps clear above its plant (the water droplet) and below it (the wooden stake). */
const DROP_ROOM = 46;
const STAKE_ROOM = 38;
const [FOCUS_X, FOCUS_Y] = WORLD_SCENES.meadow.focus.split(" ").map((part) => parseFloat(part) / 100);
/** Portrait heights so a potted acorn reads smaller than a grown tree. */
const STAGE_HEIGHT: Record<GrowthStage, number> = { seed: 60, sprout: 78, sapling: 92, tree: 108, bloom: 98, bulb: 58 };
const spriteSize = (idea: IdeaSummaryView, scale = 1) => Math.round(Math.max(44, (isPrivate(idea) ? 96 : STAGE_HEIGHT[idea.growthStage]) * scale));
const spriteAspect = (idea: IdeaSummaryView) => (isPrivate(idea) ? 0.65 : STAGE_ART_SIZE[idea.growthStage].w / STAGE_ART_SIZE[idea.growthStage].h);
type MeadowPlot = { slot: number; x: number; y: number; idea: IdeaSummaryView; height: number; stake: number; box: [left: number, top: number, right: number, bottom: number] };

const FILTERS: Array<{ id: string; label: string; test: (idea: IdeaSummaryView) => boolean }> = [
  { id: "all", label: "All", test: () => true },
  { id: "ai", label: "AI Sprouts", test: (idea) => idea.authorship === "ai_provisional" },
  { id: "greenhouse", label: "Greenhouse", test: isPrivate },
  { id: "bulbs", label: "Sleeping Bulbs", test: (idea) => idea.state === "dormant" },
  /* Shown only once a reflection exists, so an ideas-only garden stays uncluttered. */
  { id: "reflections", label: "Reflections", test: isReflection },
];
const PAGE = 12;
const clip = (text: string, max = 44) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/** One watering: the server's answer, whether the splash has landed, and whether the can has flown off. */
type Ritual = { result: WateringResult | null; splashed: boolean; ended: boolean };

export function MeadowWorkspace() {
  const { wallet, refreshWallet, playGardenChime, showRewardToast } = useGardenShell();
  const [ideas, setIdeas] = useState<IdeaSummaryView[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [wateringId, setWateringId] = useState<string | null>(null);
  const [celebrateId, setCelebrateId] = useState<string | null>(null);
  const [journalId, setJournalId] = useState<string | null>(null);
  const [journalOpen, setJournalOpen] = useState(false);
  const [reflecting, setReflecting] = useState(false);
  const [scene, setScene] = useState({ w: 0, h: 0 });
  const sceneRef = useRef<HTMLDivElement>(null);
  const pouchInput = useRef<HTMLTextAreaElement>(null);
  const rituals = useRef(new Map<string, Ritual>());

  /* ───────────── Garden data ───────────── */

  const load = useCallback(async () => {
    try {
      const data = await gardenApi<{ ideas: IdeaSummaryView[]; total: number }>("/api/ideas?limit=200");
      setIdeas(data.ideas);
      setTotal(data.total);
      setStatus("ready");
    } catch {
      setStatus((current) => (current === "ready" ? current : "error"));
    }
  }, []);

  useEffect(() => {
    const onRefresh = () => void load();
    void load();
    window.addEventListener(GARDEN_REFRESH_EVENT, onRefresh);
    return () => window.removeEventListener(GARDEN_REFRESH_EVENT, onRefresh);
  }, [load]);

  useEffect(() => {
    const el = sceneRef.current;
    if (!el) return;
    const measure = () => setScene({ w: el.clientWidth, h: el.clientHeight });
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  /** Golden petal burst + squash-and-stretch, replayed from a clean frame. */
  const burst = useCallback((id: string) => {
    window.setTimeout(() => setCelebrateId(id), 80);
    window.setTimeout(() => setCelebrateId((current) => (current === id ? null : current)), 1900);
  }, []);

  /** Celebrate a ritual and let the header wallet catch up. Only watering reports amounts: the server states them. */
  const reward = useCallback(
    (text: string) => {
      showRewardToast(text);
      void refreshWallet();
    },
    [refreshWallet, showRewardToast],
  );

  const onPlanted = useCallback(
    (planted: IdeaSummaryView[], fromPouch: boolean) => {
      setIdeas((list) => [...planted, ...list.filter((idea) => !planted.some((seed) => seed.id === idea.id))]);
      if (planted[0]) burst(planted[0].id);
      reward(planted.length > 1 ? `${planted.length} seeds planted ${fromPouch ? "from your offline pouch" : "from one thought"}` : `Seed planted: ${clip(planted[0]?.title ?? "a new thought")}`);
      void load();
    },
    [burst, load, reward],
  );

  /* A reflection is quiet: no petal burst, just a soft acknowledgement. */
  const onReflectionKept = useCallback(
    (kept: IdeaSummaryView[]) => {
      setIdeas((list) => [...kept, ...list.filter((idea) => !kept.some((note) => note.id === idea.id))]);
      reward("Kept privately in your greenhouse");
      void load();
    },
    [load, reward],
  );

  const onJournalChanged = useCallback(
    (change?: { toast: string; focusId?: string }) => {
      if (change?.focusId) setJournalId(change.focusId);
      if (change) reward(change.toast);
      void load();
    },
    [load, reward],
  );

  /* ───────────── The watering ritual ───────────── */

  /** The new growth stage shows as the splash lands; a level-up bursts once the can has flown off. */
  const advance = useCallback(
    (id: string) => {
      const ritual = rituals.current.get(id);
      if (!ritual?.result) return;
      const { idea, leveledUp } = ritual.result;
      if (ritual.splashed) setIdeas((list) => list.map((it) => (it.id === id ? idea : it)));
      if (!ritual.ended) return;
      rituals.current.delete(id);
      if (leveledUp) burst(id);
    },
    [burst],
  );

  const endWatering = useCallback(
    (id: string) => {
      const ritual = rituals.current.get(id);
      if (ritual) ritual.splashed = ritual.ended = true;
      setWateringId((current) => (current === id ? null : current));
      advance(id);
    },
    [advance],
  );

  const water = useCallback(
    async (idea: IdeaSummaryView, openQuestion?: string) => {
      const { id } = idea;
      if (rituals.current.has(id)) return;
      const ritual: Ritual = { result: null, splashed: false, ended: false };
      const mine = () => rituals.current.get(id) === ritual;
      rituals.current.set(id, ritual);
      setWateringId(id);
      window.setTimeout(() => {
        ritual.splashed = true;
        if (mine()) advance(id);
      }, 1300);
      window.setTimeout(() => mine() && endWatering(id), 2800);
      try {
        const res = await gardenApi<WateringResult>(`/api/ideas/${encodeURIComponent(id)}/water`, "POST", openQuestion ? { openQuestion } : {});
        playGardenChime(res.leveledUp || res.adoptedProvisional ? "bloom" : "water");
        void refreshWallet(res.wallet);
        showRewardToast(res.reward.celebrationText, { dewdrops: res.reward.dewdrops, sunbeams: res.reward.sunbeams });
        ritual.result = res;
        /* Everything is current at once, but the plant keeps its old shape until the water lands. */
        if (!ritual.splashed) setIdeas((list) => list.map((it) => (it.id === id ? { ...res.idea, growthStage: res.previousStage } : it)));
        advance(id);
      } catch (err) {
        if (mine()) rituals.current.delete(id);
        setWateringId((current) => (current === id ? null : current));
        showRewardToast(err instanceof Error ? err.message : "The watering can came up empty. Try again.");
      }
    },
    [advance, endWatering, playGardenChime, refreshWallet, showRewardToast],
  );

  /* ───────────── What to show ───────────── */

  /**
   * Awake ideas, tended garden plants first, projected onto the painted beds exactly as the hero crops them.
   * A bed is skipped when its plot would leave the frame or touch a neighbour, so controls never overlap.
   */
  const meadowPlots = useMemo(() => {
    const placed: MeadowPlot[] = [];
    if (scene.w === 0) return placed;
    const zoom = Math.max(scene.w / ART.w, scene.h / ART.h);
    const cropX = (ART.w * zoom - scene.w) * FOCUS_X;
    const cropY = (ART.h * zoom - scene.h) * FOCUS_Y;
    const size = Math.min(1, Math.max(0.6, scene.w / 1100));
    const stake = Math.round(Math.min(104, Math.max(84, scene.w * 0.088)));
    /* The painting is for ideas; private reflections rest in the beds below. */
    const ideasOnly = ideas.filter((idea) => !isReflection(idea));
    const awake = [...ideasOnly.filter((idea) => idea.state === "garden"), ...ideasOnly.filter((idea) => idea.state === "inbox")];
    (scene.w < 560 ? NARROW_BEDS : WIDE_BEDS).forEach(([bedX, bedY], slot) => {
      const idea = awake[placed.length];
      if (!idea) return;
      const height = spriteSize(idea, size);
      const half = Math.max(stake, height * spriteAspect(idea)) / 2 + 1;
      const x = bedX * ART.w * zoom - cropX;
      const y = bedY * ART.h * zoom - cropY;
      const box: MeadowPlot["box"] = [x - half, y - height - DROP_ROOM, x + half, y + STAKE_ROOM];
      const clear = box[0] >= 0 && box[2] <= scene.w && placed.every((other) => box[0] >= other.box[2] || box[2] <= other.box[0] || box[1] >= other.box[3] || box[3] <= other.box[1]);
      if (clear) placed.push({ slot, x, y, idea, height, stake, box });
    });
    return placed;
  }, [ideas, scene]);

  const matches = useMemo(() => {
    const test = FILTERS.find((entry) => entry.id === filter)?.test ?? (() => true);
    const needle = query.trim().toLowerCase();
    return ideas.filter((idea) => test(idea) && (!needle || `${idea.title} ${idea.verbatimText} ${idea.tags.join(" ")}`.toLowerCase().includes(needle)));
  }, [ideas, filter, query]);

  const hasReflections = useMemo(() => ideas.some(isReflection), [ideas]);
  const filters = FILTERS.filter((entry) => entry.id !== "reflections" || hasReflections || filter === entry.id);
  const journalIdea = ideas.find((idea) => idea.id === journalId) ?? null;
  const openJournal = (idea: IdeaSummaryView) => {
    setJournalId(idea.id);
    setJournalOpen(true);
  };
  const sprite = (idea: IdeaSummaryView) => ({
    stage: idea.growthStage,
    isPrivateGreenhouse: isPrivate(idea),
    authorship: idea.authorship,
    hydratedRecently: idea.hydratedRecently,
    wateringActive: wateringId === idea.id,
    wateringCanTier: wallet?.wateringCanTier,
    celebrate: celebrateId === idea.id,
    onWateringEnd: () => endWatering(idea.id),
  });
  const showAll = () => {
    setFilter("all");
    setQuery("");
    setShown(PAGE);
  };

  return (
    <>
      <div className="meadow-scene" ref={sceneRef}>
        <IllustratedWorldHero scene="meadow" size="grand" className="meadow-hero" title="Your living meadow" titleAs="h1" subtitle="Tap a plant to tend it, grow a branch or water it with a question." unlockedUpgrades={wallet?.unlockedUpgrades}>
          <div className="meadow-stage anim-breathe">
            {meadowPlots.map(({ slot, x, y, idea, height, stake }) => (
              <div key={idea.id} className="meadow-plot" data-watering={wateringId === idea.id || undefined} style={{ left: x, top: y, zIndex: Math.round(y), "--plot-h": `${height}px`, "--stake-w": `${stake}px` } as CSSProperties}>
                <button type="button" className="meadow-plot__open" onClick={() => openJournal(idea)}>
                  <PlantSprite {...sprite(idea)} size={height} swaySeed={slot} />
                  <WoodStakeLabel tilt={STAKE_TILT[slot]}>{idea.title}</WoodStakeLabel>
                </button>
                <button type="button" className="meadow-plot__water" aria-label={`${waterVerb(idea)} ${idea.title}`} title={waterVerb(idea)} onClick={() => void water(idea)}>
                  <span className="meadow-plot__drop"><GardenGlyph name="droplet" tone="dew" size={16} /></span>
                </button>
              </div>
            ))}
          </div>
        </IllustratedWorldHero>
      </div>

      <SeedPouchBar api={gardenApi} onPlanted={onPlanted} inputRef={pouchInput} />
      <ReflectionNook api={gardenApi} open={reflecting} onOpenChange={setReflecting} onKept={onReflectionKept} />

      <section className="beds" aria-label="Planted beds">
        {ideas.length > 0 ? (
          <div className="beds__whisper">
            <div className="beds__filters" role="group" aria-label="Show">
              {filters.map((entry) => (
                <button key={entry.id} type="button" className="filter-pill" aria-pressed={filter === entry.id} onClick={() => (setFilter(entry.id), setShown(PAGE))}>
                  {entry.label}
                </button>
              ))}
            </div>
            <input className="soft-field beds__search" type="search" dir="auto" value={query} placeholder="Search your garden" aria-label="Search your garden" onChange={(event) => (setQuery(event.target.value), setShown(PAGE))} />
          </div>
        ) : null}
        <p className="visually-hidden" role="status">{status === "ready" ? `${matches.length} ${matches.length === 1 ? "plant" : "plants"} shown` : ""}</p>

        {status === "loading" ? <p className="beds__quiet">Waking the meadow…</p> : null}
        {status === "error" ? (
          <EmptyClearing title="The meadow gate is stuck" body="Your garden could not be reached. Nothing is lost; try the gate again." action={<StoryButton onClick={() => (setStatus("loading"), void load())}>Try again</StoryButton>} />
        ) : null}
        {status === "ready" && ideas.length === 0 ? (
          <EmptyClearing
            body="Drop in one half-formed thought, exactly as it comes. Tend the ones that matter, and connect them as they grow."
            action={
              <div className="beds__empty-actions">
                <StoryButton onClick={() => pouchInput.current?.focus()}>Plant your first seed</StoryButton>
                {reflecting ? null : <StoryButton variant="ghost" onClick={() => setReflecting(true)}>Or begin with a private reflection</StoryButton>}
              </div>
            }
          />
        ) : null}
        {status === "ready" && ideas.length > 0 && matches.length === 0 ? (
          <EmptyClearing title="Nothing growing here yet" body="No plant matches that filter or search. The rest of your garden is still safe in its beds." action={<StoryButton variant="paper" onClick={showAll}>Show all plants</StoryButton>} />
        ) : null}

        {matches.length > 0 ? (
          <ul className="beds__grid">
            {matches.slice(0, shown).map((idea, i) => (
              <li key={idea.id} className={`plot ${provenanceClass(idea)}`}>
                <span className="plot__plant">
                  <PlantSprite {...sprite(idea)} size={spriteSize(idea)} swaySeed={i} />
                </span>
                <h3 className="plot__title" dir="auto">{idea.title}</h3>
                <p className="plot__preview" dir="auto">{idea.verbatimText.trim() === idea.title.trim() ? (idea.assistantSummary ?? "") : idea.verbatimText}</p>
                <div className="plot__foot">
                  <span className="plot__whisper">{plantWhisper(idea)}</span>
                  <StoryButton variant="ghost" size="sm" className="plot__water" icon={<GardenGlyph name="droplet" tone="dew" size={16} />} aria-label={`${waterVerb(idea)} ${idea.title}`} onClick={() => void water(idea)}>
                    {waterVerb(idea)}
                  </StoryButton>
                  <StoryButton variant="ghost" size="sm" className="plot__open" aria-label={`Open ${idea.title}`} onClick={() => openJournal(idea)}>
                    Open
                  </StoryButton>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        {matches.length > shown ? (
          <p className="beds__more">
            <StoryButton variant="paper" onClick={() => setShown((count) => count + PAGE)}>Show more plants</StoryButton>
            {Math.min(shown, matches.length)} of {matches.length} in view
          </p>
        ) : total > ideas.length && filter === "all" && !query ? (
          <p className="beds__more">Showing your {ideas.length} most recently tended plants of {total}.</p>
        ) : null}
      </section>

      <PlantJournalDrawer
        api={gardenApi}
        open={journalOpen && journalIdea !== null}
        idea={journalIdea}
        wateringActive={journalIdea !== null && wateringId === journalIdea.id}
        celebrate={journalIdea !== null && celebrateId === journalIdea.id}
        onWater={(idea, openQuestion) => void water(idea, openQuestion)}
        onWateringEnd={() => journalIdea && endWatering(journalIdea.id)}
        onClose={() => setJournalOpen(false)}
        onChanged={onJournalChanged}
      />
    </>
  );
}
