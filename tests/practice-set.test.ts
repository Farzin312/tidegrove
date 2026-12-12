import { afterEach, beforeEach, expect, it } from "vitest";
import { CHAPTERS, LEVELS, type StarAction, type StarView } from "@/contracts/starfall";
import { challengeLevel, recordAttempt, type Progress } from "@/domain/learning-turn";
import { atlasChallenge } from "@/domain/atlas-library";
import { assess, library, starfall } from "@/domain/starfall";
import { checkSet, prepareSet, setProblem } from "@/domain/practice-set";
import { openSqliteDb, type DbClient } from "@/storage/db";

let db: DbClient;
let view: StarView;
const player = "test-rehearsal";
const now = Date.UTC(2026, 1, 7);
beforeEach(async () => {
  db = await openSqliteDb(":memory:");
  view = await starfall(db, player, undefined, now);
});
afterEach(async () => { await db.close(); });
async function act(action: StarAction) {
  view = await starfall(db, player, { revision: view.revision, ...action }, now);
}
async function solve() {
  const row = await db.queryOne<{ save_json: string }>("SELECT save_json FROM starfall_profiles WHERE user_id = ?", [player]);
  await act({ action: "check", answer: JSON.parse(row!.save_json).battle.solution.answer });
}
const start = { action: "start", practice: true, timed: false, setSize: 6, topic: "pier" } as const;

it("advances only after two unassisted attempts on the same level, holds with help and steps back after a miss", () => {
  const p: Progress = {};
  const sequence = [true, true, true, true, true, true, false];
  const levels = sequence.map((correct, i) => {
    const level = challengeLevel(p);
    recordAttempt(p, level, correct, i === 2);
    return level;
  });
  expect(levels).toEqual(["foundation", "foundation", "intermediate", "intermediate", "intermediate", "synthesis", "synthesis"]);
  expect(challengeLevel(p)).toBe("intermediate");
  recordAttempt(p, "foundation", true, false);
  expect(challengeLevel(p)).toBe("foundation");
});

it("revisits a miss and a hint after a gap, survives reloads and limits each retry to one", async () => {
  const initial = view.profile;
  await act(start);
  const first = view.battle!.question!.prompt;
  await act({ action: "check", answer: "999" });
  expect(view.battle!.result!.review).toMatchObject({ prompt: first, answer: expect.any(String) });
  await act({ action: "next" });
  const second = view.battle!.question!.prompt;
  await act({ action: "hint" });
  await solve();
  await act({ action: "next" });
  expect(view.battle!.drill?.revisiting).toBe(false);
  await solve();
  view = await starfall(db, player, undefined, now);
  await act({ action: "next" });
  expect(view.battle!.question!.prompt).toBe(first);
  expect(view.battle!.drill?.revisiting).toBe(true);
  expect(JSON.stringify(view)).not.toMatch(/"solution"|"training"|"pending"|"answer"|"explanation"/);
  await solve();
  await act({ action: "next" });
  await solve();
  await act({ action: "next" });
  expect(view.battle!.question!.prompt).toBe(second);
  expect(view.battle!.question!.hint).toBeUndefined();
  await act({ action: "check", answer: "999" });
  for (let i = 0; i < 2; i++) {
    await act({ action: "next" });
    await solve();
  }
  expect(view.battle).toMatchObject({ status: "won", reward: 0, turn: 8,
    drill: { independent: 4, guided: 1, revisits: 2, recovered: 1, answered: 6 } });
  expect(view.profile).toEqual(initial);
  await act({ action: "leave" });
  expect(view.next).toBe("pier");
  expect(view.due).toEqual([]);
});

it("keeps a scheduled review and equipment safe during extra work, with no timer or cross-mode shortcuts", async () => {
  await expect(act({ ...start, timed: true })).rejects.toThrow();
  await expect(act({ ...start, practice: false })).rejects.toThrow();
  await expect(act({ ...start, setSize: 500 as 3 })).rejects.toThrow();
  await act({ action: "start", topic: "pier", timed: false, practice: true });
  for (let i = 0; i < 3; i++) {
    if (i) await act({ action: "next" });
    await solve();
  }
  const earned = structuredClone(view.profile);
  await act(start);
  await expect(act({ action: "cast", spell: "bolt", answer: "2" })).rejects.toThrow();
  await act({ action: "check", answer: "999" });
  await act({ action: "leave" });
  expect(view.profile).toEqual(earned);
  expect(earned.skills.pier.interval).toBe(1);
});

it("covers every skill in long sets and continues to rotate real examples at a fixed pace", async () => {
  const topics = [...CHAPTERS, ...library];
  for (const entry of topics) {
    const topic = entry.id;
    const lesson = "count" in entry ? entry : undefined;
    await act({ ...start, topic, setSize: 12 });
    const run = view.battle!;
    expect(run.guardian).toBeUndefined();
    expect(run.question!.level, topic).toBe("foundation");
    prepareSet(run, 12);
    for (let i = 0; i < 12; i++) {
      const item = setProblem(run, lesson, i * 13 + 4);
      if (!assess(item, item.answer)) throw Error(topic);
      checkSet(run, item, true, false);
    }
    expect(run.status).toBe("won");
    await act({ action: "leave" });
    if (lesson) for (const level of LEVELS) {
      const first = atlasChallenge(topic.slice(6), level, 1, [], true);
      const second = atlasChallenge(topic.slice(6), level, 1, [first.index], true);
      expect(second.index, topic).not.toBe(first.index);
      if (level !== "synthesis") expect(second.question.level).toBe(level);
      else expect(second.question.level).not.toBe("foundation");
    }
  }
  expect(view.profile.skills).toEqual({});
});

it("keeps a lone Stretch example out of rotation until its scheduled retry", async () => {
  await act({ ...start, topic: "atlas:voltage-and-flow", pace: "synthesis" });
  const original = view.battle!.question!;
  expect(original.level).toBe("synthesis");
  await act({ action: "hint" });
  await solve();
  for (let turn = 2; turn <= 5; turn++) {
    await act({ action: "next" });
    expect(view.battle!.drill!.revisiting).toBe(turn === 4);
    expect(view.battle!.question!.prompt === original.prompt).toBe(turn === 4);
    await solve();
  }
});

it.each([true, false])("pauses and restores a live solo turn, quiet mode %s", async practice => {
  const topic = "atlas:voltage-and-flow";
  await act({ action: "start", timed: false, topic, practice });
  const original = structuredClone(view.battle);
  await act({ ...start, topic, setSize: 3, pace: "foundation", pause: true });
  expect(view.battle!.drill?.resume).toBe(original!.title);
  expect(view).not.toHaveProperty("paused");
  await expect(act({ ...start, pause: true })).rejects.toThrow();
  for (let i = 0; i < 3; i++) {
    if (i) await act({ action: "next" });
    expect(view.battle!.question!.prompt).not.toBe(original!.question!.prompt);
    await solve();
  }
  expect(view.battle!.status).toBe("won");
  await expect(act({ action: "plan", topics: ["pier"] })).rejects.toThrow(/saved quest/);
  await expect(act({ action: "start", topic: "pier", timed: false })).rejects.toThrow();
  view = await starfall(db, player, undefined, now);
  await act({ action: "leave" });
  expect(view.battle).toEqual(original);
  expect(view.profile.skills).toEqual({});
  expect(view.profile.xp).toBe(0);
  const row = await db.queryOne<{ save_json: string }>("SELECT save_json FROM starfall_profiles WHERE user_id = ?", [player]);
  const answer = JSON.parse(row!.save_json).battle.solution.answer;
  await act(practice ? { action: "check", answer } : { action: "cast", spell: "ward", answer });
  expect(view.battle?.result?.correct).toBe(true);
});

it("restores the exact feedback after a detour to an earlier skill and never stops the clock", async () => {
  await act({ action: "start", topic: "keeper", timed: false, practice: true });
  await act({ action: "check", answer: "999" });
  const before = structuredClone(view);
  await act({ ...start, pause: true });
  await act({ action: "hint" });
  await act({ action: "leave" });
  expect(view.battle).toEqual(before.battle);
  expect(view.profile).toEqual(before.profile);
  await act({ action: "leave" });
  await act({ action: "start", topic: "pier", timed: true });
  const deadline = view.battle!.deadline;
  await expect(act({ ...start, pause: true })).rejects.toThrow(/untimed/);
  expect((await starfall(db, player, undefined, now)).battle!.deadline).toBe(deadline);
});
