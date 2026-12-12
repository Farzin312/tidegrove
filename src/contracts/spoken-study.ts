/**
 * Privacy-preserving audio-only spoken practice contracts for the Starfall campaign and Learning Atlas.
 *
 * Spoken practice stays strictly separate from the adventure: no combat, XP, coins, gear,
 * mastery, duels or Starfall saves, and no raw speech transcripts are ever persisted.
 */

export const SPOKEN_TOPICS = [
  "pier",
  "keeper",
  "bells",
  "wings",
  "crown",
  "tides",
  "stars",
  "gears",
  "program",
] as const;

export type SpokenTopic = (typeof SPOKEN_TOPICS)[number];

export type AtlasVoiceTopic = `atlas:${string}`;
export type PracticeTopic = SpokenTopic | AtlasVoiceTopic;

export type VoiceBookmark = { topic: AtlasVoiceTopic; title: string };

/** Both choices are public. The order is fixed for the life of one question. */
export interface SpokenPrompt {
  id: string;
  topic: PracticeTopic;
  prompt: string;
  hintAvailable: boolean;
  card?: { question: string; options: [string, string] };
}

export interface SpokenTopicSummary {
  readonly attempts: number;
  readonly solved: number;
  readonly guided: number;
}

export interface SpokenSummary {
  attempts: number;
  solved: number;
  guided: number;
  nextTopic: SpokenTopic;
  active: boolean;
  /** The player can revisit an Atlas question in the game without handing over a transcript. */
  readonly atlas?: SpokenTopicSummary & {
    covered: number;
    active: boolean;
    lesson: AtlasVoiceTopic;
  };
  /** Read-only per-topic progress counts across all nine campaign skills. */
  readonly byTopic?: Readonly<Record<SpokenTopic, SpokenTopicSummary>>;
}

export interface SpokenTopicMeta {
  readonly id: SpokenTopic;
  /** Grouping/chapter label returned in `spokenLesson().level` (preserves "Lantern Pier" for pier & keeper). */
  readonly level: string;
  /** Chapter title from the Starfall story. */
  readonly chapter: string;
  /** Short spoken display name used by Gardener and voice cues. */
  readonly name: string;
  /** Spoken-friendly skill phrase (no visual symbols). */
  readonly skill: string;
  /** Companion who leads this chapter's work. */
  readonly companion: string;
  /** Spoken cue following "Say start ..." in the lesson card. */
  readonly startCue: string;
  /** Human handoff line at the end of a completed practice set. */
  readonly handoff: string;
}

export const SPOKEN_TOPIC_META: Readonly<Record<SpokenTopic, SpokenTopicMeta>> = {
  pier: {
    id: "pier",
    level: "Lantern Pier",
    chapter: "One bell too many",
    name: "Lantern Pier",
    skill: "Addition and subtraction",
    companion: "Barnaby",
    startCue: "Lantern Pier",
    handoff: "When you're back at the game, try Barnaby's lantern trial on your own.",
  },
  keeper: {
    id: "keeper",
    level: "Lantern Pier",
    chapter: "The seat by the window",
    name: "Bellkeeper",
    skill: "Reserved seats and checking totals",
    companion: "Barnaby",
    startCue: "Bellkeeper",
    handoff: "When you're back at the game, try Barnaby's ferry seat trial on your own.",
  },
  bells: {
    id: "bells",
    level: "Under the Bellflowers",
    chapter: "Under the bellflowers",
    name: "Bellflowers",
    skill: "Multiplication and division",
    companion: "Pip",
    startCue: "Bellflowers",
    handoff: "When you're back at the game, try Pip's bellflower trial on your own.",
  },
  wings: {
    id: "wings",
    level: "A Garden in Exile",
    chapter: "A garden in exile",
    name: "Nectar Moths",
    skill: "Fractions and ratios",
    companion: "Pip",
    startCue: "Nectar Moths",
    handoff: "When you're back at the game, try Pip's nectar moth trial on your own.",
  },
  crown: {
    id: "crown",
    level: "The Keeper of the Ford",
    chapter: "The keeper of the ford",
    name: "Crown Ford",
    skill: "Linear equations",
    companion: "Bramble",
    startCue: "Crown Ford",
    handoff: "When you're back at the game, try Bramble's Crown Stag trial on your own.",
  },
  tides: {
    id: "tides",
    level: "The Crossing That Failed",
    chapter: "The crossing that failed",
    name: "Tide Crossing",
    skill: "Motion, energy and waves",
    companion: "Barnaby",
    startCue: "Tide Crossing",
    handoff: "When you're back at the game, try Barnaby's tide crossing trial on your own.",
  },
  stars: {
    id: "stars",
    level: "What the Keeper Erased",
    chapter: "What the keeper erased",
    name: "Star Signals",
    skill: "Binary and loops",
    companion: "Bramble",
    startCue: "Star Signals",
    handoff: "When you're back at the game, try Bramble's star signal trial on your own.",
  },
  gears: {
    id: "gears",
    level: "The Mill That Runs Backwards",
    chapter: "The mill that runs backwards",
    name: "Mill Gears",
    skill: "Gear ratios",
    companion: "Pip",
    startCue: "Mill Gears",
    handoff: "When you're back at the game, try Pip's mill gear trial on your own.",
  },
  program: {
    id: "program",
    level: "A Letter Made of Light",
    chapter: "A letter made of light",
    name: "Light Tower",
    skill: "Coding input and output",
    companion: "Bramble",
    startCue: "Light Tower",
    handoff: "When you're back at the game, try Bramble's light tower trial on your own.",
  },
};

export const VOICE_GUIDE = [
  "Audio only. Speak one short question at a time, then wait for a number.",
  "Never ask the learner to look at, tap or read a screen. If they are driving, in traffic or busy, pause immediately and offer to continue later.",
  "Never answer for them, work out the solution aloud before they try, or claim in-game mastery. Give a hint only when they ask.",
  "Send only the number they said. No names, raw transcripts, secrets, API keys or health details.",
  "Voice practice never awards XP, coins, gear, stars or duels.",
  "To save a passing thought use capture_ideas. To log water, sleep or training use log_vitality_ritual.",
] as const;
