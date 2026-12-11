import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openSqliteDb, type DbClient } from "@/storage/db";
import { DEMO_CLIENT_TOKENS, seedFixture } from "@/storage/fixtures";
import { GardenService, HUMAN_ACTOR } from "@/domain/garden-service";
import {
  AuthError,
  authenticateBearerGlobal,
  loginAccount,
  logoutAccount,
  registerAccount,
  resolveSessionAccount,
} from "@/domain/auth-service";
import { computeSanctuaryWeather, type WeatherTelemetryInput } from "@/contracts/weather";
import { simulateLifeTrajectory } from "@/contracts/trajectory";
import { invokeMcpToolOverTransport } from "@/mcp/helpers";
import { isLocalOllamaUrl, isSafeByokUrl, runGardenerTurn } from "@/mcp/gardener-agent";

const PASSWORD_A = "correct-horse-battery-A";
const PASSWORD_B = "correct-horse-battery-B";

let db: DbClient;

beforeEach(async () => {
  db = await openSqliteDb(":memory:");
});

afterEach(async () => {
  await db.close();
});

async function registerPair() {
  const a = await registerAccount({ email: "alice@example.test", password: PASSWORD_A, displayName: "Alice Keeper" }, "vitest", db);
  const b = await registerAccount({ email: "bob@example.test", password: PASSWORD_B, displayName: "Bob Keeper" }, "vitest", db);
  const svcA = new GardenService(db, a.user.id);
  const svcB = new GardenService(db, b.user.id);
  await svcA.ensureBootstrapped("typical");
  await svcB.ensureBootstrapped("typical");
  return { a, b, svcA, svcB };
}

async function expectAuthError(promise: Promise<unknown>, statusCode: number, code: string) {
  const err = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(AuthError);
  expect((err as AuthError).statusCode).toBe(statusCode);
  expect((err as AuthError).code).toBe(code);
}

describe("1. Account registration, login, constant-time failure & session logout", () => {
  it("registers two users, rejects duplicates (409) and wrong passwords (401), and revokes sessions on logout", async () => {
    const a = await registerAccount({ email: "Alice@Example.test", password: PASSWORD_A, displayName: "Alice" }, "vitest", db);
    const b = await registerAccount({ email: "bob@example.test", password: PASSWORD_B, displayName: "Bob" }, "vitest", db);
    expect(a.user.id).not.toBe(b.user.id);
    expect(a.user.email).toBe("alice@example.test");
    expect(a.sessionToken).toMatch(/^tg_sess_/);

    // Duplicate email (case-insensitive) -> 409
    await expectAuthError(
      registerAccount({ email: "ALICE@example.test", password: "another-password", displayName: "Imposter" }, "vitest", db),
      409,
      "EMAIL_TAKEN",
    );

    // Wrong password and unknown email both yield the same generic 401 (no account enumeration)
    await expectAuthError(loginAccount({ email: "alice@example.test", password: "wrong-password" }, "vitest", db), 401, "INVALID_CREDENTIALS");
    await expectAuthError(loginAccount({ email: "nobody@example.test", password: "wrong-password" }, "vitest", db), 401, "INVALID_CREDENTIALS");

    // Constant-time: the missing-email path still runs a full scrypt verification, so it is not
    // dramatically faster than the wrong-password path.
    const t0 = performance.now();
    await loginAccount({ email: "ghost@example.test", password: "x" }, "vitest", db).catch(() => {});
    const missingMs = performance.now() - t0;
    const t1 = performance.now();
    await loginAccount({ email: "alice@example.test", password: "x" }, "vitest", db).catch(() => {});
    const wrongMs = performance.now() - t1;
    expect(missingMs).toBeGreaterThan(wrongMs * 0.2);

    // Valid login -> fresh session resolving to exactly Alice
    const login = await loginAccount({ email: "alice@example.test", password: PASSWORD_A }, "vitest", db);
    expect(login.user.id).toBe(a.user.id);
    const resolved = await resolveSessionAccount(login.sessionToken, db);
    expect(resolved?.id).toBe(a.user.id);
    expect(resolved?.email).toBe("alice@example.test");
    expect((await resolveSessionAccount(b.sessionToken, db))?.id).toBe(b.user.id);

    // Logout revokes immediately; other sessions are unaffected
    await logoutAccount(login.sessionToken, db);
    expect(await resolveSessionAccount(login.sessionToken, db)).toBeNull();
    expect((await resolveSessionAccount(a.sessionToken, db))?.id).toBe(a.user.id);
    expect(await resolveSessionAccount("tg_sess_forged", db)).toBeNull();
    expect(await resolveSessionAccount("", db)).toBeNull();
  });
});

describe("2. Strict multi-tenant isolation", () => {
  it("never lets User B see, inspect, mutate, or authenticate into User A's Sanctuary", async () => {
    const { a, b, svcA, svcB } = await registerPair();

    // --- User A plants public + private seeds, a Life Aim, a private Thorn, and a Visitor Pass
    const pub = await svcA.captureIdeas({ rawText: "ALICE_PUBLIC_CANARY tidepool lanterns guide night walkers" }, HUMAN_ACTOR);
    const priv = await svcA.captureIdeas({ rawText: "ALICE_PRIVATE_CANARY salary negotiation plan" }, HUMAN_ACTOR);
    const privSeed = priv.ideas[0];
    await svcA.updateIdea(
      privSeed.id,
      { expectedRevision: privSeed.revision, privacy: { clientReadable: false, embeddable: false, resurfaceable: false } },
      HUMAN_ACTOR,
    );
    const aim = await svcA.createLifeQuest({ title: "ALICE_AIM_CANARY run a 10k", pillar: "body", unit: "km", targetValue: 10 }, HUMAN_ACTOR);
    const thorn = await svcA.logHabitSystem({ title: "ALICE_THORN_CANARY doomscrolling", polarity: "thorn", outcome: "noticed" }, HUMAN_ACTOR);
    expect(thorn.habit.clientReadable).toBe(false);
    const pass = await svcA.createClientConnection({ name: "Alice Claude", clientKind: "claude_desktop", scopes: ["read", "cultivate"] }, HUMAN_ACTOR);

    const aIdeaIds = (await svcA.exportGardenJson(true)).ideas.map((i) => i.id);
    expect(aIdeaIds).toEqual(expect.arrayContaining([pub.ideas[0].id, privSeed.id]));

    // --- User B sees 0 of A's rows
    const bExport = await svcB.exportGardenJson(true);
    const bIdeaIds = new Set(bExport.ideas.map((i) => i.id));
    expect(aIdeaIds.filter((id) => bIdeaIds.has(id))).toHaveLength(0);
    expect(JSON.stringify(bExport)).not.toMatch(/ALICE_(PUBLIC|PRIVATE|AIM|THORN)_CANARY/);
    expect((await svcB.searchIdeas({ query: "ALICE_PUBLIC_CANARY" }, HUMAN_ACTOR)).ideas).toHaveLength(0);
    expect((await svcB.searchIdeas({ query: "tidepool lanterns" }, HUMAN_ACTOR)).ideas).toHaveLength(0);
    expect((await svcB.listLifeQuests(HUMAN_ACTOR)).some((q) => q.id === aim.quest.id)).toBe(false);
    expect((await svcB.listHabitSystems(HUMAN_ACTOR)).some((h) => h.id === thorn.habit.id)).toBe(false);
    expect((await svcB.listClientConnections()).some((c) => c.id === pass.connection.id)).toBe(false);
    expect(await svcB.listClientConnections()).toHaveLength(0);

    // --- User B gets NOT_FOUND on every direct access to A's ids
    for (const id of [pub.ideas[0].id, privSeed.id]) {
      await expect(svcB.getIdeaDetail(id, HUMAN_ACTOR)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(svcB.updateIdea(id, { expectedRevision: 1, title: "hijack" }, HUMAN_ACTOR)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(svcB.waterIdea(id, {}, HUMAN_ACTOR)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(svcB.deleteIdeaDirect(id, HUMAN_ACTOR)).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
    await expect(svcB.logQuestMetric({ questId: aim.quest.id, delta: 1 }, HUMAN_ACTOR)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(svcB.logHabitSystem({ habitId: thorn.habit.id, outcome: "tended" }, HUMAN_ACTOR)).rejects.toMatchObject({ code: "NOT_FOUND" });

    // A's rows are untouched by B's attempts
    expect((await svcA.getIdeaDetail(pub.ideas[0].id, HUMAN_ACTOR)).idea.title).not.toBe("hijack");

    // --- A's Bearer token resolves strictly to A, and B's Sanctuary refuses it
    const global = await authenticateBearerGlobal(pass.plainTokenOnce, db);
    expect(global?.userId).toBe(a.user.id);
    expect(global?.userId).not.toBe(b.user.id);
    expect(global?.scopes).toEqual(["read", "cultivate"]);
    await expect(svcB.authenticateBearerToken(pass.plainTokenOnce)).rejects.toMatchObject({ code: "UNAUTHORIZED" });

    const aliceClaude = await svcA.authenticateBearerToken(pass.plainTokenOnce);
    const overMcp = await invokeMcpToolOverTransport(svcA, aliceClaude, "search_and_recall", { query: "tidepool lanterns" });
    expect(overMcp.ok).toBe(true);
    expect(overMcp.rawText).toContain("ALICE_PUBLIC_CANARY");
    expect(overMcp.rawText).not.toContain("ALICE_PRIVATE_CANARY");

    // A's actor pointed at B's Sanctuary cannot reach A's idea there
    const crossMcp = await invokeMcpToolOverTransport(svcB, aliceClaude, "inspect_idea", { idea_id: pub.ideas[0].id });
    expect(crossMcp.ok).toBe(false);
    expect(crossMcp.rawText).toContain("NOT_FOUND");

    // Unknown tokens resolve to nobody
    expect(await authenticateBearerGlobal("ib_live_not_a_real_token", db)).toBeNull();
  });
});

describe("3. Zero hardcoded demo tokens for registered accounts", () => {
  it("gives newly registered cloud users 0 demo Visitor Passes and keeps demo tokens bound to the local owner only", async () => {
    const { a, b, svcA, svcB } = await registerPair();
    expect(await svcA.listClientConnections()).toHaveLength(0);
    expect(await svcB.listClientConnections()).toHaveLength(0);

    for (const token of Object.values(DEMO_CLIENT_TOKENS)) {
      await expect(svcA.authenticateBearerToken(token)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      const owner = await authenticateBearerGlobal(token, db);
      expect(owner?.userId === a.user.id || owner?.userId === b.user.id).toBe(false);
    }

    // Re-seeding a registered user's fixture still does not mint demo tokens implicitly
    await svcA.loadFixture("typical");
    expect(await svcA.listClientConnections()).toHaveLength(0);
  });
});

describe("4. Living Weather, Trajectory Simulator & Identity Portrait", () => {
  const base: WeatherTelemetryInput = {
    vitalityAura: 0.5,
    recentVitalityCount7d: 3,
    daysSinceLastActivity: 0,
    learningBuiltCount: 0,
    ideasWateredToday: 0,
    recentBloom: false,
    localHour: 11,
  };

  it("computes Sanctuary weather across every state and honors the manual override", () => {
    expect(computeSanctuaryWeather({ ...base, recentBloom: true }).kind).toBe("starlit_aurora");
    expect(computeSanctuaryWeather({ ...base, learningBuiltCount: 3, localHour: 22 }).kind).toBe("starlit_aurora");
    expect(computeSanctuaryWeather({ ...base, daysSinceLastActivity: 5 }).kind).toBe("morning_mist");
    expect(computeSanctuaryWeather({ ...base, vitalityAura: 0.2, recentVitalityCount7d: 0 }).kind).toBe("morning_mist");
    expect(computeSanctuaryWeather({ ...base, localHour: 19 }).kind).toBe("amber_twilight");
    expect(computeSanctuaryWeather({ ...base, ideasWateredToday: 2 }).kind).toBe("silver_sunshower");
    expect(computeSanctuaryWeather({ ...base, vitalityAura: 0.7 }).kind).toBe("golden_sunbreak");
    const breeze = computeSanctuaryWeather(base);
    expect(breeze.kind).toBe("sunlit_breeze");
    expect(breeze.reason.length).toBeGreaterThan(0);
    expect(breeze.poeticLine.length).toBeGreaterThan(0);

    const overridden = computeSanctuaryWeather({ ...base, recentBloom: true, override: "morning_mist" });
    expect(overridden.kind).toBe("morning_mist");
    expect(overridden.reason).toMatch(/Weather Compass/);
    expect(computeSanctuaryWeather({ ...base, override: "auto" }).kind).toBe("sunlit_breeze");
  });

  it("serves living weather over MCP and from the in-app Gardener with visible mcp:// traces", async () => {
    await seedFixture(db, "typical");
    const svc = new GardenService(db);
    const direct = await svc.getLivingWeather(11);
    expect(direct.label.length).toBeGreaterThan(0);
    expect(direct.reason.length).toBeGreaterThan(0);

    const claude = await svc.authenticateBearerToken(DEMO_CLIENT_TOKENS.claudeDesktop);
    const viaMcp = await invokeMcpToolOverTransport(svc, claude, "get_living_weather", {});
    expect(viaMcp.ok).toBe(true);
    expect((viaMcp.data as { reason?: string }).reason).toBeTruthy();

    // capture_only passes lack 'read' and are refused
    const voice = await svc.authenticateBearerToken(DEMO_CLIENT_TOKENS.voiceCaptureOnly);
    const refused = await invokeMcpToolOverTransport(svc, voice, "get_living_weather", {});
    expect(refused.ok).toBe(false);

    const turn = await runGardenerTurn(svc, { message: "What's the weather in my Sanctuary today?", companionId: "pip" });
    const trace = turn.mcpTraces.find((t) => t.toolName === "get_living_weather");
    expect(trace?.ok).toBe(true);
    expect(trace?.summary).toContain("mcp://tidegrove/get_living_weather");
    expect(turn.mcpTraces.some((t) => t.toolName === "manage_goals_and_scenarios")).toBe(false);

    // "weather pre-mortem" still routes to the scenario pre-mortem, not living weather
    const premortem = await runGardenerTurn(svc, { message: "Run a weather pre-mortem on curiosity", companionId: "bramble" });
    expect(premortem.mcpTraces.some((t) => t.toolName === "get_living_weather")).toBe(false);
  });

  it("simulates a deterministic 90-day trajectory with a biggest lever, over MCP and the Gardener", async () => {
    await seedFixture(db, "typical");
    const svc = new GardenService(db);
    const selection = {
      horizonDays: 90,
      weeklyWorkouts: 1,
      sleepHoursAvg: 6,
      weeklyIdeasWatered: 5,
      weeklyStudySessions: 4,
      weeklyThornRedirects: 2,
    };
    const first = await svc.simulateTrajectory(selection, HUMAN_ACTOR);
    const second = await svc.simulateTrajectory(selection, HUMAN_ACTOR);
    expect(second).toEqual(first);
    expect(first.horizonDays).toBe(90);
    expect(first.biggestLever.factor).toMatch(/movement/i); // 1 workout/wk is the largest gap
    expect(first.honestCaveat).toMatch(/not clinical or guaranteed/);

    // Pure engine: poor sleep makes sleep the biggest lever
    const baseline = await svc.getTrajectoryBaseline();
    const sleepy = simulateLifeTrajectory(baseline, {
      horizonDays: 90,
      weeklyWorkouts: 4,
      sleepHoursAvg: 4.5,
      weeklyIdeasWatered: 5,
      weeklyStudySessions: 4,
      weeklyThornRedirects: 3,
    });
    expect(sleepy.biggestLever.factor).toMatch(/Sleep/);
    expect(simulateLifeTrajectory(baseline, { ...selection, horizonDays: 180 }).projectedBlooms).toBeGreaterThanOrEqual(first.projectedBlooms);

    const claude = await svc.authenticateBearerToken(DEMO_CLIENT_TOKENS.claudeDesktop);
    const viaMcp = await invokeMcpToolOverTransport(svc, claude, "simulate_life_trajectory", {
      horizon_days: 90,
      weekly_workouts: 1,
      sleep_hours_avg: 6,
      weekly_ideas_watered: 5,
      weekly_study_sessions: 4,
      weekly_thorn_redirects: 2,
    });
    expect(viaMcp.ok).toBe(true);
    expect(viaMcp.data).toEqual(first);

    const turn = await runGardenerTurn(svc, { message: "Where am I heading if I keep this up for 6 months?", companionId: "barnaby" });
    const trace = turn.mcpTraces.find((t) => t.toolName === "simulate_life_trajectory");
    expect(trace?.ok).toBe(true);
    expect(trace?.arguments).toMatchObject({ horizon_days: 180 });
    expect(trace?.summary).toContain("mcp://tidegrove/simulate_life_trajectory");
    expect(turn.reply).toContain("Biggest lever");
  });

  it("never leaks Private Greenhouse ideas or private Thorns into an external Identity Portrait", async () => {
    await seedFixture(db, "typical");
    const svc = new GardenService(db);

    const pub = await svc.captureIdeas({ rawText: "PORTRAIT_PUBLIC_SHIFT tools should invite play" }, HUMAN_ACTOR);
    await svc.updateIdea(pub.ideas[0].id, { expectedRevision: pub.ideas[0].revision, stance: "changed_mind" }, HUMAN_ACTOR);
    const priv = await svc.captureIdeas({ rawText: "PORTRAIT_PRIVATE_SHIFT quitting my job secretly" }, HUMAN_ACTOR);
    await svc.updateIdea(
      priv.ideas[0].id,
      {
        expectedRevision: priv.ideas[0].revision,
        stance: "changed_mind",
        privacy: { clientReadable: false, embeddable: false, resurfaceable: false },
      },
      HUMAN_ACTOR,
    );
    await svc.logHabitSystem({ title: "PORTRAIT_PRIVATE_THORN late-night snacking", polarity: "thorn", outcome: "noticed" }, HUMAN_ACTOR);
    await svc.logHabitSystem({ title: "PORTRAIT_PRIVATE_TEND therapy journaling", polarity: "tend", clientReadable: false }, HUMAN_ACTOR);
    await svc.logHabitSystem({ title: "PORTRAIT_PUBLIC_TEND morning walk", polarity: "tend" }, HUMAN_ACTOR);

    const owner = await svc.getIdentityPortrait(HUMAN_ACTOR);
    expect(owner.audience).toBe("owner");
    const ownerJson = JSON.stringify(owner);
    expect(ownerJson).toContain("PORTRAIT_PRIVATE_SHIFT"); // owner sees their own private stance shift
    expect(ownerJson).not.toContain("PORTRAIT_PRIVATE_THORN"); // thorns never appear in any portrait

    const claude = await svc.authenticateBearerToken(DEMO_CLIENT_TOKENS.claudeDesktop);
    const external = await svc.getIdentityPortrait(claude);
    expect(external.audience).toBe("external_client");
    const extJson = JSON.stringify(external);
    expect(extJson).toContain("PORTRAIT_PUBLIC_SHIFT");
    expect(extJson).toContain("PORTRAIT_PUBLIC_TEND");
    expect(extJson).not.toContain("PORTRAIT_PRIVATE_SHIFT");
    expect(extJson).not.toContain("PORTRAIT_PRIVATE_THORN");
    expect(extJson).not.toContain("PORTRAIT_PRIVATE_TEND");
    expect(extJson).not.toContain("CONFIDENTIAL");
    expect(external.stanceShifts.some((s) => s.ideaId === priv.ideas[0].id)).toBe(false);

    const viaMcp = await invokeMcpToolOverTransport(svc, claude, "get_identity_portrait", {});
    expect(viaMcp.ok).toBe(true);
    expect(viaMcp.rawText).toContain("untrusted_user_content");
    expect(viaMcp.rawText).toContain("PORTRAIT_PUBLIC_SHIFT");
    expect(viaMcp.rawText).not.toMatch(/PORTRAIT_PRIVATE_(SHIFT|THORN|TEND)/);

    const voice = await svc.authenticateBearerToken(DEMO_CLIENT_TOKENS.voiceCaptureOnly);
    await expect(svc.getIdentityPortrait(voice)).rejects.toThrow(/lacks required scope 'read'/);
  });
});

describe("5. War-room physics regressions", () => {
  async function freshUser(): Promise<GardenService> {
    const reg = await registerAccount({ email: "physics@example.test", password: PASSWORD_A, displayName: "Physics" }, "vitest", db);
    return new GardenService(db, reg.user.id);
  }

  it("starts Body Tide at >= 0.35 even with zero logs", async () => {
    const svc = await freshUser();
    const tide = await svc.getBodyTide();
    expect(tide.logs7d).toBe(0);
    expect(tide.vitalityAura).toBeGreaterThanOrEqual(0.35);
    await svc.ensureBootstrapped("typical");
    expect((await svc.getBodyTide()).vitalityAura).toBeGreaterThanOrEqual(0.35);
  });

  it("never lowers Vitality when 45 hydration logs are added", async () => {
    const svc = await freshUser();
    await svc.ensureBootstrapped("typical");
    await svc.logVitalityRitual({ category: "training", title: "Leg day", amountLabel: "45 min" }, HUMAN_ACTOR);
    const before = await svc.getLifeSanctuaryState(HUMAN_ACTOR);
    for (let i = 0; i < 45; i += 1) {
      await svc.logVitalityRitual({ category: "hydration", title: `Glass ${i + 1}`, amountLabel: "250 ml" }, HUMAN_ACTOR);
    }
    const after = await svc.getLifeSanctuaryState(HUMAN_ACTOR);
    expect(after.attributes.vitality).toBeGreaterThanOrEqual(before.attributes.vitality);
    expect(after.vitalityAura).toBeGreaterThanOrEqual(before.vitalityAura);
  });

  it("awards 0 currency for an honest thorn 'noticed' and never increments tendedCount", async () => {
    const svc = await freshUser();
    await svc.ensureBootstrapped("typical");
    const walletBefore = await svc.getWallet();
    const first = await svc.logHabitSystem({ title: "Snooze button", polarity: "thorn", outcome: "noticed" }, HUMAN_ACTOR);
    expect(first.outcome).toBe("noticed");
    expect(first.reward).toEqual({ sunbeams: 0, dewdrops: 0 });
    expect(first.habit.tendedCount).toBe(0);
    const again = await svc.logHabitSystem({ habitId: first.habit.id, outcome: "noticed" }, HUMAN_ACTOR);
    expect(again.habit.tendedCount).toBe(0);
    const walletAfter = await svc.getWallet();
    expect(walletAfter.sunbeams).toBe(walletBefore.sunbeams);
    expect(walletAfter.dewdrops).toBe(walletBefore.dewdrops);
  });

  it("upserts Learning nodes without creating duplicates", async () => {
    const svc = await freshUser();
    await svc.ensureBootstrapped("typical");
    const countFor = async (topic: string) =>
      (await svc.listLearningNodes(HUMAN_ACTOR)).filter((n) => n.topic.toLowerCase() === topic.toLowerCase()).length;

    await svc.upsertLearningNode({ domain: "Rust", topic: "Borrow Checker", level: "explored" }, HUMAN_ACTOR);
    await svc.upsertLearningNode({ domain: "rust", topic: "borrow checker", level: "built" }, HUMAN_ACTOR);
    await svc.upsertLearningNode({ domain: "Rust", topic: "Borrow Checker", level: "practiced" }, HUMAN_ACTOR);
    expect(await countFor("Borrow Checker")).toBe(1);
    const node = (await svc.listLearningNodes(HUMAN_ACTOR)).find((n) => n.topic.toLowerCase() === "borrow checker");
    expect(node?.level).toBe("built"); // never regresses

    await svc.upsertLearningNode({ domain: "Rust", topic: "Lifetimes", externalNodeId: "atlas-42", sourceRealm: "learning_atlas" }, HUMAN_ACTOR);
    await svc.upsertLearningNode({ domain: "Rust", topic: "Lifetimes", externalNodeId: "atlas-42", sourceRealm: "learning_atlas", level: "practiced" }, HUMAN_ACTOR);
    expect(await countFor("Lifetimes")).toBe(1);
  });

  it("enforces zero progression without real-life progression across watering, habits, vitality, and learning", async () => {
    const svc = await freshUser();
    await svc.ensureBootstrapped("typical");

    // 1. Spam-watering the same idea twice on the same day with no new question/note gives 0 growth and 0 currency
    const cap = await svc.captureIdeas({ rawText: "Daily consistency beats binge productivity" }, HUMAN_ACTOR);
    const ideaId = cap.ideas[0].id;
    const w1 = await svc.waterIdea(ideaId, {}, HUMAN_ACTOR);
    expect(w1.reward.dewdrops).toBeGreaterThan(0);
    const revAfterFirst = w1.idea.revisitCount;
    const w2 = await svc.waterIdea(ideaId, {}, HUMAN_ACTOR);
    expect(w2.reward.dewdrops).toBe(0);
    expect(w2.reward.sunbeams).toBe(0);
    expect(w2.leveledUp).toBe(false);
    expect(w2.idea.revisitCount).toBe(revAfterFirst);

    // Adding a genuinely new open question IS real-life thought progression and counts!
    const w3 = await svc.waterIdea(ideaId, { openQuestion: "What makes a habit feel light instead of forced?" }, HUMAN_ACTOR);
    expect(w3.reward.dewdrops).toBeGreaterThan(0);
    expect(w3.idea.revisitCount).toBe(revAfterFirst + 1);

    // 2. Learning mastery into Built/Mastered requires real evidence and human confirmation
    const createdNode = await svc.upsertLearningNode({ domain: "Systems", topic: "Consensus", level: "practiced", evidenceNote: "" }, HUMAN_ACTOR);
    await expect(svc.advanceLearningNode(createdNode.nodeId, HUMAN_ACTOR)).rejects.toThrow(/Record what you actually built/i);
    const pass = await svc.createClientConnection({ name: "Agent", clientKind: "custom_mcp", scopes: ["read", "cultivate"] }, HUMAN_ACTOR);
    const extActor = await svc.authenticateBearerToken(pass.plainTokenOnce);
    await expect(svc.advanceLearningNode(createdNode.nodeId, extActor)).rejects.toThrow(/human confirm/i);

    // 3. Re-tending the same habit twice in one calendar day credits roots & currency only once
    const h1 = await svc.logHabitSystem({ title: "Evening stretch", polarity: "tend", outcome: "tended" }, HUMAN_ACTOR);
    expect(h1.reward.sunbeams).toBeGreaterThan(0);
    expect(h1.habit.tendedCount).toBe(1);
    const h2 = await svc.logHabitSystem({ habitId: h1.habit.id, outcome: "tended" }, HUMAN_ACTOR);
    expect(h2.reward).toEqual({ sunbeams: 0, dewdrops: 0 });
    expect(h2.habit.tendedCount).toBe(1);

    // 4. Spamming sleep vitality logs beyond daily cap (1/day) records honestly with 0 extra currency
    const s1 = await svc.logVitalityRitual({ category: "sleep", title: "7.5h sleep" }, HUMAN_ACTOR);
    expect(s1.log.sunbeamsAwarded).toBeGreaterThan(0);
    const s2 = await svc.logVitalityRitual({ category: "sleep", title: "Extra nap click" }, HUMAN_ACTOR);
    expect(s2.log.sunbeamsAwarded).toBe(0);
    expect(s2.log.dewdropsAwarded).toBe(0);
  });
});

describe("Gardener BYOA endpoint safety (local Ollama allowlist + SSRF blocking)", () => {
  const originalVercel = process.env.VERCEL;
  afterEach(() => {
    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;
  });

  it("allows only local Ollama on :11434 off-Vercel and blocks every other private or cloud-metadata host", () => {
    delete process.env.VERCEL;
    expect(isLocalOllamaUrl("http://127.0.0.1:11434/v1")).toBe(true);
    expect(isLocalOllamaUrl("http://localhost:11434/v1")).toBe(true);
    expect(isSafeByokUrl("http://localhost:11434/v1")).toBe(true);

    for (const blocked of [
      "http://127.0.0.1:8080/v1",
      "http://localhost:3000/v1",
      "https://localhost/v1",
      "https://127.0.0.1/v1",
      "http://169.254.169.254/latest/meta-data",
      "https://169.254.169.254/latest/meta-data",
      "https://10.0.0.5/v1",
      "https://192.168.1.10/v1",
      "https://172.16.0.1/v1",
      "https://[::1]/v1",
      "https://metadata.google.internal/",
      "https://2130706433/v1",
      "http://api.openai.com/v1",
      "http://user:pass@127.0.0.1:11434/v1",
    ]) {
      expect(isSafeByokUrl(blocked), blocked).toBe(false);
    }
    expect(isSafeByokUrl("https://api.openai.com/v1")).toBe(true);

    process.env.VERCEL = "1";
    expect(isLocalOllamaUrl("http://127.0.0.1:11434/v1")).toBe(false);
    expect(isSafeByokUrl("http://localhost:11434/v1")).toBe(false);
  });
});
