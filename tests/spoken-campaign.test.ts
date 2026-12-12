import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GardenService, HUMAN_ACTOR, type ActorContext } from "@/domain/garden-service";
import { makeSpokenTask, SPOKEN_KINDS, SPOKEN_LESSONS } from "@/domain/spoken-curriculum";
import {
  parseSpokenNumber,
  SESSION_LENGTH,
  SPOKEN_TOPICS,
  SPOKEN_TOPIC_META,
  VOICE_GUIDE,
} from "@/domain/spoken-study";
import { pierProblem } from "@/domain/lantern-pier";
import { foundationQuestion } from "@/domain/star-questions";
import { starfall } from "@/domain/starfall";
import { workshopQuestion } from "@/domain/workshop";
import { invokeMcpToolOverTransport } from "@/mcp/helpers";
import { openSqliteDb, type DbClient } from "@/storage/db";

let db: DbClient;
let service: GardenService;
const user = "usr_spoken_campaign";
let seq = 0;
const turn = () => `camp-${Date.now().toString(36)}-${++seq}`;

async function voicePass(): Promise<ActorContext> {
  const { plainTokenOnce } = await service.createClientConnection(
    { name: `Campaign Voice ${++seq}`, clientKind: "custom_mcp", scopes: ["read", "cultivate"] },
    HUMAN_ACTOR,
  );
  return service.authenticateBearerToken(plainTokenOnce);
}

async function stored(userId = user) {
  const row = await db.queryOne<{ revision: number; state_json: string }>(
    "SELECT revision, state_json FROM spoken_practice WHERE user_id = ?",
    [userId],
  );
  return row ? { revision: Number(row.revision), json: row.state_json, state: JSON.parse(row.state_json) } : null;
}

async function tool(actor: ActorContext, name: string, args: Record<string, unknown>) {
  const res = await invokeMcpToolOverTransport(service, actor, name, args);
  return { ok: res.ok, data: res.data as Record<string, unknown>, raw: res.rawText };
}

beforeEach(async () => {
  db = await openSqliteDb(":memory:");
  service = new GardenService(db, user);
  seq = 0;
});

afterEach(async () => {
  await db.close();
});

describe("spoken numbers across all campaign units", () => {
  it("parses spoken numbers with chapter units and rejects unclear or leaky input", () => {
    const cases: Array<[string, number | null]> = [
      ["twelve bells", 12],
      ["eighteen flowers", 18],
      ["fourteen drops", 14],
      ["six cups", 6],
      ["five stones", 5],
      ["three metres per second", 3],
      ["4 meters per second", 4],
      ["twenty-four joules", 24],
      ["sixteen patterns", 16],
      ["twenty four turns per minute", 24],
      ["thirty six teeth", 36],
      ["12 rpm", 12],
      ["zero pulses", 0],
      ["ninety-nine", 99],
      ["one hundred", 100],
      ["101", null],
      ["-4", null],
      ["3.5", null],
      ["7 and I slept 5 hours", null],
      ["my heart rate is 72", null],
    ];
    for (const [text, expected] of cases) {
      expect(parseSpokenNumber(text), text).toBe(expected);
    }
  });
});

describe("nine-chapter spoken curriculum invariants", () => {
  it("generates brief, audio-only, varied tasks in 0..100 that never copy live game prompts", () => {
    const livePrompts = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      livePrompts.add(pierProblem("pier", seed % 2, seed, "intermediate").prompt);
      livePrompts.add(pierProblem("keeper", seed % 3, seed, "intermediate").prompt);
      for (let tier = 0; tier <= 5; tier++) {
        livePrompts.add(foundationQuestion(tier, seed, "foundation").prompt);
        livePrompts.add(foundationQuestion(tier, seed, "intermediate").prompt);
      }
      livePrompts.add(workshopQuestion("gears", (seed % 4) + 1, seed).prompt);
      livePrompts.add(workshopQuestion("program", (seed % 4) + 1, seed).prompt);
    }

    const screenLanguage = /\b(look at|tap|click|screen|diagram|table|button|type on|press the)\b/i;

    for (const topic of SPOKEN_TOPICS) {
      expect(SPOKEN_LESSONS[topic].length).toBeGreaterThan(80);
      expect(SPOKEN_LESSONS[topic]).not.toMatch(screenLanguage);

      // Verify a 4-question session hits distinct kinds with no back-to-back repeats
      const asked: Array<ReturnType<typeof makeSpokenTask>["kind"]> = [];
      for (let i = 0; i < SESSION_LENGTH; i++) {
        const task = makeSpokenTask(topic, i, asked);
        if (asked.length > 0) expect(task.kind).not.toBe(asked.at(-1));
        asked.push(task.kind);
      }
      expect(new Set(asked).size).toBeGreaterThanOrEqual(Math.min(SESSION_LENGTH, SPOKEN_KINDS[topic].length));

      // Verify invariants across 40 generated tasks per topic
      for (let i = 0; i < 40; i++) {
        const task = makeSpokenTask(topic, i, []);
        expect(task.topic).toBe(topic);
        expect(Number.isInteger(task.answer)).toBe(true);
        expect(task.answer).toBeGreaterThanOrEqual(0);
        expect(task.answer).toBeLessThanOrEqual(100);
        expect(parseSpokenNumber(String(task.answer))).toBe(task.answer);
        expect(task.prompt.length).toBeLessThan(210);
        expect(task.prompt + " " + task.hint).not.toMatch(/\b1 (?:seats are|loose stems)\b/);
        expect(task.prompt).not.toMatch(screenLanguage);
        expect(task.hint).not.toMatch(screenLanguage);
        expect(task.explain).toMatch(/Check it/);
        expect(task.explain).toContain(String(task.answer));
        expect(livePrompts.has(task.prompt)).toBe(false);
      }
    }

    const guideText = VOICE_GUIDE.join(" ");
    expect(guideText).toMatch(/driving/i);
    expect(guideText).toMatch(/screen/i);
    expect(guideText).toMatch(/health/i);
    expect(guideText).toMatch(/capture_ideas.*log_vitality_ritual/);
  });
});

describe("all nine campaign skills over MCP", () => {
  it("runs a full scaffolded session on every campaign topic without touching Starfall or leaking raw speech", async () => {
    const voice = await voicePass();
    await starfall(db, user, { action: "start", topic: "pier", timed: false, revision: 0 });
    const saveBefore = await db.queryOne("SELECT revision, save_json FROM starfall_profiles WHERE user_id = ?", [user]);
    const walletBefore = await db.queryOne("SELECT * FROM garden_wallet WHERE user_id = ?", [user]);

    for (const topic of SPOKEN_TOPICS) {
      const card = await tool(voice, "get_spoken_lesson", { topic });
      expect(card.ok, topic).toBe(true);
      expect(card.data).toMatchObject({
        level: SPOKEN_TOPIC_META[topic].level,
        lesson: { topic, name: SPOKEN_TOPIC_META[topic].name, skill: SPOKEN_TOPIC_META[topic].skill },
      });
      expect((card.data.topics as unknown[]).length).toBe(9);
      expect(String(card.data.say)).toContain(`Say start ${SPOKEN_TOPIC_META[topic].startCue}`);

      const started = await tool(voice, "practice_by_voice", { action: "start", turn_id: turn(), topic });
      expect(started.ok, topic).toBe(true);
      expect(started.raw).not.toMatch(/"answer"|"hint"|explain/);

      let taskId = (started.data.task as { id: string }).id;

      // Q1: hint then correct (guided)
      const hint = await tool(voice, "practice_by_voice", { action: "hint", turn_id: turn(), task_id: taskId });
      expect(hint.ok).toBe(true);
      expect(String(hint.data.say)).toMatch(/^Here's a hint\./);
      const ans1 = (await stored())!.state.session.task.answer as number;
      const q1 = await tool(voice, "practice_by_voice", { action: "answer", turn_id: turn(), task_id: taskId, answer: `um ${ans1} total` });
      expect(q1.data).toMatchObject({ outcome: "guided" });
      taskId = (q1.data.task as { id: string }).id;

      // Q2: wrong -> worked feedback
      const ans2 = (await stored())!.state.session.task.answer as number;
      const wrong2 = ans2 === 100 ? 0 : ans2 + 1;
      const q2 = await tool(voice, "practice_by_voice", { action: "answer", turn_id: turn(), task_id: taskId, answer: String(wrong2) });
      expect(q2.data).toMatchObject({ outcome: "missed", handoff: null });
      expect(String(q2.data.say)).toMatch(/^Not quite\. .*Check it/);
      taskId = (q2.data.task as { id: string }).id;

      // Q3: second miss in a row -> human handoff
      const ans3 = (await stored())!.state.session.task.answer as number;
      const wrong3 = ans3 === 100 ? 0 : ans3 + 1;
      const q3 = await tool(voice, "practice_by_voice", { action: "answer", turn_id: turn(), task_id: taskId, answer: String(wrong3) });
      expect(q3.data).toMatchObject({ outcome: "missed" });
      expect(String(q3.data.handoff)).toMatch(/teacher, parent or friend/);
      taskId = (q3.data.task as { id: string }).id;

      // Q4: correct independent -> closes session with chapter handoff
      const ans4 = (await stored())!.state.session.task.answer as number;
      const q4 = await tool(voice, "practice_by_voice", { action: "answer", turn_id: turn(), task_id: taskId, answer: String(ans4) });
      expect(q4.data).toMatchObject({ outcome: "correct", task: null, session: null, handoff: SPOKEN_TOPIC_META[topic].handoff });
    }

    const summary = await service.spokenSummary(HUMAN_ACTOR);
    expect(summary.attempts).toBe(SPOKEN_TOPICS.length * SESSION_LENGTH);
    expect(summary.solved).toBe(SPOKEN_TOPICS.length * 2);
    expect(summary.guided).toBe(SPOKEN_TOPICS.length);
    expect(summary.active).toBe(false);
    expect(Object.isFrozen(summary.byTopic)).toBe(true);
    for (const topic of SPOKEN_TOPICS) {
      expect(summary.byTopic?.[topic]).toEqual({ attempts: 4, solved: 2, guided: 1 });
      expect(Object.isFrozen(summary.byTopic?.[topic])).toBe(true);
    }

    const rawStored = (await stored())!.json;
    expect(rawStored).not.toContain("um ");
    expect(await db.queryOne("SELECT revision, save_json FROM starfall_profiles WHERE user_id = ?", [user])).toEqual(saveBefore);
    expect(await db.queryOne("SELECT * FROM garden_wallet WHERE user_id = ?", [user])).toEqual(walletBefore);
  });

  it("advances nextTopic sequentially across all 9 campaign skills then picks the lowest rate", async () => {
    const voice = await voicePass();
    for (let idx = 0; idx < SPOKEN_TOPICS.length; idx++) {
      const expectedTopic = SPOKEN_TOPICS[idx];
      expect((await service.spokenSummary(voice)).nextTopic).toBe(expectedTopic);

      const started = await service.practiceByVoice(voice, { action: "start", turnId: turn() });
      expect(started.session?.topic).toBe(expectedTopic);

      // Solve 3 independently and miss 1 on "crown" so "crown" ends up with the lowest rate once all 9 are cleared
      let taskId = started.task!.id;
      for (let q = 0; q < SESSION_LENGTH; q++) {
        const ans = (await stored())!.state.session.task.answer as number;
        const missOnCrown = expectedTopic === "crown" && q === 3;
        const spokenAnswer = missOnCrown ? String(ans === 100 ? 0 : ans + 1) : String(ans);
        const res = await service.practiceByVoice(voice, { action: "answer", turnId: turn(), taskId, answer: spokenAnswer });
        if (res.task) taskId = res.task.id;
      }
    }

    // All 9 have >= 3 independent solves; crown had 3/4 (0.75) vs 4/4 (1.0) on all others
    const summary = await service.spokenSummary(voice);
    expect(summary.nextTopic).toBe("crown");
    expect(summary.byTopic?.crown).toEqual({ attempts: 4, solved: 3, guided: 0 });
    expect(summary.byTopic?.program).toEqual({ attempts: 4, solved: 4, guided: 0 });
  });

  it("reads and upgrades legacy 2-topic saves seamlessly without breaking active sessions or recaps", async () => {
    const legacyState = {
      stats: {
        pier: { attempts: 4, solved: 4, guided: 0, independent: 4 },
        keeper: { attempts: 4, solved: 3, guided: 0, independent: 3 },
      },
      session: {
        id: "sps_legacy01",
        topic: "keeper",
        owner: "human",
        task: {
          id: "spk_legacy01",
          topic: "keeper",
          kind: "offer",
          prompt: "The ferry has 10 seats. 6 travellers sit down, and one seat is kept for Nell. How many seats are left to offer?",
          hint: "Take away the 6 travellers first. Then take away one more for Nell.",
          explain: "10 take away 6 is 4. One more for Nell leaves 3. Check it. 3 plus 1 plus 6 fills all 10 seats.",
          answer: 3,
        },
        hinted: false,
        done: 3,
        solved: 2,
        guided: 0,
        missStreak: 0,
        missedKinds: [],
      },
      recap: { topic: "keeper", answered: 4, solved: 3, guided: 0, tricky: "offer" },
      turns: ["old-turn-1"],
      last: null,
    };

    await db.execute(
      "INSERT INTO spoken_practice (user_id, revision, state_json, updated_at) VALUES (?, 5, ?, ?)",
      [user, JSON.stringify(legacyState), new Date().toISOString()],
    );

    const before = await service.spokenSummary(HUMAN_ACTOR);
    expect(before).toMatchObject({
      attempts: 8,
      solved: 7,
      guided: 0,
      nextTopic: "bells",
      active: true,
      byTopic: {
        pier: { attempts: 4, solved: 4, guided: 0 },
        keeper: { attempts: 4, solved: 3, guided: 0 },
        bells: { attempts: 0, solved: 0, guided: 0 },
      },
    });

    // Finish the legacy session's final question seamlessly
    const done = await service.practiceByVoice(HUMAN_ACTOR, {
      action: "answer",
      turnId: turn(),
      taskId: "spk_legacy01",
      answer: "three seats",
    });
    expect(done).toMatchObject({
      revision: 6,
      outcome: "correct",
      task: null,
      session: null,
      progress: {
        attempts: 9,
        solved: 8,
        nextTopic: "bells",
        active: false,
      },
    });
    expect(done.progress.byTopic?.keeper).toEqual({ attempts: 5, solved: 4, guided: 0 });
  });
});
