/** Distances are in island units. A dressed Wayfarer stands about 1.15 units high. */
export const views = {
  follow: { name: "Follow", distance: 3.35, pitch: 0.22, hint: "Turn with A and D. Walk with W and S." },
  free: { name: "Free", distance: 5.35, pitch: 0.42, hint: "Walk sideways with A and D. Drag to turn the view." },
  high: { name: "Overhead", distance: 8.3, pitch: 0.92, hint: "Look down on the paths. Tap the ground to walk." },
};
export type IslandView = keyof typeof views;
export type LensCommand = IslandView | "nearer" | "farther" | "reset";
export type ViewRequest = { mode: IslandView; command: LensCommand; nonce: number };
export const order = Object.keys(views) as IslandView[];
export const nextView = (mode: IslandView) => order[(order.indexOf(mode) + 1) % order.length];
export const viewKey = "asterweave.island.view";
export function savedView(): IslandView {
  try {
    const mode = localStorage.getItem(viewKey);
    if (mode && Object.hasOwn(views, mode)) return mode as IslandView;
  } catch { /* A private window can deny storage. */ }
  return "follow";
}

/** Keyboard turning and camera-relative sidestepping are mutually exclusive.
 * The analog stick always permits full 360° movement, including backwards. */
export function steering(mode: IslandView, lateral: number, forward: number, stick: { x: number; y: number }) {
  const turn = mode === "follow" ? Math.sign(lateral) : 0;
  const x = stick.x + (turn ? 0 : lateral), y = stick.y + forward;
  const mag = Math.hypot(x, y);
  const gain = mag > 0.08 ? Math.min(1, (mag - 0.08) / 0.92) / mag : 0;
  return { x: x * gain, y: y * gain, turn };
}

/** Remove only the inward component, with a small assist on a glancing approach.
 * A straight approach comes to rest instead of randomly picking a side. */
export function slide(x: number, z: number, nx: number, nz: number) {
  const tangent = z * nx - x * nz;
  const speed = Math.min(Math.hypot(x, z), Math.abs(tangent) * 1.45) * Math.sign(tangent);
  return { x: -nz * speed, z: nx * speed };
}

export type CameraBlock = { x: number; z: number; radius: number; top: number };
/** Sweep the complete line of sight, so the lens cannot come out behind a building.
 * Climb over the obstruction if there is no space to shorten the boom further. */
export function cameraClearance(blocks: CameraBlock[], target: { x: number; y: number; z: number },
  yaw: number, pitch: number, distance: number) {
  const x = Math.sin(yaw), z = Math.cos(yaw);
  let reach = distance, rise = pitch;
  for (const b of blocks) {
    const dx = b.x - target.x, dz = b.z - target.z;
    const along = x * dx + z * dz, across = x * dz - z * dx;
    if (along <= 0 || Math.abs(across) >= b.radius || b.top <= target.y) continue;
    const edge = Math.max(0, along - Math.sqrt(b.radius * b.radius - across * across));
    if (edge > distance * Math.cos(pitch) || target.y + edge * Math.tan(pitch) > b.top) continue;
    const limit = Math.max(0, edge - 0.12);
    const min = Math.min(2.38, distance);
    reach = Math.min(reach, Math.max(min, limit / Math.cos(pitch)));
    if (limit < min * Math.cos(pitch)) rise = Math.max(rise, Math.acos(limit / min));
  }
  return { reach, pitch: Math.min(rise, 1.48) };
}

export const KEY_VECTORS: Record<string, [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
export function walkInput(mode: IslandView, keys: ReadonlySet<string>, joy: { x: number; y: number }) {
  let ix = 0, iy = 0;
  for (const code of keys) {
    const dir = KEY_VECTORS[code];
    if (dir) { ix += dir[0]; iy += dir[1]; }
  }
  const input = steering(mode, ix, iy, joy);
  return { ...input, reverse: mode === "follow" && iy < 0 && input.y < 0 && Math.abs(input.x) < 0.08 };
}

export function slidePast(pos: { x: number; z: number }, obstacles: readonly { at: { x: number; z: number }; r: number }[], dx: number, dz: number) {
  for (const o of obstacles) {
    const ox = pos.x - o.at.x, oz = pos.z - o.at.z, d = Math.hypot(ox, oz);
    if (d > o.r + 0.1 || d < 1e-4) continue;
    const nx = ox / d, nz = oz / d;
    if (dx * nx + dz * nz >= 0) continue;
    const tangent = slide(dx, dz, nx, nz);
    dx = tangent.x; dz = tangent.z;
  }
  return { dx, dz };
}
