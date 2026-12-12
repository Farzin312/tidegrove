import { pierBadges, pierEnding, PIER_ORIGINS, PIER_REPLIES } from "@/contracts/lantern-pier";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHAPTERS, loadout, type StarAction, type StarView } from "@/contracts/starfall";
import { LETTERS, storyFor } from "@/contracts/shore-tales";
import { SHORES } from "@/contracts/far-shores";
import { isAuthRequired, registerAccount } from "@/domain/auth-service";
import { acceptsInvite, issueInvite } from "@/domain/beta-invite";
import { GardenService, getGardenServiceForUser, HUMAN_ACTOR } from "@/domain/garden-service";
import { foundationQuestion } from "@/domain/star-questions";
import { library, starfall } from "@/domain/starfall";
import { runProgram } from "@/contracts/workshop";
import { buildFailure, evaluateDesign, workshopQuestion } from "@/domain/workshop";
import { runGardenerTurn } from "@/mcp/gardener-agent";
import { invokeMcpToolOverTransport } from "@/mcp/helpers";
import { openSqliteDb, type DbClient } from "@/storage/db";

let db: DbClient;
let view: StarView;
let now: number;
const player = "wayfarer";
const start = (topic = "pier", timed = false) => act({ action: "start", topic, timed });
const act = async (command: StarAction) => {
  view = await starfall(db, player, { ...command, revision: view.revision }, now);
};
const secret = async (): Promise<string> => {
  const row = await db.queryOne<{ save_json: string }>("SELECT save_json FROM starfall_profiles WHERE user_id = ?", [player]);
  return JSON.parse(row!.save_json).battle.solution.answer;
};

beforeEach(async () => {
  db = await openSqliteDb(":memory:");
  now = Date.UTC(2026, 11, 12);
  view = await starfall(db, player, undefined, now);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await db.close();
});

async function win(topic: string) {
  await start(topic);
  for (let turn = 0; turn < 8 && view.battle?.status === "playing"; turn++) {
    if (turn) await act({ action: "next" });
    await act({ action: "cast", spell: view.battle!.focus >= 2 ? "nova" : "bolt", answer: await secret() });
  }
  expect(view.battle?.status).toBe("won");
}

describe("Lantern Pier", () => {
  it("ties the ticket to both trials even with a reversed custom path", async () => {
    await act({ action: "plan", topics: ["keeper", "pier"] });
    await win("keeper");
    expect(pierBadges(view.profile)[1].earned).toBe(false);
    await act({ action: "leave" });
    await expect(act({ action: "decide", topic: "keeper", choice: 1 })).rejects.toThrow(/ledger/);
    await start();
    expect(view.battle?.ticket).toBe(false);
    await act({ action: "leave" });
    await win("pier");
    expect(pierBadges(view.profile)[1].earned).toBe(true);
    await start("keeper");
    expect(view.battle?.ticket).toBe(true);
    await act({ action: "cast", spell: "bolt", answer: "999" });
    expect(view.battle).toMatchObject({ ticket: false, result: { taken: 2 } });
    view = await starfall(db, player, undefined, now);
    await act({ action: "next" });
    await act({ action: "cast", spell: "ward", answer: "999" });
    expect(view.battle?.result?.taken).toBe(4);
    await act({ action: "leave" });
    await start();
    expect(view.battle?.ticket).toBe(true);
  });

  it("preserves the ledger reply through a reload and releases the guardian with three Wards", async () => {
    await win("pier");
    await act({ action: "leave" });
    for (const choice of [0, 1] as const) {
      await act({ action: "decide", topic: "keeper", choice });
      view = await starfall(db, player, undefined, now);
      for (const origin of ["wonder", "promise", "repair"] as const) {
        expect(pierEnding(view.profile, origin)).toBe(PIER_REPLIES[choice].ending + " " + PIER_ORIGINS[origin]);
      }
    }
    expect(view.profile.xp).toBe(100);
    await start("keeper");
    for (const mode of ["seats", "join", "signal"]) {
      if (mode !== "seats") await act({ action: "next" });
      expect(view.battle?.question?.interaction).toMatchObject({ kind: "ferry", mode });
      expect(Boolean(view.battle?.question?.recall)).toBe(mode === "join");
      await act({ action: "cast", spell: "ward", answer: await secret() });
    }
    expect(view.battle).toMatchObject({ status: "won", enemyHp: 0, guardian: { solved: 3 } });
    expect(view.profile.skills.keeper.solved).toBe(2);
    expect(view.profile.skills.pier.solved).toBe(3);
    expect(pierBadges(view.profile).map(item => item.earned)).toEqual([true, true, true, false]);
    await win("keeper");
    expect(view.profile.xp).toBe(200);
    now += 86_400_000;
    await win("keeper");
    expect(view.profile.xp).toBe(225);
    expect(pierBadges(view.profile).every(item => item.earned)).toBe(true);
  });
});

describe("Starfall trials", () => {
  it("resumes untimed practice, keeps mistakes safe and refuses cross-mode or stale answers", async () => {
    await act({ action: "start", topic: "pier", practice: true, timed: true });
    expect(view.battle).toMatchObject({ timed: false, deadline: null, practice: { solved: 0, target: 3 } });
    const { hp, enemyHp, focus } = view.battle!;
    await expect(act({ action: "cast", spell: "bolt", answer: "1" })).rejects.toThrow(/different mode/);
    const revision = view.revision;
    await act({ action: "check", answer: "-999" });
    await expect(starfall(db, player, { action: "check", answer: "1", revision })).rejects.toThrow(/moved on/);
    expect(view.battle).toMatchObject({ hp, enemyHp, focus, practice: { solved: 0 }, result: { correct: false, taken: 0, damage: 0 } });
    for (let index = 1; index <= 3; index++) {
      await act({ action: "next" });
      if (index === 1) await act({ action: "hint" });
      now += 120_000;
      await act({ action: "check", answer: await secret() });
      view = await starfall(db, player, undefined, now);
      expect(view.battle).toMatchObject({ hp, enemyHp, focus, practice: { solved: index }, result: { taken: 0, damage: 0 } });
    }
    expect(view.battle?.status).toBe("won");
    expect(view.next).toBe("keeper");
    expect(view.profile.xp).toBe(100);
    expect(view.profile.skills.pier).toMatchObject({ interval: 0, recent: ["miss", "guided", "solved", "solved"] });
    await start();
    await expect(act({ action: "check", answer: "5" })).rejects.toThrow(/different mode/);
  });

  it("lets practice alone light the full path, earn designs, and qualify for scheduled review", async () => {
    for (const { id } of [...CHAPTERS, library[0]]) {
      await act({ action: "start", topic: id, timed: false, practice: true });
      let answer = "";
      for (let i = 0; i < 3; i++) {
        if (i) await act({ action: "next" });
        answer = await secret();
        await act({ action: "check", answer });
      }
      expect(view.profile.skills[id]).toMatchObject({ wins: 1, interval: 1, bestInterval: 1 });
      if (id === "program" || id === "gears") {
        expect(view.profile.designs?.[id]).toBe(answer);
        await act({ action: "equip", relic: id });
      }
    }
    expect(view.profile.bonds?.sproutling).toBe(10);
    expect(view.profile.xp).toBe(1000);
    await win("pier");
    expect(view.profile.xp).toBe(1000);
    now += 86_400_000;
    await win("pier");
    expect(view.profile.xp).toBe(1025);
  });
  it("separates ethical choices from grades and requires evidence at each destination", async () => {
    for (const shore of SHORES) {
      const choose = (choice: 0 | 1) => act({ action: "decide", topic: shore.id, choice });
      await expect(choose(0)).rejects.toMatchObject({ statusCode: 409 });
      await win(shore.after);
      await expect(choose(1)).rejects.toMatchObject({ statusCode: 409 });
      await win(shore.id);
      const before = view.profile.xp;
      await choose(1);
      expect((await starfall(db, player)).profile.choices?.[shore.id]).toBe(1);
      await choose(0);
      expect(view.profile.xp).toBe(before);
      expect((await starfall(db, "other")).profile.choices).toBeUndefined();
    }
  });

  it("weaves earned spells across reloads and clears the thread on a miss", async () => {
    await start("crown");
    await act({ action: "cast", spell: "bolt", answer: await secret() });
    await act({ action: "next" });
    expect((await starfall(db, player)).battle?.thread).toBe("bolt");
    await act({ action: "cast", spell: "ward", answer: await secret() });
    expect(view.battle).toMatchObject({ hp: 12, thread: "ward", result: { weave: "Springtide" } });
    await act({ action: "next" });
    await act({ action: "cast", spell: "bolt", answer: await secret() });
    expect(view.battle?.result).toMatchObject({ damage: 7, weave: "Undertow" });
    await act({ action: "next" });
    await act({ action: "cast", spell: "ward", answer: "-1" });
    expect(view.battle?.thread).toBeUndefined();
    expect(view.battle?.result?.weave).toBeUndefined();
  });

  it("reveals three earned letters backed by distinct, playable Atlas lessons", async () => {
    expect(new Set(LETTERS.map(item => item.id)).size).toBe(3);
    for (const letter of LETTERS) {
      expect(library.find(lesson => lesson.id === letter.id)?.count).toBeGreaterThan(0);
      expect(storyFor(letter.id, view.profile)).toBeUndefined();
      await win(letter.after);
      expect(storyFor(letter.id, view.profile)).toEqual(letter);
      await win(letter.id);
      expect(view.profile.skills[letter.id].wins).toBe(1);
    }
  });

  it("rewards independent spaced wins, resists farming and keeps mastered fights gradable", async () => {
    await win("pier");
    expect(loadout(view.profile, "sproutling", "pier", 1)).toMatchObject({
      rank: 1, paired: true, bond: 1, focus: 2, health: 15, bolt: 5, nova: 8,
    });
    await win("pier");
    expect(view.battle?.turn).toBe(2);
    expect(view.profile.bonds?.sproutling).toBe(1);
    expect(view.profile.xp).toBe(100);
    for (const days of [1, 2]) {
      now += days * 86_400_000;
      await win("pier");
    }
    expect(loadout(view.profile, "sproutling", "pier", 1)).toMatchObject({ bond: 3, rank: 2, bolt: 7, nova: 10 });
    expect(loadout(view.profile, "bramble", "stars", 1)).toMatchObject({ bond: 0, rank: 0, bolt: 7, nova: 7, focus: 1 });
    await start("pier");
    await act({ action: "cast", spell: "bolt", answer: "-9999" });
    expect(loadout(view.profile, "sproutling", "pier", 1).subject).toBe(3);
    await act({ action: "leave" });
    await win("pier");
    expect(view.profile.bonds?.sproutling).toBe(3);
    expect(view.profile.xp).toBe(150);
  });

  it("locks the pet for the encounter and caps starting focus", async () => {
    const service = new GardenService(db, player);
    await service.updateSanctuarySettings({ wayfarer: { familiar: "pip", origin: "promise", presentation: "female", eyeColor: "#00AACC" } });
    expect((await service.getSanctuarySettings()).wayfarer).toMatchObject({ origin: "promise", presentation: "female", eyeColor: "#00AACC" });
    const first = await service.adventure(HUMAN_ACTOR, { action: "start", topic: "pier", timed: false, revision: 0 });
    expect(first.battle?.familiar).toBe("pip");
    await service.updateSanctuarySettings({ wayfarer: { familiar: "barnaby" } });
    expect((await service.adventure(HUMAN_ACTOR)).battle?.familiar).toBe("pip");
    expect(loadout({ ...view.profile, bonds: { barnaby: 6 }, relic: "shell" }, "barnaby", "pier", 2)).toMatchObject({ focus: 3, rank: 3, paired: true });
  });

  it("accepts equivalent mechanisms and equivalent programs, and finds counterexamples", () => {
    const gears = { kind: "gears" as const, rpm: 60, target: 30, shafts: 1 };
    expect(buildFailure(gears, "12,24", "18,36")).toBeNull();
    expect(buildFailure(gears, "12,24", "12,12")).toContain("60 rpm");
    const plan = { kind: "program" as const, limit: 3, examples: [] };
    expect(buildFailure(plan, "add 2\nmul 2", "mul 2\nadd 4")).toBeNull();
    expect(buildFailure(plan, "add 2", "mod 12\nadd 2")).toContain("input 12");
    expect(() => runProgram("mod 0", 1, 3)).toThrow();
    expect(() => runProgram("add 1\nadd 2\nadd 3\nadd 4", 2, 3)).toThrow();
    expect(() => runProgram("print(1)", 1, 3)).toThrow();
    for (const topic of ["gears", "program"] as const) {
      for (let turn = 1; turn <= 12; turn++) {
        const design = workshopQuestion(topic, turn, turn * 943);
        const plan = design.interaction;
        if (plan?.kind !== "program" && plan?.kind !== "gears") throw new Error("Expected a build");
        expect(buildFailure(plan, design.answer, design.answer)).toBeNull();
      }
    }
  });

  it("replays the first failing signal even when every published example passes", () => {
    const plan = { kind: "program" as const, limit: 3, examples: [0, 4, 11].map(input => ({ input, target: input + 2 })) };
    const miss = evaluateDesign(plan, "add 2", "mod 12\nadd 2");
    expect(miss.advice).toContain("At input 12");
    expect(miss.trace).toEqual({ kind: "program", values: [12, 0, 2], steps: ["mod 12", "add 2"] });
    expect(evaluateDesign(plan, "add 2", "add 1").trace.values).toEqual([0, 1]);
    expect(evaluateDesign(plan, "add 2", "add 1\nadd 1").trace.values).toEqual([4, 5, 6]);
  });

  it("records mistakes and makes the familiar coach through MCP without leaking the active answer", async () => {
    const service = await getGardenServiceForUser(player, db);
    await start("program");
    await act({ action: "cast", answer: "add 0", spell: "bolt" });
    expect(view.battle?.result?.note).toContain("At input 0");
    expect(view.battle?.result?.trace?.values).toEqual([0, 0]);
    expect(view.profile.skills.program.recent).toEqual(["miss"]);
    await act({ action: "next" });
    const response = await runGardenerTurn(service, { message: "My study plan", companionId: "pip" });
    expect(response.reply).toContain("Coding");
    expect(response.reply).toContain("1 missed");
    expect(response.reply).not.toContain(view.battle!.question!.prompt);
    expect(response.mcpTraces.map(trace => trace.toolName)).toEqual(["get_study_plan"]);
    expect(await service.adventure(HUMAN_ACTOR)).toMatchObject({ revision: view.revision });
  });

  it("keeps prompts answer-free, server scores and rejects stale simultaneous moves", async () => {
    await start();
    expect(JSON.stringify(view)).not.toMatch(/solution|startIndex|explanation|"answer"/);
    const move = { action: "cast", spell: "bolt", answer: await secret(), revision: view.revision };
    const outcomes = await Promise.allSettled([starfall(db, player, move, now), starfall(db, player, move, now)]);
    expect(outcomes.filter(result => result.status === "fulfilled")).toHaveLength(1);
    expect((await starfall(db, player)).profile.skills.pier.solved).toBe(1);
    expect((await starfall(db, "other")).battle).toBeNull();
    await expect(starfall(db, player, move, now)).rejects.toMatchObject({ statusCode: 409 });
  });

  it("validates loadouts, prevents forged rewards, gates spells and resolves timeout on the server", async () => {
    await expect(act({ action: "equip", relic: "prism" })).rejects.toMatchObject({ statusCode: 409 });
    await expect(starfall(db, player, { action: "start", topic: "pier", timed: false, revision: 0, xp: 1000 })).rejects.toThrow();
    await start("pier", true);
    await expect(act({ action: "cast", spell: "nova", answer: await secret() })).rejects.toMatchObject({ statusCode: 409 });
    await act({ action: "hint" });
    expect(view.battle?.question?.hint).toBeTruthy();
    now += 45_000;
    await act({ action: "cast", spell: "ward", answer: await secret() });
    expect(view.battle?.result).toMatchObject({ damage: 0, taken: 3, correct: false });
    expect(view.due).toContain("pier");
    await act({ action: "next" });
    await act({ action: "cast", spell: "ward", answer: await secret() });
    expect(view.battle?.result).toMatchObject({ damage: 2, taken: 0 });
  });

  it("plays the campaign, loses without regression, then equips a relic", async () => {
    for (const chapter of CHAPTERS) {
      expect(view.next).toBe(chapter.id);
      await win(chapter.id);
    }
    expect(view.profile.xp).toBe(900);
    expect(view.next).toBe(library[0].id);
    await act({ action: "equip", relic: "crown" });
    await start("crown");
    expect(view.battle?.focus).toBe(2);
    for (let turn = 0; turn < 7 && view.battle?.status === "playing"; turn++) {
      if (turn) await act({ action: "next" });
      await act({ action: "cast", spell: "bolt", answer: "-9999" });
    }
    expect(view.battle?.status).toBe("lost");
    expect(view.profile.xp).toBe(900);
  });

  it("forges only validated designs and applies their result to later combat", async () => {
    for (const relic of ["gears", "program"] as const) {
      await expect(act({ action: "equip", relic })).rejects.toMatchObject({ statusCode: 409 });
      await win(relic);
      expect(view.profile.designs?.[relic]).toBeTruthy();
      await act({ action: "equip", relic });
      await start("wings");
      const stats = loadout(view.profile, "sproutling", "wings", view.battle!.intent);
      await act({ action: "cast", spell: "bolt", answer: await secret() });
      expect(view.battle!.result).toMatchObject({ damage: stats.bolt, taken: 2 - stats.armor });
      await act({ action: "leave" });
    }
  });

  it("supports ordered paths and a real Atlas trial with review credit only after delay", async () => {
    const topic = library[0].id;
    await expect(act({ action: "plan", topics: ["unknown"] })).rejects.toThrow();
    await act({ action: "plan", topics: [topic, "wings", topic] });
    expect(view.next).toBe(topic);
    await win(topic);
    expect(view.next).toBe("wings");
    await win(topic);
    expect(view.profile.xp).toBe(100);
    now += 86_400_000;
    expect((await starfall(db, player, undefined, now)).due).toEqual([topic]);
    await win(topic);
    expect(view.profile.xp).toBe(125);
    expect(view.profile.skills[topic].interval).toBe(2);
  });

  it("tracks the guardian’s recall separately through a timeout, retry, save and victory", async () => {
    const [first, last] = library.filter(lesson => lesson.realm === "Vehicle systems");
    await act({ action: "plan", topics: [first.id, last.id] });
    await win(first.id);
    const attempts = view.profile.skills[first.id].attempts;
    await start(last.id, true);
    expect(view.battle?.guardian?.recall?.topic).toBe(first.id);
    await expect(act({ action: "plan", topics: [] })).rejects.toThrow(/changing paths/);
    await act({ action: "cast", spell: "nova", answer: await secret() });
    await act({ action: "next" });
    expect(view.battle?.question?.recall).toBe(first.title);
    now += 90_000;
    await act({ action: "cast", spell: "bolt", answer: await secret() });
    expect(view.battle?.guardian?.solved).toBe(1);
    expect(view.profile.skills[first.id].interval).toBe(0);
    expect(view.profile.skills[last.id].attempts).toBe(1);
    await act({ action: "next" });
    view = await starfall(db, player, undefined, now);
    expect(view.battle?.question?.recall).toBe(first.title);
    await act({ action: "cast", spell: "bolt", answer: await secret() });
    expect(view.battle!.enemyHp).toBeGreaterThan(0);
    for (let turn = 0; turn < 5 && view.battle!.status === "playing"; turn++) {
      await act({ action: "next" });
      expect(view.battle?.question?.recall).toBeUndefined();
      await act({ action: "cast", spell: view.battle!.focus >= 2 ? "nova" : "bolt", answer: await secret() });
    }
    expect(view.battle?.status).toBe("won");
    expect(view.profile.skills[first.id]).toMatchObject({ wins: 1, attempts: attempts + 2, interval: 0 });
    expect(view.profile.skills[last.id]).toMatchObject({ wins: 1, interval: 1 });
    expect(view.profile.xp).toBe(200);
    expect(view.due).toEqual([first.id]);
    await act({ action: "plan", topics: [last.id] });
    await act({ action: "start", topic: last.id, timed: false, practice: true });
    expect(view.battle?.guardian?.recall).toBeUndefined();
    expect(view.due).toEqual([]);
  });

  it("adapts to independent work, offers manual pacing and preserves quiet guardian turns", async () => {
    const [first, last] = library.filter(lesson => lesson.realm === "Vehicle systems");
    await win(first.id);
    await act({ action: "start", topic: last.id, timed: false, practice: true });
    expect(view.battle?.question?.level).toBe("foundation");
    await act({ action: "check", answer: await secret() });
    await act({ action: "next", pace: "foundation" });
    expect(view.battle?.question).toMatchObject({ level: "foundation", recall: first.title });
    await act({ action: "check", answer: await secret() });
    expect(view.battle?.status).toBe("playing");
    await act({ action: "next", pace: "adaptive" });
    // Recall belongs to another skill. One solve of the current lesson is not enough to advance.
    expect(view.battle?.question?.level).toBe("foundation");
    await act({ action: "check", answer: await secret() });
    expect(view.battle).toMatchObject({ status: "won", practice: { solved: 3 }, guardian: { solved: 3 } });
    expect(view.profile.skills[last.id]).toMatchObject({ attempts: 2, wins: 1, interval: 1 });
    expect(view.profile.skills[first.id].wins).toBe(1);
  });

  it("only offers a scoped, read-only study brief to agents", async () => {
    await start();
    const service = new GardenService(db, player);
    const client = { ...HUMAN_ACTOR, type: "external_client" as const, scopes: ["read" as const] };
    await expect(service.adventure(client)).rejects.toMatchObject({ statusCode: 403 });
    const response = await invokeMcpToolOverTransport(service, client, "get_study_plan", {});
    expect(response.ok).toBe(true);
    expect(response.rawText).toContain("Addition and subtraction");
    expect(response.rawText).not.toContain(view.battle!.question!.prompt);
    expect(response.rawText).not.toMatch(/beacon|readings|resume|solution|save_json/);
    expect(await service.studyPlan(HUMAN_ACTOR, true)).toMatchObject({ resume: "Resume battle", beacon: { ratio: 1, readings: [] } });
    await expect(service.studyPlan({ ...client, scopes: ["capture_only"] })).rejects.toThrow();
  });

  it("generates stable numerical questions for every duel band", () => {
    for (let tier = 0; tier < 6; tier++) {
      const answers = new Set<string>();
      for (let seed = 1; seed < 100; seed++) {
        const item = foundationQuestion(tier, seed * 7919);
        expect(item).toEqual(foundationQuestion(tier, seed * 7919));
        expect(item.answer).toMatch(/^\d+$/);
        answers.add(item.answer);
      }
      expect(answers.size).toBeGreaterThan(6);
    }
  });
});

describe("free beta", () => {
  it("closes anonymous access to the local owner whenever invitations are enabled", () => {
    vi.stubEnv("TIDEGROVE_AUTH_MODE", "local_open");
    vi.stubEnv("TIDEGROVE_BETA_KEY", undefined);
    expect(isAuthRequired()).toBe(false);
    vi.stubEnv("TIDEGROVE_BETA_KEY", "test-only".repeat(5));
    expect(isAuthRequired()).toBe(true);
  });

  it("binds invitations to email and expiry and starts an honest empty garden", async () => {
    const key = "test-only".repeat(5);
    vi.stubEnv("TIDEGROVE_BETA_KEY", key);
    const input = { email: "player@example.test", password: "example123", displayName: "Player" };
    const invite = issueInvite(input.email.toUpperCase(), key, Date.now() + 90_000);
    expect(acceptsInvite(input.email, invite, key, Date.now() + 100_000)).toBe(false);
    await expect(registerAccount(input, "", db)).rejects.toMatchObject({ statusCode: 403 });
    await expect(registerAccount({ ...input, email: "someone@example.test", invite }, "", db)).rejects.toMatchObject({ statusCode: 403 });
    const { user } = await registerAccount({ ...input, invite }, "", db);
    const service = await getGardenServiceForUser(user.id, db);
    expect(await service.getActiveFixture()).toBe("empty");
    expect((await service.searchIdeas({}, HUMAN_ACTOR)).ideas).toEqual([]);
  });
});
