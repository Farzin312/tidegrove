import type { Trial } from "@/contracts/starfall";
import { COMPUTING_QUESTS } from "@/contracts/atlas-quests-computing";
import { COSMOS_QUESTS } from "@/contracts/atlas-quests-cosmos";
import { LIFE_QUESTS } from "@/contracts/atlas-quests-life";
import { MACHINE_QUESTS } from "@/contracts/atlas-quests-machines";
import type { Mood } from "./score-notation";
import { placeTitle, type Place, type PlaceCue } from "./score-player";

/** The original Lantern Pier movements. */
export type PierCue = "shore" | "study" | "battle" | "guardian" | "return";
export type ScoreCue = PierCue | PlaceCue;

export type Scene = {
  battle?: Trial | null;
  studying?: boolean;
  topic?: string;
  page?: string;
  complete?: boolean;
  pairedMood?: Mood;
};

// Chapters own their music. Letters and far shores borrow it from the chapter whose story they continue.
const homes = new Map<string, Place | "pier">([
  ["pier", "pier"], ["keeper", "pier"],
  ["bells", "bells"], ["wings", "wings"], ["crown", "crown"], ["tides", "tides"], ["stars", "stars"], ["gears", "gears"], ["program", "program"],
  ["atlas:lesson-fourier-overtones-and-timbre", "pier"],
  ["atlas:lesson-bridge-load-path", "wings"],
  ["atlas:lesson-thin-lens-focus", "crown"],
  ["atlas:lesson-continuity-and-bernoulli", "tides"],
  ["atlas:lesson-garbage-collection", "stars"],
  ["atlas:lesson-scattering-and-blue-sky", "program"],
]);

/** The four families of Atlas realms, each with its own theme. */
const families: Array<[Place, Readonly<Record<string, unknown>>]> = [
  ["computing", COMPUTING_QUESTS], ["machines", MACHINE_QUESTS], ["cosmos", COSMOS_QUESTS], ["life", LIFE_QUESTS],
];

/** The family theme an Atlas lesson belongs to, if it is a shipped lesson. */
export const atlasFamily = (topic: string) => families.find(([, lessons]) => Object.hasOwn(lessons, topic))?.[0];

/** Unknown topics come home to the pier. Unknown Atlas lessons head past the edge of the chart. */
const homeOf = (topic = "") => homes.get(topic) ?? (topic.startsWith("atlas:") ? atlasFamily(topic) ?? "atlas" : "pier");

const moodOf = (battle: Trial): Mood => battle.status === "won" ? "return" :
  battle.practice || battle.status === "lost" ? "study" :
  battle.guardian ? "guardian" : "battle";

function at(place: Place | "pier", mood: Mood): ScoreCue {
  return place === "pier" ? mood === "calm" ? "shore" : mood : `${place}:${mood}`;
}

export function chooseCue({ battle, studying, topic, page, complete, pairedMood }: Scene): ScoreCue {
  const room = page?.toLowerCase();
  const local = homeOf(battle?.topic ?? topic);
  // The whole cast comes to the landing, so only the first and last chapters turn into the reunion.
  const landing = complete && (local === "pier" || local === "program");
  if (battle) {
    if (landing && !battle.passage && !battle.works && battle.status === "won" && local === "program" && !battle.practice) return "reunion:calm";
    const mood = studying ? battle.status === "won" ? "return" : "study" : moodOf(battle);
    return at(battle.works || battle.passage ? "works" : room === "together" ? "together" : local, mood);
  }
  switch (room) {
    case "tree": return "tree:calm";
    case "dungeons": return "works:calm";
    case "together": return at("together", pairedMood ?? "calm");
    case "cottage": return "cottage:calm";
    case "duels": return at("duel", pairedMood ?? "calm");
    case "books": return "cottage:study";
    case "atlas": return at(topic?.startsWith("atlas:") ? local : "atlas", studying ? "study" : "calm");
  }
  if (studying) return at(local, "study");
  if (landing && room === "story") return "reunion:calm";
  return at(local, "calm");
}

export function cueTitle(cue: ScoreCue) {
  return cue.includes(":") ? placeTitle(cue.split(":")[0] as Place) : "One bell too many";
}
