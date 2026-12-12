type Point = { x: number; z: number };
type Obstacle = { at: Point; r: number };
type Bounds = { radius: number; pierHalf: number; pierEnd: number };

const CLEARANCE = 0.23;
const SIDES = 12;
const EPS = 1e-8;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const copy = ({ x, z }: Point) => ({ x, z });

/**
 * Build once per island. A route excludes the start and ends at the resolved
 * click. An empty route means stay put (including when no safe path exists).
 */
export function createIslandPath(obstacles: ReadonlyArray<Obstacle>, { radius, pierHalf, pierEnd }: Bounds) {
  const circles = obstacles.map(({ at, r }) => ({ ...copy(at), r: r + CLEARANCE }));
  // Match the canvas's onPier/confine insets. Above the two intersections
  // of the pier sides and the shore, only the narrow deck is walkable.
  const half = pierHalf - 0.12, end = pierEnd - 0.25;
  const shore = Math.sqrt(radius * radius - half * half);
  const onLand = (p: Point) => Math.hypot(p.x, p.z) <= radius + EPS ||
    (Math.abs(p.x) < half && p.z > radius - 0.6 && p.z < end);
  const clear = (p: Point) => circles.every(c => distance(p, c) >= c.r - EPS);

  function confine(p: Point): Point {
    if (onLand(p)) return copy(p);
    const scale = radius / Math.hypot(p.x, p.z);
    const meadow = { x: p.x * scale, z: p.z * scale };
    const deck = {
      x: Math.max(-half + 0.01, Math.min(half - 0.01, p.x)),
      z: Math.max(shore, Math.min(end - 0.01, p.z)),
    };
    return distance(p, deck) < distance(p, meadow) ? deck : meadow;
  }

  // Both halves are convex. A segment between them must cross the shore
  // inside the deck, even when both endpoints individually look safe.
  function visible(a: Point, b: Point) {
    const dx = b.x - a.x, dz = b.z - a.z, length2 = dx * dx + dz * dz;
    if ((a.z > shore) !== (b.z > shore) && Math.abs(a.x + dx * (shore - a.z) / dz) >= half) return false;
    for (const c of circles) {
      const x = c.x - a.x, z = c.z - a.z;
      const dot = x * dx + z * dz;
      // A manual step may have left us inside the safety margin. Only
      // allow motion tangent to or away from that circle until clear.
      if (dot <= 0) continue;
      const t = Math.min(1, dot / length2);
      const nx = x - t * dx, nz = z - t * dz;
      if (nx * nx + nz * nz < c.r * c.r - EPS) return false;
    }
    return true;
  }

  // Circumscribe the padded circles so even the chords between adjacent
  // corners have room for eased steering. Cull corners buried in other solids.
  const nodes: Point[] = [];
  function add(p: Point) {
    const corner = confine(p); // Also provide turns where a station meets the shoreline.
    if (clear(corner)) nodes.push(corner);
  }
  for (const c of circles) {
    const extent = (c.r + 0.01) / Math.cos(Math.PI / SIDES);
    for (let i = 0; i < SIDES; i++) {
      const angle = i * 2 * Math.PI / SIDES;
      add({ x: c.x + extent * Math.cos(angle), z: c.z + extent * Math.sin(angle) });
    }
  }
  for (const x of [-half * 0.7, 0, half * 0.7]) add({ x, z: shore });

  // Only compute static visibility for nodes a search actually expands.
  const edges: { index: number; cost: number }[][] = [];
  function neighbors(i: number) {
    if (!edges[i]) {
      edges[i] = [];
      nodes.forEach((p, index) => {
        if (index !== i && visible(nodes[i], p)) edges[i].push({ index, cost: distance(nodes[i], p) });
      });
    }
    return edges[i];
  }

  return function plan(from: Point, to: Point): Point[] {
    if (!onLand(from) || !Number.isFinite(to.x) || !Number.isFinite(to.z) || distance(from, to) < EPS) return [];
    let goal = confine(to);
    if (!clear(goal)) {
      // Pick a nearby exposed corner, favoring the approaching side of a
      // center click. This also resolves overlapping solids and shore edges.
      const click = goal;
      let best = Infinity;
      for (const p of nodes) {
        const score = distance(p, click) + 0.04 * distance(from, p);
        if (score < best) { best = score; goal = p; }
      }
      if (!Number.isFinite(best)) return [];
    }
    if (distance(from, goal) < EPS) return [];
    if (visible(from, goal)) return [copy(goal)];

    // A* over the visibility graph. A small cost per turn discourages
    // strings of short segments when a slightly wider bend is available.
    const remaining = nodes.map(p => distance(p, goal));
    const cost = nodes.map(p => visible(from, p) ? distance(from, p) : Infinity);
    const parent = new Int32Array(nodes.length).fill(-1);
    const visited = new Uint8Array(nodes.length);
    while (true) {
      let i = -1, best = Infinity;
      for (let j = 0; j < nodes.length; j++) {
        if (!visited[j] && cost[j] + remaining[j] < best) {
          best = cost[j] + remaining[j];
          i = j;
        }
      }
      if (i < 0) return [];
      if (visible(nodes[i], goal)) {
        const path = [copy(goal)];
        for (let j = i; j >= 0; j = parent[j]) {
          if (cost[j] > EPS && remaining[j] > EPS) path.push(copy(nodes[j]));
        }
        return path.reverse();
      }
      visited[i] = 1;
      for (const edge of neighbors(i)) {
        const next = cost[i] + edge.cost + 0.04;
        if (next < cost[edge.index]) {
          cost[edge.index] = next;
          parent[edge.index] = i;
        }
      }
    }
  };
}
