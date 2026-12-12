"use client";

/**
 * The Canopy — one idea's branches, counter-branches and bridges. Two views of
 * the same neighbourhood: a radial storybook canvas and an accessible outline.
 */
import { createSeedReceipt } from "@/components/garden/seed-receipt";
import { gardenFetch } from "@/components/shell/garden-session";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { BaseEdge, Controls, EdgeLabelRenderer, Handle, Position, ReactFlow, type Edge, type EdgeProps, type Node, type NodeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { WateringResult } from "@/contracts/garden-economy";
import type { EdgeRelationType, IdeaEdgeRecord, IdeaRevisionRecord, IdeaSummaryView } from "@/contracts/types";
import { GardenGlyph, IllustratedWorldHero, PlantSprite, STAGE_LABELS } from "@/components/art/GardenSprites";
import { GARDEN_REFRESH_EVENT, emitGardenRefresh, useGardenShell } from "@/components/shell/GardenShell";
import { EmptyClearing, GrowthJourneyStrip, JournalDrawer, StoryButton, WoodStakeLabel, storyButtonClass } from "@/components/ui/GardenPrimitives";
import { growTree, type CanopyGraph, type CanopyTree } from "./canopy-layout";
import "./canopy.css";

type Vars = CSSProperties & Record<`--${string}`, string>;
interface IdeaDetail { idea: IdeaSummaryView; revisions: IdeaRevisionRecord[]; edges: Array<IdeaEdgeRecord & { direction: "outgoing" | "incoming"; neighborTitle: string }> }
type SeedFlowNode = Node<{ idea: IdeaSummaryView; isCenter: boolean; watering: boolean; wateringCanTier?: "tin" | "brass" | "starlight"; seed: number; onOpen: (id: string) => void }, "seed">;
type VineFlowEdge = Edge<{ relation: EdgeRelationType; rationale: string; suggested: boolean; bend: number }, "vine">;

const RELATIONS: Record<EdgeRelationType, { label: string; plant: string; accent: string; wash: string }> = {
  derived_from: { label: "Derivation", plant: "moss vine", accent: "var(--color-moss)", wash: "var(--color-tint-leaf)" },
  contradicts: { label: "Counterargument", plant: "berry briar", accent: "var(--color-accent-berry)", wash: "var(--color-tint-berry)" },
  relates_to: { label: "Bridge", plant: "sky thread", accent: "var(--color-accent-sky)", wash: "var(--color-tint-sky)" },
};
const RELATION_IDS = Object.keys(RELATIONS) as EdgeRelationType[];
const vine = (relation: EdgeRelationType): Vars => ({ "--vine": RELATIONS[relation].accent, "--vine-wash": RELATIONS[relation].wash });

const FRAMES = {
  human: { className: "provenance-human", label: "Human" },
  ai: { className: "provenance-ai", label: "Provisional AI sprout" },
  greenhouse: { className: "provenance-greenhouse", label: "Private greenhouse" },
};
const frameOf = (idea: IdeaSummaryView) => (!idea.privacy.clientReadable ? "greenhouse" : idea.authorship === "ai_provisional" ? "ai" : "human");
const frameLabel = (idea: IdeaSummaryView) => (frameOf(idea) === "human" && idea.authorship === "ai_adopted" ? "Adopted AI sprout" : FRAMES[frameOf(idea)].label);
/** Pills carry a short read; the full rationale is in the tooltip, the outline and the journal. */
const brief = (text: string) => (text.length > 42 ? `${text.slice(0, 40).trimEnd()}…` : text);
const reason = (err: unknown) => (err instanceof Error ? err.message : "Something rustled, but nothing answered.");
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

async function api<T>(url: string, body?: unknown): Promise<T> {
  const res = await gardenFetch(url, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message ?? `The canopy could not be reached (${res.status}).`);
  return data as T;
}

/* ───────────── Canvas pieces ───────────── */

function SeedNode({ data }: NodeProps<SeedFlowNode>) {
  const { idea, isCenter, watering, wateringCanTier, seed, onOpen } = data;
  const frame = frameOf(idea);
  return (
    <div className="seed-node" data-center={isCenter || undefined}>
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <Handle type="source" position={Position.Top} isConnectable={false} />
      <button type="button" className={`seed-node__plot ${FRAMES[frame].className}`} aria-current={isCenter || undefined} onClick={() => onOpen(idea.id)}>
        <PlantSprite stage={idea.growthStage} size={74} isPrivateGreenhouse={frame === "greenhouse"} authorship={idea.authorship} hydratedRecently={idea.hydratedRecently} wateringActive={watering} wateringCanTier={wateringCanTier} swaySeed={seed} alt={STAGE_LABELS[idea.growthStage]} />
        <WoodStakeLabel tilt={seed % 2 ? 1 : -1.2} title={idea.title}>{idea.title}</WoodStakeLabel>
        <span className="seed-node__frame">{frameLabel(idea)}{isCenter ? <span className="visually-hidden"> (center idea)</span> : null}</span>
      </button>
    </div>
  );
}

function VineEdge({ id, sourceX: sx, sourceY: sy, targetX: tx, targetY: ty, style, data }: EdgeProps<VineFlowEdge>) {
  if (!data) return null;
  const cx = (sx + tx) / 2 - (ty - sy) * data.bend;
  const cy = (sy + ty) / 2 + (tx - sx) * data.bend;
  const x = (sx + 2 * cx + tx) / 4; /* the curve's midpoint, clear of both seeds */
  const y = (sy + 2 * cy + ty) / 4;
  return (
    <>
      <BaseEdge id={id} path={`M${sx},${sy} Q${cx},${cy} ${tx},${ty}`} style={style} />
      <EdgeLabelRenderer>
        <span className="vine-pill" data-suggested={data.suggested || undefined} title={`${data.suggested ? "Suggested link. " : ""}${data.rationale}`} style={{ ...vine(data.relation), transform: `translate(-50%, -50%) translate(${x}px, ${y}px)` }}>
          <strong>{RELATIONS[data.relation].label}</strong> {brief(data.rationale)}
        </span>
      </EdgeLabelRenderer>
    </>
  );
}

const NODE_TYPES = { seed: SeedNode };
const EDGE_TYPES = { vine: VineEdge };

/* ───────────── Shared pieces ───────────── */

function TreeRings({ revisions }: { revisions: IdeaRevisionRecord[] }) {
  if (revisions.length === 0) return <p className="canopy__hint">No rings yet. Each revision or change of stance adds one.</p>;
  return (
    <ol className="rings">
      {revisions.map((ring) => (
        <li key={ring.id} className="rings__ring">
          <span className="rings__n">Ring {ring.revision}: {ring.reason}</span>
          <span className="rings__meta">Stance: {ring.stance.replace("_", " ")} · {ring.claimedActorLabel} · {day(ring.createdAt)}</span>
        </li>
      ))}
    </ol>
  );
}

function RelationSelect({ label }: { label: string }) {
  return (
    <label className="canopy-field">
      {label}
      <select name="relation" defaultValue="derived_from">
        {RELATION_IDS.map((id) => <option key={id} value={id}>{RELATIONS[id].label} ({RELATIONS[id].plant})</option>)}
      </select>
    </label>
  );
}

/** The non-graph alternative: the same tree as nested lists, plus rings and every edge's rationale. */
function CanopyOutline({ tree, graph, byId, focusTitle, revisions, onOpen }: { tree: CanopyTree; graph: CanopyGraph; byId: Map<string, IdeaSummaryView>; focusTitle: string; revisions: IdeaRevisionRecord[]; onOpen: (id: string) => void }) {
  const title = (id: string) => byId.get(id)?.title ?? "an idea outside this view";
  const branch = (id: string) => {
    const idea = byId.get(id);
    const link = tree.via.get(id);
    if (!idea) return null;
    return (
      <li key={id}>
        <button type="button" className={`outline-row ${FRAMES[frameOf(idea)].className}`} aria-current={id === tree.root || undefined} onClick={() => onOpen(id)}>
          <PlantSprite stage={idea.growthStage} size={44} sway={false} isPrivateGreenhouse={frameOf(idea) === "greenhouse"} authorship={idea.authorship} />
          <span className="outline-row__text">
            <span className="outline-row__title">{idea.title}</span>
            <span className="outline-row__meta">{STAGE_LABELS[idea.growthStage]} · {frameLabel(idea)} · {idea.ringCount} {idea.ringCount === 1 ? "ring" : "rings"}</span>
          </span>
        </button>
        {link ? <p className="outline-why" style={vine(link.relationType)}><strong>{RELATIONS[link.relationType].label}:</strong> {link.rationale}</p> : null}
        {!link && id !== tree.root ? <p className="outline-why">Not linked to the center yet.</p> : null}
        {tree.kids.get(id)!.length > 0 ? <ul role="list">{tree.kids.get(id)!.map(branch)}</ul> : null}
      </li>
    );
  };
  return (
    <div className="canopy-outline">
      <section aria-labelledby="canopy-outline-tree">
        <h2 id="canopy-outline-tree">Branch outline</h2>
        <ul role="list" className="outline-tree">{branch(tree.root)}</ul>
      </section>
      <section aria-labelledby="canopy-outline-rings">
        <h2 id="canopy-outline-rings">Tree rings: {focusTitle}</h2>
        <TreeRings revisions={revisions} />
      </section>
      <section aria-labelledby="canopy-outline-links">
        <h2 id="canopy-outline-links">Every connection and why</h2>
        {graph.edges.length === 0 ? <p className="canopy__hint">No connections yet. Grow a branch to start the tree.</p> : null}
        <ul role="list" className="outline-links">
          {graph.edges.map((edge) => (
            <li key={edge.id} className="outline-why" style={vine(edge.relationType)}>
              <strong>{RELATIONS[edge.relationType].label}{edge.status === "suggested" ? " (suggested)" : ""}:</strong> {title(edge.fromIdeaId)} → {title(edge.toIdeaId)}. {edge.rationale}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* ───────────── Workspace ───────────── */

export function CanopyWorkspace({ initialCenterId }: { initialCenterId: string | null }) {
  const { wallet, playGardenChime, showRewardToast, refreshWallet } = useGardenShell();
  const toastTimer = useRef(0);
  const [ideas, setIdeas] = useState<IdeaSummaryView[]>([]);
  const [graph, setGraph] = useState<CanopyGraph | null>(null);
  const [centerId, setCenterId] = useState(initialCenterId);
  const [depth, setDepth] = useState(2);
  const [mode, setMode] = useState<"canvas" | "outline">("canvas");
  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<IdeaDetail | null>(null);
  const [wateringId, setWateringId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [tick, setTick] = useState(0);
  const [branchReceipt] = useState(createSeedReceipt);
  const branchTitleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onRefresh = () => setTick((n) => n + 1);
    window.addEventListener(GARDEN_REFRESH_EVENT, onRefresh);
    return () => { window.removeEventListener(GARDEN_REFRESH_EVENT, onRefresh); window.clearTimeout(toastTimer.current); };
  }, []);

  useEffect(() => {
    let live = true;
    api<{ ideas: IdeaSummaryView[] }>("/api/ideas?limit=100").then((d) => live && setIdeas(d.ideas.filter((i) => i.state !== "archived"))).catch(() => undefined);
    return () => { live = false; };
  }, [tick]);

  useEffect(() => {
    let live = true;
    api<CanopyGraph>(`/api/edges?${new URLSearchParams({ depth: String(depth), ...(centerId ? { centerId } : {}) })}`)
      .then((g) => { if (live) { setGraph(g); setLoadError(null); } })
      .catch((err) => live && setLoadError(reason(err)));
    return () => { live = false; };
  }, [centerId, depth, tick]);

  const focusId = openId ?? graph?.centerId ?? null;
  useEffect(() => {
    if (!focusId) return;
    let live = true;
    api<IdeaDetail>(`/api/ideas/${focusId}`).then((d) => live && setDetail(d)).catch(() => live && setDetail(null));
    return () => { live = false; };
  }, [focusId, tick]);

  const tree = useMemo(() => (graph && graph.nodes.length > 0 ? growTree(graph) : null), [graph]);
  const byId = useMemo(() => new Map((graph?.nodes ?? []).map((n) => [n.id, n])), [graph]);
  const open = useCallback((id: string) => { setNote(null); setOpenId(id); }, []);

  const flow = useMemo(() => {
    if (!graph || !tree) return { nodes: [] as SeedFlowNode[], edges: [] as VineFlowEdge[] };
    const nodes = graph.nodes.map<SeedFlowNode>((idea, i) => ({ id: idea.id, type: "seed", position: tree.pos.get(idea.id)!, data: { idea, isCenter: idea.id === tree.root, watering: idea.id === wateringId, wateringCanTier: wallet?.wateringCanTier, seed: i, onOpen: open } }));
    const edges = graph.edges.map<VineFlowEdge>((edge, i) => {
      const outward = tree.level.get(edge.fromIdeaId)! <= tree.level.get(edge.toIdeaId)!;
      const limb = tree.via.get(edge.fromIdeaId) === edge || tree.via.get(edge.toIdeaId) === edge;
      return {
        id: edge.id, type: "vine", animated: true, className: `vine--${edge.relationType}`, style: { stroke: RELATIONS[edge.relationType].accent },
        source: outward ? edge.fromIdeaId : edge.toIdeaId, target: outward ? edge.toIdeaId : edge.fromIdeaId,
        /* Limbs bow gently; cross-links arc wider so they read as bridges. */
        data: { relation: edge.relationType, rationale: edge.rationale, suggested: edge.status === "suggested", bend: (i % 2 ? -1 : 1) * (limb ? 0.1 : 0.24) },
      };
    });
    return { nodes, edges };
  }, [graph, tree, wateringId, wallet?.wateringCanTier, open]);

  const announce = () => emitGardenRefresh({ source: "canopy" });
  const settle = () => { setWateringId(null); announce(); };
  const closeDrawer = () => { if (wateringId) settle(); setOpenId(null); };
  const recenter = (id: string) => { setCenterId(id); setOpenId(null); window.history.replaceState(null, "", `/branches?centerId=${encodeURIComponent(id)}`); };
  const startBranch = () => {
    if (!tree) return;
    open(tree.root);
    window.setTimeout(() => branchTitleRef.current?.focus(), 400); /* after the drawer has slid in */
  };

  const water = async (id: string) => {
    setNote(null);
    try {
      const result = await api<WateringResult>(`/api/ideas/${id}/water`, {});
      setWateringId(id);
      playGardenChime("water");
      /* The reward lands with the first splash; the toast rings its own coin or bloom chime. */
      toastTimer.current = window.setTimeout(() => showRewardToast({ ...result.reward, levelUp: result.leveledUp }), 1300);
      setNote({ tone: "ok", text: result.reward.celebrationText });
      void refreshWallet(result.wallet);
    } catch (err) {
      setNote({ tone: "error", text: reason(err) });
    }
  };

  const plant = (run: (form: FormData) => Promise<{ text: string; sunbeams?: number }>) => async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formEl = event.currentTarget;
    setBusy(true);
    setNote(null);
    try {
      const { text, sunbeams } = await run(new FormData(formEl));
      formEl.reset();
      showRewardToast(text, sunbeams ? { sunbeams } : undefined);
      setNote({ tone: "ok", text });
      announce();
    } catch (err) {
      setNote({ tone: "error", text: reason(err) });
    } finally {
      setBusy(false);
    }
  };
  const growBranch = plant(async (form) => {
    const payload = branchReceipt.prepare({
      parentIdeaId: openId, title: form.get("title"), verbatimText: form.get("text"),
      relationType: form.get("relation"), rationale: form.get("rationale") || undefined,
    });
    const { branch } = await api<{ branch: IdeaSummaryView }>(`/api/ideas/${openId}/branch`, payload);
    branchReceipt.confirm(payload.idempotencyKey);
    return { text: `A new branch sprouted: ${branch.title}`, sunbeams: 15 };
  });
  const linkSeed = plant(async (form) => {
    await api("/api/edges", { fromIdeaId: openId, toIdeaId: form.get("to"), relationType: form.get("relation"), rationale: form.get("rationale") });
    return { text: "The two seeds are now linked." };
  });

  const opened = openId ? (detail?.idea.id === openId ? detail.idea : byId.get(openId) ?? null) : null;
  const rings = detail && detail.idea.id === focusId ? detail.revisions : [];
  const center = tree ? byId.get(tree.root) : undefined;
  const choices = center && !ideas.some((i) => i.id === center.id) ? [center, ...ideas] : ideas;
  const others = choices.filter((i) => i.id !== openId);

  return (
    <main className="garden-page canopy">
      <IllustratedWorldHero
        scene="canopy"
        size="ribbon"
        eyebrow="Branch Tree & Lineages"
        title="The Canopy"
        subtitle="Follow one idea outward through its derivations, counterarguments and bridges."
        unlockedUpgrades={wallet?.unlockedUpgrades}
      />

      <div className="canopy__toolbar" role="group" aria-label="Canopy controls">
        <label className="canopy-field canopy-field--center">
          Center idea
          <select value={center?.id ?? ""} disabled={choices.length === 0} onChange={(event) => recenter(event.target.value)}>
            {choices.map((idea) => <option key={idea.id} value={idea.id}>{idea.title}</option>)}
          </select>
        </label>
        <div className="canopy-seg" role="group" aria-label="Depth">
          <span className="canopy-seg__label" aria-hidden="true">Depth</span>
          {[1, 2, 3].map((d) => <button key={d} type="button" aria-pressed={depth === d} aria-label={`Depth ${d}`} onClick={() => setDepth(d)}>{d}</button>)}
        </div>
        <div className="canopy-seg" role="group" aria-label="View">
          <span className="canopy-seg__label" aria-hidden="true">View</span>
          <button type="button" aria-pressed={mode === "canvas"} onClick={() => setMode("canvas")}>Living Tree Canvas</button>
          <button type="button" aria-pressed={mode === "outline"} onClick={() => setMode("outline")}>Accessible Tree Outline</button>
        </div>
        <StoryButton disabled={!tree} onClick={startBranch}>+ Grow Branch</StoryButton>
      </div>

      {loadError ? <p className="canopy-note" data-tone="error" role="alert">{loadError} <StoryButton size="sm" variant="paper" onClick={announce}>Try again</StoryButton></p> : null}
      {!graph && !loadError ? <p className="canopy__hint" role="status">Climbing into the canopy…</p> : null}
      {graph && !tree ? <EmptyClearing title="The Canopy is waiting for its first seed" body="Plant one thought in the Meadow and it will take root here, ready to branch." action={<Link href="/" className={storyButtonClass()}>Plant a seed in the Meadow</Link>} /> : null}

      {graph && tree && mode === "canvas" ? (
        <section className="canopy__canvas" aria-label="Living tree canvas. Switch to the Accessible Tree Outline for a list view.">
          <ReactFlow key={`${tree.root}:${depth}:${graph.nodes.length}`} nodes={flow.nodes} edges={flow.edges} nodeTypes={NODE_TYPES} edgeTypes={EDGE_TYPES} fitView fitViewOptions={{ padding: 0.1, minZoom: 0.32, maxZoom: 1 }} minZoom={0.32} maxZoom={1.5} nodesDraggable={false} nodesConnectable={false} nodesFocusable={false} edgesFocusable={false} elementsSelectable={false} zoomOnScroll={false} preventScrolling={false}>
            <Controls showInteractive={false} />
          </ReactFlow>
        </section>
      ) : null}
      {graph && tree && mode === "outline" ? <CanopyOutline tree={tree} graph={graph} byId={byId} focusTitle={detail && detail.idea.id === focusId ? detail.idea.title : center?.title ?? ""} revisions={rings} onOpen={open} /> : null}

      {tree ? (
        <ul role="list" className="canopy__legend" aria-label="Legend">
          {RELATION_IDS.map((id) => <li key={id} style={vine(id)}><span className="legend-vine" aria-hidden="true" />{RELATIONS[id].label} · {RELATIONS[id].plant}</li>)}
          <li><span className="legend-frame provenance-human" aria-hidden="true" />Solid ink: Human</li>
          <li><span className="legend-frame provenance-ai" aria-hidden="true" />Dashed sky: Provisional AI sprout</li>
          <li><span className="legend-frame provenance-greenhouse" aria-hidden="true" />Frosted cloche: Private greenhouse</li>
        </ul>
      ) : null}

      <JournalDrawer open={openId !== null} onClose={closeDrawer} closeLabel="Close the journal" title={opened?.title ?? "Opening the journal…"} eyebrow={opened ? `${STAGE_LABELS[opened.growthStage]} · ${frameLabel(opened)}` : undefined}
        lead={opened ? <PlantSprite className="canopy-journal__lead" stage={opened.growthStage} size={64} sway={false} isPrivateGreenhouse={frameOf(opened) === "greenhouse"} authorship={opened.authorship} hydratedRecently={opened.hydratedRecently} wateringActive={wateringId === opened.id} wateringCanTier={wallet?.wateringCanTier} onWateringEnd={settle} /> : undefined}>
        {opened ? (
          <div className="canopy-journal">
            <blockquote className={`canopy-journal__words ${FRAMES[frameOf(opened)].className}`}>{opened.verbatimText}</blockquote>
            <GrowthJourneyStrip stage={opened.growthStage} />
            <div className="canopy-journal__actions">
              <StoryButton variant="water" icon={<GardenGlyph name="droplet" tone="dew" />} disabled={wateringId !== null} onClick={() => void water(opened.id)}>Water</StoryButton>
              {opened.id !== tree?.root ? <StoryButton variant="paper" onClick={() => recenter(opened.id)}>Make this the center</StoryButton> : null}
              <Link href={`/forecast?ideaId=${opened.id}`} className={storyButtonClass({ variant: "ghost" })}>Forecast in Sky Lab</Link>
            </div>
            {note ? <p className="canopy-note" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p> : null}

            <form className="canopy-form" inert={busy} onSubmit={growBranch}>
              <h3>Grow a branch</h3>
              <label className="canopy-field">Branch title<input ref={branchTitleRef} name="title" required maxLength={240} /></label>
              <label className="canopy-field">In your words<textarea name="text" required maxLength={12000} rows={3} /></label>
              <RelationSelect label="How it connects" />
              <label className="canopy-field">Why it connects (optional)<input name="rationale" maxLength={500} /></label>
              <StoryButton type="submit" disabled={busy}>Grow branch</StoryButton>
            </form>

            <form className="canopy-form" onSubmit={linkSeed}>
              <h3>Link to another seed</h3>
              <label className="canopy-field">Other seed<select name="to" required disabled={others.length === 0}>{others.map((idea) => <option key={idea.id} value={idea.id}>{idea.title}</option>)}</select></label>
              <RelationSelect label="Kind of link" />
              <label className="canopy-field">Why they connect<input name="rationale" required maxLength={500} /></label>
              <StoryButton type="submit" variant="paper" disabled={busy || others.length === 0}>Link seeds</StoryButton>
            </form>

            <section>
              <h3>Tree rings</h3>
              <TreeRings revisions={rings} />
            </section>
            {detail && detail.idea.id === openId && detail.edges.length > 0 ? (
              <section>
                <h3>Connections</h3>
                <ul role="list" className="outline-links">
                  {detail.edges.map((edge) => <li key={edge.id} className="outline-why" style={vine(edge.relationType)}><strong>{RELATIONS[edge.relationType].label}</strong> {edge.direction === "outgoing" ? "to" : "from"} {edge.neighborTitle}: {edge.rationale}</li>)}
                </ul>
              </section>
            ) : null}
          </div>
        ) : <p className="canopy__hint" role="status">Finding this seed…</p>}
      </JournalDrawer>
    </main>
  );
}
