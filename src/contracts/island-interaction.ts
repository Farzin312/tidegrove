import type { Authorship } from "./types";
import type { GardenRealmId } from "./weather";

/** The compass plaza has its own location on the chart, inside the central meadow. */
export type IslandPlace = GardenRealmId | "crossroads";
const zones: Array<{ id: IslandPlace; x: number; z: number; radius: number }> = [
  { id: "sunlit_spring", x: -9.2, z: -5.6, radius: 4.4 },
  { id: "starlight_terrace", x: 9.4, z: -4.4, radius: 4.2 },
  { id: "wildrose_hedge", x: -9, z: 4.8, radius: 3.9 },
  { id: "lantern_pier", x: 0, z: 12.2, radius: 4.3 },
  { id: "crossroads", x: 8.2, z: 5.2, radius: 3.9 },
];

export function realmAt(x: number, z: number, current?: IslandPlace): IslandPlace {
  for (const zone of zones) {
    const margin = current === zone.id ? 0.65 : 0;
    if (Math.hypot(x - zone.x, z - zone.z) < zone.radius + margin) return zone.id;
  }
  return "meadow_hearth";
}

/** Keep personal notes off the island until the player chooses to open one. */
export function plantPrompt(idea: { authorship: Authorship; privacy: { clientReadable: boolean } }) {
  if (!idea.privacy.clientReadable) return "Open a private idea";
  return idea.authorship === "ai_provisional" ? "Review an AI suggestion" : "Read this idea";
}

export const REACH = { idea: 3.2, station: 4.2, spirit: 2.8, door: 1.25, bark: 0.75 };

/** Resolve the same target for a touch prompt, E and Enter. Distances to absent targets are infinite. */
export function islandInteraction(door: number, bark: number, idea: number, station: number, spirit: number, arrivedAtStation = false) {
  if (door < REACH.door) return "cottage";
  if (bark <= REACH.bark) return "tree";
  if (arrivedAtStation && station <= REACH.station) return "station";
  const plant = idea <= REACH.idea ? idea : Infinity;
  const stop = station <= REACH.station ? station : Infinity;
  if (spirit <= REACH.spirit && spirit < Math.min(plant, stop)) return "spirit";
  if (stop < plant) return "station";
  if (plant < Infinity) return "idea";
  return null;
}
