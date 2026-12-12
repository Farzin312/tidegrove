/**
 * Spoken study: a privacy-preserving audio-only practice companion for nine campaign skills and the Learning Atlas.
 *
 * Progress lives in its own `spoken_practice` row per account and never touches the adventure:
 * no combat, XP, coins, gear, mastery, duels or Starfall saves. Tasks are generated here, so no
 * live game prompt or answer can leak. Raw speech is parsed to a number and never stored.
 */
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import {
  SPOKEN_TOPICS,
  SPOKEN_TOPIC_META,
  VOICE_GUIDE,
  type PracticeTopic,
  type SpokenSummary,
  type SpokenTopic,
  type SpokenTopicMeta,
  type SpokenTopicSummary,
} from "@/contracts/spoken-study";
import type { DbClient } from "@/storage/db";
import { DomainError } from "./base";
import {
  SPOKEN_LESSONS,
  SPOKEN_TRICKY,
  makeSpokenTask,
} from "./spoken-curriculum";
import { parseSpokenNumber } from "./spoken-numbers";
import { isAtlasVoice, requirePracticeTopic, voiceAtlasLesson, voiceAtlasTask, voiceRoute } from "./voice-atlas";
import { studyPath } from "./starfall";

import {
  readPractice, writePractice, zeroStats, type Session, type Recap, type SpokenState,
  type PublicTask, type PracticeResponse,
} from "./spoken-progress";

export type { PublicTask, PracticeResponse } from "./spoken-progress";
export {
  SPOKEN_TOPICS,
  SPOKEN_TOPIC_META,
  VOICE_GUIDE,
  parseSpokenNumber,
  type PracticeTopic,
  type SpokenSummary,
  type SpokenTopic,
  type SpokenTopicMeta,
  type SpokenTopicSummary,
};

export const SESSION_LENGTH = 4;
const TURN_MEMORY = 64;
const HANDOFF_AFTER_MISSES = 2;

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

function nextTopic(stats: SpokenState["stats"]): SpokenTopic {
  for (const topic of SPOKEN_TOPICS) {
    if (stats[topic].independent < 3) return topic;
  }
  const rate = (topic: SpokenTopic) => stats[topic].independent / Math.max(1, stats[topic].attempts);
  let pick: SpokenTopic = SPOKEN_TOPICS[0];
  let lowest = rate(pick);
  for (const topic of SPOKEN_TOPICS.slice(1)) {
    const score = rate(topic);
    if (score < lowest) {
      lowest = score;
      pick = topic;
    }
  }
  return pick;
}

function summarize(state: SpokenState): SpokenSummary {
  let attempts = 0;
  let solved = 0;
  let guided = 0;
  const byTopic = {} as Record<SpokenTopic, SpokenTopicSummary>;
  for (const topic of SPOKEN_TOPICS) {
    const entry = state.stats[topic];
    attempts += entry.attempts;
    solved += entry.solved;
    guided += entry.guided;
    byTopic[topic] = Object.freeze({
      attempts: entry.attempts,
      solved: entry.solved,
      guided: entry.guided,
    });
  }
  const atlas = Object.values(state.atlas).filter(stats => stats !== undefined);
  const counts = atlas.reduce((sum, stats) => ({
    attempts: sum.attempts + stats.attempts,
    solved: sum.solved + stats.solved,
    guided: sum.guided + stats.guided,
  }), { attempts: 0, solved: 0, guided: 0 });
  const active = state.session?.task;
  const lesson = active?.kind === "atlas" ? active.topic : state.returnTo;
  return {
    attempts: attempts + counts.attempts,
    solved: solved + counts.solved,
    guided: guided + counts.guided,
    ...(lesson && { atlas: { ...counts, covered: atlas.length, lesson, active: active?.kind === "atlas" } }),
    nextTopic: nextTopic(state.stats),
    active: state.session !== null,
    byTopic: Object.freeze(byTopic),
  };
}

function recapLine(recap: Recap | null): string | null {
  if (!recap) return null;
  if (isAtlasVoice(recap.topic)) {
    return "Last time in the Atlas you got " + recap.solved + " of " + recap.answered + " questions right.";
  }
  const meta = SPOKEN_TOPIC_META[recap.topic];
  const guided = recap.guided ? `, ${recap.guided} with a hint` : "";
  const trickyText = recap.tricky ? SPOKEN_TRICKY[recap.tricky] : undefined;
  const tricky = trickyText ? ` The tricky part was ${trickyText}.` : "";
  return `Last time you practised ${meta.skill.toLowerCase()}. You got ${recap.solved} of ${recap.answered} right${guided}.${tricky}`;
}

function publicTask(session: Session | null): PublicTask | null {
  if (!session) return null;
  const { task } = session;
  return {
    id: task.id, topic: task.topic, prompt: task.prompt, hintAvailable: !session.hinted,
    ...(task.kind === "atlas" && task.card && { card: task.card }),
  };
}

function sessionView(session: Session | null): PracticeResponse["session"] {
  return session && {
    topic: session.topic,
    done: session.done,
    target: session.route?.length ?? SESSION_LENGTH,
    solved: session.solved,
    guided: session.guided,
  };
}

/** Read-only lesson card. Never writes; shows the open question only to the assistant that holds it. */
export async function spokenLesson(db: DbClient, userId: string, owner: string, topic?: string) {
  const { state, revision } = await readPractice(db, userId);
  const progress = summarize(state);
  const focus = topic === undefined ? state.session?.task.topic ?? progress.nextTopic : requirePracticeTopic(topic);
  const lesson = isAtlasVoice(focus) ? voiceAtlasLesson(focus) : {
    topic: focus, name: SPOKEN_TOPIC_META[focus].name, chapter: SPOKEN_TOPIC_META[focus].chapter,
    skill: SPOKEN_TOPIC_META[focus].skill, explain: SPOKEN_LESSONS[focus],
  };
  const mine = state.session?.owner === owner ? state.session : null;
  const heldElsewhere = state.session !== null && !mine;
  const recap = recapLine(state.recap);
  const say = mine
    ? `We were in the middle of a question. ${mine.task.prompt}`
    : heldElsewhere
      ? "A practice is open with another assistant. Say resume to carry it on here."
      : [
          recap,
          isAtlasVoice(focus)
            ? lesson.explain + " You can start an Atlas practice here. Listen for two choices and answer one or two."
            : `Today we’ll practise ${lesson.skill.toLowerCase()}. ${lesson.explain} Say start ${SPOKEN_TOPIC_META[focus].startCue} when you're ready.`,
        ].filter(Boolean).join(" ");

  return {
    revision,
    level: isAtlasVoice(focus) ? "Learning Atlas" : SPOKEN_TOPIC_META[focus].level,
    topics: SPOKEN_TOPICS.map((id) => ({
      id,
      name: SPOKEN_TOPIC_META[id].name,
      chapter: SPOKEN_TOPIC_META[id].chapter,
      skill: SPOKEN_TOPIC_META[id].skill,
    })),
    lesson,
    recap,
    task: publicTask(mine),
    heldElsewhere,
    progress,
    say,
    voiceGuide: VOICE_GUIDE,
  };
}

export async function spokenSummary(db: DbClient, userId: string): Promise<SpokenSummary> {
  return summarize((await readPractice(db, userId)).state);
}

// ---------------------------------------------------------------------------
// Practice turns
// ---------------------------------------------------------------------------

export const practiceCommand = z.object({
  action: z.enum(["start", "resume", "answer", "hint"]),
  turnId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  topic: z.string().min(1).max(96).optional(),
  restart: z.boolean().optional(),
  taskId: z.string().max(40).optional(),
  answer: z.string().max(40).optional(),
}).strict().refine(command =>
  (command.action === "start" || (command.topic === undefined && command.restart === undefined)) &&
  (command.action === "answer" || command.answer === undefined) &&
  (command.action === "answer" || command.action === "hint" || command.taskId === undefined)
);

function refuse(code: string, status: number, message: string): never {
  throw new DomainError(code, status, message);
}

function fingerprint(owner: string, parts: unknown[]): string {
  return createHash("sha256").update(JSON.stringify([owner, ...parts])).digest("hex");
}

function replayOrRefuse(state: SpokenState, turnId: string, hash: string): PracticeResponse | null {
  if (state.last?.turnId === turnId && state.last.hash === hash) return { ...state.last.response, replayed: true };
  if (state.turns.includes(turnId)) {
    refuse("TURN_REUSED", 409, "That turn id was already used. Send a fresh turn_id for every request.");
  }
  return null;
}

function heldTask(state: SpokenState, owner: string, taskId: string | undefined): Session {
  const session = state.session;
  if (!session) refuse("NO_PRACTICE", 409, "No practice is open. Say start to begin.");
  if (session.owner !== owner) {
    refuse("PRACTICE_HELD", 409, "This practice is open with another assistant. Say resume to carry it on here.");
  }
  if (!taskId || taskId !== session.task.id) {
    refuse("STALE_TASK", 409, "That question has moved on. Ask for the lesson again.");
  }
  return session;
}

function advance(state: SpokenState, session: Session, value: number) {
  const { task } = session;
  if (task.kind === "atlas" && value !== 1 && value !== 2) {
    refuse("UNCLEAR_CHOICE", 400, "Choose one or two. Your question is still open.");
  }
  const stats = task.kind === "atlas" ? state.atlas[task.topic] ??= zeroStats() : state.stats[task.topic];
  const correct = value === task.answer;
  const outcome: PracticeResponse["outcome"] = correct ? (session.hinted ? "guided" : "correct") : "missed";
  stats.attempts++;
  session.done++;
  if (correct) {
    stats.solved++;
    session.solved++;
    session.missStreak = 0;
    if (session.hinted) {
      stats.guided++;
      session.guided++;
    } else {
      stats.independent++;
    }
  } else {
    session.missStreak++;
    if (task.kind !== "atlas") session.missedKinds.push(task.kind);
  }
  if (task.kind === "atlas") {
    if (outcome !== "correct") session.review ??= task.topic;
    state.returnTo = session.review ?? session.route?.[0] ?? task.topic;
  }
  const reaction = task.kind === "atlas"
    ? (correct ? "Yes. " : "The answer was ") + task.explain
    : outcome === "correct"
    ? `Yes, ${task.answer}. Well done.`
    : outcome === "guided"
      ? `Yes, ${task.answer}. The hint helped, and you finished it.`
      : `Not quite. ${task.explain}`;
  let handoff: string | null = session.missStreak >= HANDOFF_AFTER_MISSES
    ? "This one is tricky. It may help to pause and talk it through with a teacher, parent or friend, then try again later."
    : null;
  if (session.done >= (session.route?.length ?? SESSION_LENGTH)) {
    const tricky = session.missedKinds[0] ?? null;
    state.recap = { topic: session.topic, answered: session.done, solved: session.solved, guided: session.guided, tricky };
    state.session = null;
    handoff ??= isAtlasVoice(session.topic)
      ? "When you return, the Learning Atlas will have a lesson waiting for you."
      : SPOKEN_TOPIC_META[session.topic].handoff;
    return {
      outcome,
      handoff,
      say: `${reaction} You got ${session.solved} of ${session.done} right. ${handoff}`,
    };
  }
  if (task.kind === "atlas") {
    session.task = voiceAtlasTask(session.route![session.done]);
  } else {
    const history = session.askedKinds ?? [task.kind];
    session.task = makeSpokenTask(task.topic, session.done, history);
    session.askedKinds = [...history, session.task.kind];
  }
  session.hinted = false;
  return {
    outcome,
    handoff,
    say: `${reaction} ${handoff ? `${handoff} Or keep going. ` : "Next one. "}${session.task.prompt}`,
  };
}

/**
 * One practice turn. Every write needs a fresh turn id; an identical retry of the latest turn replays
 * its response, any other reuse is refused. Concurrent writers lose a compare-and-swap.
 */
export async function practiceTurn(db: DbClient, userId: string, owner: string, raw: unknown): Promise<PracticeResponse> {
  const parsed = practiceCommand.safeParse(raw);
  if (!parsed.success) {
    refuse(
      "VALIDATION_ERROR",
      400,
      "Send an action, a fresh turn_id of 8 to 64 letters, digits, dashes or underscores, and only the fields that action needs.",
    );
  }
  const command = parsed.data;
  let value: number | null = null;
  if (command.action === "answer") {
    value = command.answer === undefined ? null : parseSpokenNumber(command.answer);
    if (value === null) refuse("UNCLEAR_NUMBER", 400, "I couldn't hear a number. Ask the learner to say just the number, like seven.");
  }
  const hash = fingerprint(owner, [command.action, command.topic ?? null, !!command.restart, command.taskId ?? null, value]);
  const { state, revision } = await readPractice(db, userId);
  const replay = replayOrRefuse(state, command.turnId, hash);
  if (replay) return replay;

  let outcome: PracticeResponse["outcome"] = null;
  let handoff: string | null = null;
  let say: string;
  if (command.action === "start") {
    if (state.session && !command.restart) {
      refuse("PRACTICE_OPEN", 409, "A practice is already open. Say resume to carry on, or start again with restart.");
    }
    const topic: PracticeTopic = command.topic === undefined ? nextTopic(state.stats) : requirePracticeTopic(command.topic);
    const route = isAtlasVoice(topic) ? voiceRoute(topic, await studyPath(db, userId), SESSION_LENGTH) : undefined;
    const task = isAtlasVoice(topic) ? voiceAtlasTask(topic) : makeSpokenTask(topic, 0, []);
    state.session = {
      id: "sps_" + randomBytes(6).toString("hex"),
      topic,
      owner,
      task,
      hinted: false,
      done: 0,
      solved: 0,
      guided: 0,
      missStreak: 0,
      missedKinds: [],
      ...(task.kind === "atlas" ? { route } : { askedKinds: [task.kind] }),
    };
    const recap = recapLine(state.recap);
    say = [
      recap,
      isAtlasVoice(topic)
        ? `${route!.length} Atlas ${route!.length === 1 ? "question" : "questions"}. Say one or two, or ask for a hint.`
        : `${SESSION_LENGTH} short questions on ${SPOKEN_TOPIC_META[topic].skill.toLowerCase()}. Say the number when you have it. First one.`,
      task.prompt,
    ].filter(Boolean).join(" ");
  } else if (command.action === "resume") {
    if (!state.session) refuse("NO_PRACTICE", 409, "No practice is open. Say start to begin.");
    state.session.owner = owner;
    say = `Welcome back. Question ${state.session.done + 1} of ${state.session.route?.length ?? SESSION_LENGTH}. ${state.session.task.prompt}`;
  } else if (command.action === "hint") {
    const session = heldTask(state, owner, command.taskId);
    if (session.hinted) refuse("HINT_USED", 409, "That question's hint was already given.");
    session.hinted = true;
    say = `Here's a hint. ${session.task.hint}`;
  } else {
    const session = heldTask(state, owner, command.taskId);
    ({ outcome, handoff, say } = advance(state, session, value!));
  }

  const response: PracticeResponse = {
    revision: revision + 1,
    turnId: command.turnId,
    replayed: false,
    say,
    outcome,
    task: publicTask(state.session),
    session: sessionView(state.session),
    handoff,
    progress: summarize(state),
    ...(!state.session && isAtlasVoice(state.recap?.topic) && state.returnTo && {
      desk: { topic: state.returnTo, title: voiceAtlasLesson(state.returnTo).name },
    }),
  };
  state.turns = [...state.turns.filter((id) => id !== command.turnId), command.turnId].slice(-TURN_MEMORY);
  state.last = { turnId: command.turnId, hash, response };
  if (await writePractice(db, userId, revision, state)) return response;

  const latest = await readPractice(db, userId);
  const retried = replayOrRefuse(latest.state, command.turnId, hash);
  if (retried) return retried;
  return refuse("PRACTICE_MOVED", 409, "Another assistant just moved the practice on. Ask for the lesson again.");
}
