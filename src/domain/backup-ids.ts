import type { DraftBlock, GardenExportBundle } from "@/contracts/types";
import type { DbClient } from "@/storage/db";
import { sha256 } from "./base";
import { invalidBundle } from "./backup-bundle";

type Collection = Exclude<keyof GardenExportBundle, "schemaVersion" | "exportedAt">;
type IdKind = Collection | "batches" | "connections";

const OWNED_IDS_SQL = `
  SELECT 'sources' AS kind, id FROM sources WHERE user_id = ?
  UNION ALL SELECT 'ideas', id FROM ideas WHERE user_id = ?
  UNION ALL SELECT 'revisions', id FROM idea_revisions WHERE user_id = ?
  UNION ALL SELECT 'edges', id FROM idea_edges WHERE user_id = ?
  UNION ALL SELECT 'goals', id FROM goals WHERE user_id = ?
  UNION ALL SELECT 'scenarios', id FROM scenario_runs WHERE user_id = ?
  UNION ALL SELECT 'reviews', id FROM reviews WHERE user_id = ?
  UNION ALL SELECT 'drafts', id FROM drafts WHERE user_id = ?
  UNION ALL SELECT 'draftRevisions', id FROM draft_revisions WHERE user_id = ?
  UNION ALL SELECT 'batches', batch_id FROM sources WHERE user_id = ? AND batch_id IS NOT NULL
  UNION ALL SELECT 'batches', batch_id FROM ideas WHERE user_id = ? AND batch_id IS NOT NULL
  UNION ALL SELECT 'connections', id FROM client_connections WHERE user_id = ?`;

export async function getBackupIds(tx: DbClient, userId: string, bundle: GardenExportBundle) {
  const owned = new Map<IdKind, Set<string>>();
  for (const { kind, id } of await tx.query<{ kind: IdKind; id: string }>(OWNED_IDS_SQL, Array<string>(12).fill(userId))) {
    const ids = owned.get(kind) ?? new Set<string>();
    ids.add(id);
    owned.set(kind, ids);
  }

  // Repeated imports of the same external backup use the same IDs. Existing IDs
  // owned by this account stay stable for links from the garden's other features.
  function restoreId(kind: IdKind, id: string): string {
    if (owned.get(kind)?.has(id)) return id;
    return `restore_${sha256(JSON.stringify([userId, kind, id]))}`;
  }

  function index(kind: Collection, rows: { id: string }[]) {
    const ids = new Map(rows.map(row => [row.id, restoreId(kind, row.id)]));
    if (new Set(ids.values()).size !== ids.size) throw invalidBundle();
    return ids;
  }

  const ideas = index("ideas", bundle.ideas);
  const scenarios = index("scenarios", bundle.scenarios);
  const privateIdeas = new Set(bundle.ideas.filter(idea => !idea.privacy.clientReadable).map(idea => idea.id));
  const privateDrafts = new Set(bundle.drafts.filter(draft =>
    draft.linkedIdeaIds.some(id => privateIdeas.has(id)) || hasBlockSource(draft.blocks, privateIdeas),
  ).map(draft => draft.id));
  for (const rev of bundle.draftRevisions) {
    if (hasBlockSource(rev.blocks, privateIdeas)) privateDrafts.add(rev.draftId);
  }

  const batchIds = new Set([...bundle.sources, ...bundle.ideas].flatMap(row => row.batchId === null ? [] : [row.batchId]));
  const batches = new Map([...batchIds].map(id => [id, restoreId("batches", id)]));
  if (new Set(batches.values()).size !== batches.size) throw invalidBundle();

  // Older exports can contain links to a deleted seed or an omitted scenario.
  // Keep the text and retain the links whose targets are part of this upload.
  function ideaLinks(ids: string[]): string[] {
    return ids.flatMap(id => {
      const restored = ideas.get(id);
      return restored === undefined ? [] : [restored];
    });
  }

  return {
    originalCount: (kind: Collection) => owned.get(kind)?.size ?? 0,
    sources: index("sources", bundle.sources),
    ideas,
    revisions: index("revisions", bundle.revisions),
    edges: index("edges", bundle.edges),
    goals: index("goals", bundle.goals),
    scenarios,
    reviews: index("reviews", bundle.reviews),
    drafts: index("drafts", bundle.drafts),
    draftRevisions: index("draftRevisions", bundle.draftRevisions),
    batch: (id: string | null) => id === null ? null : batches.get(id)!,
    connection: (id: string | null) => id !== null && owned.get("connections")?.has(id) ? id : null,
    scenarioParent: (id: string | null) => id === null ? null : scenarios.get(id) ?? null,
    ideaLinks,
    blocks: (blocks: DraftBlock[]) => blocks.map(block => ({ ...block, sourceIdeaIds: ideaLinks(block.sourceIdeaIds) })),
    privateDrafts,
  };
}

export function hasBlockSource(blocks: DraftBlock[], ideas: Set<string>): boolean {
  return blocks.some(block => block.sourceIdeaIds.some(id => ideas.has(id)));
}
