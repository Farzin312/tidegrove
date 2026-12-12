import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  EXPEDITION_MISSIONS, EXPEDITION_RULES, type ExpeditionAction, type ExpeditionConfig,
  type ExpeditionDifficulty, type ExpeditionMission, type ExpeditionMode, type ExpeditionTactic, type ExpeditionView,
} from "@/contracts/expedition";
import { ExpeditionService } from "@/domain/expedition-service";
import { ensureUserDefaults, openSqliteDb, type DbClient } from "@/storage/db";
import { seedFixture } from "@/storage/fixtures";

const a = "usr_west_private", b = "usr_east_private", c = "usr_elsewhere";
let db: DbClient;
let now: number;
let svc: ExpeditionService;
const run = () => new ExpeditionService(db, () => now);
const config: ExpeditionConfig = { mission: "gears", mode: "battle", difficulty: "foundation" };
const request = () => ({ requestId: randomUUID() });
const create = (choice = config) => ({ ...request(), action: "create", config: choice } as const);
const join = (code: string) => ({ ...request(), action: "join", code } as const);
const leave = (expeditionId: string) => ({ ...request(), action: "leave", expeditionId } as const);

beforeEach(async () => {
  db = await openSqliteDb(":memory:");
  now = Date.parse("2026-12-11T16:00:00Z");
  svc = run();
  for (const id of [a, b, c]) {
    await db.execute(
      "INSERT INTO users (id, email, display_name, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
      [id, id + "@private.test", "Real Name", "fake", "test", "test"],
    );
    await ensureUserDefaults(db, id);
  }
});
afterEach(async () => { await db.close(); });

async function current(user: string, id?: string) {
  return (await run().getLobby(user, id)).expedition!;
}

async function start(choice = config) {
  const open = (await svc.act(a, create(choice))).expedition!;
  const invite = open.inviteCode!;
  const guest = (await svc.act(b, join(invite.slice(0, 4).toLowerCase() + "-" + invite.slice(4)))).expedition!;
  return { host: await current(a), guest, invite };
}

/** Solve exclusively from each participant's public wording. No engine import,
 * private database read, test-only answer API or generator seed. */
function solve(room: ExpeditionView) {
  const task = room.task!;
  const nums = (str: string) => str.match(/\d+/g)!.map(Number);
  const [x, y, z, w = 1] = nums(task.prompt);
  const { mission, difficulty } = room.config;
  if (room.phase === "link") {
    const total = task.findings.reduce((sum, f) => sum + nums(f)[0], 0);
    if (mission === "gears") return (total - x) * (y ?? 1);
    if (mission === "ferry") return total * x + (y ?? 0);
    return total / x + (y ?? 0);
  }
  if (difficulty === "foundation") return x * y + (z ?? 0);
  if (mission === "nectar") return z * x / y * w;
  if (mission === "gears") return x * y / z * w;
  if (difficulty === "intermediate") return x + (y - x) * (w - 1);
  return (2 * y + (x - 1) * z) * x / 2;
}

function answer(room: ExpeditionView, tactic: ExpeditionTactic = "focus", target?: string): ExpeditionAction {
  const shared = { ...request(), expeditionId: room.id, taskId: room.task!.id, turn: room.turn, answer: solve(room) };
  if (room.phase === "link") return { ...shared, action: "link", phase: "link" };
  return { ...shared, action: "find", phase: "find", target: target ?? room.targets.find(t => t.hp)!.id, tactic };
}

async function both() {
  const [host, guest] = await Promise.all([current(a), current(b)]);
  if (host.phase === "find") expect(solve(host)).not.toBe(solve(guest));
  const left = answer(host);
  const right = answer(guest, "focus", guest.targets.filter(t => t.hp).at(-1)!.id);
  await Promise.all([run().act(a, left), run().act(b, right)]);
  return right;
}

async function finish(choice: ExpeditionConfig) {
  const { host } = await start(choice);
  for (let turn = 1; turn <= 10; turn++) {
    await both();
    expect(await current(a)).toMatchObject({ phase: "link", turn });
    const last = await both();
    const end = await current(a, host.id);
    if (end.status === "finished") return { end, last };
    expect(end).toMatchObject({ phase: "find", turn: turn + 1 });
  }
  throw new Error("The mission did not finish.");
}

describe("Together linked encounters", () => {
  for (const mission of ["gears", "ferry", "nectar"] as ExpeditionMission[]) {
    for (const difficulty of ["foundation", "intermediate", "synthesis"] as ExpeditionDifficulty[]) {
      for (const mode of ["peaceful", "battle"] as ExpeditionMode[]) {
        it(`finishes ${mission} / ${difficulty} / ${mode} using only the two public tasks`, async () => {
          const wallets = await db.query("SELECT * FROM garden_wallet");
          const { end, last } = await finish({ mission, difficulty, mode });
          expect(end.targets.every(t => t.hp === 0)).toBe(true);
          expect(end.ending).toEqual({
            badge: EXPEDITION_MISSIONS[mission].badge, story: EXPEDITION_MISSIONS[mission].ending, turns: end.turn,
          });
          expect(end.turn).toBeGreaterThan(1);
          expect((await svc.act(b, last)).expedition?.status).toBe("finished");
          expect((await svc.getLobby(a)).expedition).toBeNull();
          for (const player of [a, b]) {
            const lobby = await svc.getLobby(player, end.id);
            expect(lobby.stats).toEqual({
              clears: 1, peacefulClears: Number(mode === "peaceful"),
              badges: [end.ending!.badge], missions: { [mission]: { clears: 1, bestTurns: end.turn } },
            });
            expect(lobby.recent[0]).toMatchObject({ status: "finished", id: end.id });
          }
          expect((await svc.getLobby(c)).stats.clears).toBe(0);
          expect(await db.query("SELECT * FROM garden_wallet")).toEqual(wallets);
          expect(await db.query("SELECT * FROM starfall_profiles")).toEqual([]);
          expect(await db.query("SELECT * FROM learning_nodes")).toEqual([]);
        });
      }
    }
  }

  it("leaves idle rooms untouched while reading the cottage badge case", async () => {
    const open = (await svc.act(a, create())).expedition!;
    now += EXPEDITION_RULES.inviteTtlMs;
    expect((await svc.getStats(a)).clears).toEqual(0);
    const row = await db.queryOne<{ status: string; revision: number }>("SELECT status, revision FROM expeditions WHERE id = ?", [open.id]);
    expect(row).toMatchObject({ status: "open", revision: open.revision });
    expect((await current(a, open.id)).status).toBe("expired");
  });

  it("removes a request for help on a solve or a clue, and remembers the clue for the whole phase", async () => {
    const { host, guest } = await start();
    const signal = { action: "signal", expeditionId: host.id, turn: 1, phase: "find", signal: "help" };
    await svc.act(a, { ...signal, ...request() });
    const solved = (await svc.act(a, answer(host))).expedition!;
    expect(solved.you).toMatchObject({ signal: null, ready: true });
    await svc.act(b, { ...signal, ...request() });
    await svc.act(a, { ...signal, ...request(), signal: "hint" });
    expect((await current(b)).you.signal).toBeNull();
    const ready = (await svc.act(a, { ...signal, ...request(), signal: "ready" })).expedition!;
    const repeat = (await svc.act(a, { ...signal, ...request(), signal: "hint" })).expedition!;
    expect(repeat).toMatchObject({ clueSent: true, revision: ready.revision });
    await svc.act(b, answer(guest));
    expect((await current(a)).clueSent).toBe(false);
  });

  it("keeps tasks private, teaches a miss, supports help and requires both readings and both checks", async () => {
    const { host, guest, invite } = await start();
    expect(host.targets.map(t => t.hp)).toEqual([4, 6, 8]);
    expect(host.targets.map(t => t.guardian)).toEqual([false, false, true]);
    expect(new Set(host.targets.map(t => t.intent)).size).toBe(3);
    expect(host.task!.id).not.toBe(guest.task!.id);
    expect(host.task!.findings).toEqual([]);
    for (const view of [host, guest]) {
      const wire = JSON.stringify(view);
      expect(wire).not.toMatch(/usr_|Real Name|private.test|solution|answer|seed|explanation|state_json/);
      const other = view === host ? guest : host;
      expect(wire).not.toContain(other.task!.id);
      expect(wire).not.toContain(other.task!.prompt);
      expect(wire).not.toContain(invite);
    }
    const signal = { expeditionId: host.id, turn: 1, phase: "find", action: "signal" };
    await svc.act(b, { ...request(), ...signal, signal: "help" });
    expect((await current(a)).partner?.signal).toBe("help");
    await svc.act(a, { ...request(), ...signal, signal: "hint" });
    expect((await current(b)).task!.hint).toBeTruthy();
    expect((await current(a)).task!.hint).toBeNull();
    await svc.act(a, answer(host, "guard", "center"));
    const wrong = { ...answer(guest), answer: 0 };
    const missed = (await svc.act(b, wrong)).expedition!;
    expect(missed.task!.feedback).toMatch(/multiply/i);
    expect(missed.task!.id).not.toBe(guest.task!.id);
    expect(missed.partner).toMatchObject({ ready: true, target: "center", tactic: "guard" });
    expect((await current(a)).task).toBeNull();
    expect(JSON.stringify(await current(a))).not.toContain(missed.task!.feedback!);
    expect((await svc.act(b, wrong)).expedition).toEqual(missed);
    await expect(svc.act(b, answer(guest))).rejects.toMatchObject({ code: "STALE_TASK" });
    await svc.act(b, answer(missed, "weave"));
    const linked = await current(a);
    expect(linked.task!.findings).toHaveLength(2);
    expect(linked.targets).toEqual(host.targets);
    await svc.act(a, answer(linked));
    expect((await current(a)).task).toBeNull();
    const check = await current(b);
    await expect(svc.act(b, { ...answer(check), taskId: linked.task!.id })).rejects.toMatchObject({ code: "STALE_TASK" });
    await svc.act(b, { ...answer(check), answer: 0 });
    expect((await current(a)).targets).toEqual(host.targets);
    await svc.act(b, answer(await current(b)));
    const resolved = await current(a);
    expect(resolved.targets.map(t => t.hp)).toEqual([2, 6, 5]);
    expect(resolved.team!.hp).toBe(12 - 2 - 3);
    expect(resolved.recap).toContain("Ward");
    expect(resolved.turn).toBe(2);
    expect(resolved.task!.hint).toBeNull();
  });

  it("has a peaceful station bonus and no foes, strikes or health pool", async () => {
    const { host, guest } = await start({ ...config, mode: "peaceful" });
    expect(host.team).toBeNull();
    expect(host.targets.some(t => t.guardian || t.intent.includes("Strike"))).toBe(false);
    await Promise.all([svc.act(a, answer(host, "guard", "center")), svc.act(b, answer(guest, "weave", "east"))]);
    await both();
    const next = await current(a);
    expect(next.targets.map(t => t.hp)).toEqual([3, 2, 0]);
    expect(next.recap).toMatch(/Tune.*Connect/);
  });

  it("de-duplicates badges but counts repeats and preserves the other player's save through reset", async () => {
    const first = await finish(config);
    const second = await finish({ ...config, mode: "peaceful" });
    const expected = {
      clears: 2, peacefulClears: 1, badges: ["Twin Cogs"],
      missions: { gears: { clears: 2, bestTurns: Math.min(first.end.turn, second.end.turn) } },
    };
    expect((await svc.getLobby(a)).stats).toEqual(expected);
    const { host } = await start();
    await seedFixture(db, "empty", a);
    expect((await svc.getLobby(a)).stats.clears).toBe(0);
    expect((await svc.getLobby(b)).stats).toEqual(expected);
    await expect(current(b, host.id)).rejects.toMatchObject({ statusCode: 404 });
    expect(await db.query("SELECT * FROM expedition_receipts")).toEqual([]);
    await start();
    await db.execute("DELETE FROM users WHERE id = ?", [b]);
    expect((await svc.getLobby(a)).expedition).toBeNull();
    expect(await db.query("PRAGMA foreign_key_check")).toEqual([]);
  });
});

describe("Together races, stale requests and isolation", () => {
  it("serializes retries, simultaneous creates, two guests and two tabs on one seat", async () => {
    const open = create();
    const [one, two] = await Promise.all([svc.act(a, open), run().act(a, open)]);
    expect(one).toEqual(two);
    await expect(svc.act(a, { ...open, config: { ...config, mission: "ferry" } })).rejects.toMatchObject({ code: "REQUEST_REUSED" });
    const code = one.expedition!.inviteCode!;
    await expect(svc.act(a, join(code))).rejects.toMatchObject({ statusCode: 409 });
    const results = await Promise.allSettled([svc.act(b, join(code)), run().act(c, join(code))]);
    expect(results.map(r => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    const loser = results[0].status === "rejected" ? b : c;
    await expect(svc.act(loser, join(code))).rejects.toMatchObject({ statusCode: 404 });
    const other = await Promise.allSettled([svc.act(loser, create()), run().act(loser, create())]);
    expect(other.filter(r => r.status === "fulfilled")).toHaveLength(1);
    const q = await current(a);
    const tab = await Promise.allSettled([svc.act(a, answer(q)), run().act(a, answer(q))]);
    expect(tab.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect((await current(a)).revision).toBe(q.revision + 1);
    expect((await svc.act(a, open)).expedition?.inviteCode).toBeNull();
  });

  it("rejects outsiders, unsolicited fields, target forgery and stale signals", async () => {
    const { host } = await start();
    await expect(current(c, host.id)).rejects.toMatchObject({ statusCode: 404 });
    for (const action of [leave(host.id), answer(host)]) {
      await expect(svc.act(c, action)).rejects.toMatchObject({ statusCode: 404 });
    }
    await expect(svc.act(a, answer(host, "focus", "unknown"))).rejects.toMatchObject({ code: "INVALID_TARGET" });
    await expect(svc.act(a, { ...answer(host), hp: 0 })).rejects.toMatchObject({ name: "ZodError" });
    await both();
    await expect(svc.act(a, { ...request(), action: "signal", expeditionId: host.id, turn: 1, phase: "find", signal: "hint" }))
      .rejects.toMatchObject({ code: "STALE_TASK" });
    await both();
    await expect(svc.act(a, answer(await current(a), "focus", "west"))).rejects.toMatchObject({ code: "INVALID_TARGET" });
    const stop = leave(host.id);
    expect((await svc.act(b, stop)).expedition!.status).toBe("left");
    expect((await svc.act(b, stop)).expedition!.status).toBe("left");
    await expect(svc.act(a, answer(host))).rejects.toMatchObject({ code: "EXPEDITION_CLOSED" });
    expect((await svc.getLobby(a)).stats.clears).toBe(0);
  });

  it("commits neither player's reward if the second write fails and permits a clean retry", async () => {
    const { host } = await start();
    await both(); await both(); await both(); await both(); await both();
    await svc.act(a, answer(await current(a)));
    const final = answer(await current(b));
    await db.execBatch(`CREATE TRIGGER fail_reward BEFORE INSERT ON expedition_rewards WHEN NEW.user_id = '${b}'
      BEGIN SELECT RAISE(ABORT, 'test fault'); END;`);
    await expect(svc.act(b, final)).rejects.toThrow("test fault");
    expect(await db.query("SELECT * FROM expedition_rewards")).toHaveLength(0);
    expect((await current(b, host.id)).status).toBe("active");
    await db.execBatch("DROP TRIGGER fail_reward");
    await Promise.all([svc.act(b, final), run().act(b, final)]);
    expect((await svc.getLobby(a)).stats.clears).toBe(1);
    expect((await svc.getLobby(b)).stats.clears).toBe(1);
  });

  it("prevents a create racing a join from putting one account in two rooms", async () => {
    const open = (await svc.act(a, create())).expedition!;
    const outcomes = await Promise.allSettled([svc.act(b, join(open.inviteCode!)), run().act(b, create())]);
    expect(outcomes.filter(r => r.status === "fulfilled")).toHaveLength(1);
    const rooms = await db.query("SELECT id FROM expeditions WHERE host_id = ? OR guest_id = ?", [b, b]);
    expect(rooms).toEqual([{ id: (await current(b)).id }]);
  });

  it("keeps earned badges after shared history and receipts are purged", async () => {
    const { end } = await finish(config);
    now += EXPEDITION_RULES.retentionMs;
    await expect(current(a, end.id)).rejects.toMatchObject({ statusCode: 404 });
    await svc.act(c, create());
    expect(await db.query("SELECT * FROM expedition_receipts WHERE expedition_id = ?", [end.id])).toHaveLength(0);
    for (const id of [a, b]) {
      expect(await svc.getLobby(id)).toMatchObject({ recent: [], stats: { clears: 1, badges: ["Twin Cogs"] } });
    }
  });

  it("serializes a fixture reset with pending turns and never strands the other seat", async () => {
    const { host, guest } = await start();
    const pending = svc.act(a, answer(host));
    const reset = seedFixture(db, "empty", b);
    const stale = run().act(b, answer(guest));
    await expect(stale).rejects.toMatchObject({ statusCode: 404 });
    await Promise.all([pending, reset]);
    expect((await svc.getLobby(a)).expedition).toBeNull();
    expect((await svc.act(a, create())).expedition!.status).toBe("open");
  });

  it("charges failed joins, resets the window and never extends idle expiry on polls or signals", async () => {
    for (let i = 0; i < EXPEDITION_RULES.joinAttempts; i++) {
      await expect(svc.act(b, join("00000000"))).rejects.toMatchObject({ statusCode: 404 });
    }
    await expect(svc.act(b, join("00000000"))).rejects.toMatchObject({ statusCode: 429 });
    const open = (await svc.act(a, create())).expedition!;
    now += EXPEDITION_RULES.inviteTtlMs;
    await expect(svc.act(b, join(open.inviteCode!))).rejects.toMatchObject({ statusCode: 404 });
    expect((await current(a, open.id)).status).toBe("expired");
    const { host } = await start();
    now += EXPEDITION_RULES.idleMs - 1;
    await svc.act(b, { ...request(), action: "signal", signal: "ready", turn: 1, phase: "find", expeditionId: host.id });
    await svc.act(a, { ...answer(host), answer: 0 });
    expect((await current(a)).expiresAt).toBe(host.expiresAt);
    now++;
    await expect(svc.act(b, answer(host))).rejects.toMatchObject({ code: "EXPEDITION_CLOSED" });
    expect((await current(a, host.id)).status).toBe("expired");
    now += EXPEDITION_RULES.retentionMs;
    await expect(current(b, host.id)).rejects.toMatchObject({ statusCode: 404 });
    const next = (await svc.act(a, create())).expedition!;
    await expect(current(b, host.id)).rejects.toMatchObject({ statusCode: 404 });
    expect((await svc.act(a, leave(next.id))).expedition!.status).toBe("cancelled");
    await expect(svc.act(b, join(next.inviteCode!))).rejects.toMatchObject({ statusCode: 404 });
  });
});
