/**
 * Deterministic voice practice for the first-party Gardener for Starfall and the Learning Atlas.
 *
 * Phrases are matched with anchored, whole-message patterns so practice talk never falls through
 * to a mutating capture, and every action runs over the private MCP transport through the real
 * `get_spoken_lesson` (read-only) and `practice_by_voice` tools. The Gardener never computes or
 * suggests an answer: it forwards only the number the learner said, pauses safely when driving
 * without writing or calling a model, and never sends practice turns to a BYOK model.
 */
import type { PracticeTopic, VoiceBookmark } from "@/contracts/spoken-study";
import { parseAtlasIntent, resolveAtlasIntent, type AtlasIntent } from "./gardener-atlas";
import { createHash } from "node:crypto";
import {
  SPOKEN_TOPICS,
  SPOKEN_TOPIC_META,
  parseSpokenNumber,
  type SpokenTopic,
} from "@/domain/spoken-study";

export type GardenerCallTool = (
  toolName: string,
  args: Record<string, unknown>,
  summarize: (ok: boolean, data: unknown) => string,
) => Promise<{ ok: boolean; data: unknown }>;

export type PracticeIntent =
  | AtlasIntent
  | { kind: "lesson"; topic?: SpokenTopic }
  | { kind: "start"; topic?: PracticeTopic; restart: boolean }
  | { kind: "resume" }
  | { kind: "pause"; driving: boolean }
  | { kind: "hint" }
  | { kind: "answer"; value: number | null };

export interface PracticeContext {
  callTool: GardenerCallTool;
  /** Optional caller-supplied turn id (8-64 of A-Z a-z 0-9 _ -). Otherwise a deterministic one is derived. */
  turnId?: string | null;
  /** Optional id of the question the learner actually heard; a moved-on question is then refused, never re-scored. */
  practiceTaskId?: string | null;
}

export interface PracticeOutcome {
  desk?: VoiceBookmark;
  reply: string;
  suggestedFollowUps: string[];
}

const TOPIC_NAME: Record<SpokenTopic, string> = Object.fromEntries(
  SPOKEN_TOPICS.map((id) => [id, SPOKEN_TOPIC_META[id].name]),
) as Record<SpokenTopic, string>;

const TOPIC_ALIAS_ENTRIES: ReadonlyArray<readonly [string, SpokenTopic]> = [
  // 1. pier
  ["one bell too many", "pier"],
  ["addition and subtraction", "pier"],
  ["lantern pier", "pier"],
  ["addition", "pier"],
  ["subtraction", "pier"],
  ["lanterns", "pier"],
  ["lantern", "pier"],
  ["pier", "pier"],

  // 2. keeper
  ["seat by the window", "keeper"],
  ["reserved seats and checking totals", "keeper"],
  ["reserved seats", "keeper"],
  ["bellkeeper", "keeper"],
  ["bell keeper", "keeper"],
  ["ferry seats", "keeper"],
  ["ferry seat", "keeper"],
  ["nell's seat", "keeper"],
  ["nells seat", "keeper"],
  ["ferry", "keeper"],
  ["keeper", "keeper"],

  // 3. bells
  ["under the bellflowers", "bells"],
  ["multiplication and division", "bells"],
  ["multiplication", "bells"],
  ["division", "bells"],
  ["bellflowers", "bells"],
  ["bellflower", "bells"],
  ["seed orders", "bells"],
  ["seed order", "bells"],
  ["bells", "bells"],

  // 4. wings
  ["garden in exile", "wings"],
  ["fractions and ratios", "wings"],
  ["nectar moths", "wings"],
  ["nectar moth", "wings"],
  ["fractions", "wings"],
  ["ratios", "wings"],
  ["lilies", "wings"],
  ["nectar", "wings"],
  ["moths", "wings"],
  ["wings", "wings"],

  // 5. crown
  ["keeper of the ford", "crown"],
  ["linear equations", "crown"],
  ["crown stag", "crown"],
  ["crown ford", "crown"],
  ["equations", "crown"],
  ["algebra", "crown"],
  ["crown", "crown"],
  ["ford", "crown"],

  // 6. tides
  ["crossing that failed", "tides"],
  ["motion energy and waves", "tides"],
  ["motion and waves", "tides"],
  ["speed and waves", "tides"],
  ["tide crossing", "tides"],
  ["ripple moth", "tides"],
  ["waves", "tides"],
  ["tides", "tides"],
  ["tide", "tides"],

  // 7. stars
  ["what the keeper erased", "stars"],
  ["binary and loops", "stars"],
  ["star signals", "stars"],
  ["astral stag", "stars"],
  ["binary", "stars"],
  ["loops", "stars"],
  ["stars", "stars"],
  ["star", "stars"],

  // 8. gears
  ["mill that runs backwards", "gears"],
  ["engineering gear ratios", "gears"],
  ["clockwork stag", "gears"],
  ["gear ratios", "gears"],
  ["gear ratio", "gears"],
  ["mill gears", "gears"],
  ["old mill", "gears"],
  ["gears", "gears"],
  ["gear", "gears"],
  ["mill", "gears"],

  // 9. program
  ["letter made of light", "program"],
  ["coding input and output", "program"],
  ["input and output", "program"],
  ["light tower", "program"],
  ["cipher stag", "program"],
  ["cipher tower", "program"],
  ["tower code", "program"],
  ["programming", "program"],
  ["program", "program"],
  ["coding", "program"],
];

const TOPIC_ALIAS_MAP = new Map<string, SpokenTopic>(TOPIC_ALIAS_ENTRIES);

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Longest aliases first so multi-word chapter titles ("keeper of the ford") win over shorter words ("keeper"). */
const TOPIC_ALT = [...TOPIC_ALIAS_MAP.keys()]
  .sort((a, b) => b.length - a.length)
  .map((alias) => escapeRegex(alias).replace(/ /g, "[\\s,·-]+"))
  .join("|");

const TOPIC = `(?:(?:the|a)\\s+)?(${TOPIC_ALT})`;
const PRACTISE = "practi[cs](?:e|ing)";
const SESSION = "(?:voice\\s+|spoken\\s+)?(?:practi[cs]e|lesson|session|questions?)";
const TURN_ID = /^[A-Za-z0-9_-]{8,64}$/;
const START_OVER = "(?:restart|start\\s+over|start\\s+again|begin\\s+again)";

const PATTERNS = {
  drivingPause: [
    /^(?:(?:pause|stop|hold\s+on|wait)(?:\s+(?:my\s+|the\s+|our\s+)?(?:voice\s+|spoken\s+)?(?:practi[cs]e|lesson|session))?[\s,]+)?(?:i'?m|i\s+am|i\s+have\s+to|need\s+to|about\s+to|starting\s+to)\s+(?:driving(?:\s+right\s+now|\s+now)?|drive(?:\s+now)?|in\s+the\s+car|behind\s+the\s+wheel|in\s+traffic)$/,
    /^driving(?:\s+right\s+now|\s+now)?(?:[\s,]+(?:pause|stop|later|continue\s+later))?$/,
  ],
  pause: [
    new RegExp(`^(?:pause|stop)\\s+(?:my\\s+|the\\s+|our\\s+)?${SESSION}(?:\\s+for\\s+now)?$`),
    /^(?:pause|take\s+a\s+break|continue\s+later|we\s+can\s+continue\s+later)(?:\s+(?:for\s+now|from\s+(?:practi[cs]e|the\s+lesson)))?$/,
  ],
  hint: [
    /^(?:(?:lesson|practi[cs]e|question|voice)\s+)?(?:a\s+)?(?:hint|clue)$/,
    /^(?:give\s+me|can\s+i\s+(?:have|get)|may\s+i\s+have|i\s+need|i'd\s+like)\s+(?:a\s+|another\s+)?(?:hint|clue)(?:\s+(?:for|on)\s+(?:the|this)\s+(?:question|lesson))?$/,
    /^(?:hint|clue)\s+(?:for|on)\s+(?:the|this)\s+(?:question|lesson)$/,
  ],
  restart: [
    new RegExp(`^${START_OVER}(?:\\s+(?:my\\s+|the\\s+)?${SESSION})?(?:\\s+(?:on|with)\\s+${TOPIC})?$`),
    new RegExp(`^${START_OVER}\\s+${TOPIC}$`),
  ],
  start: [
    /^(?:start|begin)(?:\s+(?:my\s+|the\s+)?lesson)?$/,
    new RegExp(`^(?:start\\s+|begin\\s+)?(?:voice\\s+|spoken\\s+)?${PRACTISE}(?:\\s+by\\s+voice)?(?:\\s+(?:on|with|for))?(?:\\s+${TOPIC})?(?:\\s+by\\s+voice)?(?:\\s+again)?$`),
    new RegExp(`^(?:start|begin)\\s+${TOPIC}(?:\\s+${SESSION})?$`),
    new RegExp(`^quiz\\s+me(?:\\s+on\\s+${TOPIC})?$`),
  ],
  resume: [
    new RegExp(`^(?:resume|continue|carry\\s+on|keep\\s+going)(?:\\s+(?:with\\s+)?(?:my\\s+|the\\s+|our\\s+)?(?:${SESSION}|${TOPIC}))?(?:\\s+(?:here|where\\s+(?:i|we)\\s+left\\s+off))?$`),
  ],
  lesson: [
    /^(?:my\s+|the\s+|today's\s+)?(?:voice\s+|spoken\s+)?lesson$/,
    new RegExp(`^${TOPIC}\\s+lesson$`),
    new RegExp(`^(?:lesson|explain|teach\\s+me)\\s+(?:on\\s+|about\\s+)?${TOPIC}$`),
    /^(?:repeat|say\s+again|what's|what\s+is|what\s+was)\s+(?:the\s+|my\s+)?(?:question|lesson)$/,
    /^where\s+(?:was|were)\s+(?:i|we)$/,
  ],
} as const;

/** "My answer is seven", "Final answer: 7", "Answer is 7", "Answer: seven". A bare "answer …" needs a number after it. */
const EXPLICIT_ANSWER = /^(my\s+(?:final\s+)?answer|final\s+answer|answer)(\s+is)?(?:\s*([:\-–—])\s*|\s+|$)(.*)$/;

function normalize(message: string): string {
  let text = message.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().replace(/[\s.!?…,]+$/g, "");
  for (let pass = 0; pass < 3; pass++) {
    text = text
      .replace(/^(?:hey|hi|ok|okay)\s+(?:sproutling|bramble|pip|barnaby)\b[\s,]*/, "")
      .replace(/^(?:please|can\s+we|could\s+we|can\s+you|could\s+you|let's|lets|i\s+want\s+to|i'd\s+like\s+to)\s+/, "")
      .replace(/[\s,]+please$/, "")
      .trim();
  }
  return text;
}

function topicOf(word: string | undefined): SpokenTopic | undefined {
  if (!word) return undefined;
  const cleaned = word.replace(/[,·-]+/g, " ").replace(/\s+/g, " ").trim();
  return TOPIC_ALIAS_MAP.get(cleaned);
}

function firstMatch(text: string, patterns: readonly RegExp[]): RegExpMatchArray | null {
  for (const re of patterns) {
    const m = text.match(re);
    if (m) return m;
  }
  return null;
}

/** Recognizes campaign voice practice phrases and driving-pause cues. Returns null so normal routing continues. */
export function parsePracticeIntent(message: string): PracticeIntent | null {
  const text = normalize(message);
  if (!text) return null;
  const driving = /\b(?:i'?m|i am) (?:driving|in traffic|behind the wheel|in the car)\b/.test(text);
  const request = /^(?:i'?m|i am|while i|practi[cs]e|start|restart|resume|continue|quiz|teach|pause|stop|lesson|repeat|my answer|answer|(?:find|search) (?:the )?(?:learning )?atlas)\b/.test(text);
  if (firstMatch(text, PATTERNS.drivingPause) || (driving && request)) return { kind: "pause", driving: true };
  const atlas = parseAtlasIntent(text);
  if (atlas) return atlas;
  if (text.length > 100) return null;
  if (firstMatch(text, PATTERNS.pause)) return { kind: "pause", driving: false };
  if (firstMatch(text, PATTERNS.hint)) return { kind: "hint" };
  const restart = firstMatch(text, PATTERNS.restart);
  if (restart) return { kind: "start", topic: topicOf(restart[1]), restart: true };
  const start = firstMatch(text, PATTERNS.start);
  if (start) return { kind: "start", topic: topicOf(start[1]), restart: false };
  if (firstMatch(text, PATTERNS.resume)) return { kind: "resume" };
  const lesson = firstMatch(text, PATTERNS.lesson);
  if (lesson) return { kind: "lesson", topic: topicOf(lesson[1]) };
  const explicit = text.match(EXPLICIT_ANSWER);
  if (explicit) {
    const negative = !!explicit[2] && /[-–—]/.test(explicit[3] ?? "");
    const value = explicit[4] && !negative ? parseSpokenNumber(explicit[4]) : null;
    const committed = explicit[1] !== "answer" || !!explicit[2] || !!explicit[3];
    if (committed || value !== null) return { kind: "answer", value };
  }
  if (text === "oh") return null;
  const bare = parseSpokenNumber(message);
  return bare === null ? null : { kind: "answer", value: bare };
}

interface LessonCard {
  revision: number;
  lesson?: { topic: PracticeTopic; name: string };
  say: string;
  heldElsewhere: boolean;
  task: { id: string; topic: PracticeTopic; prompt: string; hintAvailable: boolean } | null;
  progress?: { nextTopic?: SpokenTopic };
}

interface PracticeTurn {
  desk?: VoiceBookmark;
  replayed: boolean;
  say: string;
  outcome: "correct" | "guided" | "missed" | null;
  task: { id: string; topic: PracticeTopic; hintAvailable: boolean } | null;
  progress?: { nextTopic?: SpokenTopic };
}

interface ToolError {
  error?: string;
  message?: string;
}

function unwrap<T>(payload: unknown): T {
  return (payload && typeof payload === "object" && "data" in payload ? (payload as { data: T }).data : payload ?? {}) as T;
}

function followUpsFor(
  task: { hintAvailable: boolean } | null,
  heldElsewhere = false,
  nextTopic: SpokenTopic = "pier",
): string[] {
  if (task) return [...(task.hintAvailable ? ["Lesson hint"] : []), "Repeat the question"];
  if (heldElsewhere) return ["Resume my lesson", "Restart practice"];
  const idx = SPOKEN_TOPICS.indexOf(nextTopic);
  const second = SPOKEN_TOPICS[(idx + 1) % SPOKEN_TOPICS.length];
  return [`Practise ${TOPIC_NAME[nextTopic]}`, `Practise ${TOPIC_NAME[second]}`];
}

const MOVED_ON: Record<string, string> = {
  STALE_TASK: "That question has already moved on, so I didn't count that answer again.",
  TURN_REUSED: "I already counted that one.",
  PRACTICE_MOVED: "The practice just moved on somewhere else, so I didn't count that.",
};

/** Runs one practice intent through the real MCP tools. At most one mutating call per Gardener turn. */
export async function runPracticeIntent(intent: PracticeIntent, ctx: PracticeContext): Promise<PracticeOutcome> {
  if (intent.kind === "pause") {
    return {
      reply: intent.driving
        ? "Safety first — let's pause your practice while you're driving. Your place is saved, and you can say \"Resume my lesson\" once you're safely parked."
        : "Paused for now. Your place is saved — say \"Resume my lesson\" whenever you're ready to carry on.",
      suggestedFollowUps: ["Resume my lesson"],
    };
  }

  const { callTool } = ctx;

  if (intent.kind === "atlas" || intent.kind === "next") {
    const resolved = await resolveAtlasIntent(intent, callTool);
    if ("response" in resolved) return resolved.response;
    intent = resolved.start;
  }

  const readLesson = async (topic?: PracticeTopic) => {
    const res = await callTool("get_spoken_lesson", topic ? { topic } : {}, (ok, d) =>
      ok ? `Read voice lesson card${unwrap<LessonCard>(d).task ? " (question open here)" : ""}` : "Lesson card unavailable",
    );
    return res.ok ? unwrap<LessonCard>(res.data) : null;
  };

  const turnIdFor = (parts: unknown[]) => (
    ctx.turnId && TURN_ID.test(ctx.turnId)
      ? ctx.turnId
      : `gdn_${createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 40)}`
  );

  const unavailable: PracticeOutcome = {
    reply: "I couldn't open your voice lesson just now. Please try again.",
    suggestedFollowUps: ["Resume my lesson"],
  };

  const noOpenTask = (card: LessonCard): PracticeOutcome => {
    const suggested = card.progress?.nextTopic ?? "pier";
    return card.heldElsewhere
      ? { reply: card.say, suggestedFollowUps: followUpsFor(null, true, suggested) }
      : {
          reply: `No practice is open. Say "Practise ${TOPIC_NAME[suggested]}" or name any chapter to begin.`,
          suggestedFollowUps: followUpsFor(null, false, suggested),
        };
  };

  const practice = async (args: Record<string, unknown>): Promise<PracticeOutcome> => {
    const res = await callTool("practice_by_voice", args, (ok, d) => {
      if (!ok) return `Voice practice refused (${(d as ToolError).error ?? "error"})`;
      const turn = unwrap<PracticeTurn>(d);
      return `Voice practice ${args.action}${turn.outcome ? ` → ${turn.outcome}` : ""}${turn.replayed ? " (replayed, not re-scored)" : ""}`;
    });
    if (res.ok) {
      const turn = unwrap<PracticeTurn>(res.data);
      if (turn.desk) return { reply: turn.say, desk: turn.desk, suggestedFollowUps: ["My study plan", "Find Atlas lessons"] };
      return { reply: turn.say, suggestedFollowUps: followUpsFor(turn.task, false, turn.progress?.nextTopic ?? "pier") };
    }
    const err = res.data as ToolError;
    const lead = (err.error && MOVED_ON[err.error]) ?? err.message ?? "That practice step didn't go through.";
    // Re-read so the reply always reflects the question that is open now, never a stale one.
    const fresh = await readLesson();
    if (!fresh) return { reply: lead, suggestedFollowUps: ["Resume my lesson"] };
    const tail = fresh.task ? fresh.say : fresh.heldElsewhere ? fresh.say : "";
    return {
      reply: [lead, tail].filter(Boolean).join(" "),
      suggestedFollowUps: followUpsFor(fresh.task, fresh.heldElsewhere, fresh.progress?.nextTopic ?? "pier"),
    };
  };

  if (intent.kind === "lesson") {
    const card = await readLesson(intent.topic);
    if (!card) return unavailable;
    return { reply: card.say, suggestedFollowUps: followUpsFor(card.task, card.heldElsewhere, card.progress?.nextTopic ?? "pier") };
  }

  if (intent.kind === "start") {
    const card = await readLesson(intent.topic);
    if (!card) return unavailable;
    if (!intent.restart && card.task) {
      const same = !intent.topic || intent.topic === card.task.topic;
      const current = TOPIC_NAME[card.task.topic as SpokenTopic] ?? "Learning Atlas";
      const target = intent.topic && TOPIC_NAME[intent.topic as SpokenTopic];
      const restart = !intent.topic ? "Restart practice" : target ? "Restart practice on " + target
        : "Restart Atlas " + (card.lesson?.name ?? intent.topic.slice(6));
      return {
        reply: same
          ? `You already have a practice open. ${card.say} Say "Restart practice" to begin again.`
          : `A ${current} practice is still open. Say "${restart}" to switch. ${card.say}`,
        suggestedFollowUps: [...followUpsFor(card.task), restart],
      };
    }
    if (!intent.restart && card.heldElsewhere) return noOpenTask(card);
    const topic = intent.topic ?? (intent.restart && (card.task || card.heldElsewhere) ? card.lesson?.topic : undefined);
    return practice({
      action: "start",
      turn_id: turnIdFor(["start", card.revision, topic ?? null, intent.restart]),
      ...(topic ? { topic } : {}),
      ...(intent.restart ? { restart: true } : {}),
    });
  }

  if (intent.kind === "resume") {
    const card = await readLesson();
    if (!card) return unavailable;
    if (card.task) return { reply: card.say, suggestedFollowUps: followUpsFor(card.task) };
    if (!card.heldElsewhere) return noOpenTask(card);
    return practice({ action: "resume", turn_id: turnIdFor(["resume", card.revision]) });
  }

  if (intent.kind === "answer" && intent.value === null) {
    return {
      reply: "I couldn't hear a number. Say just the number, like \"My answer is seven\".",
      suggestedFollowUps: ["Repeat the question", "Lesson hint"],
    };
  }

  // hint / answer: bind to the question the learner heard (caller-supplied) or the one open here right now.
  let taskId = ctx.practiceTaskId?.trim() || null;
  if (!taskId) {
    const card = await readLesson();
    if (!card) return unavailable;
    if (!card.task) return noOpenTask(card);
    taskId = card.task.id;
  }
  if (intent.kind === "hint") {
    return practice({ action: "hint", turn_id: turnIdFor(["hint", taskId]), task_id: taskId });
  }
  const answer = String(intent.value);
  return practice({ action: "answer", turn_id: turnIdFor(["answer", taskId, answer]), task_id: taskId, answer });
}
