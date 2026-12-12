import type { WayfarerTool } from "./avatar";
import type { Cast, Lesson, Relic, Skill, StarProfile } from "./starfall";

type FocusSet = {
  name: string; chapters: string[]; realms: string[]; relics: Relic[];
  spell: Cast; second: Cast;
};

/** One route per subject. Learning any one skill well is enough, even on a short class plan. */
export const FOCUS_SETS: Record<WayfarerTool, FocusSet> = {
  oak_staff: {
    name: "Orchard", chapters: ["bells", "wings"], relics: ["reed", "shell"], spell: "ward", second: "nova",
    realms: ["Cells & energy", "Code of life", "Nerves & body", "Imaging and medicine", "Living & brain-like computers"],
  },
  lantern_crook: {
    name: "Lamplighter", chapters: ["pier", "keeper"], relics: ["reed", "compass"], spell: "bolt", second: "ward",
    realms: ["Matter & light", "Waves, sound, and light", "Signals and networks", "Power and grid", "Markets and choices"],
  },
  copper_wand: {
    name: "Millwright", chapters: ["gears"], relics: ["gears", "prism"], spell: "bolt", second: "nova",
    realms: ["Motion and forces", "Heat and engines", "Drivetrain and chassis", "Electric drive", "Vehicle systems", "Structures and loads"],
  },
  astrolabe_staff: {
    name: "Stargazer", chapters: ["crown"], relics: ["prism", "crown"], spell: "nova", second: "bolt",
    realms: ["Stars and telescopes", "Orbits and navigation", "Cosmic history", "Living Math"],
  },
  tide_orb: {
    name: "Tidekeeper", chapters: ["tides"], relics: ["shell", "compass"], spell: "ward", second: "bolt",
    realms: ["Fluids and flight", "Air, oceans and climate", "Deep Earth and deep time", "Chemistry & materials"],
  },
  signal_orb: {
    name: "Signal fire", chapters: ["stars", "program"], relics: ["program", "crown"], spell: "nova", second: "ward",
    realms: ["Silicon & logic", "Computer architecture", "Code and data", "Systems & software", "Intelligence & AI", "Embedded machines", "Beyond silicon"],
  },
};

export function proficiency(skill?: Skill) {
  const days = skill?.bestInterval ?? skill?.interval ?? 0;
  return days >= 4 ? 3 : days >= 2 ? 2 : days >= 1 ? 1 : 0;
}

export type EquippedFocus = { tool: WayfarerTool; source: string; rank: number };

/** Snapshotted by the server at entry. A later wardrobe change cannot alter a running encounter. */
export function fitFocus(tool: WayfarerTool, profile: StarProfile, library: readonly Lesson[]): EquippedFocus {
  const { chapters, realms } = FOCUS_SETS[tool];
  let source = chapters[0], rank = 0;
  function consider(id: string) {
    const skill = profile.skills[id];
    const score = skill?.wins ? proficiency(skill) : 0;
    if (score > rank) { rank = score; source = id; }
  }
  chapters.forEach(consider);
  for (const lesson of library) if (realms.includes(lesson.realm)) consider(lesson.id);
  return { tool, source, rank };
}

export function focusBonus(relic: Relic, focus?: EquippedFocus) {
  const bonus = { bolt: 0, ward: 0, nova: 0, matched: false };
  if (!focus || !focus.rank) return bonus;
  const set = FOCUS_SETS[focus.tool];
  bonus.matched = set.relics.includes(relic);
  bonus[set.spell] = 1 + Number(bonus.matched && focus.rank >= 2);
  if (focus.rank >= 3) bonus[set.second] = 1;
  return bonus;
}
