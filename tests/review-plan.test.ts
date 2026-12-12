import { afterEach, beforeEach, expect, it } from "vitest";
import { reviewPlan } from "@/contracts/review-plan";
import { starCommand, type Skill, type StarAction, type StarView } from "@/contracts/starfall";
import { starfall } from "@/domain/starfall";
import { openSqliteDb, type DbClient } from "@/storage/db";

const player = "review-learner";
const day = 86_400_000;
const today = Date.UTC(2026, 1, 7);
const start = { action: "start", topic: "pier", practice: true, timed: false } as const;
const review = { action: "review", topic: "pier", preference: "rest" } as const;
let db: DbClient;
let view: StarView;
let now: number;

beforeEach(async () => {
  db = await openSqliteDb(":memory:");
  now = today;
  view = await starfall(db, player, undefined, now);
});
afterEach(async () => { await db.close(); });

async function act(action: StarAction) {
  view = await starfall(db, player, { revision: view.revision, ...action }, now);
}
async function load(skills: Record<string, Skill>, syllabus: string[] = []) {
  const profile = { ...view.profile, skills, syllabus };
  await db.execute("INSERT INTO starfall_profiles (user_id, revision, save_json) VALUES (?, 1, ?)",
    [player, JSON.stringify({ profile, battle: null })]);
  view = await starfall(db, player, undefined, now);
}
const mastered: Skill = { attempts: 12, solved: 12, wins: 4, interval: 8, bestInterval: 8, due: today };
const plan = () => reviewPlan(view.profile, "pier", now);

async function win(guided = false) {
  await act(start);
  for (let turn = 0; turn < 3; turn++) {
    if (turn) await act({ action: "next" });
    if (guided) await act({ action: "hint" });
    const board = view.battle!.question!.interaction;
    if (board?.kind !== "ferry") throw Error("Expected a lantern count");
    const lamps = board.mode === "join" ? board.total - board.reserved : board.total - board.occupied;
    await act({ action: "check", answer: String(lamps) });
  }
  expect(view.battle!.status).toBe("won");
  return view.battle!.reward;
}

it("restricts preferences to playable topics and this player's current revision", async () => {
  const command = { ...review, revision: 0 };
  for (const extra of [{ bonus: 25 }, { due: now }, { preference: "skip" }, { topic: "" }]) {
    expect(starCommand.safeParse({ ...command, ...extra }).success).toBe(false);
  }
  for (const topic of ["__proto__", "constructor", "atlas:retired"]) {
    await expect(act({ ...review, topic })).rejects.toThrow(/playable/);
  }
  await act(review);
  expect(view.next).toBe("pier");
  await expect(starfall(db, player, command, now)).rejects.toThrow(/moved on/);
  expect((await starfall(db, "another-player", undefined, now)).profile.reviewPreferences).toBeUndefined();
  await act({ ...review, topic: "atlas:voltage-and-flow", preference: "stretch" });
  await act({ ...review, preference: "adaptive" });
  expect(view.profile.reviewPreferences).toEqual({ "atlas:voltage-and-flow": "stretch" });
  expect(view.profile.skills).toEqual({});
});

it("snoozes only reminders and lets a voluntary review earn its scheduled reward once", async () => {
  expect(plan()).toMatchObject({ preference: "adaptive", ready: false, nextAt: null, bonus: 100 });
  expect(await win()).toBe(100);
  const earned = structuredClone(view.profile);
  now += day - 1;
  expect(plan()).toMatchObject({ ready: false, nextAt: now + 1, bonus: 0 });
  await act(review);
  now++;
  view = await starfall(db, player, undefined, now);
  expect(view.due).toEqual([]);
  expect(plan()).toMatchObject({ preference: "rest", ready: false, nextAt: now, bonus: 25 });
  await act({ ...review, preference: "adaptive" });
  expect(view.profile).toEqual(earned);
  expect(view.due).toEqual(["pier"]);
  await act(review);
  expect(await win()).toBe(25);
  await act({ ...review, preference: "adaptive" });
  expect(plan()).toMatchObject({ ready: false, nextAt: now + 2 * day, bonus: 0 });
  expect(await win()).toBe(0);
  expect(view.profile.xp).toBe(125);
  expect(view.profile.bonds?.sproutling).toBe(2);
});

it("keeps earned dates and ranks when switching support on and off", async () => {
  await load({ pier: { ...mastered, due: today + day } });
  await act({ ...start, setSize: 3 });
  expect(view.battle?.question?.level).toBe("intermediate");
  await act({ action: "leave" });
  await act({ ...review, preference: "support" });
  expect(plan()).toMatchObject({ pace: "foundation", nextAt: today + day, bonus: 0 });
  expect(await win()).toBe(0);
  expect(view.profile.skills.pier.interval).toBe(8);
  now += day;
  expect(await win()).toBe(25);
  expect(view.profile.skills.pier).toMatchObject({ interval: 2, bestInterval: 8, due: now + 2 * day });
  await act({ ...review, preference: "adaptive" });
  now += 2 * day;
  expect(await win()).toBe(25);
  expect(view.profile.skills.pier).toMatchObject({ interval: 4, bestInterval: 8, due: now + 4 * day });
});

it("keeps rotating foundation examples when a learner chooses support after mastering an Atlas skill", async () => {
  const topic = "atlas:voltage-and-flow";
  await load({ [topic]: { ...mastered, lastLevel: "synthesis" } });
  await act({ ...review, topic, preference: "support" });
  const prompts = new Set<string>();
  for (let i = 0; i < 10; i++) {
    await act({ ...start, topic });
    expect(view.battle?.question?.level).toBe("foundation");
    prompts.add(view.battle!.question!.prompt);
    await act({ action: "leave" });
  }
  expect(prompts.size).toBeGreaterThan(1);
  expect(view.profile.skills[topic].lastLevel).toBe("synthesis");
});

it("offers stretch, eases off after a miss and keeps manual pace available throughout", async () => {
  await act({ ...review, preference: "stretch" });
  await act(start);
  expect(view.battle?.question?.level).toBe("synthesis");
  await act({ action: "check", answer: "999" });
  await act({ action: "leave" });
  expect(plan()).toMatchObject({ pace: "adaptive", preference: "stretch", ready: true, bonus: 100 });
  await act(start);
  expect(view.battle?.question?.level).toBe("intermediate");
  await act({ action: "leave" });
  await act({ ...start, pace: "foundation" });
  expect(view.battle?.question?.level).toBe("foundation");
});

it("reserves repeat XP for an independent scheduled win, including after a rebuild", async () => {
  await load({ pier: mastered });
  expect(await win(true)).toBe(0);
  expect(plan()).toMatchObject({ ready: true, bonus: 25 });
  await act(start);
  await act({ action: "check", answer: "999" });
  await act({ action: "leave" });
  expect(plan()).toMatchObject({ ready: true, bonus: 0 });
  expect(await win()).toBe(0);
  expect(view.profile.skills.pier).toMatchObject({ interval: 1, bestInterval: 8, due: now + day });
  now += day;
  expect(await win()).toBe(25);
});

it("gives recent difficulties priority within the path, without starving older reviews", async () => {
  const syllabus = ["pier", "stars", "gears", "keeper", "bells", "wings"];
  await load({
    pier: mastered, stars: { ...mastered, due: now - 4 * day }, gears: { ...mastered, due: now + 1 },
    keeper: { ...mastered, recent: ["guided"] }, bells: { ...mastered, interval: 0, recent: ["miss", "solved"] },
    wings: mastered, crown: { ...mastered, due: now - 8 * day },
  }, syllabus);
  expect(view.due).toEqual(["stars", "bells", "keeper", "pier", "wings"]);
  await act({ ...review, topic: "bells" });
  expect(view.due).toEqual(["stars", "keeper", "pier", "wings"]);
  expect(view.profile.syllabus).toEqual(syllabus);
});

it("starts a first set from story evidence, then follows its own history across a pause", async () => {
  await load({ pier: { ...mastered, lastLevel: "intermediate", unaidedAtLevel: 2, recent: ["solved", "solved"] } });
  const profile = structuredClone(view.profile);
  await act(start);
  const saved = structuredClone(view.battle);
  const set = { ...start, setSize: 3 } as const;
  await act({ ...set, pause: true });
  expect(view.battle?.question?.level).toBe("synthesis");
  expect(view.battle?.question?.prompt).not.toBe(saved?.question?.prompt);
  expect(JSON.stringify(view)).not.toMatch(/"solution"|"training"|"answer"|"paused"/);
  await act({ action: "check", answer: "999" });
  await act({ action: "leave" });
  expect(view.battle).toEqual(saved);
  await act({ ...set, pause: true });
  expect(view.battle?.question?.level).toBe("intermediate");
  expect(view.profile).toEqual(profile);
  expect(view.due).toEqual(["pier"]);
});
