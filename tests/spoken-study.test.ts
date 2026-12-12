import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GardenService, HUMAN_ACTOR, type ActorContext } from "@/domain/garden-service";
import { parseSpokenNumber, SESSION_LENGTH } from "@/domain/spoken-study";
import { starfall } from "@/domain/starfall";
import { invokeMcpToolOverTransport } from "@/mcp/helpers";
import { openSqliteDb, type DbClient } from "@/storage/db";

let db: DbClient;
let service: GardenService;
const user = "usr_spoken_a";
let seq = 0;
const turn = () => `turn-${Date.now().toString(36)}-${++seq}`;

async function pass(scopes: Array<"capture_only" | "read" | "cultivate" | "draft">, svc = service): Promise<ActorContext> {
  const { plainTokenOnce } = await svc.createClientConnection({ name: `Voice ${scopes.join("+")} ${++seq}`, clientKind: "custom_mcp", scopes }, HUMAN_ACTOR);
  return svc.authenticateBearerToken(plainTokenOnce);
}

async function stored(userId = user) {
  const row = await db.queryOne<{ revision: number; state_json: string }>("SELECT revision, state_json FROM spoken_practice WHERE user_id = ?", [userId]);
  return row ? { revision: row.revision, json: row.state_json, state: JSON.parse(row.state_json) } : null;
}

async function secretAnswer(): Promise<number> {
  return (await stored())!.state.session.task.answer;
}

async function tool(actor: ActorContext, name: string, args: Record<string, unknown>, svc = service) {
  const res = await invokeMcpToolOverTransport(svc, actor, name, args);
  return { ok: res.ok, data: res.data as { [key: string]: unknown; task?: { id: string } }, raw: res.rawText };
}

beforeEach(async () => {
  db = await openSqliteDb(":memory:");
  service = new GardenService(db, user);
  seq = 0;
});
afterEach(async () => {
  await db.close();
});

describe("spoken numbers", () => {
  it("understands short spoken numbers and refuses anything unclear", () => {
    const heard: Array<[string, number | null]> = [
      ["7", 7], ["seven", 7], ["Twenty-one", 21], ["it's twelve", 12], ["Um, nine.", 9], ["five seats", 5],
      ["the answer is 14 lanterns", 14], ["zero", 0], ["a hundred", 100], ["thirty", 30],
      ["banana", null], ["1000", null], ["seven eight nine ten", null], ["", null], ["twenty twelve", null],
    ];
    for (const [text, value] of heard) expect(parseSpokenNumber(text), text).toBe(value);
  });
});

describe("Lantern Pier voice practice", () => {
  it("teaches, hints, explains misses, recaps and hands the skill back without touching the adventure", async () => {
    const battle = await starfall(db, user, { action: "start", topic: "pier", timed: false, revision: 0 });
    const saveBefore = await db.queryOne("SELECT revision, save_json FROM starfall_profiles WHERE user_id = ?", [user]);
    const walletBefore = await db.queryOne("SELECT * FROM garden_wallet WHERE user_id = ?", [user]);
    const eventsBefore = await db.query("SELECT id FROM life_events WHERE user_id = ?", [user]);

    const card = await service.spokenLesson(HUMAN_ACTOR);
    expect(card).toMatchObject({ level: "Lantern Pier", lesson: { topic: "pier" }, recap: null, task: null, progress: { attempts: 0, active: false } });
    expect(card.voiceGuide.join(" ")).toMatch(/capture_ideas.*log_vitality_ritual/);
    expect(await stored()).toBeNull();

    const opened = await service.practiceByVoice(HUMAN_ACTOR, { action: "start", turnId: turn() });
    expect(opened).toMatchObject({ outcome: null, session: { topic: "pier", done: 0, target: SESSION_LENGTH }, task: { hintAvailable: true } });
    expect(JSON.stringify(opened)).not.toContain(battle.battle!.question!.prompt);
    expect(JSON.stringify(opened)).not.toMatch(/"answer"|explain/);

    const hint = await service.practiceByVoice(HUMAN_ACTOR, { action: "hint", turnId: turn(), taskId: opened.task!.id });
    expect(hint.say).toMatch(/^Here's a hint\./);
    await expect(service.practiceByVoice(HUMAN_ACTOR, { action: "hint", turnId: turn(), taskId: opened.task!.id }))
      .rejects.toMatchObject({ code: "HINT_USED" });
    const guided = await service.practiceByVoice(HUMAN_ACTOR, { action: "answer", turnId: turn(), taskId: opened.task!.id, answer: `it's ${await secretAnswer()} lanterns` });
    expect(guided.outcome).toBe("guided");

    let task = guided.task!;
    const missed = await service.practiceByVoice(HUMAN_ACTOR, { action: "answer", turnId: turn(), taskId: task.id, answer: String((await secretAnswer()) + 1) });
    expect(missed).toMatchObject({ outcome: "missed", handoff: null });
    expect(missed.say).toMatch(/^Not quite\. .*Check it/);
    task = missed.task!;
    const missedAgain = await service.practiceByVoice(HUMAN_ACTOR, { action: "answer", turnId: turn(), taskId: task.id, answer: "100" });
    expect(missedAgain.handoff).toMatch(/teacher, parent or friend/);
    task = missedAgain.task!;
    const last = await service.practiceByVoice(HUMAN_ACTOR, { action: "answer", turnId: turn(), taskId: task.id, answer: String(await secretAnswer()) });
    expect(last).toMatchObject({ outcome: "correct", task: null, session: null, progress: { attempts: 4, solved: 2, guided: 1, active: false, nextTopic: "pier" } });

    const raw = (await stored())!.json;
    expect(raw).not.toMatch(/it's|lanterns"/);
    const summary = await service.spokenSummary(HUMAN_ACTOR);
    expect(summary).toMatchObject({
      attempts: 4, solved: 2, guided: 1, nextTopic: "pier", active: false,
      byTopic: { pier: { attempts: 4, solved: 2, guided: 1 }, keeper: { attempts: 0, solved: 0, guided: 0 } },
    });
    expect((await service.spokenLesson(HUMAN_ACTOR)).recap).toMatch(/^Last time you practised addition and subtraction\. You got 2 of 4 right, 1 with a hint\. The tricky part was/);
    const keeper = await service.practiceByVoice(HUMAN_ACTOR, { action: "start", turnId: turn(), topic: "keeper" });
    expect(keeper.say).toMatch(/^Last time/);
    expect(keeper.task!.prompt).toMatch(/seat/);

    expect(await db.queryOne("SELECT revision, save_json FROM starfall_profiles WHERE user_id = ?", [user])).toEqual(saveBefore);
    expect(await db.queryOne("SELECT * FROM garden_wallet WHERE user_id = ?", [user])).toEqual(walletBefore);
    expect(await db.query("SELECT id FROM life_events WHERE user_id = ?", [user])).toEqual(eventsBefore);
    await db.clearUserData(user);
    expect(await stored()).toBeNull();
  });

  it("exposes both MCP tools with scoped access: plain read and capture never write", async () => {
    const voice = await pass(["read", "cultivate"]);
    const reader = await pass(["read"]);
    const capture = await pass(["capture_only"]);

    const lesson = await tool(voice, "get_spoken_lesson", { topic: "keeper" });
    expect(lesson.ok).toBe(true);
    expect(lesson.data.lesson).toMatchObject({ topic: "keeper", skill: "Reserved seats and checking totals" });
    expect((await tool(capture, "get_spoken_lesson", {})).data).toMatchObject({ error: "FORBIDDEN_SCOPE", statusCode: 403 });
    expect((await tool(reader, "practice_by_voice", { action: "start", turn_id: turn() })).data).toMatchObject({ error: "FORBIDDEN_SCOPE" });
    expect((await tool(capture, "practice_by_voice", { action: "start", turn_id: turn() })).data).toMatchObject({ error: "FORBIDDEN_SCOPE" });
    expect(await stored()).toBeNull();

    const started = await tool(voice, "practice_by_voice", { action: "start", turn_id: turn(), topic: "keeper" });
    expect(started.ok).toBe(true);
    expect(started.data).toMatchObject({ replayed: false, session: { topic: "keeper" }, task: { topic: "keeper" } });
    expect(started.raw).not.toMatch(/"answer"|"hint"|explain/);
    const answer = await secretAnswer();
    const solved = await tool(voice, "practice_by_voice", { action: "answer", turn_id: turn(), task_id: started.data.task!.id, answer: String(answer) });
    expect(solved.data).toMatchObject({ outcome: "correct", progress: { attempts: 1, solved: 1 } });

    const readerView = await tool(reader, "get_spoken_lesson", {});
    expect(readerView.data).toMatchObject({ task: null, heldElsewhere: true, progress: { active: true } });
    expect((await stored())!.revision).toBe(2);
    expect((await tool(voice, "practice_by_voice", { action: "answer", turn_id: "bad id!", task_id: "x", answer: "1" })).ok).toBe(false);
    await expect(service.practiceByVoice(voice, { action: "answer", turnId: "short", taskId: "x", answer: "1" }))
      .rejects.toMatchObject({ code: "VALIDATION_ERROR", statusCode: 400 });
    await expect(service.practiceByVoice(voice, { action: "start", turnId: turn(), nickname: "Sam" }))
      .rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect((await stored())!.revision).toBe(2);
  });

  it("requires fresh turn ids, replays exact retries, and rejects stale tasks and unclear speech", async () => {
    const voice = await pass(["read", "cultivate"]);
    const opened = await service.practiceByVoice(voice, { action: "start", turnId: "turn-open-1" });
    const taskId = opened.task!.id;
    await expect(service.practiceByVoice(voice, { action: "start", turnId: "turn-open-2" })).rejects.toMatchObject({ code: "PRACTICE_OPEN" });
    await expect(service.practiceByVoice(voice, { action: "answer", turnId: "turn-unclear", taskId, answer: "a duck" }))
      .rejects.toMatchObject({ code: "UNCLEAR_NUMBER", statusCode: 400 });
    expect(JSON.stringify((await stored())!.state)).not.toContain("duck");

    const answer = String(await secretAnswer());
    const first = await service.practiceByVoice(voice, { action: "answer", turnId: "turn-answer-1", taskId, answer });
    const retry = await service.practiceByVoice(voice, { action: "answer", turnId: "turn-answer-1", taskId, answer });
    expect(retry).toEqual({ ...first, replayed: true });
    expect((await service.spokenSummary(voice)).attempts).toBe(1);

    await expect(service.practiceByVoice(voice, { action: "answer", turnId: "turn-answer-1", taskId, answer: "99" }))
      .rejects.toMatchObject({ code: "TURN_REUSED", statusCode: 409 });
    await expect(service.practiceByVoice(voice, { action: "hint", turnId: "turn-open-1", taskId: first.task!.id }))
      .rejects.toMatchObject({ code: "TURN_REUSED" });
    await expect(service.practiceByVoice(voice, { action: "answer", turnId: "turn-answer-2", taskId, answer }))
      .rejects.toMatchObject({ code: "STALE_TASK" });
    const other = await pass(["read", "cultivate"]);
    await expect(service.practiceByVoice(other, { action: "answer", turnId: "turn-answer-1", taskId, answer }))
      .rejects.toMatchObject({ code: "TURN_REUSED" });
    expect((await service.spokenSummary(voice)).attempts).toBe(1);
  });

  it("lets one concurrent write win and replays duplicate in-flight retries once", async () => {
    const voice = await pass(["read", "cultivate"]);
    const starts = await Promise.allSettled([
      service.practiceByVoice(voice, { action: "start", turnId: turn() }),
      service.practiceByVoice(voice, { action: "start", turnId: turn() }),
    ]);
    expect(starts.map(result => result.status).sort()).toEqual(["fulfilled", "rejected"]);
    const taskId = (await stored())!.state.session.task.id;
    const answer = String(await secretAnswer());

    const racing = await Promise.allSettled([
      service.practiceByVoice(voice, { action: "answer", turnId: turn(), taskId, answer }),
      service.practiceByVoice(voice, { action: "answer", turnId: turn(), taskId, answer: "0" }),
    ]);
    expect(racing.map(result => result.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(racing.find(result => result.status === "rejected")).toMatchObject({ reason: { code: "PRACTICE_MOVED", statusCode: 409 } });
    expect((await service.spokenSummary(voice)).attempts).toBe(1);

    const next = (await stored())!.state.session.task;
    const same = { action: "answer", turnId: "turn-dup-inflight", taskId: next.id, answer: String(next.answer) };
    const duplicates = await Promise.all([service.practiceByVoice(voice, same), service.practiceByVoice(voice, same)]);
    expect(duplicates.map(result => result.replayed).sort()).toEqual([false, true]);
    expect((await service.spokenSummary(voice)).attempts).toBe(2);
  });

  it("keeps progress per account and the open question with the assistant that holds it", async () => {
    const claude = await pass(["read", "cultivate"]);
    const chatgpt = await pass(["read", "cultivate"]);
    const opened = await service.practiceByVoice(claude, { action: "start", turnId: turn() });
    const taskId = opened.task!.id;
    const answer = String(await secretAnswer());

    expect(await service.spokenLesson(chatgpt)).toMatchObject({ task: null, heldElsewhere: true });
    expect((await service.spokenLesson(claude)).task).toMatchObject({ id: taskId });
    await expect(service.practiceByVoice(chatgpt, { action: "answer", turnId: turn(), taskId, answer })).rejects.toMatchObject({ code: "PRACTICE_HELD" });
    await expect(service.practiceByVoice(chatgpt, { action: "hint", turnId: turn(), taskId })).rejects.toMatchObject({ code: "PRACTICE_HELD" });
    const resumed = await service.practiceByVoice(chatgpt, { action: "resume", turnId: turn() });
    expect(resumed.task).toMatchObject({ id: taskId });
    await expect(service.practiceByVoice(claude, { action: "answer", turnId: turn(), taskId, answer })).rejects.toMatchObject({ code: "PRACTICE_HELD" });
    await service.practiceByVoice(chatgpt, { action: "answer", turnId: turn(), taskId, answer });

    const neighbour = new GardenService(db, "usr_spoken_b");
    const theirPass = await pass(["read", "cultivate"], neighbour);
    const neighbourSummary = await neighbour.spokenSummary(theirPass);
    expect(neighbourSummary).toMatchObject({
      attempts: 0, solved: 0, guided: 0, nextTopic: "pier", active: false,
      byTopic: { pier: { attempts: 0, solved: 0, guided: 0 }, program: { attempts: 0, solved: 0, guided: 0 } },
    });
    expect(await neighbour.spokenLesson(theirPass)).toMatchObject({ task: null, heldElsewhere: false, recap: null });
    await expect(neighbour.practiceByVoice(theirPass, { action: "answer", turnId: turn(), taskId, answer })).rejects.toMatchObject({ code: "NO_PRACTICE" });
    expect((await service.spokenSummary(HUMAN_ACTOR)).attempts).toBe(1);
    await expect(service.spokenSummary({ ...claude, scopes: ["capture_only"] })).rejects.toMatchObject({ statusCode: 403 });
  });
});
