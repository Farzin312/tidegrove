import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { atlasLessons, atlasQuestion } from "@/domain/atlas-library";
import { GardenService, HUMAN_ACTOR, type ActorContext } from "@/domain/garden-service";
import { readPractice } from "@/domain/spoken-progress";
import { starfall } from "@/domain/starfall";
import { findVoiceLessons, isAtlasVoice, voiceAtlasLesson, voiceAtlasTask, voiceRoute } from "@/domain/voice-atlas";
import { runGardenerTurn } from "@/mcp/gardener-agent";
import { parsePracticeIntent } from "@/mcp/gardener-practice";
import { invokeMcpToolOverTransport } from "@/mcp/helpers";
import { openSqliteDb, type DbClient } from "@/storage/db";

const atom = "atlas:why-electrons-dont-collapse";
const waves = "atlas:accelerating-charge-to-em-wave";
const third = "atlas:voltage-and-flow";
const gear = "atlas:gear-wheel-force";
const player = "usr_spoken_atlas";
let db: DbClient;
let garden: GardenService;
const stored = async () => (await readPractice(db, player)).state;
async function assistant(name: string, scopes: ("read" | "cultivate" | "capture_only")[] = ["read", "cultivate"]) {
  const pass = await garden.createClientConnection({ name, clientKind: "custom_mcp", scopes }, HUMAN_ACTOR);
  return garden.authenticateBearerToken(pass.plainTokenOnce);
}
const invoke = (actor: ActorContext, args: Record<string, unknown>) =>
  invokeMcpToolOverTransport(garden, actor, "get_spoken_lesson", args);

describe("Atlas listening cards", () => {
  it("covers every lesson with a distinct, screen-free oral problem independent of trial questions", () => {
    const live = new Set(atlasLessons.flatMap(item =>
      Array.from({ length: item.count }, (_, i) => atlasQuestion(item.id, i).prompt)));
    const stems = new Set<string>();
    for (const item of atlasLessons) {
      const topic = "atlas:" + item.id;
      if (!isAtlasVoice(topic)) throw new Error("Missing spoken card for " + topic);
      const first = voiceAtlasTask(topic, true);
      const last = voiceAtlasTask(topic, false);
      const [stem, choices] = first.prompt.split(" One, ");
      const [a, b] = choices.slice(0, -1).split(". Two, ");
      expect(first.card).toEqual({ question: stem, options: [a, b] });
      expect(last.card).toEqual({ question: stem, options: [b, a] });
      expect(first.answer).toBe(1);
      expect(last.answer).toBe(2);
      expect(a).not.toBe(b);
      expect(last.prompt).toBe(stem + " One, " + b + ". Two, " + a + ".");
      expect(first.explain).toBe("One. " + last.explain.slice(5));
      expect(first.explain).toContain(a + ".");
      expect(first.explain.length).toBeLessThan(215);
      expect(first.hint.length).toBeGreaterThan(10);
      expect(first.hint.length).toBeLessThan(118);
      expect(first.prompt.length, topic).toBeLessThan(205);
      expect(first.prompt + first.hint + first.explain).not.toMatch(/\b(?:tap|click|see above|press the button|look at the diagram)\b|[≠∑=×/<>]/i);
      expect(live.has(stem)).toBe(false);
      expect(stems.has(stem)).toBe(false);
      stems.add(stem);
      const route = voiceRoute(topic, [], 4);
      expect(route[0]).toBe(topic);
      expect(route.length).toBeGreaterThanOrEqual(2);
      expect(route.length).toBeLessThanOrEqual(4);
      expect(new Set(route).size).toBe(route.length);
      expect(route.every(id => voiceAtlasLesson(id).realm === item.realm)).toBe(true);
      for (const phrase of [item.title, item.id]) {
        const pick = parsePracticeIntent("Practise Atlas " + phrase);
        if (pick?.kind !== "atlas") throw new Error("Unrecognised lesson " + phrase);
        expect(findVoiceLessons(pick.search).matches.map(m => m.topic), topic).toEqual([topic]);
      }
    }
    expect(stems.size).toBe(339);
  });

  it("keeps notes and unrelated searches out of lessons and pauses a driving request", () => {
    expect(parsePracticeIntent("Find Atlases of the harbour")).toBeNull();
    expect(parsePracticeIntent("Plant: When I'm driving I wonder how a flywheel works")).toBeNull();
    expect(parsePracticeIntent("Practise Atlas gears while I am driving")).toEqual({ kind: "pause", driving: true });
    expect(parsePracticeIntent("Find Atlas force")).toEqual({ kind: "atlas", mode: "find", search: "force" });
    expect(parsePracticeIntent("Search the Learning Atlas for sound")).toEqual({ kind: "atlas", mode: "find", search: "sound" });
  });

  it("uses a selected route in order, wraps once and leaves an unrelated search in its own realm", () => {
    expect(voiceRoute(atom, [waves, "wings", atom, "retired", gear, gear], 4)).toEqual([atom, gear, waves]);
    expect(voiceRoute(gear, [gear, "program"], 4)).toEqual([gear]);
    expect(voiceRoute(atom, [gear], 4)).toEqual([atom, waves, third, "atlas:lesson-photon-energy"]);
  });
});

describe("Resumable Atlas listening", () => {
  beforeEach(async () => {
    db = await openSqliteDb(":memory:");
    garden = new GardenService(db, player);
  });
  afterEach(async () => { await db.close(); });

  it("finds a title without grading and starts the exact pick using the Gardener's own pass", async () => {
    const ask = (message: string, practiceTaskId?: string) => runGardenerTurn(garden, { message, practiceTaskId });
    const search = await ask("Find Atlas electron");
    expect(search.mcpTraces.map(trace => trace.toolName)).toEqual(["get_spoken_lesson"]);
    expect(search.suggestedFollowUps.length).toBeGreaterThan(1);
    expect((await readPractice(db, player)).revision).toBe(0);
    const chosen = search.suggestedFollowUps.find(s => s.includes("fall into the proton"))!;
    const start = await ask(chosen);
    expect(start.mcpTraces.at(-1)?.arguments).toMatchObject({ action: "start", topic: atom });
    const initial = await stored();
    expect(start.reply).toContain(initial.session!.task.prompt);
    expect((await ask("I'm driving, practise Atlas light")).mcpTraces).toEqual([]);
    expect((await ask("Find Atlas no such subject")).mcpTraces).toHaveLength(1);
    expect(await stored()).toEqual(initial);
    await ask("Lesson hint", initial.session!.task.id);
    const reply = initial.session!.task.answer === 1 ? "My answer is one" : "My answer is two";
    const next = await ask(reply, initial.session!.task.id);
    expect(next.mcpTraces[0].arguments).toMatchObject({ action: "answer", task_id: initial.session!.task.id });
    expect(next.reply).toContain(initial.session!.task.explain);
    expect(JSON.stringify(await stored())).not.toContain(reply);
    expect((await ask("Repeat the question")).reply).toContain((await stored()).session!.task.prompt);
  });

  it("offers a short Atlas path from the study plan and stops after the last chosen lesson", async () => {
    await starfall(db, player, { action: "plan", revision: 0, topics: [third] });
    const plan = await runGardenerTurn(garden, { message: "My study plan" });
    expect(plan.suggestedFollowUps).toContain("Practise my next lesson");
    const voice = await runGardenerTurn(garden, { message: "Practise my next lesson" });
    expect(voice.mcpTraces.map(t => t.toolName)).toEqual(["get_study_plan", "get_spoken_lesson", "practice_by_voice"]);
    const session = (await stored()).session!;
    expect(session.topic).toBe(third);
    const done = await runGardenerTurn(garden, { message: "One", practiceTaskId: session.task.id });
    expect(done.reply).toContain("of 1 right");
    expect(done.desk).toMatchObject({ topic: third });
    expect((await stored()).session).toBeNull();
  });

  it("searches public titles without a write, transcript, lesson answer or access to an active trial", async () => {
    const actor = await assistant("Reader", ["read"]);
    const blocked = await assistant("Drop box", ["capture_only"]);
    const battle = await starfall(db, player, { action: "start", topic: atom, revision: 0, timed: false });
    expect((await invoke(blocked, { search: "electron" })).ok).toBe(false);
    expect((await invoke(actor, { search: "electron" })).rawText).toContain(atom);
    expect((await invoke(actor, { topic: atom, search: "atom" })).ok).toBe(false);
    const card = await invoke(actor, { topic: atom });
    expect(card.data).toMatchObject({ level: "Learning Atlas", lesson: { topic: atom }, task: null });
    expect(card.rawText).not.toContain(battle.battle!.question!.prompt);
    expect(card.rawText).not.toMatch(/"(?:answer|choices|key|solution|hint|route|save_json)":/);
    for (const topic of ["atlas:constructor", "atlas:__proto__", "pier2", "atlas:retired"]) {
      expect((await invoke(actor, { topic })).ok).toBe(false);
    }
    await expect(garden.practiceByVoice(actor, { action: "start", topic: atom, turnId: "no-writes" })).rejects.toThrow();
    expect((await readPractice(db, player)).revision).toBe(0);
  });

  it("returns an independent set to its opening desk and exposes only the two displayed choices", async () => {
    const actor = await assistant("Sitting room");
    const start = await invokeMcpToolOverTransport(garden, actor, "practice_by_voice", {
      action: "start", topic: atom, turn_id: "oral-clean-start",
    });
    expect(start.ok).toBe(true);
    const first = (await stored()).session!.task;
    if (first.kind !== "atlas") throw new Error("Expected an Atlas task");
    expect(start.data).toMatchObject({ task: { id: first.id, prompt: first.prompt, card: first.card } });
    expect(start.rawText).not.toMatch(/"(?:answer|hint|explain|route|solution|correct|key)":/);
    await expect(garden.practiceByVoice(actor, { action: "hint", taskId: first.id, topic: atom, turnId: "extra-fields" }))
      .rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(garden.practiceByVoice(actor, { action: "resume", answer: "1", turnId: "extra-number" }))
      .rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    for (let i = 0; i < 4; i++) {
      const task = (await stored()).session!.task;
      const turn = await garden.practiceByVoice(actor, {
        action: "answer", taskId: task.id, answer: String(task.answer), turnId: "oral-clean-" + i,
      });
      expect(turn.outcome).toBe("correct");
      if (i < 3) expect(turn.desk).toBeUndefined();
      else expect(turn.desk).toMatchObject({ topic: atom });
    }
    expect((await garden.spokenSummary(HUMAN_ACTOR)).atlas).toMatchObject({ active: false, solved: 4, guided: 0, lesson: atom });
  });

  it("preserves the selected Atlas topic on restart and leaves the prior question behind", async () => {
    const ask = (message: string) => runGardenerTurn(garden, { message });
    await ask("Practise Atlas voltage-and-flow");
    const previous = (await stored()).session!.task;
    expect(previous.topic).toBe(third);
    const restart = await ask("Restart practice");
    expect(restart.mcpTraces.at(-1)?.arguments).toMatchObject({ action: "start", restart: true, topic: third });
    expect((await stored()).session!.task.id).not.toBe(previous.id);
    const suggestion = await ask("Practise Atlas " + atom.slice(6));
    const switchTo = suggestion.suggestedFollowUps.find(text => text.startsWith("Restart Atlas"))!;
    expect((await ask(switchTo)).mcpTraces.at(-1)?.arguments).toMatchObject({ action: "start", restart: true, topic: atom });
  });

  it("survives assistant handoff, retries and stale responses, then offers the first difficult lesson", async () => {
    const mine = await assistant("Kitchen"), other = await assistant("Garden");
    const path = await starfall(db, player, { action: "plan", revision: 0, topics: [atom, gear, waves] });
    expect(await garden.studyPlan(mine)).toMatchObject({ practiceTopic: atom });
    const start = { action: "start", topic: atom, turnId: "begin-listening" };
    const a = await garden.practiceByVoice(mine, start);
    expect(a.session).toMatchObject({ target: 3, topic: atom });
    expect(a.task?.topic).toBe(atom);
    expect(await garden.practiceByVoice(mine, start)).toEqual({ ...a, replayed: true });
    const id = a.task!.id;
    const answer = { action: "answer", taskId: id, turnId: "answer-one", answer: "three" };
    await expect(garden.practiceByVoice(mine, answer)).rejects.toMatchObject({ code: "UNCLEAR_CHOICE" });
    expect((await stored()).session?.done).toBe(0);
    const correct = String((await stored()).session!.task.answer);
    const b = await garden.practiceByVoice(mine, { ...answer, answer: correct });
    expect(b.task?.topic).toBe(gear);
    const hidden = await garden.spokenLesson(other);
    expect(hidden).toMatchObject({ heldElsewhere: true, task: null });
    expect(JSON.stringify(hidden)).not.toContain(b.task!.prompt);
    const resumed = await garden.practiceByVoice(other, { action: "resume", turnId: "carry-six" });
    expect(resumed.task).toEqual(b.task);
    const hint = { action: "hint", taskId: b.task!.id, turnId: "ask-for-clue" };
    await expect(garden.practiceByVoice(mine, hint)).rejects.toMatchObject({ code: "PRACTICE_HELD" });
    await garden.practiceByVoice(other, hint);
    const guided = { ...answer, taskId: b.task!.id, turnId: "answer-two", answer: String((await stored()).session!.task.answer) };
    const step = await garden.practiceByVoice(other, guided);
    expect(step.outcome).toBe("guided");
    expect(step.task?.topic).toBe(waves);
    expect(await garden.practiceByVoice(other, guided)).toEqual({ ...step, replayed: true });
    await expect(garden.practiceByVoice(other, { ...guided, turnId: "stale-id" })).rejects.toMatchObject({ code: "STALE_TASK" });
    const miss = String(3 - (await stored()).session!.task.answer);
    const end = await garden.practiceByVoice(other, { ...answer, taskId: step.task!.id, turnId: "answer-last", answer: miss });
    expect(end).toMatchObject({
      task: null, session: null, outcome: "missed", desk: { topic: gear },
      progress: { solved: 2, guided: 1, attempts: 3, atlas: { covered: 3, lesson: gear, active: false } },
    });
    const reload = new GardenService(db, player);
    expect(await reload.spokenSummary(HUMAN_ACTOR)).toEqual(end.progress);
    expect((await starfall(db, player)).profile).toEqual(path.profile);
    expect(await garden.desk(HUMAN_ACTOR, { action: "ledger" })).toEqual({});
    expect((await new GardenService(db, "usr_else").spokenSummary(HUMAN_ACTOR)).attempts).toBe(0);
  });
});
