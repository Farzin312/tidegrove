import { atlasQuest } from "../src/contracts/atlas-quests";
import { chapterGuide } from "../src/contracts/chapter-guides";
import { DUEL_BANDS } from "../src/contracts/duel";
import { EXPEDITION_MISSIONS, EXPEDITION_TACTICS } from "../src/contracts/expedition";
import { SHORES, inquiries, lastSlate } from "../src/contracts/far-shores";
import { crossings, ledgerEntry } from "../src/contracts/ferry-ledger";
import { PIER_ORIGINS, PIER_REPLIES } from "../src/contracts/lantern-pier";
import { ORIGINS } from "../src/contracts/origins";
import { describePassage, VAULTS } from "../src/contracts/passages";
import { REALM_ARCS } from "../src/contracts/realm-arcs";
import { GUESTS, orchard } from "../src/contracts/remembering-tree";
import { LETTERS, reunion } from "../src/contracts/shore-tales";
import { CHAPTERS, LEVELS, RELICS, type Lesson, type StarProfile } from "../src/contracts/starfall";
import { studyLinks } from "../src/contracts/study-links";
import { MISSION_CHAPTERS } from "../src/components/world/expedition/expedition-review";
import { atlasLessons } from "../src/domain/atlas-library";
import { readStoryCopy, ui } from "./story-map-ui";

const contract = (file: string, symbol: string) => "src/contracts/" + file + ".ts#" + symbol;
const engine = "src/domain/starfall.ts";
const missionSource = contract("realm-mission", "realmMission");
const ledgerSource = contract("ferry-ledger", "ledgerEntry");
const atlasData = "src/domain/atlas-data.json#lessons";

type Prerequisite = { kind: "story" | "completion" | "concept" | "access" | "choice"; ids: string[]; detail: string };
type Beat = { label: string; text: string };
type Choice = { id: string | number; label: string; response?: string; outcome?: string; letter?: string; targetId?: string };
type StoryLink = { id: string; title: string; kind: string; reason: string };
type Teaching = { summary: string; guide?: string; levels?: { id: string; insight: string }[]; url?: string };
type StoryEntry = {
  id: string;
  title: string;
  prerequisites: Prerequisite[];
  characters: string[];
  scenes: Beat[];
  choices: Choice[];
  outcomes: Beat[];
  teaching?: Teaching;
  storyLinks: StoryLink[];
  sources: string[];
};

function entry(id: string, title: string, fields: Partial<Omit<StoryEntry, "id" | "title">>): StoryEntry {
  return { id, title, prerequisites: [], characters: [], scenes: [], choices: [], outcomes: [], storyLinks: [], sources: [], ...fields };
}

function beat(label: string, text: string): Beat {
  return { label, text };
}

function requireProgress(kind: Prerequisite["kind"], ids: readonly string[], detail: string): Prerequisite {
  return { kind, ids: [...ids], detail };
}

function link(id: string, title: string, kind: string, reason: string): StoryLink {
  return { id, title, kind, reason };
}

function label(id: string) {
  return GUESTS[id as keyof typeof GUESTS]?.name ?? id;
}

function profile(wins: string[], keeper?: 0 | 1): StarProfile {
  const won: StarProfile["skills"][string] = { wins: 1, solved: 1, attempts: 1, interval: 0, due: 0 };
  return { xp: 0, relic: "reed", syllabus: [], skills: Object.fromEntries(wins.map(id => [id, won])),
    ...(keeper === undefined ? {} : { choices: { keeper } }) };
}

// The Starfall engine prefixes these bundled ids and makes positive-count lessons playable.
const library: Lesson[] = atlasLessons.filter(item => item.count > 0).map(item => ({ ...item, id: "atlas:" + item.id }));
const chapterIds = CHAPTERS.map(chapter => chapter.id);
const realmId = (realm: string) => "realm:" + realm;
const letterId = "nell-letter";
const maidenVoyage = "homecoming";
const worksId = "works";
const allTales = [...LETTERS, ...SHORES];
const schoolLink = link("night-school", lastSlate.title, "milestone", "Choose a path at each of the three shores");
const schoolSource = "src/components/world/starfall/NightSchool.tsx";
const taleLink = (tale: typeof allTales[number]) =>
  link(tale.id, tale.title, "side-story", "Opens after winning " + tale.after);

function atlasQuestSource(id: string) {
  return contract("atlas-quests", 'ATLAS_QUESTS["' + id + '"]');
}

export function buildStoryMap(root: string) {
  const copy = readStoryCopy(root);
  const chapters = CHAPTERS.map((chapter, index) => entry(chapter.id, chapter.title, {
    prerequisites: index ? [requireProgress("story", chapterIds.slice(0, index),
      "Win the earlier campaign chapters to reveal this scene. The skill can be practised early.")] : [],
    characters: [label(chapter.npc), chapter.enemy],
    scenes: [
      beat("Opening", chapter.story),
      ...(chapter.id === "keeper" ? [
        beat("Ledger", copy.keeper.opening),
        beat("Guardian", "Three correct turns release the Bellkeeper. The second seal recalls the lantern count when the pier win and chosen path allow it, or uses a second passenger problem."),
        ...copy.keeper.seals.map((text, seal) => beat("Seal scene " + (seal + 1), text)),
      ] : []),
    ],
    choices: chapter.id === "keeper" ? [
      ...PIER_REPLIES.map((reply, index) => ({ id: index, label: reply.label, response: reply.response, outcome: reply.ending })),
      { id: "unanswered", label: "Let the moment pass", response: copy.keeper.silence },
    ] : [],
    outcomes: [
      beat("On a win", chapter.outcome),
      ...chapterRewards(chapter.id),
    ],
    teaching: {
      summary: chapter.skill,
      guide: "Learn first",
      levels: LEVELS.flatMap(id => {
        const guide = chapterGuide(chapter.id, id);
        return guide ? [{ id, insight: guide.insight }] : [];
      }),
    },
    storyLinks: [
      ...studyLinks(chapter.id, library),
      ...allTales.filter(tale => tale.after === chapter.id).map(taleLink),
      ...(inquiries.some(item => item.after === chapter.id) ? [schoolLink] : []),
      ...Object.entries(MISSION_CHAPTERS).filter(([, topic]) => topic === chapter.id).map(([id]) =>
        link("expedition:" + id, EXPEDITION_MISSIONS[id as keyof typeof EXPEDITION_MISSIONS].title, "together", "Related solo skill")),
      ...(chapter.id === "program" ? [link(maidenVoyage, copy.homecoming.title, "milestone", "Win every campaign chapter")] : []),
      ...(chapter.id === "pier" || chapter.id === "keeper" ? [link(worksId, copy.works.title, "passage", "Earn Nell’s ticket")] : []),
    ],
    sources: [
      chapter.id === "pier" || chapter.id === "keeper" ? contract("lantern-pier", "LANTERN_PIER") : contract("starfall", "CHAPTERS"),
      contract("chapter-guides", "chapterGuide"), contract("study-links", "studyLinks"), ui.adventure, ui.trial,
      ...(chapter.id === "keeper" ? [contract("lantern-pier", "PIER_REPLIES"), engine + "#begin", ui.pier] : []),
    ],
  }));

  const origins = Object.entries(ORIGINS).map(([id, origin]) => entry(id, origin.title, {
    characters: ["Wayfarer", "Barnaby", "Nell"],
    scenes: [beat("Why you came", origin.opening), beat("Barnaby’s reply", origin.reply)],
    outcomes: [beat("Lantern Pier", PIER_ORIGINS[id as keyof typeof PIER_ORIGINS]),
      beat("Homecoming", origin.ending), beat("Nell’s letter", copy.letter.origins[id] ?? missingOrigin(id))],
    storyLinks: [
      link("pier", CHAPTERS[0].title, "chapter", "Origin scene opens here"),
      link(maidenVoyage, copy.homecoming.title, "milestone", "Origin ending"),
      link(letterId, copy.letter.title, "milestone", "Origin paragraph"),
    ],
    sources: [contract("origins", "ORIGINS"), contract("lantern-pier", "PIER_ORIGINS"), ui.letter],
  }));

  const letters = LETTERS.map(tale => entry(tale.id, tale.title, {
    prerequisites: [requireProgress("story", [tale.after], "Win this campaign chapter to reveal the letter.")],
    characters: [label(tale.npc)],
    scenes: [beat("Letter", tale.story)],
    outcomes: [beat(tale.keepsake, tale.outcome)],
    storyLinks: [lessonLink(tale.id, "lesson", "Atlas quest and teaching material")],
    sources: [contract("shore-tales", "LETTERS"), ui.cottage, ui.trial],
  }));
  const shores = SHORES.map(tale => entry(tale.id, tale.title, {
    prerequisites: [
      requireProgress("story", [tale.after], "Win this campaign chapter to reveal the shore."),
      requireProgress("completion", [tale.id], "Win this Atlas trial to make a shore choice."),
    ],
    characters: [label(tale.npc)],
    scenes: [beat(tale.task, tale.story),
      ...("clue" in tale ? [beat(tale.clue.object, tale.clue.prompt), beat("What you find", tale.clue.finding),
        beat(tale.clue.bridge, tale.example)] : []),
      ...("evidence" in tale ? [beat("After the trial", tale.evidence)] : []),
      beat("Decision", tale.question)],
    outcomes: "reflection" in tale ? [beat("After either choice", tale.reflection)] : [],
    choices: tale.choices.map((choice, id) => ({ id, ...choice })),
    teaching: "clue" in tale ? { summary: tale.clue.reminder, guide: tale.clue.hint } : undefined,
    storyLinks: [lessonLink(tale.id, "lesson", "Atlas quest and teaching material"),
      ...("clue" in tale ? [link(tale.clue.skill, CHAPTERS.find(item => item.id === tale.clue.skill)!.title, "chapter", "Earlier skill"),
        schoolLink] : [])],
    sources: [contract("far-shores", "SHORES"), ui.adventure, schoolSource, engine + "#starfall"],
  }));

  const nightSchool = entry(schoolLink.id, schoolLink.title, {
    prerequisites: [requireProgress("choice", inquiries.map(item => item.id), "Choose a path at each of the three shores, in any order, to read the back of the slate.")],
    characters: ["Barnaby", "Wayfarer"],
    scenes: [beat("Barnaby", lastSlate.opening), beat("The three pieces", lastSlate.reveal), beat("The inscription", lastSlate.ending)],
    outcomes: [beat("Your turn", lastSlate.question)],
    storyLinks: inquiries.map(item => link(item.id, item.title, "side-story", item.task)),
    sources: [contract("far-shores", "lastSlate"), contract("far-shores", "nightSchool"), schoolSource],
  });
  const playableRealms = [...new Set(library.map(item => item.realm))].sort(compare);
  const milestones = buildMilestones(playableRealms);
  const homecoming = entry(maidenVoyage, copy.homecoming.title, {
    prerequisites: [requireProgress("completion", chapterIds, "Win every campaign chapter to bring Nell home.")],
    characters: ["Nell", "Barnaby", "Pip", "Wayfarer"],
    scenes: [beat("Reunion", reunion), beat("Nell’s map", copy.homecoming.ending)],
    outcomes: [
      ...PIER_REPLIES.map(({ label }, id) => beat(label, ledgerEntry(profile(chapterIds, id === 0 ? 0 : 1), library)!.memory)),
      beat("Origin ending", "The reunion closes with the ending for the Wayfarer’s origin."),
    ],
    storyLinks: [link("crossing", "Nell’s map and the first delivery", "choice", "Choose a parcel after the reunion")],
    sources: [contract("shore-tales", "reunion"), ledgerSource, ui.ledger],
  });
  const crossing = entry("crossing", "Nell’s map and the first delivery", {
    prerequisites: [requireProgress("completion", chapterIds, "Bring the first ferry home before choosing a delivery.")],
    characters: ["Nell", "Wayfarer", "The potter’s family", "The baker’s family"],
    scenes: milestones.map(({ done, text }) => beat(done === playableRealms.length ? "Every Atlas realm complete" :
      done === 0 ? "No Atlas realms complete" : "At " + done + " completed Atlas " + (done === 1 ? "realm" : "realms"), text)),
    choices: crossings.map((parcel, id) => ({ id, label: parcel.label, response: parcel.reply,
      outcome: parcel.delivered, letter: parcel.letter, targetId: realmId(parcel.realm) })),
    outcomes: [beat("Ledger", "Your first delivery is recorded once. You can visit both families and keep your chosen study path.")],
    storyLinks: crossings.map(parcel => link(realmId(parcel.realm), REALM_ARCS[parcel.realm].title, "delivery", parcel.label)),
    sources: [contract("ferry-ledger", "crossings"), ledgerSource, ui.ledger, engine + "#starfall"],
  });
  const letter = entry(letterId, copy.letter.title, {
    prerequisites: [
      requireProgress("completion", chapterIds, "Win all campaign chapters."),
      requireProgress("completion", playableRealms.map(realmId), "Win every currently playable Atlas lesson in every realm."),
    ],
    characters: ["Nell", "Wayfarer"],
    scenes: [
      beat("Salutation", copy.letter.opening),
      beat("Opening", "Nell recalls your origin and, if chosen, your first delivery."),
      beat("Latest discovery", copy.letter.latest),
      beat("Without a dated discovery", copy.letter.fallback),
      beat("Letter", copy.letter.home),
      beat("If a pear was shared", copy.letter.tea),
      beat("Last blank line", copy.letter.key),
      beat("Closing", copy.letter.closing),
    ],
    outcomes: [beat("Every pear grown", copy.letter.grown), beat("Every pear shared", copy.letter.shared)],
    storyLinks: [link("crossing", crossing.title, "choice", "The first delivery adds its own paragraph")],
    sources: [contract("remembering-tree", "completeCanopy"), ui.tree, ui.letter],
  });

  const works = entry(worksId, copy.works.title, {
    prerequisites: [requireProgress("completion", ["pier", "keeper"], "Win both pier trials to earn Nell’s ticket.")],
    characters: ["Pip", "Barnaby", "Nell"],
    scenes: [beat("Opening", copy.works.opening), ...copy.works.rooms.map((text, index) => beat("Room " + (index + 1), text))],
    choices: worksChoices(copy),
    outcomes: [beat("The oar", copy.works.ending), beat(RELICS.compass.name, copy.works.compass)],
    teaching: { summary: "Counting, machine design and rules that link quantities." },
    storyLinks: [
      link("gears", "Mill gears", "chapter", "Gear ratios"),
      link("program", "Signal program", "chapter", "Input and output"),
    ],
    sources: [ui.works, ui.chest, contract("remembering-tree", "orchard"), "src/domain/ferry-works.ts", "src/domain/skiff-chest.ts"],
  });
  const vaults = Object.entries(VAULTS).map(([id, vault]) => entry(id, vault.title, {
    prerequisites: [requireProgress("completion", vault.skills, "Win these skills to open the passage.")],
    characters: [label(vault.npc), vault.guardian],
    scenes: [beat(vault.place, vault.task)],
    outcomes: [beat(vault.badge, vault.outcome), beat(vault.fruit, vault.memory)],
    storyLinks: vault.skills.map(id => link(id, CHAPTERS.find(chapter => chapter.id === id)!.title, "chapter", "Revisited skill")),
    sources: [contract("passages", "VAULTS"), "src/domain/passages.ts"],
  }));
  const cottage = Object.entries(GUESTS).map(([id, guest]) => entry("tea:" + id, "Tea with " + guest.name, {
    prerequisites: [requireProgress("access", [], "Clear a passage, pick its pear and invite a guest at Root Cottage.")],
    characters: [guest.name, "Wayfarer"],
    scenes: [beat("Tea", guest.scene)],
    outcomes: [beat("Keepsake", guest.keepsake)],
    teaching: { summary: guest.question },
    storyLinks: [link(letterId, letter.title, "milestone", "The last shared pear is remembered in Nell’s letter")],
    sources: [contract("remembering-tree", "GUESTS"), ui.cottage],
  }));
  const multiplayer = Object.entries(EXPEDITION_MISSIONS).map(([id, trip]) => {
    const chapter = MISSION_CHAPTERS[id as keyof typeof MISSION_CHAPTERS];
    return entry("expedition:" + id, trip.title, {
      prerequisites: [requireProgress("access", [], "Two signed-in players use a private Together invitation.")],
      characters: ["West", "East"],
      scenes: [beat("Mission", trip.story), beat("Two readings", "Each wayfarer finds a reading, then combines both findings to solve a link.")],
      choices: Object.entries(EXPEDITION_TACTICS).map(([id, moves]) =>
        ({ id, label: id === "battle" ? "Battle" : "Peaceful", response: Object.values(moves).map(move => move.label).join(", ") })),
      outcomes: [beat(trip.badge, trip.ending)],
      teaching: { summary: trip.skill },
      storyLinks: [link(chapter, CHAPTERS.find(item => item.id === chapter)!.title, "chapter", "Related solo skill")],
      sources: [contract("expedition", "EXPEDITION_MISSIONS"), "src/domain/expedition-engine.ts", "src/components/world/expedition/expedition-review.ts#MISSION_CHAPTERS"],
    });
  });
  multiplayer.push(entry("duels", "Duels", {
    prerequisites: [requireProgress("access", [], "Two signed-in players use a private duel invitation.")],
    characters: ["Wayfarer", "Rival"],
    scenes: [beat("Duel", "Both wayfarers solve the same timed foundation questions.")],
    choices: Object.entries(DUEL_BANDS).map(([id, band]) => ({ id, label: band.label, response: band.blurb })),
    outcomes: [beat("Result", "Accuracy decides first, then speed if the difference exceeds the tie tolerance. Otherwise the duel is drawn.")],
    sources: [contract("duel", "DUEL_BANDS"), contract("duel", "decideDuel")],
  }));

  return {
    chapters, origins, letters, shores, nightSchool, homecoming, crossing, letter, works, vaults, cottage, multiplayer,
    realms: playableRealms.map(realm => buildRealm(realm, [...letters, ...shores])),
  };
}

function missingOrigin(id: string): never {
  throw new Error("Missing Nell’s letter for origin: " + id);
}

function chapterRewards(id: string): Beat[] {
  if (id === "pier") return [beat("Relic unlocked", RELICS.shell.name)];
  if (id === "keeper") return [beat("Nell’s ticket", "Both pier wins open the Ferry Works and absorb the extra damage from the first miss in each later solo battle.")];
  if (id === "gears" || id === "program") return [beat(RELICS[id].name, RELICS[id].effect)];
  return [];
}

function lessonLink(id: string, kind: string, reason: string) {
  const lesson = library.find(item => item.id === id);
  if (!lesson) throw new Error("Story links to an unplayable Atlas lesson: " + id);
  return link(id, lesson.title, kind, reason);
}

function buildMilestones(realms: string[]) {
  const completed: string[] = [...chapterIds];
  const milestones: { done: number; text: string }[] = [];
  for (const realm of [undefined, ...realms]) {
    if (realm) completed.push(...library.filter(item => item.realm === realm).map(item => item.id));
    const milestone = ledgerEntry(profile(completed), library)!;
    if (milestone.note !== milestones.at(-1)?.text) milestones.push({ done: milestone.done, text: milestone.note });
  }
  return milestones;
}

function worksChoices(copy: ReturnType<typeof readStoryCopy>): Choice[] {
  const clears = { clears: 1, best: 5, independent: true };
  const fruit = orchard({ ...profile([]), ferryWorks: { gears: clears, program: clears } });
  return fruit.map((pear, index) => ({ id: pear.id.slice("works:".length), label: pear.source,
    response: copy.works.mechanisms[index], outcome: pear.title + " · " + pear.memory }));
}

export type StoryMap = ReturnType<typeof buildStoryMap>;

function buildRealm(realm: string, sideStories: StoryEntry[]) {
  const arc = REALM_ARCS[realm];
  if (!arc) throw new Error("Missing playable realm arc: " + realm);
  const id = realmId(realm);
  const passage = describePassage(id);
  if (!passage) throw new Error("Missing realm passage: " + id);
  const lessons = library.filter(lesson => lesson.realm === realm).sort((a, b) => compare(a.id, b.id));

  return {
    ...entry(id, arc.title, {
      characters: [label(arc.npc), "Margin Wisp", "Ink Moth", arc.guardian],
      scenes: [
        beat("Opening", arc.opening),
        beat("Middle", arc.middle),
        beat("Finale on the last unlit lesson", arc.finale),
        beat("Vault after completing the realm", passage.task),
      ],
      outcomes: [beat("Realm complete", arc.outcome), beat(passage.badge, passage.fruit)],
      teaching: { summary: arc.question },
      storyLinks: [
        ...sideStories.filter(side => lessons.some(lesson => side.id === lesson.id)).map(side =>
          link(side.id, side.title, "side-story", "A chapter unlock reveals this story on the same trial")),
        ...crossings.filter(parcel => parcel.realm === realm).map(parcel => link("crossing", parcel.label, "delivery", "First delivery option")),
      ],
      sources: [contract("realm-arcs", "REALM_ARCS"), missionSource, contract("passages", "describePassage")],
    }),
    name: realm,
    vaultPrerequisites: lessons.map(lesson => lesson.id),
    lessons: lessons.map(lesson => buildLesson(lesson, arc.npc, id, sideStories.find(side => side.id === lesson.id))),
  };
}

function buildLesson(lesson: Lesson, npc: string, realm: string, side?: StoryEntry) {
  const quest = atlasQuest(lesson.id);
  if (!quest) throw new Error("Missing playable Atlas quest: " + lesson.id);
  return {
    ...entry(lesson.id, lesson.title, {
      prerequisites: lesson.needs.length ? [requireProgress("concept", lesson.needs, "Study prerequisites from the Atlas catalogue.")] : [],
      characters: [...new Set([label(npc), ...(side?.characters ?? [])])],
      scenes: [beat("Task", quest.task)],
      outcomes: [beat("On a win", quest.outcome)],
      teaching: { summary: lesson.teaches.join(" · ") || lesson.title, guide: "Learn first · Worked example", url: lesson.url },
      storyLinks: [
        link(realm, lesson.realm, "realm", "Local story arc and guardian"),
        ...(side ? [link(side.id, side.title, "side-story", "Shares this trial ID")] : []),
        ...studyLinks(lesson.id, library),
      ],
      sources: [atlasQuestSource(lesson.id), atlasData, ui.notes],
    }),
    teaches: lesson.teaches,
    sideStory: side ?? null,
  };
}

export function compare(a: string, b: string) {
  return a < b ? -1 : a === b ? 0 : 1;
}
