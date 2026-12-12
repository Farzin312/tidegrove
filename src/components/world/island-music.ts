import type { IslandBiomeId } from "@/contracts/archipelago";
import type { IslandPlace } from "@/contracts/island-interaction";
import type { ScoreCue } from "./starfall/score-cue";

// Each island keeps a musical home. Let a place speak only after the traveller stays.
const homes: Record<IslandBiomeId, ScoreCue> = {
  ocean_meadow: "tree:study", coastal_cove: "tides:study", starlight_spire: "cosmos:study",
  wildrose_woods: "life:study", alpine_atelier: "gears:study",
};
const landmarks: Partial<Record<IslandPlace, ScoreCue>> = {
  lantern_pier: "shore", sunlit_spring: "wings:study", starlight_terrace: "stars:study",
  wildrose_hedge: "bells:study", crossroads: "cottage:calm",
};
export function islandCue(biome: IslandBiomeId, place: IslandPlace): ScoreCue {
  return biome === "ocean_meadow" ? landmarks[place] ?? homes[biome] : homes[biome];
}
