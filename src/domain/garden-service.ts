import { evaluateRealLifeUnlocks, type RealLifeUnlockKey, type RealLifeUnlockStatus } from "@/contracts/avatar";
import { buildArchipelago } from "@/contracts/archipelago";
import { deriveDriftEncounters } from "@/contracts/encounters";
import type { FixturePreset, GardenExportBundle, ReviewPreferences } from "@/contracts/types";
import { isAuthRequired, seedPouchKey } from "@/storage/auth";
import { getDb, type DbClient } from "@/storage/db";
import { seedFixture, type SeedFixtureResult } from "@/storage/fixtures";
import { LOCAL_OWNER_USER_ID } from "@/storage/schema";
import { DomainCore, DomainError, HUMAN_ACTOR, type ActorContext, type LifeEventInput } from "./base";
import { CaptureAndSearchOps } from "./capture-ops";
import { CultivateAndGraphOps } from "./cultivate-ops";
import { ForecastAndReviewOps } from "./forecast-review-ops";
import { DraftOperations } from "./draft-ops";
import { MarketOperations } from "./market-ops";
import { BackupOperations } from "./backup-ops";
import { GateAndBackupOps } from "./gate-ops";
import { LifeInsightOperations, type IdentityPortrait } from "./insight-ops";
import { VitalityOperations } from "./vitality-ops";
import { QuestOperations } from "./quest-ops";
import { starfall, studyBrief } from "./starfall";
import { practiceTurn, spokenLesson, spokenSummary, type SpokenSummary } from "./spoken-study";
import { findVoiceLessons } from "./voice-atlas";

export { DomainError, HUMAN_ACTOR, LOCAL_OWNER_USER_ID, type ActorContext, type IdentityPortrait };

export interface BootstrapOptions {
  /**
   * Explicitly seed demo MCP visitor passes. When omitted, ONLY the local owner in local-open mode
   * (dev & tests) gets them; registered/cloud users never receive demo tokens implicitly.
   */
  includeDemoClients?: boolean;
}

/**
 * Single source of truth for every UI route and MCP tool. One instance is bound to exactly one
 * user: every read and write it performs is scoped to `userId`.
 */
export class GardenService {
  async adventure(actor: ActorContext, command?: unknown) {
    if (actor.type !== "human") throw new DomainError("PLAYER_ONLY", 403, "Only a player can enter a trial.");
    const outfit = command && typeof command === "object" && "action" in command && (command.action === "start" || command.action === "descend" || command.action === "explore")
      ? (await this.getSanctuarySettings()).wayfarer : undefined;
    return starfall(this.db, this.userId, command, Date.now(), outfit?.familiar, outfit?.tool);
  }

  async unlockSeedPouch(actor: ActorContext) {
    if (actor.type !== "human") throw new DomainError("PLAYER_ONLY", 403, "Only the gardener can open the offline pouch.");
    return { key: await this.db.transaction(tx => seedPouchKey(tx, this.userId)) };
  }

  async desk(actor: ActorContext, request: unknown) {
    const { studyDesk } = await import("./study-desk");
    return studyDesk(this.db, this.userId, actor, request);
  }

  async books(actor: ActorContext, request: unknown) {
    if (this.userId === LOCAL_OWNER_USER_ID) {
      throw new DomainError("AUTH_REQUIRED", 401, "Sign in with your own account to keep a private story shelf.");
    }
    const { storybook } = await import("./storybook");
    return storybook(this.db, this.userId, actor, request);
  }

  async studyPlan(actor: ActorContext, includeScene = false) {
    this.assertScope(actor, "read");
    return studyBrief(this.db, this.userId, includeScene && actor.type === "human");
  }

  findVoiceLessons(actor: ActorContext, query: string) {
    this.assertScope(actor, "read");
    return findVoiceLessons(query);
  }

  /** Read-only voice lesson card. Never writes. */
  async spokenLesson(actor: ActorContext, topic?: string) {
    this.assertScope(actor, "read");
    return spokenLesson(this.db, this.userId, spokenOwner(actor), topic);
  }

  /** One voice practice turn (start/resume/answer/hint). Needs read AND cultivate. */
  async practiceByVoice(actor: ActorContext, command: unknown) {
    this.assertScope(actor, "read");
    this.assertScope(actor, "cultivate");
    return practiceTurn(this.db, this.userId, spokenOwner(actor), command);
  }

  /** Private voice-practice totals, separate from the adventure (for the first-party story journal). */
  async spokenSummary(actor: ActorContext): Promise<SpokenSummary> {
    this.assertScope(actor, "read");
    return spokenSummary(this.db, this.userId);
  }

  private readonly core: DomainCore;
  private readonly captureOps: CaptureAndSearchOps;
  private readonly cultivateOps: CultivateAndGraphOps;
  private readonly forecastReviewOps: ForecastAndReviewOps;
  private readonly draftOps: DraftOperations;
  private readonly marketOps: MarketOperations;
  private readonly gateOps: GateAndBackupOps;
  private readonly backupOps: BackupOperations;
  private readonly vitalityOps: VitalityOperations;
  private readonly questOps: QuestOperations;
  private readonly insightOps: LifeInsightOperations;

  constructor(
    private readonly db: DbClient,
    public readonly userId: string = LOCAL_OWNER_USER_ID,
  ) {
    this.core = new DomainCore(db, userId);
    this.captureOps = new CaptureAndSearchOps(this.core);
    this.cultivateOps = new CultivateAndGraphOps(this.core, this.captureOps);
    this.forecastReviewOps = new ForecastAndReviewOps(this.core, this.captureOps);
    this.draftOps = new DraftOperations(this.core);
    this.marketOps = new MarketOperations(this.core, this.captureOps);
    this.vitalityOps = new VitalityOperations(this.core, this.captureOps);
    this.questOps = new QuestOperations(this.core);
    this.insightOps = new LifeInsightOperations(this.core, this.vitalityOps, this.questOps);
    this.gateOps = new GateAndBackupOps(this.core, this.captureOps, this.cultivateOps);
    this.backupOps = new BackupOperations(this.core, this.forecastReviewOps, this.draftOps);
  }

  // ---------------------------------------------------------------------------
  // Bootstrap & fixtures
  // ---------------------------------------------------------------------------

  private demoClientsAllowedByDefault(): boolean {
    return this.userId === LOCAL_OWNER_USER_ID && !isAuthRequired();
  }

  /** Seeds this user's starter Sanctuary once. Safe to call on every request. */
  async ensureBootstrapped(
    defaultPreset: FixturePreset = "empty",
    options: BootstrapOptions = {},
  ): Promise<{ seeded: boolean; preset: string }> {
    const existing = await this.core.getMeta("fixture_preset");
    if (existing) return { seeded: false, preset: existing };
    const seed = await seedFixture(this.db, defaultPreset, {
      userId: this.userId,
      initialize: true,
      includeDemoClients: options.includeDemoClients ?? this.demoClientsAllowedByDefault(),
    });
    return seed.alreadyInitialized
      ? { seeded: false, preset: await this.getActiveFixture() }
      : { seeded: true, preset: defaultPreset };
  }

  async loadFixture(preset: FixturePreset, options: BootstrapOptions = {}): Promise<SeedFixtureResult> {
    return seedFixture(this.db, preset, {
      userId: this.userId,
      includeDemoClients: options.includeDemoClients ?? this.demoClientsAllowedByDefault(),
    });
  }

  async getActiveFixture(): Promise<string> {
    return (await this.core.getMeta("fixture_preset")) ?? "empty";
  }

  // ---------------------------------------------------------------------------
  // Auth, wallet & life-event ledger
  // ---------------------------------------------------------------------------

  authenticateBearerToken(rawToken: string | null | undefined, claimedModelName?: string | null) {
    return this.core.authenticateBearerToken(rawToken, claimedModelName);
  }

  assertScope(actor: ActorContext, required: Parameters<DomainCore["assertScope"]>[1]) {
    return this.core.assertScope(actor, required);
  }

  getWallet() {
    return this.core.getWallet();
  }

  recordLifeEvent(input: LifeEventInput) {
    return this.core.recordLifeEvent(input);
  }

  // ---------------------------------------------------------------------------
  // Capture, search & cultivation
  // ---------------------------------------------------------------------------

  // An idea, its history, links and reward must commit together. On PostgreSQL
  // serialize writes for this owner before checking a receipt or today's watering.
  // SQLite already holds the write lock for the duration of the transaction.
  private writeIdeas<T>(write: (core: DomainCore, capture: CaptureAndSearchOps) => Promise<T>): Promise<T> {
    return this.db.transaction(async tx => {
      if (tx.dialect === "postgres") {
        await tx.queryOne("SELECT id FROM users WHERE id = ? FOR NO KEY UPDATE", [this.userId]);
      }
      const core = new DomainCore(tx, this.userId);
      return write(core, new CaptureAndSearchOps(core));
    });
  }

  captureIdeas(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.writeIdeas((_, capture) => capture.captureIdeas(rawInput, actor));
  }

  waterIdea(
    id: string,
    input: { openQuestion?: string; tendingNote?: string } = {},
    actor: ActorContext = HUMAN_ACTOR,
  ) {
    return this.writeIdeas((_, capture) => capture.waterIdea(id, input, actor));
  }

  searchIdeas(rawInput: unknown = {}, actor: ActorContext = HUMAN_ACTOR) {
    return this.captureOps.searchIdeas(rawInput, actor);
  }

  mergeBatchSiblings(batchId: string, actor: ActorContext = HUMAN_ACTOR) {
    return this.cultivateOps.mergeBatchSiblings(batchId, actor);
  }

  async getIdeaDetail(id: string, actor: ActorContext = HUMAN_ACTOR) {
    const base = await this.cultivateOps.getIdeaDetail(id, actor);
    const scenarios = await this.forecastReviewOps.listScenarios(id, actor);
    const reviews = (
      await this.db.query<Record<string, unknown>>(
        "SELECT * FROM reviews WHERE user_id = ? AND idea_id = ? ORDER BY created_at DESC",
        [this.userId, id],
      )
    ).map((r) => this.forecastReviewOps.rowToReview(r));
    return { ...base, scenarios, reviews };
  }

  getNeighborhoodGraph(centerIdeaId: string | null, depth = 2, actor: ActorContext = HUMAN_ACTOR) {
    return this.cultivateOps.getNeighborhoodGraph(centerIdeaId, depth, actor);
  }

  updateIdea(id: string, rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.cultivateOps.updateIdea(id, rawInput, actor);
  }

  createBranch(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.writeIdeas((core, capture) => new CultivateAndGraphOps(core, capture).createBranch(rawInput, actor));
  }

  linkIdeas(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.cultivateOps.linkIdeas(rawInput, actor);
  }

  graftCrossPollination(
    leftIdeaId: string,
    rightIdeaId: string,
    title: string,
    verbatimText: string,
    actor: ActorContext = HUMAN_ACTOR,
  ) {
    return this.cultivateOps.graftCrossPollination(leftIdeaId, rightIdeaId, title, verbatimText, actor);
  }

  // ---------------------------------------------------------------------------
  // Goals, forecasts & resurfacing
  // ---------------------------------------------------------------------------

  listGoals() {
    return this.forecastReviewOps.listGoals();
  }

  createGoal(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.forecastReviewOps.createGoal(rawInput, actor);
  }

  listScenarios(ideaId?: string, actor: ActorContext = HUMAN_ACTOR) {
    return this.forecastReviewOps.listScenarios(ideaId, actor);
  }

  saveScenarioRun(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.forecastReviewOps.saveScenarioRun(rawInput, actor);
  }

  recordScenarioCheckBack(scenarioId: string, rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.forecastReviewOps.recordScenarioCheckBack(scenarioId, rawInput, actor);
  }

  compareIdeas(ideaAId: string, ideaBId: string, actor: ActorContext = HUMAN_ACTOR) {
    return this.forecastReviewOps.compareIdeas(ideaAId, ideaBId, actor);
  }

  getReviewPreferences() {
    return this.forecastReviewOps.getReviewPreferences();
  }

  updateReviewPreferences(patch: Partial<ReviewPreferences>) {
    return this.forecastReviewOps.updateReviewPreferences(patch);
  }

  getReviewQueue(actor: ActorContext = HUMAN_ACTOR, serendipityOffset = 0) {
    return this.forecastReviewOps.getReviewQueue(actor, serendipityOffset);
  }

  scheduleReview(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.forecastReviewOps.scheduleReview(rawInput, actor);
  }

  recordReviewFeedback(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.forecastReviewOps.recordReviewFeedback(rawInput, actor);
  }

  // ---------------------------------------------------------------------------
  // Drafts & Seed Stall
  // ---------------------------------------------------------------------------

  listDrafts(actor: ActorContext = HUMAN_ACTOR) {
    return this.draftOps.listDrafts(actor);
  }

  getDraftDetail(id: string, actor: ActorContext = HUMAN_ACTOR) {
    return this.draftOps.getDraftDetail(id, actor);
  }

  createDraft(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.draftOps.createDraft(rawInput, actor);
  }

  updateDraft(id: string, rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.draftOps.updateDraft(id, rawInput, actor);
  }

  exportDraftMarkdown(draftId: string, includeProvenance = true) {
    return this.draftOps.exportDraftMarkdown(draftId, includeProvenance);
  }

  listMarketCatalog() {
    return this.marketOps.listMarketCatalog();
  }

  purchaseMarketItem(itemId: string, actor: ActorContext = HUMAN_ACTOR) {
    return this.marketOps.purchaseMarketItem(itemId, actor);
  }

  listIdeaOnMarket(ideaId: string, price = 30, actor: ActorContext = HUMAN_ACTOR) {
    return this.marketOps.listIdeaOnMarket(ideaId, price, actor);
  }

  // ---------------------------------------------------------------------------
  // Garden Gate, operations & backups
  // ---------------------------------------------------------------------------

  listClientConnections() {
    return this.gateOps.listClientConnections();
  }

  createClientConnection(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.gateOps.createClientConnection(rawInput, actor);
  }

  revokeClientConnection(id: string, actor: ActorContext = HUMAN_ACTOR) {
    return this.gateOps.revokeClientConnection(id, actor);
  }

  requestSensitiveAction(
    input: {
      actionType: "delete_idea" | "export_ideas" | "merge_ideas";
      payload: Record<string, unknown>;
      rationale: string;
    },
    actor: ActorContext,
  ) {
    return this.gateOps.requestSensitiveAction(input, actor);
  }

  listPendingApprovals() {
    return this.gateOps.listPendingApprovals();
  }

  resolvePendingApproval(approvalId: string, decision: "approved" | "rejected", actor: ActorContext = HUMAN_ACTOR) {
    return this.gateOps.resolvePendingApproval(approvalId, decision, actor);
  }

  deleteIdeaDirect(ideaId: string, actor: ActorContext = HUMAN_ACTOR) {
    return this.gateOps.deleteIdeaDirect(ideaId, actor);
  }

  listOperations(limit = 40) {
    return this.gateOps.listOperations(limit);
  }

  undoChangeset(operationId: string, actor: ActorContext = HUMAN_ACTOR) {
    return this.gateOps.undoChangeset(operationId, actor);
  }

  exportIdeasMarkdown(options: { tag?: string; includePrivate?: boolean } = {}) {
    return this.gateOps.exportIdeasMarkdown(options);
  }

  exportGardenJson(includePrivate = true) {
    return this.backupOps.exportGardenJson(includePrivate);
  }

  restoreGardenJson(bundle: GardenExportBundle) {
    return this.backupOps.restoreGardenJson(bundle);
  }

  // ---------------------------------------------------------------------------
  // Life Sanctuary: vitality, aims, learning, habits
  // ---------------------------------------------------------------------------

  getLifeSanctuaryState(actor: ActorContext = HUMAN_ACTOR) {
    return this.vitalityOps.getLifeSanctuaryState(actor);
  }

  getBodyTide() {
    return this.vitalityOps.computeBodyTide();
  }

  logVitalityRitual(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.vitalityOps.logVitalityRitual(rawInput, actor);
  }

  resolveDailyChoice(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.vitalityOps.resolveDailyChoice(rawInput, actor);
  }

  getTidemarkBridge() {
    return this.vitalityOps.getTidemarkBridge();
  }

  updateTidemarkBridge(rawInput: unknown) {
    return this.vitalityOps.updateTidemarkBridge(rawInput);
  }

  listLifeQuests(actor: ActorContext = HUMAN_ACTOR) {
    return this.questOps.listQuests(actor);
  }

  createLifeQuest(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.questOps.createQuest(rawInput, actor);
  }

  logQuestMetric(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.questOps.logQuestMetric(rawInput, actor);
  }

  getSanctuarySettings() {
    return this.questOps.getSanctuarySettings();
  }

  updateSanctuarySettings(rawInput: unknown) {
    return this.questOps.updateSanctuarySettings(rawInput);
  }

  listLearningNodes(actor: ActorContext = HUMAN_ACTOR) {
    return this.questOps.listLearningNodes(actor);
  }

  upsertLearningNode(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.questOps.upsertLearningNode(rawInput, actor);
  }

  advanceLearningNode(nodeId: string, actor: ActorContext = HUMAN_ACTOR, evidenceNote?: string) {
    return this.questOps.advanceLearningNode(nodeId, actor, evidenceNote);
  }

  listHabitSystems(actor: ActorContext = HUMAN_ACTOR) {
    return this.questOps.listHabitSystems(actor);
  }

  logHabitSystem(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.questOps.logHabitSystem(rawInput, actor);
  }

  /** Back-compat alias for {@link GardenService.logHabitSystem}. */
  logHabitOrThorn(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.questOps.logHabitSystem(rawInput, actor);
  }

  // ---------------------------------------------------------------------------
  // Cross-realm insights
  // ---------------------------------------------------------------------------

  getLivingWeather(localHour?: number) {
    return this.insightOps.getLivingWeather(localHour);
  }

  simulateTrajectory(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.insightOps.simulateTrajectory(rawInput, actor);
  }

  getTrajectoryBaseline() {
    return this.insightOps.getTrajectoryBaseline();
  }

  getIdentityPortrait(actor: ActorContext = HUMAN_ACTOR) {
    return this.insightOps.getIdentityPortrait(actor);
  }

  /**
   * Computes real-life Wayfarer & Cloud-Glider unlocks strictly from verified `life_events`
   * and live state — starter fixture rows never trigger unearned Day-1 unlocks.
   */
  async getRealLifeUnlocks(actor: ActorContext = HUMAN_ACTOR): Promise<Record<RealLifeUnlockKey, RealLifeUnlockStatus>> {
    this.assertScope(actor, "read");
    const [ideaSearch, lifeState, learningNodes, habits, quests, thornDays, builtSkillEv, bloomQuestEv] =
      await Promise.all([
        this.searchIdeas({ limit: 80 }, actor),
        this.getLifeSanctuaryState(actor),
        this.listLearningNodes(actor),
        this.listHabitSystems(actor),
        this.listLifeQuests(actor),
        this.db.queryOne<{ c: number }>(
          `SELECT COUNT(DISTINCT local_date) AS c FROM life_events
           WHERE user_id = ? AND realm = 'habits' AND event_type = 'thorn_composted'`,
          [this.userId],
        ),
        this.db.queryOne<{ c: number }>(
          `SELECT COUNT(DISTINCT entity_id) AS c FROM life_events
           WHERE user_id = ? AND realm = 'mastery' AND numeric_value >= 2`,
          [this.userId],
        ),
        this.db.queryOne<{ c: number }>(
          `SELECT COUNT(DISTINCT entity_id) AS c FROM life_events
           WHERE user_id = ? AND realm = 'aims' AND event_type = 'aim_bloomed'`,
          [this.userId],
        ),
      ]);
    const ideas = ideaSearch.ideas;
    const userGrownIdeas = ideas.filter(
      (i) => (i.growthStage === "tree" || i.growthStage === "bloom") && i.authorship !== "ai_provisional" && !i.id.includes("idea_"),
    ).length;
    return evaluateRealLifeUnlocks({
      lifeState,
      ideas,
      learningNodes,
      habits,
      quests,
      verifiedEvents: {
        thornCompostDays: Number(thornDays?.c ?? 0),
        builtSkillsLogged: Number(builtSkillEv?.c ?? 0),
        userGrownIdeas,
        userBloomedQuests: Number(bloomQuestEv?.c ?? 0),
      },
    });
  }

  /**
   * Unified Daily Life Surfacing briefing for both the Sanctuary UI and external MCP agents
   * (Claude, Codex, ChatGPT, Siri Shortcuts) — zero private-greenhouse or private-thorn leakage.
   */
  async getDailySurfacing(actor: ActorContext = HUMAN_ACTOR) {
    this.assertScope(actor, "read");
    const [weather, queue, lifeState, ideaSearch, learningNodes, habits, settings, unlocks] = await Promise.all([
      this.getLivingWeather(),
      this.getReviewQueue(actor),
      this.getLifeSanctuaryState(actor),
      this.searchIdeas({ limit: 40 }, actor),
      this.listLearningNodes(actor),
      this.listHabitSystems(actor),
      this.getSanctuarySettings(),
      this.getRealLifeUnlocks(actor),
    ]);
    const ideas = ideaSearch.ideas;
    const encounters = deriveDriftEncounters({ ideas, lifeState, learningNodes, habits });
    const archipelago = buildArchipelago(settings.customIslands);
    const activeIsland = archipelago.find((i) => i.id === settings.activeIslandId) ?? archipelago[0];
    const nextLearningPath = learningNodes.find((n) => n.level === "explored" || n.level === "practiced") ?? null;
    const dueIdeas = (queue.candidates ?? []).slice(0, 3).map((item) => ({
      ideaId: item.idea.id,
      title: item.idea.title,
      stage: item.idea.growthStage,
      whyToday: item.reasons[0] ?? "Gentle Morning Dew revisit",
    }));
    const suggestedNextStep =
      encounters[0]?.whisper ??
      (dueIdeas[0] ? `Revisit "${dueIdeas[0].title}" — ${dueIdeas[0].whyToday}` : "Your Sanctuary is calm and balanced today.");

    return {
      weather: { kind: weather.kind, label: weather.label, reason: weather.reason },
      activeIsland: { id: activeIsland.id, name: activeIsland.name, subtitle: activeIsland.subtitle },
      bodyTidePct: Math.round(lifeState.vitalityAura * 100),
      dailyChoicePending: !lifeState.dailyChoice.chosenOptionId,
      dailyChoiceTitle: lifeState.dailyChoice.title,
      dueIdeas,
      driftEncounters: encounters.map((e) => ({
        id: e.id,
        spirit: e.name,
        title: e.title,
        whisper: e.whisper,
        realLifeAction: e.realLifeActionLabel,
      })),
      nextLearningStep: nextLearningPath
        ? { id: nextLearningPath.id, domain: nextLearningPath.domain, topic: nextLearningPath.topic, level: nextLearningPath.level }
        : null,
      earnedRegaliaCount: Object.values(unlocks).filter((u) => u.unlocked).length,
      suggestedNextStep,
    };
  }
}

function spokenOwner(actor: ActorContext): string {
  return actor.type === "human" ? "human" : `client:${actor.connectionId ?? actor.label}`;
}

/**
 * Every player starts in a clearing. Demo gardens require an explicit local fixture load.
 */
export async function getGardenService(
  userId: string = LOCAL_OWNER_USER_ID,
  dbOverride?: DbClient,
): Promise<GardenService> {
  const db = dbOverride ?? (await getDb());
  const service = new GardenService(db, userId);
  await service.ensureBootstrapped("empty");
  return service;
}

/** Explicit per-user alias for {@link getGardenService}; userId is required. */
export async function getGardenServiceForUser(userId: string, dbOverride?: DbClient): Promise<GardenService> {
  if (!userId || !userId.trim()) {
    throw new DomainError("UNAUTHORIZED", 401, "A user id is required to open a Sanctuary.");
  }
  return getGardenService(userId, dbOverride);
}
