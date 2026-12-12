import { expect, it } from "vitest";
import { WAYFARER_TOOLS } from "@/contracts/avatar";
import { CHAPTERS, loadout, RELICS, starCommand, type Skill, type StarProfile } from "@/contracts/starfall";
import { REALM_ARCS } from "@/contracts/realm-arcs";
import { fitFocus, focusBonus, FOCUS_SETS } from "@/contracts/focus-sets";
import { library } from "@/domain/starfall";
import { GardenService, HUMAN_ACTOR } from "@/domain/garden-service";
import { openSqliteDb } from "@/storage/db";

const earned = (interval: number, wins = 1): Skill => ({ attempts: 3, solved: 3, wins, due: 0, interval });
const profile = (skills: Record<string, Skill>): StarProfile => ({ xp: 0, relic: "reed", syllabus: [], skills });

it("connects every chapter and Atlas lesson to exactly one set", () => {
  const sets = Object.values(FOCUS_SETS);
  expect(Object.keys(FOCUS_SETS).sort()).toEqual(WAYFARER_TOOLS.map(t => t.id).sort());
  expect(sets.flatMap(s => s.chapters).sort()).toEqual(CHAPTERS.map(c => c.id).sort());
  expect(sets.flatMap(s => s.realms).sort()).toEqual(Object.keys(REALM_ARCS).sort());
  for (const lesson of library) {
    const matching = WAYFARER_TOOLS.filter(t => FOCUS_SETS[t.id].realms.includes(lesson.realm));
    expect(matching).toHaveLength(1);
    expect(fitFocus(matching[0].id, profile({ [lesson.id]: earned(2) }), library)).toMatchObject({ source: lesson.id, rank: 2 });
  }
});

it("requires a completed lesson, takes the best related review and caps both spell bonuses", () => {
  for (const { id } of WAYFARER_TOOLS) {
    const set = FOCUS_SETS[id], source = set.chapters[0];
    const other = CHAPTERS.find(c => !set.chapters.includes(c.id))!.id;
    expect(fitFocus(id, profile({ [other]: earned(100), [source]: earned(4, 0) }), library).rank).toBe(0);
    expect(set.spell).not.toEqual(set.second);
    for (const relic of set.relics) expect(RELICS[relic]).toBeDefined();
    for (const [rank, interval] of [0, 1, 2, 48].entries()) {
      const focus = fitFocus(id, profile({ [source]: { ...earned(0), bestInterval: interval } }), library);
      expect(focus.rank).toBe(rank);
      for (const relic of Object.keys(RELICS) as Array<keyof typeof RELICS>) {
        const matched = set.relics.includes(relic);
        const bonus = focusBonus(relic, focus);
        expect(bonus[set.spell]).toBe(rank === 0 ? 0 : rank >= 2 && matched ? 2 : 1);
        expect(bonus[set.second]).toBe(Number(rank === 3));
        expect(bonus.matched).toBe(rank > 0 && matched);
      }
    }
  }
});

it("snapshots the saved item across outfit changes and grades the real cast with the displayed bonus", async () => {
  const db = await openSqliteDb(":memory:");
  try {
    const user = "orb-player";
    const service = new GardenService(db, user);
    const start = { action: "start", topic: "pier", timed: false, revision: 1 };
    const save = { profile: profile({ tides: earned(4) }), battle: null };
    await db.execute("INSERT INTO starfall_profiles (user_id, revision, save_json) VALUES (?, 1, ?)", [user, JSON.stringify(save)]);
    await service.updateSanctuarySettings({ wayfarer: { tool: "tide_orb" } });
    expect(starCommand.safeParse({ ...start, equipped: { tool: "signal_orb", rank: 3 } }).success).toBe(false);
    const view = await service.adventure(HUMAN_ACTOR, start);
    const battle = view.battle!;
    expect(battle.equipped).toEqual({ tool: "tide_orb", source: "tides", rank: 3 });
    const shown = loadout(view.profile, battle.familiar, battle.topic, battle.intent, battle.equipped);
    expect(shown.bonus.ward).toBe(1);
    await service.updateSanctuarySettings({ wayfarer: { tool: "signal_orb" } });
    const row = await db.queryOne<{ save_json: string }>("SELECT save_json FROM starfall_profiles WHERE user_id = ?", [user]);
    const answer = JSON.parse(row!.save_json).battle.solution.answer;
    const cast = await service.adventure(HUMAN_ACTOR, { action: "cast", revision: view.revision, answer, spell: "ward" });
    expect(cast.battle?.equipped).toEqual(battle.equipped);
    expect(cast.battle?.result).toMatchObject({ correct: true, damage: shown.ward });
    expect((await service.adventure(HUMAN_ACTOR)).battle?.equipped).toEqual(battle.equipped);
  } finally { await db.close(); }
});
