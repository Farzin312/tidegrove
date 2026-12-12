import { COMPUTING_QUESTS } from "./atlas-quests-computing";
import { COSMOS_QUESTS } from "./atlas-quests-cosmos";
import { LIFE_QUESTS } from "./atlas-quests-life";
import { MACHINE_QUESTS } from "./atlas-quests-machines";

export type AtlasQuest = {
  task: string;
  outcome: string;
};

/**
 * One original human-scale micro-story per shipped Learning Atlas lesson,
 * keyed by the `atlas:`-prefixed lesson identifier used across Asterweave.
 */
export const ATLAS_QUESTS: Readonly<Record<string, Readonly<AtlasQuest>>> = Object.freeze({
  ...COMPUTING_QUESTS,
  ...MACHINE_QUESTS,
  ...COSMOS_QUESTS,
  ...LIFE_QUESTS,
});

export function atlasQuest(id: string): { task: string; outcome: string } | undefined {
  if (!Object.hasOwn(ATLAS_QUESTS, id)) return undefined;
  const entry = ATLAS_QUESTS[id];
  return { task: entry.task, outcome: entry.outcome };
}
