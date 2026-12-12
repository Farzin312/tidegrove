import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { completeCanopy, crownMap, focusForGrowth, memoryPlant, orchard, treeGrowth } from "@/contracts/remembering-tree";
import { CHAPTERS, LEVELS, type StarAction, type StarView } from "@/contracts/starfall";
import { atlasChallenge, atlasLessons } from "@/domain/atlas-library";
import { GardenService, HUMAN_ACTOR } from "@/domain/garden-service";
import { numericEntry } from "@/contracts/numeric-entry";
import { slipNote } from "@/domain/instrument-kit";
import { assess, library, starfall, studyBrief } from "@/domain/starfall";
import { openSqliteDb, type DbClient } from "@/storage/db";

let db: DbClient;
const user = "classroom";
const today = Date.UTC(2026, 10, 12);
const tomorrow = today + 86_400_000;
let view: StarView;

beforeEach(async () => {
  db = await openSqliteDb(":memory:");
  view = await starfall(db, user, undefined, today);
});
afterEach(async () => { await db.close(); });

async function act(action: StarAction, now = today) {
  view = await starfall(db, user, { ...action, revision: view.revision }, now);
}
async function correct() {
  const row = await db.queryOne<{ save_json: string }>("SELECT save_json FROM starfall_profiles WHERE user_id = ?", [user]);
  return JSON.parse(row!.save_json).battle.solution.answer as string;
}
async function olderSave(syllabus: string[], skills = ["pier"]) {
  const profile = { ...view.profile, syllabus };
  for (const id of skills) profile.skills[id] = { attempts: 8, solved: 8, wins: 3, due: tomorrow, interval: 4 };
  const json = JSON.stringify({ profile, battle: null });
  await db.execute("INSERT INTO starfall_profiles (user_id,revision,save_json) VALUES (?,1,?)", [user, json]);
  view = await starfall(db, user, undefined, today);
}

describe("Fresh questions and persistent discovery", () => {
  it("opens the Atlas when a custom path is finished and keeps an active trial accessible", async () => {
    await olderSave(["pier"]);
    expect(await studyBrief(db, user, true)).toMatchObject({
      objective: "Path complete", objectivePage: "atlas", destination: "/world#starfall/atlas",
    });
    await act({ action: "start", topic: "pier", timed: false });
    expect(await studyBrief(db, user, true)).toMatchObject({
      objectivePage: "story", resume: "Resume battle", destination: "/world#starfall",
    });
    expect(await studyBrief(db, user)).not.toHaveProperty("objectivePage");
  });

  it("takes a finished island to the tree even with reviews waiting", async () => {
    await olderSave([], [...CHAPTERS, ...library].map(item => item.id));
    expect(await studyBrief(db, user, true)).toMatchObject({
      objective: "Remembering Tree", objectivePage: "tree", destination: "/world#starfall/tree",
    });
  });

  it("requires each current branch for Nell’s letter and tolerates legacy records without dates", async () => {
    const ids = [...CHAPTERS, ...library].map(item => item.id);
    await olderSave(["pier"], [...ids.slice(0, -1), "atlas:retired"]);
    const profile = view.profile;
    expect(completeCanopy(profile, library)).toBe(false);
    profile.skills[ids.at(-1)!] = profile.skills["atlas:retired"];
    expect(completeCanopy(profile, library)).toBe(true);
    expect(completeCanopy(profile, [])).toBe(false);
    expect(completeCanopy(profile, [...library, { ...library[0], id: "atlas:read-only", count: 0 }])).toBe(true);
  });

  it("uses every available exercise once before repeating at any difficulty", () => {
    for (const lesson of atlasLessons) for (const level of LEVELS) {
      const used: number[] = [];
      for (let i = 0; i < lesson.count; i++) used.push(atlasChallenge(lesson.id, level, 7, used).index);
      expect(new Set(used).size, lesson.id + " · " + level).toBe(lesson.count);
      expect(atlasChallenge(lesson.id, level, 3, used).index).toBe(used[0]);
    }
  });

  it("rotates a small Stretch bank across a reload and the first scheduled review", async () => {
    const topic = "atlas:voltage-and-flow";
    const prompts = new Set<string>();
    for (const now of [today, tomorrow]) {
      await act({ action: "start", topic, pace: "synthesis", timed: false, practice: true }, now);
      for (let turn = 0; turn < 3; turn++) {
        if (turn) await act({ action: "next" }, now);
        view = await starfall(db, user, undefined, now);
        expect(view).not.toHaveProperty("recent");
        expect(view.battle).not.toHaveProperty("used");
        prompts.add(view.battle!.question!.prompt);
        await act({ action: "check", answer: await correct() }, now);
      }
    }
    expect(prompts.size).toBe(6);
    expect(view.profile.skills[topic]).toMatchObject({ interval: 2, wins: 2, firstBloomAt: tomorrow });
  });

  it("retains old blooms and valid path items and falls back when the last skill was retired", async () => {
    await olderSave(["atlas:archived-in-2022"]);
    expect(view.profile.syllabus).toEqual([]);
    expect(view.next).toBe("keeper");
    expect(treeGrowth(view.profile).blooms).toBe(1);
    await act({ action: "start", topic: "pier", practice: true, timed: false });
    await act({ action: "check", answer: "9999" });
    expect(view.profile.skills.pier).toMatchObject({ interval: 0, bestInterval: 4 });
    expect(treeGrowth(view.profile).blooms).toBe(1);
  });

  it("keeps early guided practice independent of the next scheduled review", async () => {
    await olderSave(["pier", "atlas:retired", "wings"]);
    expect(view.profile.syllabus).toEqual(["pier", "wings"]);
    await act({ action: "start", topic: "pier", timed: false, practice: true });
    for (let i = 0; i < 3; i++) {
      if (i) await act({ action: "next" });
      await act({ action: "hint" });
      await act({ action: "check", answer: await correct() });
    }
    expect(view.battle?.status).toBe("won");
    expect(view.profile.skills.pier).toMatchObject({ interval: 4, due: tomorrow });
    expect(view.due).toEqual([]);
    expect(view.profile.xp).toBe(0);
  });

  it("carries the equipped companion into vaults and keeps the original one through a wardrobe change", async () => {
    await olderSave([], ["bells", "wings"]);
    const service = new GardenService(db, user);
    await service.updateSanctuarySettings({ wayfarer: { familiar: "pip" } });
    view = await service.adventure(HUMAN_ACTOR, { action: "explore", passage: "cistern", path: "fall", practice: false, revision: view.revision });
    expect(view.battle?.familiar).toBe("pip");
    await service.updateSanctuarySettings({ wayfarer: { familiar: "bramble" } });
    expect((await service.adventure(HUMAN_ACTOR)).battle?.familiar).toBe("pip");
  });

  it("requires the third task even with a high damage spell", async () => {
    await olderSave([], ["bells"]);
    await act({ action: "start", topic: "bells", timed: false });
    for (let turn = 0; turn < 2; turn++) {
      if (turn) await act({ action: "next" });
      await act({ action: "cast", spell: "bolt", answer: await correct() });
    }
    expect(view.battle?.status).toBe("playing");
    expect(view.battle?.enemyHp).toBeGreaterThanOrEqual(1);
  });

  it("keeps physical growth attached to the right lessons and fruit after picking, sharing and reviewing", async () => {
    const late = { attempts: 4, solved: 4, wins: 1, interval: 1, bestInterval: 1, due: tomorrow, firstWinAt: today - 100 };
    const early = { ...late, bestInterval: 2, firstWinAt: today - 500, firstBloomAt: today - 250 };
    const record = { clears: 1, best: 3, independent: true };
    const profile = {
      ...view.profile, skills: { keeper: late, pier: early, bells: { ...late, firstWinAt: today - 300 } },
      ferryWorks: { gears: { ...record, firstAt: today - 5 }, program: { ...record, firstAt: today - 10 } },
    };
    await db.execute("INSERT INTO starfall_profiles (user_id,revision,save_json) VALUES (?,1,?)",
      [user, JSON.stringify({ profile, battle: null })]);
    view = await starfall(db, user, undefined, today);
    const before = crownMap(view.profile);
    expect(before.leaves).toEqual(["pier", "bells", "keeper"]);
    expect(focusForGrowth(before, "lesson-blooms", 0)).toEqual({ lesson: "pier" });
    expect(focusForGrowth(before, "lesson-leaves", 1)).toEqual({ lesson: "bells" });
    const fruit = "works:program";
    expect(focusForGrowth(before, "ripe-pears", 0)).toEqual({ fruit, lesson: "pier" });
    await act({ action: "harvest", fruit });
    const picked = crownMap(view.profile);
    expect(picked.pears).toEqual([before.pears[1]]);
    expect(focusForGrowth(picked, "ripe-pears", 0)?.fruit).toBe("works:gears");
    expect(picked.basket).toBe(1);
    await act({ action: "share", fruit, guest: "pip" });
    const plant = () => memoryPlant(view.profile, orchard(view.profile).find(item => item.id === fruit)!);
    const revisit = async (topic: string, now: number) => {
      await act({ action: "start", topic, timed: false, practice: true }, now);
      for (let i = 0; i < 3; i++) {
        if (i) await act({ action: "next" }, now);
        await act({ action: "check", answer: await correct() }, now);
      }
      view = await starfall(db, user, undefined, now);
    };
    await revisit("pier", today + 5);
    await revisit("bells", tomorrow);
    expect(plant()).toMatchObject({ stage: "seed", recalled: [] });
    await revisit("pier", tomorrow);
    await revisit("pier", tomorrow + 1);
    expect(plant()).toMatchObject({ stage: "sprout", recalled: ["pier"] });
    await revisit("keeper", tomorrow + 5);
    expect(plant()).toMatchObject({ stage: "bloom", recalled: ["pier", "keeper"] });
    expect(crownMap(view.profile)).toMatchObject({ leaves: before.leaves, basket: 0, flowers: 1, pears: picked.pears });
  });

  it("accepts grouped whole numbers, a decimal comma, an exponent and the printed minus sign", () => {
    const item = { prompt: "", answer: "1500", choices: [], explanation: "", hint: "", slips: { "1000": "One row left." } };
    expect(assess(item, "1,500")).toBe(true);
    expect(assess(item, "1,500.0")).toBe(true);
    expect(assess(item, "1,5e3")).toBe(true);
    expect(numericEntry("−12,345,678.5")).toBe("-12345678.5");
    expect(numericEntry("0,500")).toBe("0.500");
    expect(assess({ ...item, answer: "0.5" }, "0,500")).toBe(true);
    expect(slipNote(item, "1,000")).toBe("One row left.");
    expect(() => assess(item, "1,2,3")).toThrow();
  });
});
