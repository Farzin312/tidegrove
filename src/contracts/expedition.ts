import { z } from "zod";

/**
 * Together · GET /api/expeditions[?id=…] and POST /api/expeditions both return
 * ExpeditionLobbyView. GET without id resumes the live room. Poll by id through
 * its ending. Never replace a newer revision of the same room with an older one.
 * POST JSON with x-idea-branch-ui: 1 and a fresh requestId (crypto.randomUUID())
 * per gesture. Repeat the identical body on transport failure. On 409 refresh.
 */
export const EXPEDITION_MISSIONS = {
  gears: {
    title: "The sleeping mill", skill: "Gears and ratios", badge: "Twin Cogs",
    story: "Two waterwheels power one lift. Match their turns to bring Pip’s flour up before the morning bake.",
    ending: "Both wheels catch. A sack rises through the floorboards and Pip stamps two small cogs into the first loaf.",
  },
  ferry: {
    title: "The midnight ferry", skill: "Signals and patterns", badge: "Lantern Keepers",
    story: "Fog hides the landing. Weave the flashes from two lighthouse towers into a signal the ferryman can follow.",
    ending: "A bell answers from the mist. The ferry noses up to the pier with a lantern for each of its guides.",
  },
  nectar: {
    title: "The moon garden", skill: "Measures and fractions", badge: "Moon Gardeners",
    story: "The night lilies are closing. Measure nectar from two springs and share the blend among the garden beds.",
    ending: "The lilies unfurl in pairs. Two silver moths carry their pollen all the way to the far shore.",
  },
} as const;
export const EXPEDITION_DIFFICULTIES = {
  foundation: "Foundations", intermediate: "Application", synthesis: "Stretch",
} as const;
export const EXPEDITION_TACTICS = {
  battle: {
    focus: { label: "Bolt", effect: "Deal 4 to one foe." },
    guard: { label: "Ward", effect: "Deal 2 and stop this foe’s intent." },
    weave: { label: "Ripple", effect: "Deal 2 to your target and 1 to every other foe." },
  },
  peaceful: {
    focus: { label: "Mend", effect: "Finish 4 steps at one station." },
    guard: { label: "Tune", effect: "Finish 2 steps and double the station’s bonus." },
    weave: { label: "Connect", effect: "Finish 2 here and 1 at every other station." },
  },
} as const;
export const EXPEDITION_SIGNALS = {
  help: "I need a clue", hint: "Send a clue", ready: "I’m ready", together: "Same target", split: "Let’s split up",
} as const;
export const EXPEDITION_RULES = {
  inviteTtlMs: 10 * 60_000, idleMs: 24 * 60 * 60_000, retentionMs: 14 * 24 * 60 * 60_000,
  joinWindowMs: 10 * 60_000, joinAttempts: 20,
} as const;
export type ExpeditionMission = keyof typeof EXPEDITION_MISSIONS;
export type ExpeditionDifficulty = keyof typeof EXPEDITION_DIFFICULTIES;
export type ExpeditionMode = keyof typeof EXPEDITION_TACTICS;
export type ExpeditionTactic = keyof typeof EXPEDITION_TACTICS.battle;
export type ExpeditionSignal = keyof typeof EXPEDITION_SIGNALS;
export type ExpeditionRole = "host" | "guest";
export type ExpeditionStatus = "open" | "active" | "finished" | "cancelled" | "left" | "expired";
export type ExpeditionPhase = "find" | "link";

export const ExpeditionConfigSchema = z.object({
  mission: z.enum(["gears", "ferry", "nectar"]),
  difficulty: z.enum(["foundation", "intermediate", "synthesis"]),
  mode: z.enum(["battle", "peaceful"]),
}).strict();
export type ExpeditionConfig = z.infer<typeof ExpeditionConfigSchema>;
export const EXPEDITION_ID_PATTERN = /^exp_[a-f0-9]{24}$/;
const request = { requestId: z.string().regex(/^[a-zA-Z0-9_-]{12,80}$/) };
const room = { ...request, expeditionId: z.string().regex(EXPEDITION_ID_PATTERN) };
const move = { ...room, turn: z.number().int().positive(), phase: z.enum(["find", "link"]) };
const submission = { ...move, taskId: z.string().regex(/^[a-f0-9]{24}$/), answer: z.number().int().min(0).max(999999) };

export const ExpeditionActionSchema = z.discriminatedUnion("action", [
  z.object({ ...request, action: z.literal("create"), config: ExpeditionConfigSchema }).strict(),
  z.object({ ...request, action: z.literal("join"), code: z.string().trim().min(1).max(24) }).strict(),
  z.object({ ...room, action: z.literal("leave") }).strict(),
  z.object({ ...move, action: z.literal("signal"), signal: z.enum(["help", "hint", "ready", "together", "split"]) }).strict(),
  z.object({
    ...submission, action: z.literal("find"), phase: z.literal("find"),
    target: z.string().min(1).max(32), tactic: z.enum(["focus", "guard", "weave"]),
  }).strict(),
  z.object({ ...submission, action: z.literal("link"), phase: z.literal("link") }).strict(),
]);
export type ExpeditionAction = z.infer<typeof ExpeditionActionSchema>;

export interface ExpeditionTarget {
  id: string;
  name: string;
  guardian: boolean;
  /** Remaining work in peaceful mode. Zero means complete in both modes. */
  hp: number;
  maxHp: number;
  intent: string;
}
export interface ExpeditionSeat {
  /** Fixed role aliases. No account identifiers or profile data are exchanged. */
  name: string;
  ready: boolean; // solved current phase
  signal: ExpeditionSignal | null;
  target: string | null;
  tactic: ExpeditionTactic | null;
}
export interface ExpeditionTask {
  id: string;
  prompt: string;
  unit: string;
  hint: string | null;
  /** Populated only in link. Both private findings have been verified. */
  findings: string[];
  feedback: string | null;
}
export interface ExpeditionView {
  id: string;
  revision: number;
  config: ExpeditionConfig;
  status: ExpeditionStatus;
  role: ExpeditionRole;
  inviteCode: string | null; // only the host of an open room
  expiresAt: string; // ISO, invite expiry or idle cutoff after last solved step
  turn: number; // one-based
  phase: ExpeditionPhase;
  you: ExpeditionSeat;
  partner: ExpeditionSeat | null;
  clueSent: boolean;
  targets: ExpeditionTarget[];
  team: { hp: number; maxHp: number } | null; // null in peaceful mode
  /** Null when waiting on partner or outside active play. Answer is a nonnegative integer. */
  task: ExpeditionTask | null;
  /** Last completed turn. Persists across reloads. */
  recap: string | null;
  ending: { story: string; badge: string; turns: number } | null;
}
export interface ExpeditionStats {
  clears: number;
  peacefulClears: number;
  badges: string[];
  missions: Partial<Record<ExpeditionMission, { clears: number; bestTurns: number }>>;
}
export interface ExpeditionLobbyView {
  serverNow: string;
  expedition: ExpeditionView | null;
  stats: ExpeditionStats; // only the viewer’s own durable Together save
  recent: Array<{ id: string; config: ExpeditionConfig; status: ExpeditionStatus; endedAt: string }>;
}
