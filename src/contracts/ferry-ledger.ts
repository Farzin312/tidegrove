import { CHAPTERS, type Lesson, type StarProfile } from "./starfall";
import { towardGoal } from "./study-links";
import { REALM_ARCS } from "./realm-arcs";

export const crossings = [
  {
    label: "Take the potter’s clay", realm: "Matter & light",
    reply: "Nell wraps the clay in her wet scarf. “He wants to make his grandmother a cup. She taught him to work the wheel. Now he’s going to be her eyes at the kiln.”",
    delivered: "The potter’s grandson sends a cup back on the ferry. Your thumb fits neatly into the dent he left in the handle.",
    letter: "I still drink from the cup the boy made with that first load of clay. He says the dent is a mistake. I put my thumb there every morning.",
  },
  {
    label: "Take the baker’s bicycle", realm: "Motion and forces",
    reply: "Nell ties the bicycle to the rail. “The baker’s daughter asked for it back. She’s riding the headland again. Will you walk the wet bend with her first?”",
    delivered: "There’s a loaf on your seat, still warm. The baker’s daughter has hung a little brass ferry bell on her handlebars.",
    letter: "I can tell the baker’s daughter is coming before I see her. Two quick rings at the bend, then the smell of warm bread.",
  },
] as const;

export function storyProgress(profile: StarProfile) {
  const gap = CHAPTERS.findIndex(item => !profile.skills[item.id]?.wins);
  return gap < 0 ? CHAPTERS.length : gap;
}

/** The ledger can suggest a household, but a player's own study path always takes priority. */
export function ferryRoute(profile: StarProfile, library: Lesson[]) {
  const index = profile.choices?.crossing;
  if (index === undefined || storyProgress(profile) !== CHAPTERS.length) return;
  const parcel = crossings[index];
  const route = library.filter(item => item.realm === parcel.realm && item.count);
  if (!route.length) return;
  const goal = route.find(item => !profile.skills[item.id]?.wins);
  const next = goal && towardGoal(goal, library, profile.skills);
  return { ...parcel, goal, next, title: REALM_ARCS[parcel.realm].title };
}

export function ledgerEntry(profile: StarProfile, library: Lesson[]) {
  if (storyProgress(profile) !== CHAPTERS.length) return;
  const active = new Set<string>();
  const unfinished = new Set<string>();
  for (const lesson of library) {
    if (!lesson.count) continue;
    active.add(lesson.realm);
    if (!profile.skills[lesson.id]?.wins) unfinished.add(lesson.realm);
  }
  const done = active.size - unfinished.size;
  const passage = profile.choices?.keeper;
  const memory = passage === 0 ? "Nell rings the bell a little flat. This time you and Barnaby answer together."
    : passage === 1 ? "Nell sits down on the boards beside you. “He told me how you waited with him.”" : "";
  const note = !done ? "“Mark the houses where someone will open the door,” Nell says. “When the flood came, we knew every street. We didn’t know where to go.”"
    : !unfinished.size ? "There’s a towel on every peg along the landing. Nell is bent over the last line of the ledger, writing very slowly."
    : done >= 16 ? "The ink runs where the children have traced routes with wet fingers. Nell gives them the good pens. “You’ll be the ones using it.”"
    : done >= 8 ? "Bramble brings a new copy for each boat. This time the margins are wide enough for corrections, and he’s signed his name."
    : done >= 3 ? "Three knocks after midnight. A family from the ridge has followed the first marks down to the pier. Barnaby puts another log on the fire."
    : "The first house on your map has hung a lantern in its window. Next to the little mark, in Nell’s hand, are the words ‘Even after dark’.";
  return { done, total: active.size, note, memory };
}
