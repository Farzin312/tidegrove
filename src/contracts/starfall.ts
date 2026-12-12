import { focusBonus, proficiency, type EquippedFocus } from "./focus-sets";
import { z } from "zod";
import type { PassageRecord, PassageRun } from "./passages";
import type { Keepsake } from "./remembering-tree";
import type { Instrument } from "./instruments";
import { LANTERN_PIER, type FerryBoard } from "./lantern-pier";
import type { WayfarerFamiliar } from "./avatar";
import { runProgram, simulateGears, type Blueprint, type WorkshopTrace } from "./workshop";

export const CHAPTERS = [
  ...LANTERN_PIER,
  {
    id: "bells", title: "Under the bellflowers", skill: "Multiplication and division", npc: "pip", foe: "wisp", enemy: "Echo Wisp",
    art: "places/greenhouse",
    story: "Nell used to hide messages in my seed orders. She said I’d learn my tables faster if I wanted to know how each one ended. Three bells to a stem, four stems to a bundle. Will you help me read the last order?",
    outcome: "Inside the wrapping is a pressed lily. On the back, in Nell’s hand, is a drawing of the old greenhouse. Smoke curls from its chimney. The ink is still damp.",
    lesson: "Three rows of four give 3 × 4 = 12 flowers. Sharing 12 equally among three rows reverses that: 12 ÷ 3 = 4.",
  },
  {
    id: "wings", title: "A garden in exile", skill: "Fractions and ratios", npc: "pip", foe: "moth", enemy: "Nectar Moth",
    art: "moths",
    story: "These moths only drink from the lilies we left on the far shore. If we get the nectar right, they might show us where they go when the sun comes up.",
    outcome: "The moths fly straight across the lake. Through Pip’s spyglass you see small hands pressed against the greenhouse windows. One child waves. Another is writing something down. Pip waves back with both arms.",
    lesson: "To find 2/3 of 12, divide by 3, then multiply by 2. That gives 8. For a constant ratio, double both quantities together.",
  },
  {
    id: "crown", title: "The keeper of the ford", skill: "Linear equations", npc: "bramble", foe: "stag", enemy: "Crown Stag",
    art: "places/ford",
    story: "The stag was Nell’s idea. It holds the lake in balance. Disturb the wrong side and the lower streets will fill again. Meet its spell with an equal one.",
    outcome: "The stag kneels. Beneath its antlers you see a road of white stones. You ask what it’s called. Since the flood, nobody on this shore will say the names of the drowned streets. Bramble unfolds a scrap of paper from his pocket. Its torn edge fits the gap in your chart.",
    lesson: "An equation is a balance. From 3x + 2 = 14, subtract 2 on both sides. Now 3x = 12. Divide both sides by 3 to get x = 4.",
  },
  {
    id: "tides", title: "The crossing that failed", skill: "Motion, energy and waves", npc: "barnaby", foe: "moth", enemy: "Ripple Moth",
    art: "places/ford",
    story: "I took a boat out that night. The current spun us back into the wall. I told my sister I’d return by morning. I need to know when the water will let me keep that promise.",
    outcome: "At low tide you count six quiet minutes. Long enough for the ferry. Barnaby stays to time the next low water too, though the sum was right. “Eleven years I’ve watched this lake for her,” he says. “I never once watched it for itself.” He sets two cups on the bench. “Before we go, I want to know who tore that map.”",
    lesson: "Speed = distance ÷ time. Energy = watts × seconds. Wavelength = wave speed ÷ frequency. Units help: 12 metres in 4 seconds is 3 metres per second.",
  },
  {
    id: "stars", title: "What the keeper erased", skill: "Binary and loops", npc: "bramble", foe: "stag", enemy: "Astral Stag",
    art: "places/signal",
    story: "I cut the road from the chart. A dozen crews would have followed her into that water. I asked everyone to stop saying the street names, and they thought I was being kind. Then the years went by, and it got harder to admit what I’d done. Read me the lights.",
    outcome: "The flashes come in pairs. WE MOVED UPHILL. STOP LOOKING UNDER THE WATER. Bramble takes the chart to the pier. In front of the waiting families, he tells them what he cut away and why. Nobody speaks. Then an old man says the name of his street, and the woman beside him says hers.",
    lesson: "Binary places double from the right: 101 means 4 + 0 + 1 = 5. Three switches make 2³ = 8 patterns. A loop adding 3 four times increases a value by 12.",
  },
  {
    id: "gears", title: "The mill that runs backwards", skill: "Engineering · gear ratios", npc: "pip", foe: "stag", enemy: "Clockwork Stag",
    art: "engine",
    story: "Nell taught me how to repair this mill with a hairpin. I’ve kept it in my apron for eleven years. Let’s turn the lens slowly enough to light the road.",
    outcome: "The old gear catches. A hundred windows shine on the hillside. One by one they go dark, leaving a line of lights down to the landing. Nell has marked the way from her side. Pip wraps up the hairpin. The work is done, and she stays to watch the big wheel take its time.",
    lesson: "Speed out = speed in × driver teeth ÷ follower teeth. A 12-tooth driver turning a 24-tooth follower halves the speed. Connect pairs in series to multiply ratios.",
  },
  {
    id: "program", title: "A letter made of light", skill: "Coding · input and output", npc: "bramble", foe: "stag", enemy: "Cipher Stag",
    art: "places/signal",
    story: "The tower can answer, if you teach it how to turn a reading into light. Nobody is in danger tonight, and I find I still want to know how it works. I have a whole speech prepared. Barnaby says two words will do.",
    outcome: "COMING HOME. Two words of light cross the lake. Back comes the reply. BRING TEA. Barnaby looks at the two cups on the bench and runs for the kettle.",
    lesson: "Start with the sensor reading. Write one command per line. For example, add 1 then mul 3 transforms 2 into 9. Test on different readings before sending the signal.",
  },
] as const;

export const RELICS = {
  reed: { name: "Reed wand", effect: "Begin with 1 focus", required: 0 },
  shell: { name: "Tideshell", effect: "+4 health", required: 1 },
  prism: { name: "Prism staff", effect: "+1 Bolt damage", required: 3 },
  crown: { name: "Lunar crown", effect: "Begin with 2 focus", required: 6 },
  gears: { name: "Sluice governor", effect: "Your winning ratio absorbs 1 damage, or 2 for a reduction.", required: 0 },
  program: { name: "Cipher engine", effect: "Run the winning program on enemy power. Positive output adds 2 to Bolt.", required: 0 },
  compass: { name: "Nell’s compass", effect: "A correct Ward against a strike of 5 or more restores up to 2 extra HP.", required: 0 },
};

export type Relic = keyof typeof RELICS;
export type Cast = "bolt" | "ward" | "nova";

/** Only a solved turn leaves a thread. Bind a different spell to it on the next turn. */
export function weave(thread: Cast | undefined, spell: Cast) {
  if (thread === "ward" && spell === "bolt") return { name: "Undertow", extra: 3, heal: 0 };
  if (thread === "bolt" && spell === "ward") return { name: "Springtide", extra: 0, heal: 2 };
  if (thread === "nova" && spell === "ward") return { name: "Moonwell", extra: 0, heal: 4 };
  return null;
}
export type Lesson = {
  id: string; title: string; realm: string; url: string; count: number;
  needs: string[]; teaches: string[];
};
export type LessonGuide = {
  insight: string; misconception: string; reality: string; scenario: string;
  steps: Array<{ title: string; formula: string; substitution: string; result: string; explanation: string }>;
};
export const LEVELS = ["foundation", "intermediate", "synthesis"] as const;
export type Difficulty = typeof LEVELS[number];
export const paceLabels = { adaptive: "Adaptive", foundation: "Foundations", intermediate: "Application", synthesis: "Stretch" };
const pace = z.enum(["adaptive", ...LEVELS]);
export type Pace = z.infer<typeof pace>;
const reviewPreference = z.enum(["adaptive", "support", "stretch", "rest"]);
export type ReviewPreference = z.infer<typeof reviewPreference>;
export type Skill = {
  firstWinAt?: number;
  lastWinAt?: number;
  firstBloomAt?: number;
  lastReviewAt?: number;
  lastLevel?: Difficulty;
  unaidedAtLevel?: number;
  solved: number; attempts: number; wins: number; interval: number; due: number;
  recent?: Array<"guided" | "solved" | "miss">;
  bestInterval?: number;
};
export type WorksRoute = "gears" | "program";
export type SkiffChest = {
  route: WorksRoute; factor: number; offset: number; extra: number; total: number;
  dials: number[]; attempts: number; guided: boolean; opened: boolean; feedback?: string;
};
export type WorksRun = {
  room: 1 | 2 | 3;
  route?: WorksRoute;
  lamps?: number;
  design?: string;
  attempts: number;
  assisted: boolean;
};
export type StarProfile = {
  reviewPreferences?: Partial<Record<string, ReviewPreference>>;
  basket?: Record<string, Keepsake>;
  passages?: Record<string, PassageRecord>;
  chest?: SkiffChest;
  worksSkills?: Record<string, Skill>;
  ferryWorks?: Partial<Record<WorksRoute, { clears: number; best: number; independent: boolean; firstAt?: number }>>;
  choices?: Record<string, 0 | 1>;
  xp: number;
  relic: Relic;
  designs?: Partial<Record<"gears" | "program", string>>;
  bonds?: Partial<Record<WayfarerFamiliar, number>>;
  syllabus: string[];
  skills: Record<string, Skill>;
};
export type Interaction = FerryBoard | Blueprint | Instrument | { kind: "order" } | { kind: "classify"; items: string[] } | { kind: "estimate"; tolerancePct: number };
export const setSizes = [3, 6, 12] as const;
export type SetSize = typeof setSizes[number];
export type PracticeSet = {
  size: SetSize;
  answered: number;
  independent: number;
  guided: number;
  revisiting: boolean;
  recovered: number;
  revisits: number;
  resume?: string;
};

export type Trial = {
  equipped?: EquippedFocus;
  drill?: PracticeSet;
  passage?: PassageRun;
  works?: WorksRun;
  pace?: Pace;
  guardian?: { solved: number; recall?: { topic: string; title: string } };
  practice?: { solved: number; target: number };
  thread?: Cast;
  familiar: WayfarerFamiliar;
  topic: string;
  title: string;
  foe: "wisp" | "moth" | "stag" | "keeper";
  ticket?: boolean;
  enemy: string;
  hp: number;
  vitality: number;
  enemyHp: number;
  maxEnemyHp: number;
  focus: number;
  intent: number;
  turn: number;
  timed: boolean;
  deadline: number | null;
  question: { level?: Difficulty; recall?: string; prompt: string; choices: string[]; hint?: string; interaction?: Interaction } | null;
  result: { review?: { prompt: string; answer?: string; advice?: string; explanation: string; event?: string }; protected?: boolean; level?: Difficulty; recalledTopic?: string; correct: boolean; note: string; effect: Cast | "hurt"; damage: number; taken: number; weave?: string; trace?: WorkshopTrace } | null;
  status: "playing" | "won" | "lost";
  reward: number;
};

/** The lift asks for a machine prediction, a missing count, then a capacity reservation. */
export function turnSkill({ works, guardian, topic, passage }: Trial) {
  if (passage && passage.step >= 3) return passage.id + "/lock-" + (passage.step + 1);
  if (works?.room === 3 && works.route) {
    if (guardian?.solved === 0) return works.route;
    if (guardian?.solved === 1) return "pier";
  }
  return guardian?.solved === 1 && guardian.recall ? guardian.recall.topic : topic;
}

export type StarView = {
  buildingToward?: string;
  revision: number;
  profile: StarProfile;
  battle: Trial | null;
  now: number;
  next: string | null;
  due: string[];
};

const topic = z.string().min(1).max(200);
const revision = z.number().int().nonnegative();
export const starCommand = z.discriminatedUnion("action", [
  z.object({ action: z.literal("review"), revision, topic, preference: reviewPreference }).strict(),
  z.object({ action: z.literal("harvest"), revision, fruit: topic }).strict(),
  z.object({ action: z.literal("share"), revision, fruit: topic, guest: z.enum(["sproutling", "barnaby", "pip", "bramble"]) }).strict(),
  z.object({ action: z.literal("explore"), revision, passage: topic, path: z.enum(["rise", "fall"]), practice: z.boolean(), pace: pace.optional() }).strict(),
  z.object({ action: z.literal("dial"), revision, index: z.number().int().min(0).max(2), value: z.number().int().min(1).max(9) }).strict(),
  z.object({ action: z.literal("chest"), revision, move: z.enum(["hint", "unlock"]) }).strict(),
  z.object({ action: z.literal("descend"), revision, practice: z.boolean(), pace: pace.optional() }).strict(),
  z.object({ action: z.literal("decide"), revision, topic, choice: z.union([z.literal(0), z.literal(1)]) }).strict(),
  z.object({ action: z.literal("start"), revision, pace: pace.optional(), topic, timed: z.boolean(), practice: z.boolean().optional(), pause: z.boolean().optional(), setSize: z.union([z.literal(3), z.literal(6), z.literal(12)]).optional() }).strict(),
  z.object({ action: z.literal("check"), revision, answer: z.string().min(1).max(4096) }).strict(),
  z.object({ action: z.literal("cast"), revision, spell: z.enum(["bolt", "ward", "nova"]), answer: z.string().max(4096) }).strict(),
  z.object({ action: z.literal("next"), revision, pace: pace.optional(), route: z.enum(["gears", "program"]).optional() }).strict(),
  z.object({ action: z.literal("hint"), revision }).strict(),
  z.object({ action: z.literal("leave"), revision }).strict(),
  z.object({ action: z.literal("equip"), revision, relic: z.enum(["reed", "shell", "prism", "crown", "program", "gears", "compass"]) }).strict(),
  z.object({ action: z.literal("plan"), revision, topics: z.array(topic).max(500) }).strict(),
]);

export type StarCommand = z.infer<typeof starCommand>;
type WithoutRevision<Command> = Command extends StarCommand ? Omit<Command, "revision"> : never;
export type StarAction = WithoutRevision<StarCommand>;

export const starLevel = (xp: number) => 1 + Math.floor(xp / 100);
export const starHealth = (profile: StarProfile) => 12 + Math.min(6, starLevel(profile.xp) - 1) + (profile.relic === "shell" ? 4 : 0);
export const starsLit = (profile: StarProfile) => Object.values(profile.skills).filter(skill => skill.wins > 0).length;

export function relicRequirement(profile: StarProfile, id: Relic) {
  if (id === "compass" && !profile.chest?.opened) return "Open the skiff chest in Dungeons";
  if ((id === "program" || id === "gears") && !profile.designs?.[id]) {
    return id === "gears" ? "Complete the gearbox trial" : "Complete the coding trial";
  }
  const { required } = RELICS[id];
  return starsLit(profile) < required ? "Needs " + required + (required === 1 ? " star" : " stars") : "";
}

export function relicStats(profile: StarProfile, intent: number) {
  const { relic, designs } = profile;
  if (relic === "program" && designs?.program) {
    const { output } = runProgram(designs.program, intent, 3);
    return { bolt: output > 0 ? 6 : 4, armor: 0, detail: "Cipher: " + intent + " → " + output };
  }
  if (relic === "gears" && designs?.gears) {
    const shafts = designs.gears.split(",").length / 2;
    const { output } = simulateGears({ kind: "gears", shafts, rpm: 1, target: 1 }, designs.gears);
    const armor = output < 1 ? 2 : 1;
    return { bolt: 4, armor, detail: "Governor: −" + armor + " damage" };
  }
  return { bolt: relic === "prism" ? 5 : 4, armor: 0, detail: "" };
}

export const AFFINITY = {
  reed: "pier", shell: "wings", prism: "crown", crown: "stars", gears: "gears", program: "program", compass: "keeper",
} as const;

export const PET_ABILITIES = {
  sproutling: { name: "Rootsong", perk: "+2 health per rank", pair: "reed", coaching: "Explain the first step in your own words." },
  pip: { name: "Crosswind", perk: "+1 Ward damage per rank", pair: "gears", coaching: "Try changing just one input. What else changes?" },
  bramble: { name: "Nightfall", perk: "+1 Nova damage per rank", pair: "program", coaching: "Try a case that might break your rule." },
  barnaby: { name: "Lamplight", perk: "+1 starting focus per rank", pair: "shell", coaching: "Recall a similar problem before looking at the hint." },
} as const;

export { proficiency } from "./focus-sets";

export function loadout(profile: StarProfile, pet: WayfarerFamiliar, topic: string, intent: number, equipped?: EquippedFocus) {
  const bonus = focusBonus(profile.relic, equipped);
  const gear = relicStats(profile, intent);
  const ability = PET_ABILITIES[pet];
  const bond = profile.bonds?.[pet] ?? 0;
  const rank = bond >= 6 ? 3 : bond >= 3 ? 2 : bond >= 1 ? 1 : 0;
  const affinity = proficiency(profile.skills[AFFINITY[profile.relic]]);
  const subject = proficiency(profile.skills[topic]);
  const paired = !!rank && ability.pair === profile.relic;
  const initial = profile.relic === "crown" ? 2 : profile.relic === "reed" ? 1 : 0;
  return {
    ...gear, ability, bond, rank, paired, affinity, subject,
    bonus, bolt: gear.bolt + affinity + bonus.bolt,
    ward: 2 + bonus.ward + (pet === "pip" ? rank : 0),
    nova: 7 + subject + bonus.nova + (pet === "bramble" ? rank : 0),
    health: starHealth(profile) + (pet === "sproutling" ? 2 * rank : 0),
    focus: Math.min(3, initial + (pet === "barnaby" ? rank : 0) + Number(paired)),
  };
}
