import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type StarAction, type StarView } from "@/contracts/starfall";
import { starfall, studyBrief } from "@/domain/starfall";
import { GardenService, HUMAN_ACTOR } from "@/domain/garden-service";
import { worksQuestion } from "@/domain/ferry-works";
import { skiffChest } from "@/domain/skiff-chest";
import { treeGrowth } from "@/contracts/remembering-tree";
import { openSqliteDb, type DbClient } from "@/storage/db";

let db: DbClient;
let view: StarView;
const user = "miller";
const refresh = async () => { view = await starfall(db, user); };
const act = async (input: StarAction) => {
  view = await starfall(db, user, { ...input, revision: view.revision });
};
const solve = async (attempt?: string) => {
  const row = await db.queryOne<{ save_json: string }>("SELECT save_json FROM starfall_profiles WHERE user_id = ?", [user]);
  const answer = attempt ?? JSON.parse(row!.save_json).battle.solution.answer;
  await act(view.battle?.practice ? { action: "check", answer } : { action: "cast", spell: "ward", answer });
};
beforeEach(async () => {
  db = await openSqliteDb(":memory:");
  await refresh();
});
afterEach(async () => { await db.close(); });

async function unlock() {
  for (const topic of ["pier", "keeper"]) {
    await act({ action: "start", topic, timed: false, practice: true });
    for (let i = 0; i < 3; i++) {
      if (i) await act({ action: "next" });
      await solve();
    }
  }
}

describe("The sunken ferry works", () => {
  it("takes the equipped familiar into the works and keeps it through a wardrobe change", async () => {
    const service = new GardenService(db, user);
    await unlock();
    await service.updateSanctuarySettings({ wayfarer: { familiar: "pip" } });
    view = await service.adventure(HUMAN_ACTOR, { action: "descend", practice: false, revision: view.revision });
    expect(view.battle?.familiar).toBe("pip");
    await service.updateSanctuarySettings({ wayfarer: { familiar: "barnaby" } });
    await solve();
    await act({ action: "next", route: "gears" });
    expect((await service.adventure(HUMAN_ACTOR)).battle?.familiar).toBe("pip");
  });

  it("tracks a missed lift prediction separately and retries it after reload", async () => {
    await unlock();
    await act({ action: "descend", practice: true });
    await solve();
    await act({ action: "next", route: "program" });
    await solve();
    const keeper = view.profile.skills.keeper;
    await act({ action: "next" });
    await solve("999");
    await refresh();
    expect(view.profile.skills.keeper).toEqual(keeper);
    expect(view.profile.worksSkills?.program.recent).toEqual(["solved", "miss"]);
    expect(view.due).not.toContain("program");
    await act({ action: "next" });
    expect(view.battle?.question?.prompt).toContain("relay runs");
    await solve();
    expect(view.profile.worksSkills?.program.recent).toEqual(["solved", "miss", "solved"]);
  });

  it("gates entry, disallows shortcuts, rejects stale answers and keeps an abandoned run unscored", async () => {
    await expect(act({ action: "descend", practice: true })).rejects.toThrow(/ticket/);
    await unlock();
    await act({ action: "descend", practice: false });
    await expect(act({ action: "start", topic: "pier", timed: false })).rejects.toThrow(/leave/);
    const old = view.revision;
    await solve("999");
    await expect(starfall(db, user, { action: "cast", spell: "bolt", answer: "1", revision: old })).rejects.toThrow(/moved on/);
    await expect(act({ action: "next", route: "program" })).rejects.toThrow(/fork/);
    await act({ action: "next" });
    await solve();
    await expect(act({ action: "next" })).rejects.toThrow(/relay/);
    await act({ action: "next", route: "program" });
    await solve();
    await expect(act({ action: "next", route: "gears" })).rejects.toThrow(/fork/);
    await act({ action: "leave" });
    expect(view.profile.ferryWorks).toBeUndefined();
    expect(view.profile.xp).toBe(200);
  });

  for (const route of ["gears", "program"] as const) {
    it("carries a " + route + " build through reloads and keeps the best record across both modes", async () => {
      await unlock();
      const original = view.profile;
      for (const practice of [true, false]) {
        await act({ action: "descend", practice });
        expect(view.battle).toMatchObject({ works: { room: 1 }, ticket: !practice, timed: false });
        if (practice) {
          await solve("999");
          await act({ action: "next" });
          await act({ action: "hint" });
        }
        await solve();
        const lamps = view.battle!.works!.lamps;
        expect(lamps).toBeGreaterThan(0);
        const focus = view.battle!.focus;
        await refresh();
        await act({ action: "next", route });
        expect(view.battle).toMatchObject({ works: { room: 2, route, lamps }, focus, question: { interaction: { kind: route } } });
        await solve();
        const design = view.battle!.works!.design;
        await refresh();
        for (const solved of [0,1,2]) {
          await act({ action: "next" });
          expect(view.battle).toMatchObject({ works: { room: 3, lamps, design }, guardian: { solved } });
          if (!solved) expect(view.battle!.question!.prompt).toContain("read " + lamps + ".");
          await refresh();
          await solve();
        }
        expect(view.battle).toMatchObject({ status: "won", reward: 0 });
        expect(view.profile.ferryWorks?.[route]).toEqual({ best: practice ? 6 : 5, clears: practice ? 1 : 2, independent: !practice, firstAt: expect.any(Number) });
        expect(view.profile.xp).toBe(original.xp);
        expect(view.profile.bonds).toEqual(original.bonds);
        expect(view.profile.designs).toBeUndefined();
        expect(view.profile.skills).toEqual(original.skills);
        expect(view.due).toEqual([]);
        expect(view.profile.worksSkills?.[route].attempts).toBe(practice ? 2 : 4);
        expect((await studyBrief(db, user)).nextSkill).toBe("Multiplication and division");
        expect(await studyBrief(db, user, true)).toMatchObject({
          beacon: { skiff: { wheel: route === "gears", relay: route === "program" } },
        });
        expect(await studyBrief(db, user)).not.toHaveProperty("beacon");
        await expect(act({ action: "next" })).rejects.toThrow(/active/);
      }
    });
  }

  it("uses the submitted mechanism, including an alternative valid build", () => {
    const run = { room: 3 as const, lamps: 8, attempts: 2, assisted: false };
    expect(worksQuestion({ ...run, route: "gears", design: "36,18" }, 2, "foundation", 1).answer).toBe("16");
    expect(worksQuestion({ ...run, route: "program", design: "add 1\nmul 2" }, 2, "foundation", 1).answer).toBe("18");
  });

  it("gives every legal gauge and mechanism one reachable combination", () => {
    const designs = ["24,12", "36,18", "36,12", ...Array.from({ length: 7 }, (_, i) => "mul 2\nadd " + (i + 1)), "add 1\nmul 2"];
    for (const design of designs) for (let lamps = 1; lamps <= 21; lamps++) {
      const { total, extra, factor, offset } = skiffChest({ lamps, route: design.includes(",") ? "gears" : "program", design });
      const solutions = [];
      for (let skiff = 1; skiff <= 9; skiff++) {
        const pier = skiff + extra, tree = skiff * factor + offset;
        if (pier <= 9 && tree <= 9 && pier + skiff + tree === total) solutions.push(skiff);
      }
      expect(solutions).toHaveLength(1);
    }
  });

  it("keeps each dial, guards a single compass, and grows a permanent tree from distinct achievements", async () => {
    const unlockChest = () => act({ action: "chest", move: "unlock" });
    const equip = () => act({ action: "equip", relic: "compass" });
    await expect(unlockChest()).rejects.toThrow(/skiff/);
    await expect(equip()).rejects.toThrow(/available/);
    expect(treeGrowth(view.profile)).toEqual({ leaves: 0, blooms: 0, fruit: 0, compass: false });
    await unlock();
    for (const route of ["gears", "program", "program"] as const) {
      await act({ action: "descend", practice: true });
      for (let i = 0; i < 5; i++) {
        if (i) await act(i === 1 ? { action: "next", route } : { action: "next" });
        await solve();
      }
      await expect(unlockChest()).rejects.toThrow(/Dungeons/);
      await act({ action: "leave" });
    }
    const chest = view.profile.chest!;
    expect(chest.route).toBe("gears");
    expect(treeGrowth(view.profile)).toEqual({ leaves: 2, blooms: 0, fruit: 2, compass: false });
    await expect(equip()).rejects.toThrow(/available/);
    await expect(act({ action: "dial", index: 3, value: 1 })).rejects.toThrow();
    await expect(act({ action: "dial", index: 2, value: 10 })).rejects.toThrow();
    await unlockChest();
    expect(view.profile.chest?.feedback).toContain("gap");
    await act({ action: "chest", move: "hint" });
    const x = (chest.total - chest.offset - chest.extra) / (chest.factor + 2);
    const dials = [x + chest.extra, x, x * chest.factor + chest.offset];
    for (const [index, value] of dials.entries()) {
      await act({ action: "dial", index, value });
      await refresh();
      expect(view.profile.chest?.dials[index]).toBe(value);
    }
    const revision = view.revision;
    const race = await Promise.allSettled([0, 1].map(() => starfall(db, user, { action: "chest", move: "unlock", revision })));
    expect(race.filter(r => r.status === "fulfilled")).toHaveLength(1);
    await refresh();
    expect(view.profile.chest).toMatchObject({ opened: true, guided: true, attempts: 2, dials });
    await expect(unlockChest()).rejects.toThrow(/already/);
    await expect(act({ action: "dial", index: 0, value: 1 })).rejects.toThrow(/already/);
    expect(view.profile.xp).toBe(200);
    await equip();
    expect((await studyBrief(db, user, true)).beacon?.tree).toEqual({ leaves: 2, blooms: 0, fruit: 2, compass: true });
    expect((await starfall(db, "neighbour")).profile.chest).toBeUndefined();
    await act({ action: "start", topic: "keeper", timed: false });
    await solve("999");
    const hp = view.battle!.hp;
    await act({ action: "next" });
    await solve();
    await act({ action: "next" });
    await solve();
    expect(view.battle!.result!.note).toContain("compass");
    expect(view.battle!.hp).toBe(hp + 2);
  });

  it("keeps a scheduled bloom and bond after a dungeon miss, even on a later replay", async () => {
    await unlock();
    await act({ action: "descend", practice: true });
    await solve("999");
    await act({ action: "leave" });
    const tomorrow = Date.now() + 86_400_001;
    const review = async (input: StarAction) => {
      view = await starfall(db, user, { ...input, revision: view.revision }, tomorrow);
    };
    await review({ action: "start", topic: "pier", practice: true, timed: false });
    for (let i = 0; i < 3; i++) {
      if (i) await review({ action: "next" });
      const row = await db.queryOne<{ save_json: string }>("SELECT save_json FROM starfall_profiles WHERE user_id = ?", [user]);
      await review({ action: "check", answer: JSON.parse(row!.save_json).battle.solution.answer });
    }
    expect(view.profile.xp).toBe(225);
    expect(view.profile.bonds?.sproutling).toBe(3);
    await refresh();
    expect(treeGrowth(view.profile)).toEqual({ leaves: 2, blooms: 1, fruit: 0, compass: false });
  });
});
