"use client";

/**
 * Plant Journal — the serene slide-over for one idea: water it, read the verbatim thought with its
 * fidelity stamp, grow a branch, shelter it, change your mind, let it rest, and wander to other rooms.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { IdeaRevisionRecord, IdeaSummaryView, SourceRecord } from "@/contracts/types";
import { GardenGlyph, PlantSprite, STAGE_LABELS, type GardenGlyphName } from "@/components/art/GardenSprites";
import { GrowthJourneyStrip, JournalDrawer, SpeciesBadge, StoryButton, storyButtonClass } from "@/components/ui/GardenPrimitives";
import { useGardenShell } from "@/components/shell/GardenShell";
import { createSeedReceipt } from "./seed-receipt";
import type { GardenApi } from "./SeedPouchBar";

/* ───────────── How a plant presents itself (shared with the meadow beds) ───────────── */

export const isPrivate = (idea: IdeaSummaryView) => !idea.privacy.clientReadable;
/** Watering an AI sprout adopts it; watering a sleeping bulb wakes it. */
export const waterVerb = (idea: IdeaSummaryView) => (idea.authorship === "ai_provisional" ? "Adopt" : idea.state === "dormant" ? "Wake" : "Water");
export const provenanceClass = (idea: IdeaSummaryView) => (isPrivate(idea) ? "provenance-greenhouse" : idea.authorship === "ai_provisional" ? "provenance-ai" : "provenance-human");
export const plantWhisper = (idea: IdeaSummaryView) =>
  isPrivate(idea) ? "Private greenhouse" : idea.authorship === "ai_provisional" ? `AI sprout · ${idea.claimedClientLabel}` : STAGE_LABELS[idea.growthStage];

const fidelityStamp = (idea: IdeaSummaryView, source: SourceRecord | null) => {
  const fidelity = source?.fidelity ?? idea.sourceFidelity;
  return fidelity === "typed" ? "Typed" : fidelity === "app_transcript" ? "Voice transcript" : `Relayed by ${source?.claimedClientLabel ?? idea.claimedClientLabel}`;
};
const branchTitle = (thought: string) => {
  const line = thought.split(/\n|(?<=[.!?])\s/)[0].trim();
  return line.length > 80 ? `${line.slice(0, 79).trimEnd()}…` : line;
};
const ringDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

interface IdeaDetail {
  idea: IdeaSummaryView;
  source: SourceRecord | null;
  revisions: IdeaRevisionRecord[];
  batchSiblings: IdeaSummaryView[];
}

export interface PlantJournalDrawerProps {
  api: GardenApi;
  open: boolean;
  idea: IdeaSummaryView | null;
  wateringActive: boolean;
  celebrate: boolean;
  onWater: (idea: IdeaSummaryView, openQuestion?: string) => void;
  onWateringEnd: () => void;
  onClose: () => void;
  /** The garden changed: re-read it, celebrate with `toast`, and refocus the journal on `focusId` (after a merge). */
  onChanged: (change?: { toast: string; focusId?: string }) => void;
}

function JournalAction({ glyph, label, whisper, ...rest }: { glyph: GardenGlyphName; label: string; whisper: string; disabled?: boolean; "aria-expanded"?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="journal__action" {...rest}>
      <GardenGlyph name={glyph} />
      <span>
        {label}
        <small>{whisper}</small>
      </span>
    </button>
  );
}

export function PlantJournalDrawer({ api, open, idea, wateringActive, celebrate, onWater, onWateringEnd, onClose, onChanged }: PlantJournalDrawerProps) {
  const { wallet, openGardener } = useGardenShell();
  const [detail, setDetail] = useState<IdeaDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [branchReceipt] = useState(createSeedReceipt);
  const [branchOpen, setBranchOpen] = useState(false);
  const [branchText, setBranchText] = useState("");
  const [relation, setRelation] = useState<"derived_from" | "contradicts">("derived_from");
  const [clocheDropId, setClocheDropId] = useState<string | null>(null);
  const ideaId = idea?.id ?? null;
  const revision = idea?.revision ?? 0;

  /* Source, tree rings and split siblings: re-read whenever the plant is tended. */
  useEffect(() => {
    if (!open || !ideaId) return;
    let stale = false;
    api<IdeaDetail>(`/api/ideas/${encodeURIComponent(ideaId)}`)
      .then((next) => !stale && setDetail(next))
      .catch(() => !stale && setDetail(null));
    return () => {
      stale = true;
    };
  }, [api, open, ideaId, revision]);

  useEffect(() => {
    setQuestion("");
    setBranchOpen(false);
    setBranchText("");
    setError(null);
  }, [ideaId]);

  if (!idea) {
    return (
      <JournalDrawer open={false} onClose={onClose} title="Plant journal">
        {null}
      </JournalDrawer>
    );
  }

  const own = detail?.idea.id === idea.id ? detail : null;
  const siblings = own?.batchSiblings ?? [];
  const sheltered = isPrivate(idea);
  const path = `/api/ideas/${encodeURIComponent(idea.id)}`;

  const run = async (task: () => Promise<{ toast: string; focusId?: string }>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      onChanged(await task());
    } catch (err) {
      setError(err instanceof Error ? err.message : "The garden could not do that just now.");
      onChanged();
    } finally {
      setBusy(false);
    }
  };
  const tend = (changes: Record<string, unknown>, reason: string, toast: string) =>
    run(async () => {
      await api(path, "PATCH", { expectedRevision: idea.revision, reason, ...changes });
      return { toast };
    });

  const waterNow = (event: FormEvent) => {
    event.preventDefault();
    onWater(idea, question.trim() || undefined);
    setQuestion("");
  };
  const growBranch = (event: FormEvent) => {
    event.preventDefault();
    const thought = branchText.trim();
    const counter = relation === "contradicts";
    if (!thought) return;
    void run(async () => {
      const payload = branchReceipt.prepare({
        parentIdeaId: idea.id, title: branchTitle(thought), verbatimText: thought, relationType: relation,
        rationale: counter ? "Counter-branch grown in the plant journal" : "Branch grown in the plant journal",
      });
      await api(`${path}/branch`, "POST", payload);
      branchReceipt.confirm(payload.idempotencyKey);
      setBranchText("");
      setBranchOpen(false);
      return { toast: counter ? "A counter-branch is growing" : "A new branch is growing" };
    });
  };
  const toggleCloche = () => {
    setClocheDropId(sheltered ? null : idea.id);
    void tend(
      { privacy: { clientReadable: sheltered, embeddable: sheltered, resurfaceable: sheltered } },
      sheltered ? "Lifted the frosted glass cloche" : "Sheltered under a frosted glass cloche",
      sheltered ? "The cloche is lifted" : "Sheltered under frosted glass",
    );
  };
  const remerge = () =>
    run(async () => {
      const { mergedIdea } = await api<{ mergedIdea: IdeaSummaryView }>(`/api/batches/${encodeURIComponent(idea.batchId ?? "")}/merge`, "POST");
      return { toast: `Re-merged ${siblings.length + 1} split siblings`, focusId: mergedIdea.id };
    });
  const askSproutling = () => {
    onClose();
    openGardener(`About my idea "${idea.title}": `);
  };
  const pathClass = storyButtonClass({ variant: "ghost", size: "sm" });
  const query = encodeURIComponent(idea.id);

  return (
    <JournalDrawer open={open} onClose={onClose} width={480} closeLabel="Close the journal" eyebrow={plantWhisper(idea)} title={<span dir="auto">{idea.title}</span>}>
      <div className="journal">
        <section className="journal__plant" aria-label="Tend this plant">
          <PlantSprite
            stage={idea.growthStage} isPrivateGreenhouse={sheltered} authorship={idea.authorship} hydratedRecently={idea.hydratedRecently}
            wateringActive={wateringActive} wateringCanTier={wallet?.wateringCanTier} onWateringEnd={onWateringEnd} celebrate={celebrate} clocheDrop={clocheDropId === idea.id} size={148}
          />
          <form className="journal__water" onSubmit={waterNow}>
            <input aria-label="Water with a question" className="soft-field" type="text" dir="auto" value={question} maxLength={400} autoComplete="off" placeholder="Water with a question" onChange={(event) => setQuestion(event.target.value)} />
            <StoryButton type="submit" variant="water" icon={<GardenGlyph name="droplet" size={18} />} disabled={wateringActive}>
              {waterVerb(idea)}
            </StoryButton>
          </form>
        </section>

        <GrowthJourneyStrip stage={idea.growthStage} />

        <section className="journal__thought" aria-label="The thought, verbatim">
          <blockquote className={`journal__verbatim ${provenanceClass(idea)}`} dir="auto">{idea.verbatimText}</blockquote>
          <p className="journal__stamps">
            <span className="journal__stamp">{fidelityStamp(idea, own?.source ?? null)}</span>
            {idea.stance === "changed_mind" ? <span className="journal__stamp">Changed my mind</span> : null}
            <SpeciesBadge species={idea.seedSpecies} label="full" />
          </p>
          {idea.assistantSummary ? (
            <p className="journal__note provenance-ai" dir="auto">
              <span className="journal__label">Gardener&rsquo;s note</span>
              {idea.assistantSummary}
            </p>
          ) : null}
          {idea.openQuestions.length > 0 ? (
            <ul className="journal__questions" aria-label="Open questions">
              {idea.openQuestions.map((asked) => (
                <li key={asked} dir="auto">{asked}</li>
              ))}
            </ul>
          ) : null}
        </section>

        {error ? <p className="journal__error" role="alert">{error}</p> : null}

        <section className="journal__actions" aria-label="Quick actions">
          <JournalAction glyph="canopy" label="Grow a Branch" whisper="Follow where it leads, or argue with it" aria-expanded={branchOpen} onClick={() => setBranchOpen((on) => !on)} />
          {branchOpen ? (
            <form className="journal__branch" onSubmit={growBranch}>
              <textarea disabled={busy} aria-label="The branch thought" className="soft-field" dir="auto" value={branchText} maxLength={12000} placeholder={relation === "contradicts" ? "What pushes back against this idea?" : "Where does this idea lead next?"} onChange={(event) => setBranchText(event.target.value)} />
              <div className="journal__branch-row">
                <div role="group" aria-label="Branch direction">
                  <button type="button" className="filter-pill" disabled={busy} aria-pressed={relation === "derived_from"} onClick={() => setRelation("derived_from")}>Builds on it</button>
                  <button type="button" className="filter-pill" disabled={busy} aria-pressed={relation === "contradicts"} onClick={() => setRelation("contradicts")}>Pushes back</button>
                </div>
                <StoryButton type="submit" size="sm" disabled={busy || !branchText.trim()}>Grow branch</StoryButton>
              </div>
            </form>
          ) : null}
          <JournalAction
            glyph="shield" disabled={busy} onClick={toggleCloche}
            label={sheltered ? "Lift the Frosted Glass Cloche" : "Shelter under Frosted Glass Cloche"}
            whisper={sheltered ? "Let AI clients and daily resurfacing see it again" : "Keep it from AI clients and daily resurfacing"}
          />
          {idea.stance === "changed_mind" ? null : (
            <JournalAction glyph="quill" label="Changed My Mind" whisper="Carve a tree ring; the old thinking stays in the history" disabled={busy} onClick={() => void tend({ stance: "changed_mind" }, "Changed my mind", "A new tree ring is carved")} />
          )}
          {idea.state === "dormant" ? null : (
            <JournalAction glyph="moon" label="Rest as Sleeping Bulb" whisper="No guilt. Water it whenever you want it back" disabled={busy} onClick={() => void tend({ state: "dormant" }, "Rested as a sleeping bulb", "Resting as a sleeping bulb")} />
          )}
          {siblings.length > 0 && idea.batchId ? (
            <JournalAction glyph="shovel" label="Re-merge Split Siblings" whisper={`Fold ${siblings.length + 1} seeds from one note back into a single plant`} disabled={busy} onClick={() => void remerge()} />
          ) : null}
        </section>

        <details className="journal__rings">
          <summary>Tree Rings · revision history ({own?.revisions.length ?? idea.revision})</summary>
          <ol>
            {(own?.revisions ?? []).map((ring) => (
              <li key={ring.id}>
                Ring {ring.revision} · {ring.reason}
                <small>{ring.actorType === "human" ? "You" : ring.claimedActorLabel} · {ringDate(ring.createdAt)}</small>
              </li>
            ))}
          </ol>
        </details>

        <div className="journal__paths" role="group" aria-label="Take this idea elsewhere">
          <Link className={pathClass} href={`/branches?centerId=${query}`}><GardenGlyph name="canopy" size={18} />Canopy</Link>
          <Link className={pathClass} href={`/forecast?ideaId=${query}`}><GardenGlyph name="cloud" size={18} />Sky Lab</Link>
          <Link className={pathClass} href={`/studio?seedId=${query}`}><GardenGlyph name="quill" size={18} />Conservatory</Link>
          {!sheltered && <StoryButton variant="ghost" size="sm" icon={<GardenGlyph name="sparkle" size={18} />} onClick={askSproutling}>Ask Sproutling</StoryButton>}
        </div>
      </div>
    </JournalDrawer>
  );
}
