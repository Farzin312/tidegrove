import { CHAPTERS, type Lesson, type StarProfile } from "./starfall";
import type { TreeGrowth } from "./workshop";
import { describePassage } from "./passages";
import type { WayfarerFamiliar } from "./avatar";

export type Keepsake = { pickedAt: number; sharedAt?: number; guest?: WayfarerFamiliar };
export interface Fruit {
  id: string;
  title: string;
  source: string;
  memory: string;
  skills: string[];
  earnedAt?: number;
  keepsake?: Keepsake;
}

/** Stable ids come from completed routes. Replaying never replenishes or removes a fruit. */
export function orchard(profile: StarProfile): Fruit[] {
  const fruit: Fruit[] = [];
  for (const route of ["gears", "program"] as const) {
    const record = profile.ferryWorks?.[route];
    if (!record?.clears) continue;
    const id = "works:" + route;
    const wheel = route === "gears";
    fruit.push({
      id, source: wheel ? "Ferry Works · Mill" : "Ferry Works · Relay",
      title: wheel ? "Millwheel pear" : "Lamplight pear",
      skills: ["pier", route, "keeper"], earnedAt: record.firstAt, keepsake: profile.basket?.[id],
      memory: wheel ? "There are little brass wheels on its skin. Run a finger over them and you can feel the weight of the skiff lifting free of the mud."
        : "A pinprick of light blinks under the skin. It repeats the rhythm you sent down the old signal wire.",
    });
  }
  for (const [id, record] of Object.entries(profile.passages ?? {})) {
    const details = describePassage(id);
    if (!record.clears || !details) continue;
    fruit.push({ id, source: details.title, title: details.fruit, skills: record.skills, memory: details.memory,
      earnedAt: record.firstAt, keepsake: profile.basket?.[id] });
  }
  return fruit;
}

/** The tree keeps every earned leaf and flower. Picked pears move to the cottage. */
export function treeGrowth(profile: StarProfile): TreeGrowth {
  const won = Object.values(profile.skills).filter(skill => skill.wins > 0);
  return {
    leaves: won.length,
    blooms: won.filter(skill => (skill.bestInterval ?? 0) >= 2).length,
    fruit: orchard(profile).filter(item => !item.keepsake).length,
    compass: !!profile.chest?.opened,
  };
}

export const GUESTS = {
  barnaby: {
    name: "Barnaby", art: "plate", keepsake: "A little tin plate",
    scene: "Barnaby cuts two equal slices, then an extra sliver. ‘For the walk home,’ he says, wrapping it in a clean handkerchief and slipping it into your pocket.",
    question: "How would you divide a pear fairly if one friend wanted just a taste?",
  },
  pip: {
    name: "Pip", art: "seeds", keepsake: "A packet of seeds",
    scene: "Pip counts the pips twice. ‘A whole orchard in a spoon.’ She saves the smallest one for the spot where the morning sun lands on your windowsill.",
    question: "What might you measure each morning to tell whether two seedlings grow at the same rate?",
  },
  bramble: {
    name: "Bramble", art: "star", keepsake: "A pencilled star",
    scene: "Bramble cuts across the pear. Five chambers, arranged like a star. He starts to draw it, rubs out a wobbly line, then puts the wobble back in.",
    question: "Which details would you keep if you drew this place for someone who had never seen it?",
  },
  sproutling: {
    name: "Sproutling", art: "press", keepsake: "A tiny leaf press",
    scene: "Sproutling holds a slice to the window. Light pools in the veins. You press the leaf between two pages. When you open the book, the kitchen smells of pears again.",
    question: "What did this discovery remind you of from somewhere else?",
  },
} as const;

/** Count current, playable leaves by id. Retired discoveries cannot replace an unfinished chapter. */
export function completeCanopy(profile: StarProfile, library: Lesson[]) {
  const won = (id: string) => !!profile.skills[id]?.wins;
  return library.length > 0 && CHAPTERS.every(item => won(item.id))
    && library.every(item => !item.count || won(item.id));
}

export type TreeFocus = { lesson?: string; fruit?: string; letter?: boolean };
export type CrownMap = {
  leaves: string[];
  blossoms: number[];
  pears: Array<{ id: string; site: number; lesson: string }>;
  basket: number;
  flowers: number;
};

/** After tea, returning to two different skills from the pear grows a flower by the cottage. */
export function memoryPlant(profile: StarProfile, fruit: Fruit) {
  const shared = fruit.keepsake?.sharedAt;
  if (shared === undefined) return null;
  const skills = [...new Set(fruit.skills)];
  const recalled = skills.filter(id => (profile.skills[id]?.lastReviewAt ?? 0) > shared);
  const grown = recalled.length >= Math.min(2, skills.length);
  return {
    stage: grown ? "bloom" : recalled.length ? "sprout" : "seed",
    recalled, remaining: grown ? [] : skills.filter(id => !recalled.includes(id)),
  } as const;
}

/** Instance ids have a stable meaning across later wins. Flowers open on the leaf that earned them.
 * A harvested pear leaves its site empty, even if another one is still hanging further up the tree. */
export function crownMap(profile: StarProfile): CrownMap {
  const { skills } = profile;
  const leaves = Object.keys(skills).filter(id => skills[id].wins > 0)
    .sort((a, b) => (skills[a].firstWinAt ?? 0) - (skills[b].firstWinAt ?? 0));
  const blossoms = leaves.map((_, i) => i).filter(i => (skills[leaves[i]].bestInterval ?? 0) >= 2)
    .sort((a, b) => (skills[leaves[a]].firstBloomAt ?? 0) - (skills[leaves[b]].firstBloomAt ?? 0));
  const fruit = orchard(profile).sort((a, b) => (a.earnedAt ?? 0) - (b.earnedAt ?? 0));
  const pears = fruit.flatMap((item, site) => item.keepsake ? [] : [{ id: item.id, site, lesson: item.skills[0] }]);
  const basket = fruit.filter(item => item.keepsake && !item.keepsake.guest).length;
  const flowers = fruit.filter(item => memoryPlant(profile, item)?.stage === "bloom").length;
  return { leaves, blossoms, pears, basket, flowers };
}

export function focusForGrowth(crown: CrownMap | undefined, name: string, index?: number): TreeFocus | undefined {
  if (!crown || index === undefined) return;
  if (name === "lesson-leaves") return { lesson: crown.leaves[index] };
  if (name === "lesson-blooms") return { lesson: crown.leaves[crown.blossoms[index]] };
  if (name === "ripe-pears") {
    const pear = crown.pears[index];
    if (pear) return { fruit: pear.id, lesson: pear.lesson };
  }
}
