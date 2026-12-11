/**
 * Deterministic radial layout for the Canopy. Pure and framework-free: the same
 * graph always yields the same tree, rings and positions.
 */
import type { IdeaEdgeRecord, IdeaSummaryView } from "@/contracts/types";

export interface CanopyGraph { centerId: string | null; nodes: IdeaSummaryView[]; edges: IdeaEdgeRecord[] }

/**
 * Node box, ring spacing and the smallest chord two seeds on one ring may share. The chord beats the box diagonal
 * (228px) so seeds never overlap; the ring gap fits a 112×72px rationale pill between a seed and its parent at any angle.
 */
const NODE_W = 172, NODE_H = 150, RING = 368, MIN_CHORD = 276;

export interface CanopyTree { root: string; level: Map<string, number>; via: Map<string, IdeaEdgeRecord>; kids: Map<string, string[]>; pos: Map<string, { x: number; y: number }> }

/** Breadth-first from the centre idea; each branch owns a wedge proportional to its leaves, each depth its own ring. */
export function growTree(graph: CanopyGraph): CanopyTree {
  const ids = graph.nodes.map((n) => n.id).sort();
  const root = graph.centerId && ids.includes(graph.centerId) ? graph.centerId : ids[0];
  const edges = [...graph.edges].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  const level = new Map([[root, 0]]);
  const via = new Map<string, IdeaEdgeRecord>();
  const kids = new Map(ids.map((id) => [id, [] as string[]]));
  const adopt = (child: string, parent: string, edge?: IdeaEdgeRecord) => {
    level.set(child, level.get(parent)! + 1);
    kids.get(parent)!.push(child);
    if (edge) via.set(child, edge);
  };
  for (const queue = [root]; queue.length; ) {
    const at = queue.shift()!;
    for (const edge of edges) {
      const other = edge.fromIdeaId === at ? edge.toIdeaId : edge.toIdeaId === at ? edge.fromIdeaId : null;
      if (other && kids.has(other) && !level.has(other)) {
        adopt(other, at, edge);
        queue.push(other);
      }
    }
  }
  for (const id of ids) if (!level.has(id)) adopt(id, root); /* unlinked seeds rest on the first ring */

  const leaves = (id: string): number => kids.get(id)!.reduce((n, child) => n + leaves(child), 0) || 1;
  const angle = new Map<string, number>();
  const fan = (id: string, from: number, to: number) => {
    angle.set(id, (from + to) / 2);
    let at = from;
    for (const child of kids.get(id)!) {
      const span = ((to - from) * leaves(child)) / leaves(id);
      fan(child, at, at + span);
      at += span;
    }
  };
  fan(root, -1.5 * Math.PI, 0.5 * Math.PI); /* a lone branch grows straight up */

  const radius = [0];
  for (let d = 1; d <= Math.max(...level.values()); d++) {
    const ring = ids.filter((id) => level.get(id) === d).map((id) => angle.get(id)!).sort((a, b) => a - b);
    const tightest = Math.min(Math.PI, ...ring.map((a, i) => (i ? a - ring[i - 1] : a + 2 * Math.PI - ring[ring.length - 1])));
    radius[d] = Math.max(radius[d - 1] + RING, MIN_CHORD / (2 * Math.sin(tightest / 2)));
  }
  const pos = new Map(ids.map((id) => [id, { x: radius[level.get(id)!] * Math.cos(angle.get(id)!) - NODE_W / 2, y: radius[level.get(id)!] * Math.sin(angle.get(id)!) - NODE_H / 2 }]));
  return { root, level, via, kids, pos };
}
