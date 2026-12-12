import { SPOKEN_TOPICS, type AtlasVoiceTopic, type PracticeTopic, type SpokenPrompt, type SpokenSummary, type SpokenTopic, type VoiceBookmark } from "@/contracts/spoken-study";
import type { DbClient } from "@/storage/db";
import type { SpokenKind, SpokenTask } from "./spoken-curriculum";
import { isAtlasVoice, isPracticeTopic, type VoiceAtlasTask } from "./voice-atlas";

interface TopicStats {
  attempts: number;
  solved: number;
  guided: number;
  independent: number;
}

export interface Session {
  id: string;
  topic: PracticeTopic;
  owner: string;
  task: SpokenTask | VoiceAtlasTask;
  route?: AtlasVoiceTopic[];
  review?: AtlasVoiceTopic;
  hinted: boolean;
  done: number;
  solved: number;
  guided: number;
  missStreak: number;
  missedKinds: SpokenKind[];
  askedKinds?: SpokenKind[];
}

export interface Recap {
  topic: PracticeTopic;
  answered: number;
  solved: number;
  guided: number;
  tricky: SpokenKind | null;
}

export interface SpokenState {
  stats: Record<SpokenTopic, TopicStats>;
  atlas: Partial<Record<AtlasVoiceTopic, TopicStats>>;
  returnTo?: AtlasVoiceTopic;
  session: Session | null;
  recap: Recap | null;
  turns: string[];
  last: { turnId: string; hash: string; response: PracticeResponse } | null;
}

export type PublicTask = SpokenPrompt;

export interface PracticeResponse {
  revision: number;
  turnId: string;
  replayed: boolean;
  say: string;
  outcome: "correct" | "guided" | "missed" | null;
  task: PublicTask | null;
  session: { topic: PracticeTopic; done: number; target: number; solved: number; guided: number } | null;
  handoff: string | null;
  progress: SpokenSummary;
  desk?: VoiceBookmark;
}

// ---------------------------------------------------------------------------
// Storage (one durable row per account, compare-and-swap on revision)
// ---------------------------------------------------------------------------

export function zeroStats(): TopicStats {
  return { attempts: 0, solved: 0, guided: 0, independent: 0 };
}

function blank(): SpokenState {
  const stats = {} as Record<SpokenTopic, TopicStats>;
  for (const topic of SPOKEN_TOPICS) stats[topic] = zeroStats();
  return { stats, atlas: {}, session: null, recap: null, turns: [], last: null };
}

/** Upgrades older 2-topic saves safely in memory without altering stored schema. */
function normalizeState(raw: Partial<SpokenState> | null | undefined): SpokenState {
  const base = blank();
  if (!raw || typeof raw !== "object") return base;
  const rawStats = (raw.stats ?? {}) as Partial<Record<SpokenTopic, Partial<TopicStats>>>;
  for (const topic of SPOKEN_TOPICS) {
    const entry = rawStats[topic];
    if (entry && typeof entry === "object") {
      base.stats[topic] = {
        attempts: Number(entry.attempts ?? 0),
        solved: Number(entry.solved ?? 0),
        guided: Number(entry.guided ?? 0),
        independent: Number(entry.independent ?? 0),
      };
    }
  }
  for (const [topic, stats] of Object.entries(raw.atlas ?? {})) {
    if (isAtlasVoice(topic) && stats) base.atlas[topic] = stats;
  }
  const saved = raw.session;
  const session = saved && isPracticeTopic(saved.topic) && isPracticeTopic(saved.task?.topic) &&
    (saved.task.kind !== "atlas" || saved.route?.every(isAtlasVoice)) ? saved : null;
  const recap = raw.recap && isPracticeTopic(raw.recap.topic) ? raw.recap : null;
  return {
    stats: base.stats,
    atlas: base.atlas,
    returnTo: isAtlasVoice(raw.returnTo) ? raw.returnTo : undefined,
    session,
    recap,
    turns: Array.isArray(raw.turns) ? raw.turns : [],
    last: saved && !session ? null : raw.last ?? null,
  };
}

export async function readPractice(db: DbClient, userId: string): Promise<{ state: SpokenState; revision: number }> {
  const row = await db.queryOne<{ revision: number; state_json: string }>(
    "SELECT revision, state_json FROM spoken_practice WHERE user_id = ?",
    [userId],
  );
  if (!row) return { state: blank(), revision: 0 };
  return { state: normalizeState(JSON.parse(row.state_json) as Partial<SpokenState>), revision: Number(row.revision) };
}

export async function writePractice(db: DbClient, userId: string, revision: number, state: SpokenState): Promise<boolean> {
  const json = JSON.stringify(state);
  const at = new Date().toISOString();
  const result = revision === 0
    ? await db.execute(
      "INSERT INTO spoken_practice (user_id, revision, state_json, updated_at) VALUES (?, 1, ?, ?) ON CONFLICT (user_id) DO NOTHING",
      [userId, json, at],
    )
    : await db.execute(
      "UPDATE spoken_practice SET revision = revision + 1, state_json = ?, updated_at = ? WHERE user_id = ? AND revision = ?",
      [json, at, userId, revision],
    );
  return result.changes === 1;
}
