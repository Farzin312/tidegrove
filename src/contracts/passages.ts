import type { Lesson, StarProfile } from "./starfall";
import { REALM_ARCS } from "./realm-arcs";

/** A passage uses previous discoveries in a different situation. Its practice history is separate. */
export const VAULTS = {
  cistern: {
    title: "The sleeping cistern", place: "Glasshouse", art: "places/cistern", npc: "pip",
    guardian: "Rootbound Moth", badge: "Lily tender", fruit: "Honey pear", skills: ["bells", "wings"],
    task: "Pip hears a moth tapping under the glass. Fill the cistern, measure out the nectar and float its leaf to the escape hatch.",
    outcome: "The moth dries on Pip’s sleeve. When she holds it up to the air, it flies back down the shaft. It comes out again with another moth.",
    memory: "Two pairs of wings dust the skin with silver. When you slice it, the kitchen smells like bellflowers.",
  },
  clock: {
    title: "The clock below the ford", place: "Crown Ford", art: "places/clock", npc: "barnaby",
    guardian: "Stag of the Low Water", badge: "Keeper of time", fruit: "Tide pear", skills: ["crown", "tides"],
    task: "A cradle hangs beneath the sluice. Balance the gate and time the water so Barnaby can bring it in before the tide turns.",
    outcome: "The cradle is full of carefully folded nappies. Barnaby carries it uphill. A woman with a baby at her shoulder says, ‘That used to be mine.’",
    memory: "Three blue rings travel over the skin. Hold it to your ear and you can hear the slow tick of the tide clock.",
  },
  lens: {
    title: "The last turn of the lens", place: "Light Tower", art: "places/lens", npc: "bramble",
    guardian: "Keeper of the First Dawn", badge: "Dawn maker", fruit: "Sunrise pear", skills: ["stars", "gears", "program"],
    task: "One window stayed dark. Read its request, set the lens and write a reply gentle enough to reach a child who is afraid of storms.",
    outcome: "In the little window, a paper star goes up and down on a string. On the last lift Bramble sees the child’s hand. He stays until sunrise, answering every time.",
    memory: "The stem curls like a strip of paper. The first bite warms your fingers all the way to the tips.",
  },
} as const;

export type Vault = keyof typeof VAULTS;
export type PassageRecord = { clears: number; best: number; unaided: boolean; skills: string[]; firstAt: number };
export type PassageRun = {
  id: string; skills: string[]; step: number; attempts: number; assisted: boolean; readings: number[];
  /** Pick a line on the tide chart before turning the final lock. */
  path: "rise" | "fall";
};
export function describePassage(id: string) {
  if (Object.hasOwn(VAULTS, id)) return VAULTS[id as Vault];
  const realm = id.slice(6);
  if (!id.startsWith("realm:") || !Object.hasOwn(REALM_ARCS, realm)) return undefined;
  const arc = REALM_ARCS[realm];
  return {
    title: arc.title, place: realm, art: arc.art, npc: arc.npc, guardian: arc.guardian,
    badge: "Pathfinder · " + realm, fruit: "Pear of " + realm,
    task: "Return with " + arc.npc + " to revisit three discoveries. Piece together their readings, then put the result to work in " + realm + ".",
    outcome: arc.outcome, memory: arc.question,
  };
}

/** Realm passes open only after the whole local arc. Replays rotate the lessons in the three rooms. */
export function passageTopics(id: string, library: Lesson[]) {
  const description = describePassage(id);
  if (!description) return [];
  if ("skills" in description) return [...description.skills];
  return library.filter(item => item.count && item.realm === description.place).map(item => item.id);
}

export function passageReady(id: string, profile: StarProfile, library: Lesson[]) {
  const topics = passageTopics(id, library);
  return topics.length > 0 && topics.every(topic => profile.skills[topic]?.wins);
}
