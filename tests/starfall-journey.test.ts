import { expect, it } from "vitest";
import { CHAPTERS, LEVELS, type StarAction } from "@/contracts/starfall";
import { completeCanopy, crownMap, memoryPlant, orchard, treeGrowth } from "@/contracts/remembering-tree";
import { REALM_ARCS } from "@/contracts/realm-arcs";
import { VAULTS } from "@/contracts/passages";
import { library, starfall } from "@/domain/starfall";
import { openSqliteDb } from "@/storage/db";

// Every unlock in this journey comes through a player command. Only the test
// reads the private answer, so the same run can exercise randomly chosen tasks.
it("takes a fresh player through every leaf, both tides, tea and a day of recall", async () => {
  const db = await openSqliteDb(":memory:");
  const player = "test-whole-island";
  let now = Date.UTC(2026, 0, 1);
  const companions = ["pip", "bramble", "sproutling", "barnaby"] as const;
  const paces = ["adaptive", ...LEVELS] as const;
  const itinerary: string[] = [];
  const unplayed = new Set<string>([...CHAPTERS, ...library].map(item => item.id));
  const known = new Set<string>();
  const passages = [...Object.keys(VAULTS), ...Object.keys(REALM_ARCS).map(name => "realm:" + name)];
  let view = await starfall(db, player, undefined, now);

  async function act(command: StarAction) {
    now += 100;
    const pet = companions[view.revision % companions.length];
    view = await starfall(db, player, { ...command, revision: view.revision }, now, pet);
  }

  async function reload() {
    const before = JSON.stringify(view);
    view = await starfall(db, player, undefined, now);
    expect(JSON.stringify(view)).toBe(before);
  }

  async function solve(route?: "gears" | "program") {
    const label = view.battle!.title;
    for (let turn = 1; view.battle?.status === "playing"; turn++) {
      expect(turn, label).toBeLessThan(15);
      const row = await db.queryOne<{ save_json: string }>(
        "SELECT save_json FROM starfall_profiles WHERE user_id = ?", [player],
      );
      const answer: string = JSON.parse(row!.save_json).battle.solution.answer;
      expect(view.battle).not.toHaveProperty("solution");
      expect(view.battle.question).not.toHaveProperty("answer");
      const spell = view.battle.focus >= 2 ? "nova" : turn % 2 ? "bolt" : "ward";
      await act(view.battle.practice ? { action: "check", answer } : { action: "cast", spell, answer });
      expect(view.battle!.result?.correct, label).toBe(true);
      if (view.revision % 83 === 0) await reload();
      if (view.battle!.status === "playing") await act({ action: "next", route: turn === 1 ? route : undefined });
    }
    expect(view.battle?.status, label).toBe("won");
    const reward = view.battle!.reward;
    await act({ action: "leave" });
    return reward;
  }

  try {
    expect(unplayed.size).toBe(348);
    for (let i = 0; i < 348; i++) {
      const topic = view.next!;
      if (i < CHAPTERS.length) expect(topic).toBe(CHAPTERS[i].id);
      expect(unplayed.delete(topic), topic).toBe(true);
      const lesson = library.find(item => item.id === topic);
      for (const concept of lesson?.needs ?? []) expect(known.has(concept), topic + " needs " + concept).toBe(true);
      for (const concept of lesson?.teaches ?? []) known.add(concept);
      itinerary.push(topic);
      await act({ action: "start", topic, timed: false, practice: true });
      expect(await solve(), topic).toBe(100);
      expect(view.profile.skills[topic].interval).toBe(1);
    }
    await reload();
    expect(view.next).toBeNull();
    expect(view.due).toEqual([]);
    expect(completeCanopy(view.profile, library)).toBe(true);
    expect(treeGrowth(view.profile)).toEqual({ leaves: 348, blooms: 0, fruit: 0, compass: false });

    for (const route of ["gears", "program"] as const) {
      await act({ action: "descend", practice: route === "program" });
      expect(await solve(route)).toBe(0);
    }
    const { total, extra, factor, offset } = view.profile.chest!;
    const skiff = (total - extra - offset) / (factor + 2);
    for (const [index, value] of [skiff + extra, skiff, skiff * factor + offset].entries()) {
      await act({ action: "dial", index, value });
    }
    await act({ action: "chest", move: "unlock" });
    await act({ action: "equip", relic: "compass" });

    for (const [i, passage] of passages.entries()) {
      for (const path of ["rise", "fall"] as const) {
        await act({ action: "explore", passage, path, practice: path === "rise", pace: paces[i % paces.length] });
        expect(await solve(), passage).toBe(0);
      }
    }
    await reload();
    expect(view.profile.xp).toBe(34800);
    expect(treeGrowth(view.profile)).toEqual({ leaves: 348, blooms: 0, fruit: 36, compass: true });
    for (const [i, { id: fruit }] of orchard(view.profile).entries()) {
      await act({ action: "harvest", fruit });
      expect(crownMap(view.profile).basket).toBe(1);
      await act({ action: "share", fruit, guest: companions[i % companions.length] });
    }
    await reload();
    expect(crownMap(view.profile).basket).toBe(0);
    expect(orchard(view.profile).filter(item => memoryPlant(view.profile, item)?.stage === "seed")).toHaveLength(36);

    now += 86_400_000;
    view = await starfall(db, player, undefined, now);
    expect(view.due).toEqual(itinerary);
    for (const [i, topic] of itinerary.entries()) {
      expect(view.due[0]).toBe(topic);
      await act({ action: "start", topic, timed: true, pace: paces[i % paces.length] });
      expect(await solve(), topic).toBe(25);
      expect(view.profile.skills[topic].interval).toBe(2);
    }
    await reload();
    expect(view.profile.xp).toBe(43500);
    expect(view.due).toEqual([]);
    expect(treeGrowth(view.profile)).toEqual({ leaves: 348, blooms: 348, fruit: 0, compass: true });
    expect(crownMap(view.profile).flowers).toBe(36);
  } finally {
    await db.close();
  }
}, 30_000);
