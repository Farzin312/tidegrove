import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CHAPTERS, LEVELS, type StarAction, type StarProfile, type StarView, type Trial } from "@/contracts/starfall";
import { GUESTS, orchard, treeGrowth } from "@/contracts/remembering-tree";
import { REALM_ARCS } from "@/contracts/realm-arcs";
import { VAULTS, passageTopics, passageReady, type PassageRun } from "@/contracts/passages";
import { brassTile, passageQuestion, planPassage } from "@/domain/passages";
import { library, starfall, studyBrief } from "@/domain/starfall";
import { openSqliteDb, type DbClient } from "@/storage/db";

let db: DbClient;
let view: StarView;
const player = "test-keeper";
let now: number;

beforeEach(async () => {
  now = Date.UTC(2026, 6, 20);
  db = await openSqliteDb(":memory:");
  view = await starfall(db, player, undefined, now);
});
afterEach(async () => { await db.close(); });

async function act(input: StarAction) {
  view = await starfall(db, player, { ...input, revision: view.revision }, now);
}
async function reload() {
  const previous = view;
  view = await starfall(db, player, undefined, now);
  expect(JSON.parse(JSON.stringify(view))).toEqual(JSON.parse(JSON.stringify(previous)));
}
async function answer(value?: string) {
  const row = await db.queryOne<{ save_json: string }>("SELECT save_json FROM starfall_profiles WHERE user_id = ?", [player]);
  const stored = JSON.parse(row!.save_json).battle;
  expect(view.battle).not.toHaveProperty("solution");
  expect(view.battle?.question).not.toHaveProperty("answer");
  const correct: string = stored.solution.answer;
  const answer = value ?? correct;
  await act(view.battle?.practice ? { action: "check", answer } : { action: "cast", answer, spell: "ward" });
  return correct;
}

async function light(topic: string) {
  await act({ action: "start", topic, timed: false, practice: true });
  for (let j = 0; j < 3; j++) {
    if (j) await act({ action: "next" });
    await answer();
  }
  expect(view.battle?.status).toBe("won");
}

async function openAll() {
  const profile: StarProfile = {
    relic: "shell", xp: 34800, syllabus: ["pier", "program"],
    skills: Object.fromEntries([...CHAPTERS, ...library].map(({ id }) => [id,
      { attempts: 5, solved: 5, wins: 1, interval: 2, bestInterval: 2, due: now + 1000 }])),
  };
  await db.execute("INSERT INTO starfall_profiles (user_id, revision, save_json) VALUES (?,1,?)",
    [player, JSON.stringify({ profile, battle: null })]);
  view = await starfall(db, player, undefined, now);
}
async function clear(passage: string, practice: boolean, path: "rise" | "fall", mistakes = false) {
  await act({ action: "explore", passage, practice, path });
  for (let step = 0; step < 5; step++) {
    if (step) await act({ action: "next", pace: LEVELS[step % LEVELS.length] });
    expect(view.battle?.passage?.step).toBe(step);
    if (mistakes && step === 3) {
      await act({ action: "hint" });
      const marks = view.battle!.passage!.readings;
      await answer("99999");
      expect(view.battle?.result?.correct).toBe(false);
      await reload();
      await act({ action: "next" });
      expect(view.battle?.passage?.step).toBe(step);
      expect(view.battle?.passage?.readings).toEqual(marks);
    }
    const solution = await answer();
    if (step >= 3) expect(Number(solution)).toBeGreaterThanOrEqual(0);
    expect(view.battle?.result?.correct).toBe(true);
    expect(view.battle?.status).toBe(step === 4 ? "won" : "playing");
    if (mistakes) await reload();
  }
  expect(view.battle?.reward).toBe(0);
}

describe("After the first crossing", () => {
  it("maps solved readings to a repeating brass dial and records lock skills separately", async () => {
    const read = (answer: string) => brassTile({ answer, explanation: "", prompt: "", hint: "", choices: [] });
    expect(["0", "1", "2", "6", "7", "-8.5", "ten", "one two"].map(read)).toEqual([5, 6, 2, 6, 2, 3, 3, 6]);
    await openAll();
    for (const id of Object.keys(VAULTS)) {
      const run = (path: "rise" | "fall") => planPassage(view.profile, library, { action: "explore", passage: id, path, practice: true });
      expect(run("rise").skills[0]).not.toEqual(run("fall").skills[0]);
    }
    await clear("cistern", true, "fall");
    expect(view.profile.worksSkills).toMatchObject({
      wings: { attempts: 2 }, bells: { attempts: 1 }, "cistern/lock-4": { attempts: 1 }, "cistern/lock-5": { attempts: 1 },
    });
  });

  it("changes both linked locks on the opposite tide and carries old cistern saves forward", () => {
    for (const level of LEVELS) for (let a = 2; a <= 6; a++) for (let b = 2; b <= 6; b++) for (let c = 2; c <= 6; c++) {
      const solve = (id: string, path: PassageRun["path"], old?: number) => {
        const passage: PassageRun = { id, path, readings: [a, b, c], skills: [], attempts: 0, assisted: false, step: 3 };
        const answer = () => Number(passageQuestion({ passage } as Trial, undefined, level, 3).answer);
        const first = old ?? answer();
        passage.readings.push(first);
        passage.step = 4;
        return [first, answer()];
      };
      for (const id of Object.keys(VAULTS)) {
        const up = solve(id, "rise"), down = solve(id, "fall");
        expect(up[0]).not.toEqual(down[0]);
        expect(up[1]).not.toEqual(down[1]);
        expect([...up, ...down].every(n => Number.isInteger(n) && n > 0)).toBe(true);
      }
      const previous = solve("cistern", "fall", a * b * c);
      expect(Number.isInteger(previous[1]) && previous[1] <= previous[0]).toBe(true);
    }
  });

  it("keeps every step through a reload and records a single harvest across opposite routes", async () => {
    const start = { action: "explore", passage: "cistern", practice: false, path: "fall" } as const;
    await expect(act(start)).rejects.toMatchObject({ statusCode: 409 });
    await light("bells");
    await expect(act(start)).rejects.toThrow(/branch/);
    await light("wings");
    const { skills, bonds, xp } = view.profile;
    await clear("cistern", true, "rise", true);
    expect(view.profile.passages?.cistern).toMatchObject({ clears: 1, unaided: false, best: 6, firstAt: now });
    const initial = orchard(view.profile);
    expect(initial).toHaveLength(1);
    expect(initial[0].skills).toEqual(["bells", "wings"]);
    now += 91 * 86400000;
    await clear("cistern", false, "fall");
    expect(view.profile.passages?.cistern).toMatchObject({ clears: 2, unaided: true, best: 5 });
    expect(orchard(view.profile)).toEqual(initial);
    expect(view.profile).toMatchObject({ skills, bonds, xp });
    expect(view.due).toEqual(["bells", "wings"]);
    expect(view.profile.worksSkills?.bells.attempts).toBeGreaterThan(0);
  });
  it("rejects incomplete, invented, stale or repeated harvesting, even while a trial is parked", async () => {
    await light("crown");
    await light("tides");
    const pick = { action: "harvest", fruit: "clock" } as const;
    const share = { action: "share", fruit: "clock", guest: "pip" } as const;
    await expect(act(pick)).rejects.toThrow(/ripened/);
    for (const id of ["", "constructor", "__proto__", "realm:toString", "realm:foo", "works:gears"]) {
      await expect(act({ ...pick, fruit: id })).rejects.toThrow();
      await expect(act({ action: "explore", passage: id, path: "rise", practice: true })).rejects.toThrow();
    }
    await clear("clock", false, "fall", true);
    await expect(act(share)).rejects.toThrow(/cottage/);
    await act({ action: "start", topic: "pier", timed: false, practice: true });
    const prior = view;
    expect(treeGrowth(view.profile).fruit).toBe(1);
    const body = { ...pick, revision: prior.revision };
    const race = await Promise.allSettled([starfall(db, player, body, now), starfall(db, player, body, now)]);
    expect(race.filter(r => r.status === "fulfilled")).toHaveLength(1);
    view = await starfall(db, player, undefined, now);
    expect(treeGrowth(view.profile).fruit).toBe(0);
    expect(view.profile.basket).toEqual({ clock: { pickedAt: now } });
    await expect(act(pick)).rejects.toThrow(/already/);
    await expect(starfall(db, player, { ...share, guest: "outsider", revision: view.revision }, now)).rejects.toThrow();
    await act(share);
    await expect(act({ ...share, guest: "barnaby" })).rejects.toThrow(/already/);
    expect(view.profile.basket?.clock).toEqual({ pickedAt: now, guest: "pip", sharedAt: now });
    expect(view.battle).toEqual(prior.battle);
    expect(view.profile.skills).toEqual(prior.profile.skills);
    expect(view.profile.bonds).toEqual(prior.profile.bonds);
    expect(view.profile.xp).toBe(prior.profile.xp);
    expect((await starfall(db, "visitor")).profile.basket).toBeUndefined();
    expect(await studyBrief(db, player)).not.toHaveProperty("basket");
    await answer();
    expect(view.battle?.practice?.solved).toBe(1);
    await reload();
  });
  it("records first wins, independent delayed blooms, and later visits without moving earlier dates", async () => {
    const first = now;
    await light("tides");
    expect(view.profile.skills.tides.firstWinAt).toBe(first);
    expect(view.profile.skills.tides.firstBloomAt).toBeUndefined();
    now += 100;
    await light("tides");
    expect(treeGrowth(view.profile).blooms).toBe(0);
    now += 86400000;
    const review = now;
    await light("tides");
    now += 86400000 * 3;
    await light("tides");
    expect(view.profile.skills.tides).toMatchObject({ firstWinAt: first, firstBloomAt: review, lastWinAt: now, interval: 4 });
    expect(treeGrowth(view.profile)).toMatchObject({ leaves: 1, blooms: 1 });
  });
  it("opens all 34 later dungeons, rotates realm reviews, and isolates every route from all 348 skills", async () => {
    await openAll();
    const ids = [...Object.keys(VAULTS), ...Object.keys(REALM_ARCS).map(name => "realm:" + name)];
    expect(ids).toHaveLength(34);
    const { skills, xp, syllabus } = view.profile;
    for (const [i, id] of ids.entries()) {
      expect(passageReady(id, view.profile, library)).toBe(true);
      await clear(id, i % 2 === 0, i % 3 ? "fall" : "rise");
      const details = view.profile.passages![id];
      expect(details.skills.length).toBeGreaterThanOrEqual(2);
      expect(details.skills.every(name => passageTopics(id, library).includes(name))).toBe(true);
    }
    expect(view.profile).toMatchObject({ skills, xp, syllabus });
    expect(treeGrowth(view.profile)).toEqual({ leaves: 348, blooms: 348, fruit: 34, compass: false });
    const realm = "realm:Living Math";
    const first = view.profile.passages![realm];
    await act({ action: "explore", practice: false, passage: realm, path: "rise" });
    expect(view.battle!.passage?.skills.every(id => !first.skills.includes(id))).toBe(true);
    await expect(act({ action: "explore", practice: true, passage: realm, path: "fall" })).rejects.toThrow(/leave/);
    await expect(act({ action: "next", route: "gears" })).rejects.toThrow();
    await act({ action: "leave" });
    for (const guest of Object.keys(GUESTS) as Array<keyof typeof GUESTS>) {
      const id = orchard(view.profile).find(item => !item.keepsake)!.id;
      await act({ action: "harvest", fruit: id });
      await act({ action: "share", fruit: id, guest });
    }
    expect(treeGrowth(view.profile).fruit).toBe(30);
  }, 30000);
});
