import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GardenService, HUMAN_ACTOR, LOCAL_OWNER_USER_ID, type ActorContext } from "@/domain/garden-service";
import { SPOKEN_TOPICS, SPOKEN_TOPIC_META, type SpokenTopic } from "@/domain/spoken-study";
import { runGardenerTurn, type GardenerTurnInput } from "@/mcp/gardener-agent";
import { isGeneralQuestion, parseLinkIntent, parseVitalityLog } from "@/mcp/gardener-intents";
import { parsePracticeIntent } from "@/mcp/gardener-practice";
import { invokeMcpToolOverTransport } from "@/mcp/helpers";
import { openSqliteDb, type DbClient } from "@/storage/db";
import { seedFixture } from "@/storage/fixtures";

let db: DbClient;
let svc: GardenService;

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen",
  "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "twenty-one", "twenty-two", "twenty-three"];

const turn = (message: string, extra: Partial<GardenerTurnInput> = {}) => runGardenerTurn(svc, { message, companionId: "pip", ...extra });
const tools = (res: { mcpTraces: Array<{ toolName: string }> }) => res.mcpTraces.map((t) => t.toolName);
const practiceArgs = (res: Awaited<ReturnType<typeof turn>>) => res.mcpTraces.find((t) => t.toolName === "practice_by_voice")?.arguments;

async function spoken() {
  const row = await db.queryOne<{ revision: number; state_json: string }>("SELECT revision, state_json FROM spoken_practice WHERE user_id = ?", [LOCAL_OWNER_USER_ID]);
  return row ? { revision: Number(row.revision), state: JSON.parse(row.state_json) } : null;
}
const ideaCount = async () => Number((await db.queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM ideas WHERE user_id = ?", [LOCAL_OWNER_USER_ID]))!.n);

async function externalClient(): Promise<ActorContext> {
  const { plainTokenOnce } = await svc.createClientConnection({ name: "Car voice assistant", clientKind: "custom_mcp", scopes: ["read", "cultivate"] }, HUMAN_ACTOR);
  return svc.authenticateBearerToken(plainTokenOnce);
}

beforeEach(async () => {
  db = await openSqliteDb(":memory:");
  await seedFixture(db, "typical");
  svc = new GardenService(db);
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.close();
});

describe("Gardener phrase parsing", () => {
  it("recognizes supported practice phrases and ignores everything else", () => {
    expect(parsePracticeIntent("Practise Lantern Pier")).toEqual({ kind: "start", topic: "pier", restart: false });
    expect(parsePracticeIntent("Start lesson")).toEqual({ kind: "start", topic: undefined, restart: false });
    expect(parsePracticeIntent("Start")).toEqual({ kind: "start", topic: undefined, restart: false });
    expect(parsePracticeIntent("practice the bellkeeper.")).toEqual({ kind: "start", topic: "keeper", restart: false });
    expect(parsePracticeIntent("Hey Pip, let's practise by voice")).toEqual({ kind: "start", topic: undefined, restart: false });
    expect(parsePracticeIntent("Quiz me on ferry seats")).toEqual({ kind: "start", topic: "keeper", restart: false });
    expect(parsePracticeIntent("Restart practice on Bellkeeper")).toEqual({ kind: "start", topic: "keeper", restart: true });
    expect(parsePracticeIntent("Resume my lesson")).toEqual({ kind: "resume" });
    expect(parsePracticeIntent("Keep going")).toEqual({ kind: "resume" });
    expect(parsePracticeIntent("Lesson hint")).toEqual({ kind: "hint" });
    expect(parsePracticeIntent("Can I have a hint please?")).toEqual({ kind: "hint" });
    expect(parsePracticeIntent("Bellkeeper lesson")).toEqual({ kind: "lesson", topic: "keeper" });
    expect(parsePracticeIntent("Repeat the question")).toEqual({ kind: "lesson", topic: undefined });
    expect(parsePracticeIntent("My answer is seven")).toEqual({ kind: "answer", value: 7 });
    expect(parsePracticeIntent("My answer is 7")).toEqual({ kind: "answer", value: 7 });
    expect(parsePracticeIntent("Final answer: twenty-one")).toEqual({ kind: "answer", value: 21 });
    expect(parsePracticeIntent("7")).toEqual({ kind: "answer", value: 7 });
    expect(parsePracticeIntent("it's twelve")).toEqual({ kind: "answer", value: 12 });
    expect(parsePracticeIntent("My answer is banana")).toEqual({ kind: "answer", value: null });
    expect(parsePracticeIntent("My answer is -2")).toEqual({ kind: "answer", value: null });
    expect(parsePracticeIntent("My answer is constructor")).toEqual({ kind: "answer", value: null });
    expect(parsePracticeIntent("__proto__")).toBeNull();
    for (const other of [
      "What should I practise next?", "My study plan", "Practise piano", "Plant: practise Lantern Pier daily", "Answers to life",
      "Answer the email from Rosa", "Continue my essay draft", "oh", "Where am I heading?", "Log my lunch of lentil soup",
      "Pause my workout", "Explain my idea about gears",
    ]) expect(parsePracticeIntent(other), other).toBeNull();
  });

  it("recognizes all nine campaign topics without colliding on chapter names and detects driving pauses", () => {
    const topicChecks: Array<[string, SpokenTopic]> = [
      ["Practise One bell too many", "pier"],
      ["Practise addition and subtraction", "pier"],
      ["Practise the seat by the window", "keeper"],
      ["Practise Bellflowers", "bells"],
      ["Quiz me on under the bellflowers", "bells"],
      ["Teach me multiplication and division", "bells"],
      ["Practise Nectar Moths", "wings"],
      ["Start a garden in exile", "wings"],
      ["Lesson on fractions and ratios", "wings"],
      ["Practise Crown Ford", "crown"],
      ["Start the keeper of the ford", "crown"],
      ["Explain linear equations", "crown"],
      ["Practise Tide Crossing", "tides"],
      ["Quiz me on motion, energy and waves", "tides"],
      ["Start the crossing that failed", "tides"],
      ["Practise Star Signals", "stars"],
      ["Start what the keeper erased", "stars"],
      ["Lesson on binary and loops", "stars"],
      ["Practise Mill Gears", "gears"],
      ["Start the mill that runs backwards", "gears"],
      ["Explain gear ratios", "gears"],
      ["Practise Light Tower", "program"],
      ["Start a letter made of light", "program"],
      ["Quiz me on coding input and output", "program"],
    ];
    for (const [phrase, topic] of topicChecks) {
      const parsed = parsePracticeIntent(phrase);
      expect(parsed, phrase).not.toBeNull();
      expect("topic" in parsed! ? parsed.topic : undefined, phrase).toBe(topic);
    }

    for (const topic of SPOKEN_TOPICS) {
      expect(parsePracticeIntent(`Start ${SPOKEN_TOPIC_META[topic].startCue}`)).toEqual({
        kind: "start",
        topic,
        restart: false,
      });
    }

    expect(parsePracticeIntent("I'm driving")).toEqual({ kind: "pause", driving: true });
    expect(parsePracticeIntent("Pause, I'm driving right now")).toEqual({ kind: "pause", driving: true });
    expect(parsePracticeIntent("I'm in the car")).toEqual({ kind: "pause", driving: true });
    expect(parsePracticeIntent("Pause my lesson")).toEqual({ kind: "pause", driving: false });
    expect(parsePracticeIntent("Continue later")).toEqual({ kind: "pause", driving: false });
  });

  it("parses explicit meal and ritual logs but never questions, ideas or capture syntax", () => {
    expect(parseVitalityLog("Log my lunch of lentil soup")).toEqual({ category: "fuel", title: "Lunch: lentil soup", amount_label: "Tidemark fuel" });
    expect(parseVitalityLog("Can you log my lunch of lentil soup?")).toMatchObject({ category: "fuel", title: "Lunch: lentil soup" });
    expect(parseVitalityLog("I had lentil soup for lunch")).toMatchObject({ category: "fuel", title: "Lunch: lentil soup" });
    expect(parseVitalityLog("Log lentil soup for dinner")).toMatchObject({ category: "fuel", title: "Dinner: lentil soup" });
    expect(parseVitalityLog("Log 45g protein meal")).toMatchObject({ category: "fuel", metric_value: 45, metric_unit: "g" });
    expect(parseVitalityLog("Drank 500ml water")).toMatchObject({ category: "hydration", metric_value: 500, metric_unit: "ml" });
    expect(parseVitalityLog("Log 40 min strength workout")).toMatchObject({ category: "training", metric_value: 40, metric_unit: "min" });
    expect(parseVitalityLog("Log 7.5 hours of sleep")).toMatchObject({ category: "sleep", metric_value: 7.5, metric_unit: "h" });
    for (const other of [
      "How much protein is in lentil soup?", "Should I log my sleep?", "What should I eat for lunch?", "Log: lunch spots for the offsite",
      "Log this idea about walking meetings", "Log the thought that rest matters", "Plant: lunch with Rosa", "Log my curiosity",
    ]) expect(parseVitalityLog(other), other).toBeNull();
  });

  it("separates general questions from polite commands and parses explicit links", () => {
    expect(isGeneralQuestion("How much protein is in lentil soup?")).toBe(true);
    expect(isGeneralQuestion("Should I drink more water")).toBe(true);
    expect(isGeneralQuestion("Can you save this: rest is part of training")).toBe(false);
    expect(isGeneralQuestion("What if lanterns could talk?")).toBe(false);
    expect(parseLinkIntent('Link "Tidepool Ledger" to "Saltmarsh Bell"')).toEqual({ from: "Tidepool Ledger", to: "Saltmarsh Bell", relation: "relates_to" });
    expect(parseLinkIntent("Connect this with idea_abc as contradicting")).toEqual({ from: "this", to: "idea_abc", relation: "contradicts" });
    expect(parseLinkIntent("How do I connect Claude to my garden?")).toBeNull();
  });
});

describe("Gardener Lantern Pier voice practice over the private MCP transport", () => {
  it("starts, hints, answers and resumes with real tools, idempotently, without captures or auto-answers", async () => {
    const ideasBefore = await ideaCount();

    const card = await turn("Lantern Pier lesson");
    expect(tools(card)).toEqual(["get_spoken_lesson"]);
    expect(card.reply).toContain("Say start");
    expect(await spoken()).toBeNull(); // read-only

    const started = await turn("Practise Lantern Pier");
    expect(tools(started)).toEqual(["get_spoken_lesson", "practice_by_voice"]);
    expect(practiceArgs(started)).toMatchObject({ action: "start", topic: "pier" });
    expect(started.reply).toContain("4 short questions");
    let state = (await spoken())!.state;
    expect(state.session.owner).toBe("client:conn_in_app_gardener");
    expect(state.session.topic).toBe("pier");
    expect(started.reply).toContain(state.session.task.prompt);
    expect(started.suggestedFollowUps.join(" ")).not.toMatch(/\d/);

    const again = await turn("Practise Lantern Pier");
    expect(tools(again)).toEqual(["get_spoken_lesson"]);
    expect(again.reply).toContain("already have a practice open");
    const other = await turn("Practise Bellkeeper");
    expect(tools(other)).toEqual(["get_spoken_lesson"]);
    expect(other.reply).toContain('Restart practice on Bellkeeper');

    const hint = await turn("Lesson hint");
    expect(practiceArgs(hint)).toMatchObject({ action: "hint", task_id: state.session.task.id });
    expect(hint.reply).toMatch(/^Here's a hint\./);
    const revisionAfterHint = (await spoken())!.revision;
    const hintRetry = await turn("Lesson hint");
    expect(hintRetry.reply).toBe(hint.reply); // deterministic turn id → replayed, not re-applied
    expect(hintRetry.mcpTraces.find((t) => t.toolName === "practice_by_voice")?.summary).toContain("replayed");
    expect((await spoken())!.revision).toBe(revisionAfterHint);

    const resumed = await turn("Resume my lesson");
    expect(tools(resumed)).toEqual(["get_spoken_lesson"]); // already ours: no write
    expect(resumed.reply).toContain(state.session.task.prompt);

    const unclear = await turn("My answer is banana");
    expect(tools(unclear)).toEqual([]);
    expect(unclear.reply).toContain("couldn't hear a number");

    const firstTask = state.session.task;
    const answered = await turn(`My answer is ${WORDS[firstTask.answer]}`);
    expect(practiceArgs(answered)).toEqual(expect.objectContaining({ action: "answer", task_id: firstTask.id, answer: String(firstTask.answer) }));
    expect(answered.reply).toMatch(/^Yes, /);
    state = (await spoken())!.state;
    expect(state.stats.pier.attempts).toBe(1);
    expect(state.stats.pier.guided).toBe(1);
    expect(answered.reply).toContain(state.session.task.prompt); // the new question, never the stale one

    // A resend bound to the question the learner heard replays instead of scoring the next question.
    const resent = await turn(`My answer is ${firstTask.answer}`, { practiceTaskId: firstTask.id });
    expect(resent.reply).toBe(answered.reply);
    const staleWrong = await turn(`My answer is ${firstTask.answer + 1}`, { practiceTaskId: firstTask.id });
    expect(staleWrong.reply).toContain("already moved on");
    expect(staleWrong.reply).toContain(state.session.task.prompt);
    expect((await spoken())!.state.stats.pier.attempts).toBe(1);

    // Simultaneous duplicate submissions count once.
    const secret = state.session.task.answer;
    const both = await Promise.all([turn(String(secret)), turn(String(secret))]);
    expect(both.every((r) => tools(r).includes("practice_by_voice"))).toBe(true);
    expect((await spoken())!.state.stats.pier.attempts).toBe(2);

    // Practice talk never creates seeds and the Gardener never sends an answer the learner didn't say.
    for (const res of [card, started, again, other, hint, hintRetry, resumed, unclear, answered, resent, staleWrong, ...both]) {
      expect(tools(res)).not.toContain("capture_ideas");
    }
    expect(await ideaCount()).toBe(ideasBefore);
  });

  it("respects practices held by another assistant and explains when nothing is open", async () => {
    const none = await turn("7");
    expect(tools(none)).toEqual(["get_spoken_lesson"]);
    expect(none.reply).toContain("No practice is open");

    const car = await externalClient();
    const opened = await invokeMcpToolOverTransport(svc, car, "practice_by_voice", { action: "start", turn_id: "car-turn-0001", topic: "keeper" });
    expect(opened.ok).toBe(true);
    const carTask = (opened.data as { task: { id: string } }).task.id;

    const blocked = await turn("My answer is 3");
    expect(tools(blocked)).toEqual(["get_spoken_lesson"]);
    expect(blocked.reply).toContain("another assistant");
    expect((await spoken())!.state.stats.keeper.attempts).toBe(0);

    const resumed = await turn("Resume my lesson");
    expect(practiceArgs(resumed)).toMatchObject({ action: "resume" });
    expect(resumed.reply).toContain("Welcome back");
    expect((await spoken())!.state.session.owner).toBe("client:conn_in_app_gardener");

    const carLate = await invokeMcpToolOverTransport(svc, car, "practice_by_voice", { action: "answer", turn_id: "car-turn-0002", task_id: carTask, answer: "3" });
    expect(carLate.ok).toBe(false);
    expect((carLate.data as { error: string }).error).toBe("PRACTICE_HELD");

    const restarted = await turn("Restart practice on Lantern Pier");
    expect(practiceArgs(restarted)).toMatchObject({ action: "start", topic: "pier", restart: true });
    expect((await spoken())!.state.session.topic).toBe("pier");
  });

  it("never forwards practice, health logs or sensitive commands to a BYOK model", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ note: "hello" }) } }] }), {
      status: 200, headers: { "content-type": "application/json" },
    }));
    vi.stubGlobal("fetch", fetchMock);
    const byok = { apiKey: "sk-test-not-real", baseUrl: "https://api.example.com/v1", model: "test-model" };
    for (const message of [
      "Lantern Pier lesson", "Start", "Practise Lantern Pier", "Practise Bellflowers", "Practise Light Tower",
      "Lesson hint", "My answer is 4", "My answer is 7 and my blood pressure is 120", "Resume my lesson",
      "I'm driving", "Pause my lesson", "Log my lunch of lentil soup",
      "I slept 7 hours", "Delete my curiosity seed", "Export all my ideas", "Undo that",
    ]) {
      await turn(message, { byok });
    }
    expect(fetchMock).not.toHaveBeenCalled();
    await turn("Hello there", { byok }); // control: ordinary chat may still use the user's own model
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("supports switching across all campaign chapters and pauses safely while driving without writing", async () => {
    const ideasBefore = await ideaCount();

    const started = await turn("Practise Mill Gears");
    expect(practiceArgs(started)).toMatchObject({ action: "start", topic: "gears" });
    expect((await spoken())!.state.session.topic).toBe("gears");
    const revAfterStart = (await spoken())!.revision;

    const driving = await turn("Pause, I'm driving");
    expect(tools(driving)).toEqual([]);
    expect(driving.reply).toMatch(/pause.*driving/i);
    expect(driving.suggestedFollowUps).toEqual(["Resume my lesson"]);
    expect((await spoken())!.revision).toBe(revAfterStart);

    const switchedPrompt = await turn("Practise Light Tower");
    expect(tools(switchedPrompt)).toEqual(["get_spoken_lesson"]);
    expect(switchedPrompt.reply).toContain("A Mill Gears practice is still open.");
    expect(switchedPrompt.reply).toContain('Restart practice on Light Tower');

    const switched = await turn("Restart practice on Light Tower");
    expect(practiceArgs(switched)).toMatchObject({ action: "start", topic: "program", restart: true });
    expect((await spoken())!.state.session.topic).toBe("program");

    expect(await ideaCount()).toBe(ideasBefore);
  });
});

describe("Gardener meal logging and question guards", () => {
  it("logs meals through log_vitality_ritual and keeps general questions from capturing or logging", async () => {
    const ideasBefore = await ideaCount();
    const lunch = await turn("Log my lunch of lentil soup");
    expect(tools(lunch)).toEqual(["log_vitality_ritual"]);
    expect(lunch.mcpTraces[0]).toMatchObject({ ok: true, arguments: { category: "fuel", title: "Lunch: lentil soup", amount_label: "Tidemark fuel" } });
    expect(lunch.reply).toContain("Lunch: lentil soup");

    const water = await turn("Drank 500ml water");
    expect(water.mcpTraces[0]).toMatchObject({ toolName: "log_vitality_ritual", ok: true, arguments: { category: "hydration", metric_value: 500, metric_unit: "ml" } });

    for (const question of ["How much protein is in lentil soup?", "Should I log my sleep?", "How do I record a voice note?", "Should I drink more water?", "What should I eat for lunch?"]) {
      const res = await turn(question);
      expect(tools(res), question).not.toContain("capture_ideas");
      expect(tools(res), question).not.toContain("log_vitality_ritual");
      expect(tools(res), question).not.toContain("water_idea");
    }
    expect(await ideaCount()).toBe(ideasBefore);

    const explicit = await turn("Log: lunch spots for the team offsite");
    expect(tools(explicit)).toEqual(["capture_ideas"]);
    expect(await ideaCount()).toBe(ideasBefore + 1);
  });
});

describe("Gardener capture and explicit note linking", () => {
  async function plant(title: string, verbatimText: string, privacy?: { clientReadable: boolean; embeddable: boolean; resurfaceable: boolean }) {
    const res = await svc.captureIdeas({ items: [{ title, verbatimText, ...(privacy ? { privacy } : {}) }] }, HUMAN_ACTOR);
    return res.ideas[0].id;
  }
  const edges = (from: string, to: string) => db.query<{ relation_type: string; status: string; attested_connection_id: string }>(
    "SELECT relation_type, status, attested_connection_id FROM idea_edges WHERE user_id = ? AND from_idea_id = ? AND to_idea_id = ?", [LOCAL_OWNER_USER_ID, from, to]);

  it("captures over MCP and links only notes that resolve unambiguously", async () => {
    const captured = await turn("Plant: Lantern ledgers keep a record of who came home");
    expect(captured.mcpTraces).toEqual([expect.objectContaining({ toolName: "capture_ideas", ok: true })]);
    expect((await svc.listOperations(1))[0].attestedConnectionId).toBe("conn_in_app_gardener");

    const ledger = await plant("Tidepool Lantern Ledger", "Count every lantern twice before dusk.");
    const bell = await plant("Saltmarsh Bell Rhythm", "The bell rings once for each boat.");
    const secret = await plant("Quiet Harbor Diary", "Sealed thoughts", { clientReadable: false, embeddable: false, resurfaceable: false });
    await plant("Harbor Fog Alpha", "First fog study");
    await plant("Harbor Fog Beta", "Second fog study");

    const linked = await turn('Link "Tidepool Lantern Ledger" to "Saltmarsh Bell Rhythm"');
    expect(linked.mcpTraces.find((t) => t.toolName === "branch_and_link")).toMatchObject({
      ok: true, arguments: { mode: "link", parent_or_from_id: ledger, to_idea_id: bell, relation_type: "relates_to" },
    });
    expect(await edges(ledger, bell)).toEqual([{ relation_type: "relates_to", status: "suggested", attested_connection_id: "conn_in_app_gardener" }]);
    expect(linked.affectedIdeaIds.sort()).toEqual([ledger, bell].sort());

    const contra = await turn("Connect Saltmarsh Bell Rhythm with Tidepool Lantern Ledger as contradicting");
    expect(contra.mcpTraces.find((t) => t.toolName === "branch_and_link")?.arguments).toMatchObject({ relation_type: "contradicts" });

    const byFocus = await turn(`Link this to ${bell}`, { focusedIdeaId: ledger });
    expect(byFocus.mcpTraces.find((t) => t.toolName === "branch_and_link")).toMatchObject({ ok: true });

    const privateTry = await turn(`Link ${secret} to ${bell}`);
    expect(tools(privateTry)).not.toContain("branch_and_link");
    expect(privateTry.reply).toContain("Private Greenhouse");
    const privateByTitle = await turn('Link "Quiet Harbor Diary" to "Saltmarsh Bell Rhythm"');
    expect(tools(privateByTitle)).not.toContain("branch_and_link");

    const ambiguous = await turn("Link harbor fog to Saltmarsh Bell Rhythm");
    expect(tools(ambiguous)).not.toContain("branch_and_link");
    expect(ambiguous.reply).toContain("could mean several notes");

    const missing = await turn("Link zebra unicycle to Saltmarsh Bell Rhythm");
    expect(tools(missing)).not.toContain("branch_and_link");
    expect(missing.reply).toContain("Nothing was linked");

    const noFocus = await turn("Link this to Saltmarsh Bell Rhythm");
    expect(tools(noFocus)).not.toContain("branch_and_link");
    expect(noFocus.reply).toContain("focus a plant");
  });
});
