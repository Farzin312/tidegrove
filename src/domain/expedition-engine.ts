import {
  EXPEDITION_MISSIONS, EXPEDITION_TACTICS,
  type ExpeditionAction, type ExpeditionConfig, type ExpeditionRole, type ExpeditionPhase,
  type ExpeditionSeat, type ExpeditionTarget, type ExpeditionView,
} from "@/contracts/expedition";
import type { StoredExpedition } from "@/storage/expedition-store";
import { DomainError } from "./base";
import { linkReadings, showPuzzle, startReadings, token, type Pair, type Puzzle } from "./expedition-puzzles";

const cast = {
  gears: { battle: ["Soot Wisp", "Brass Beetle", "Clockwork Stag"], peaceful: ["Waterwheel", "Spindle", "Flour lift"] },
  ferry: { battle: ["Mist Wisp", "Ripple Moth", "Tide Keeper"], peaceful: ["Signal lamp", "Fog bell", "Landing lights"] },
  nectar: { battle: ["Dew Sprite", "Pollen Moth", "Briar Stag"], peaceful: ["Spring", "Glasshouse", "Lily beds"] },
};
const roles = ["host", "guest"] as const;
const opposite = (role: ExpeditionRole) => role === "host" ? "guest" : "host";
function seat(name: string): ExpeditionSeat {
  return { name, ready: false, signal: null, target: null, tactic: null };
}
const seats = () => ({ host: seat("West"), guest: seat("East") });
type Target = Omit<ExpeditionTarget, "intent">;

export interface ExpeditionState {
  turn: number;
  phase: ExpeditionPhase;
  seats: Pair<ExpeditionSeat>;
  puzzles: Pair<Puzzle> | null;
  findings: string[];
  targets: Target[];
  team: ExpeditionView["team"];
  recap: string | null;
}
export type ExpeditionRoom = StoredExpedition<ExpeditionState>;

export function initialState(config: ExpeditionConfig): ExpeditionState {
  const extra = { foundation: 0, intermediate: 2, synthesis: 4 }[config.difficulty];
  const targets = cast[config.mission][config.mode].map((name, i) => {
    const hp = 4 + i * 2 + extra;
    return { id: ["west", "east", "center"][i], name, guardian: config.mode === "battle" && i === 2, hp, maxHp: hp };
  });
  return {
    turn: 1, phase: "find", seats: seats(), puzzles: null, findings: [], targets,
    team: config.mode === "battle" ? { hp: 12, maxHp: 12 } : null, recap: null,
  };
}

export function openTurn(room: ExpeditionRoom) {
  const s = room.state;
  s.phase = "find";
  s.findings = [];
  s.seats = seats();
  s.puzzles = startReadings(room.config, s.turn);
}

function intent(s: ExpeditionState, index: number) {
  const t = s.targets[index];
  const pulse = (s.turn + index) % 3;
  if (!t.hp) return { text: "Complete", amount: 0 };
  if (!s.team) {
    const amount = pulse === 0 ? 3 : pulse;
    return { text: `Pick to finish ${amount} extra ${amount === 1 ? "step" : "steps"} here`, amount };
  }
  const amount = (t.guardian ? 3 : 1) + pulse;
  if (index === 1) return { text: `Drain ${amount} HP and recover 1`, amount, drain: true };
  return { text: `Strike for ${amount} HP`, amount };
}

/** Explicit allowlist. No raw state, player-supplied names, identifiers or private readings. */
export function presentExpedition(room: ExpeditionRoom, userId: string): ExpeditionView {
  const { state: s, config, status } = room;
  const role = room.hostId === userId ? "host" : room.guestId === userId ? "guest" : null;
  if (!role) throw new DomainError("EXPEDITION_NOT_FOUND", 404, "No such expedition.");
  const mission = EXPEDITION_MISSIONS[config.mission];
  const you = s.seats[role];
  return {
    id: room.id, revision: room.revision, role, status, config, expiresAt: room.expiresAt,
    inviteCode: status === "open" && role === "host" ? room.code : null,
    clueSent: !!s.puzzles?.[opposite(role)].assisted,
    you, partner: room.guestId ? s.seats[opposite(role)] : null,
    phase: s.phase, turn: s.turn, team: s.team,
    targets: s.targets.map((t, i) => ({ ...t, intent: intent(s, i).text })),
    task: status === "active" && s.puzzles && !you.ready ? showPuzzle(s.puzzles[role], s.findings) : null,
    recap: s.recap,
    ending: status === "finished" ? { story: mission.ending, badge: mission.badge, turns: s.turn } : null,
  };
}

/** Simultaneous effects are calculated against the same pre-turn board.
 * A station bonus triggers once even if both players choose that station. */
function resolve(room: ExpeditionRoom) {
  const s = room.state;
  const plans = roles.map(role => s.seats[role]);
  const events = plans.map(p => {
    const label = EXPEDITION_TACTICS[room.config.mode][p.tactic!].label;
    const target = s.targets.find(t => t.id === p.target)!;
    return `${p.name} used ${label} on ${target.name}.`;
  });
  let incoming = 0;
  for (const [i, t] of s.targets.entries()) {
    if (!t.hp) continue;
    const { amount, drain } = intent(s, i);
    const chosen = plans.filter(p => p.target === t.id);
    const guarded = chosen.some(p => p.tactic === "guard");
    let progress = 0;
    for (const plan of plans) {
      if (plan.target === t.id) progress += plan.tactic === "focus" ? 4 : 2;
      else if (plan.tactic === "weave") progress++;
    }
    if (!s.team && chosen.length) progress += amount * (guarded ? 2 : 1);
    t.hp = Math.max(0, t.hp - progress);
    if (!t.hp) events.push(s.team ? `${t.name} retreated.` : `${t.name} is ready.`);
    else if (s.team && !guarded) {
      incoming += amount;
      if (drain) t.hp = Math.min(t.maxHp, t.hp + 1);
    }
  }
  if (s.team && incoming) {
    s.team.hp -= incoming;
    if (s.team.hp <= 0) {
      // A setback costs progress, never a partner's seat or the entire run.
      s.team.hp = s.team.maxHp;
      for (const t of s.targets) if (t.hp) t.hp = Math.min(t.maxHp, t.hp + 1);
      events.push("You regrouped at full health. Each remaining foe regained up to 1 HP. Ward can stop a strike.");
    } else events.push(`The team lost ${incoming} HP.`);
  }
  s.recap = events.join(" ");
  if (s.targets.every(t => !t.hp)) {
    room.status = "finished";
    s.puzzles = null;
    s.findings = [];
  } else {
    s.turn++;
    openTurn(room);
  }
}

type Play = Extract<ExpeditionAction, { action: "find" | "link" | "signal" }>;

/** True extends the idle window. A null result acknowledges a redundant signal without revising the room. */
export function play(room: ExpeditionRoom, role: ExpeditionRole, action: Play): boolean | null {
  const s = room.state;
  const you = s.seats[role];
  const stale = () => new DomainError("STALE_TASK", 409, "That step has changed. Refresh to see the current task.");
  if (room.status !== "active" || !s.puzzles || action.turn !== s.turn || action.phase !== s.phase) throw stale();
  if (action.action === "signal") {
    if (you.signal === action.signal || (action.signal === "help" && you.ready)) return null;
    if (action.signal === "hint") {
      const partner = opposite(role);
      if (s.puzzles[partner].assisted || s.seats[partner].ready) return null;
      s.puzzles[partner].assisted = true;
      if (s.seats[partner].signal === "help") s.seats[partner].signal = null;
    }
    you.signal = action.signal;
    return false;
  }

  const puzzle = s.puzzles[role];
  if (you.ready || action.taskId !== puzzle.id) throw stale();
  if (action.action === "find" && !s.targets.some(t => t.id === action.target && t.hp > 0)) {
    throw new DomainError("INVALID_TARGET", 400, "Choose an unfinished target.");
  }
  if (action.answer !== puzzle.solution) {
    // Rotate even on a miss. Another tab cannot submit the old task again.
    puzzle.id = token();
    puzzle.missed = true;
    return false;
  }

  if (action.action === "find") {
    you.target = action.target;
    you.tactic = action.tactic;
  }
  you.ready = true;
  if (you.signal === "help") you.signal = null;
  if (!s.seats[opposite(role)].ready) return true;
  if (s.phase === "find") {
    const linked = linkReadings(room.config, s.puzzles);
    s.phase = "link";
    s.puzzles = linked.puzzles;
    s.findings = linked.findings;
    for (const r of roles) {
      s.seats[r].ready = false;
      s.seats[r].signal = null;
    }
  } else resolve(room);
  return true;
}
