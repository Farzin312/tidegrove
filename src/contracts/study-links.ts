import { CHAPTERS, type Lesson, type StarProfile } from "./starfall";

// These story invitations are analogies, separate from dependencies declared in the Atlas.
const crossings: Record<string, [string, string]> = {
  pier: ["atlas:circuits-gates-to-adder", "A row of lanterns can count. What happens when the last one is already lit?"],
  keeper: ["atlas:lesson-fourier-overtones-and-timbre", "The bell and its reply have the same pitch. How does Barnaby recognise which one is his?"],
  bells: ["atlas:lesson-compound-interest-and-debt", "A repeated multiplication can grow a debt just as surely as it grows a field of flowers."],
  wings: ["atlas:lesson-continuity-and-bernoulli", "The same water must pass a narrower channel. Which quantity has to change?"],
  crown: ["atlas:lesson-force-balance-and-moments", "Balance a beam as you balanced an equation. Where would you place a smaller weight?"],
  tides: ["atlas:lesson-tide-as-forced-wave", "Nell’s village and the pier share a moon. Why might their tides rise by different amounts?"],
  stars: ["atlas:lesson-text-as-bytes", "If a row of lights can carry a number, what would it take to send a name?"],
  gears: ["atlas:gear-wheel-force", "The mill turns more slowly now. What does it gain in exchange for speed?"],
  program: ["atlas:cpu-fetch-decode-execute", "You wrote the tower’s instructions. How does a machine carry out even one?"],
};

export interface Connection {
  id: string;
  title: string;
  reason: string;
  kind: "before" | "after" | "crossing";
}

export function studyLinks(id: string, library: Lesson[]): Connection[] {
  const chapter = CHAPTERS.findIndex(item => item.id === id);
  const links: Connection[] = [];
  if (chapter >= 0) {
    const before = CHAPTERS[chapter - 1];
    const after = CHAPTERS[chapter + 1];
    if (before) links.push({ kind: "before", id: before.id, title: before.skill, reason: "Earlier in the story" });
    if (after) links.push({ kind: "after", id: after.id, title: after.skill, reason: "Next in the story" });
    const [target, reason] = crossings[id];
    const lesson = library.find(item => item.id === target);
    if (lesson) links.push({ kind: "crossing", id: target, title: lesson.title, reason });
    return links;
  }
  const current = library.find(item => item.id === id);
  if (!current) return [];
  for (const item of library) {
    if (item === current) continue;
    const before = current.needs.filter(concept => item.teaches.includes(concept));
    const after = current.teaches.filter(concept => item.needs.includes(concept));
    if (before.length) links.push({ kind: "before", id: item.id, title: item.title, reason: before.join(" · ") });
    else if (after.length) links.push({ kind: "after", id: item.id, title: item.title, reason: after.join(" · ") });
  }
  for (const item of CHAPTERS) {
    const [target, reason] = crossings[item.id];
    if (target === id) links.push({ kind: "crossing", id: item.id, title: item.skill, reason });
  }
  return links;
}

/** Pick a short, editable route. Each needed concept uses one source. Cycles stop at the current trail. */
export function prepareGoal(goal: string, library: Lesson[], skills: StarProfile["skills"]) {
  const route: string[] = [];
  const covered = new Set(library.filter(item => skills[item.id]?.wins).flatMap(item => item.teaches));
  const visited = new Set<string>();
  function add(id: string) {
    if (visited.has(id)) return;
    visited.add(id);
    const lesson = library.find(item => item.id === id);
    if (lesson) {
      for (const concept of lesson.needs) {
        if (covered.has(concept)) continue;
        const sources = library.filter(item => !visited.has(item.id) && item.teaches.includes(concept));
        const source = sources.find(item => item.realm === lesson.realm) ?? sources[0];
        if (source) add(source.id);
      }
      for (const concept of lesson.teaches) covered.add(concept);
    } else {
      const index = CHAPTERS.findIndex(item => item.id === id);
      if (index < 0) return;
      for (const earlier of CHAPTERS.slice(0, index)) if (!skills[earlier.id]?.wins) add(earlier.id);
    }
    route.push(id);
  }
  add(goal);
  return route;
}

/** Match a short practice break to the mathematics of this turn, even when the plot moves on. */
export function steppingStone(topic: string, library: Lesson[], skills: StarProfile["skills"]) {
  const basics: Record<string, [string, string]> = {
    keeper: ["pier", "Subtract the places already taken before you reserve a seat."],
    bells: ["pier", "Add equal groups before you multiply them."],
    wings: ["bells", "Divide a group into equal parts before taking a fraction."],
    crown: ["bells", "Share the remaining weight equally between the pouches."],
    tides: ["wings", "A speed compares distance with time. Try a simpler ratio first."],
    stars: ["bells", "Each place is worth twice as much as the one on its right."],
    gears: ["wings", "A gear pair changes speed by a ratio. Practise scaling both parts."],
    program: ["stars", "Trace how a number changes one instruction at a time."],
  };
  if (Object.hasOwn(basics, topic)) {
    const [id, reason] = basics[topic];
    return { id, reason, title: CHAPTERS.find(entry => entry.id === id)!.skill };
  }
  const earlier = studyLinks(topic, library).filter(link => link.kind === "before");
  return earlier.find(link => !skills[link.id]?.wins) ?? earlier[0];
}

/** Keep the destination in view while the learner visits a prerequisite in another realm. */
export function towardGoal(goal: Lesson, library: Lesson[], skills: StarProfile["skills"]) {
  const first = prepareGoal(goal.id, library, skills)[0];
  return library.find(item => item.id === first) ?? goal;
}

/** A class may deliberately skip a lesson. Only fill the gaps when the author asks. */
export function withFoundations(ids: string[], library: Lesson[], skills: StarProfile["skills"]) {
  const planned = new Set<string>();
  for (const id of ids) {
    if (!planned.has(id) && !skills[id]?.wins) {
      for (const step of prepareGoal(id, library, skills)) planned.add(step);
    }
    planned.add(id);
  }
  return [...planned];
}
