import { randomBytes, randomInt } from "node:crypto";
import { atlasQuest } from "@/contracts/atlas-quests";
import { REALM_ARCS } from "@/contracts/realm-arcs";
import { SPOKEN_TOPICS, type AtlasVoiceTopic, type PracticeTopic, type SpokenPrompt } from "@/contracts/spoken-study";
import { atlasLessons } from "./atlas-library";
import { DomainError } from "./base";
import { COMPUTING_CARDS } from "./voice-atlas-computing";
import { MATTER_CARDS } from "./voice-atlas-matter";
import { SYSTEMS_CARDS } from "./voice-atlas-systems";
import { SIGNALS_CARDS } from "./voice-atlas-signals";
import { WAVES_CARDS } from "./voice-atlas-waves";
import { SKY_CARDS } from "./voice-atlas-sky";

// These oral questions are separate from the game and the desk. They never
// consume the player's battle seed, trigger a review or read a trial answer.
type Card = readonly [question: string, right: string, other: string, hint: string, why: string];
const cards: Readonly<Record<string, Card>> = {
  ...COMPUTING_CARDS, ...SYSTEMS_CARDS, ...MATTER_CARDS, ...SIGNALS_CARDS, ...WAVES_CARDS, ...SKY_CARDS,
};
const catalogue = new Map(atlasLessons.map(lesson => ["atlas:" + lesson.id, lesson]));

export function isAtlasVoice(topic: unknown): topic is AtlasVoiceTopic {
  return typeof topic === "string" && catalogue.has(topic) && Object.hasOwn(cards, topic.slice(6));
}

export function isPracticeTopic(value: unknown): value is PracticeTopic {
  return isAtlasVoice(value) || SPOKEN_TOPICS.some(topic => topic === value);
}

export function requirePracticeTopic(value: string): PracticeTopic {
  if (!isPracticeTopic(value)) throw new DomainError("UNKNOWN_TOPIC", 400, "Choose a campaign skill or a listed Atlas lesson.");
  return value;
}

export function voiceAtlasLesson(topic: AtlasVoiceTopic) {
  const lesson = catalogue.get(topic)!;
  const { title, realm } = lesson;
  return {
    topic, name: title, chapter: REALM_ARCS[realm].title, skill: lesson.teaches[0] ?? title,
    realm, explain: atlasQuest(topic)!.task, destination: "/world#starfall/desk/" + lesson.id,
  };
}

const key = (s: string) => s.toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\d]+/gu, " ").trim();

/** Resolve a title or a few words from the public catalogue. Search never
 * consults the player's notes, reports private activity or starts a session. */
export function findVoiceLessons(query: string) {
  const terms = key(query);
  const words = terms.split(" ").filter(Boolean);
  const results = [];
  if (words.length) for (const [topic, item] of catalogue) {
    if (!isAtlasVoice(topic)) continue;
    const title = key(item.title);
    const names = [key(item.id), title, ...item.teaches.map(key)];
    const full = names.join(" ") + " " + key(item.realm);
    if (!words.every(word => full.includes(word))) continue;
    const rank = names.includes(terms) ? 0 : title.includes(terms) ? 1 : names.join(" ").includes(terms) ? 2 : 3;
    results.push({ rank, topic, title: item.title, realm: item.realm });
  }
  results.sort((a, b) => a.rank - b.rank);
  const best = results[0]?.rank;
  const matches = results.filter(item => (best !== 0 || !item.rank)).slice(0, 4)
    .map(({ topic, title, realm }) => ({ topic, title, realm }));
  return { matches, say: matches.length ? "Which lesson would you like? " + matches.map(item => item.title).join(" ")
    : "I couldn’t find that Atlas lesson. Try a few words from the title." };
}

/** Start where the learner asked. Follow an explicitly selected syllabus or
 * stay with this community. Wrap once, without repeating a question. */
export function voiceRoute(first: AtlasVoiceTopic, syllabus: string[], limit: number) {
  const realm = catalogue.get(first)!.realm;
  const candidates = syllabus.includes(first) ? syllabus : [...catalogue.keys()].filter(id => catalogue.get(id)!.realm === realm);
  const topics = [...new Set(candidates.filter(isAtlasVoice))];
  const at = topics.indexOf(first);
  return [...topics.slice(at), ...topics.slice(0, at)].slice(0, limit);
}

export interface VoiceAtlasTask {
  id: string;
  topic: AtlasVoiceTopic;
  kind: "atlas";
  card: SpokenPrompt["card"];
  prompt: string;
  answer: number;
  hint: string;
  explain: string;
}

export function voiceAtlasTask(topic: AtlasVoiceTopic, first = randomInt(2) === 0): VoiceAtlasTask {
  const [question, right, other, hint, why] = cards[topic.slice(6)];
  const [one, two] = first ? [right, other] : [other, right];
  return {
    id: "spk_" + randomBytes(6).toString("hex"), topic, kind: "atlas",
    card: { question, options: [one, two] },
    prompt: question + " One, " + one + ". Two, " + two + ".",
    answer: first ? 1 : 2,
    hint, explain: (first ? "One. " : "Two. ") + right + ". " + why,
  };
}
