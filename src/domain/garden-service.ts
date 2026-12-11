import type { FixturePreset, GardenExportBundle, ReviewPreferences } from "@/contracts/types";
import { isAuthRequired } from "@/storage/auth";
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
    defaultPreset: FixturePreset = "typical",
    options: BootstrapOptions = {},
  ): Promise<{ seeded: boolean; preset: string }> {
    const existing = await this.core.getMeta("fixture_preset");
    if (existing) return { seeded: false, preset: existing };
    try {
      await seedFixture(this.db, defaultPreset, {
        userId: this.userId,
        includeDemoClients: options.includeDemoClients ?? this.demoClientsAllowedByDefault(),
      });
      return { seeded: true, preset: defaultPreset };
    } catch (err) {
      // A concurrent first request for the same user may have won the race; its seed is fine.
      const after = await this.core.getMeta("fixture_preset");
      if (after) return { seeded: false, preset: after };
      throw err;
    }
  }

  async loadFixture(preset: FixturePreset, options: BootstrapOptions = {}): Promise<SeedFixtureResult> {
    return seedFixture(this.db, preset, {
      userId: this.userId,
      includeDemoClients: options.includeDemoClients ?? this.demoClientsAllowedByDefault(),
    });
  }

  async getActiveFixture(): Promise<string> {
    return (await this.core.getMeta("fixture_preset")) ?? "typical";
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

  captureIdeas(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.captureOps.captureIdeas(rawInput, actor);
  }

  waterIdea(
    id: string,
    input: { openQuestion?: string; tendingNote?: string } = {},
    actor: ActorContext = HUMAN_ACTOR,
  ) {
    return this.captureOps.waterIdea(id, input, actor);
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
    return this.cultivateOps.createBranch(rawInput, actor);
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

  advanceLearningNode(nodeId: string, actor: ActorContext = HUMAN_ACTOR) {
    return this.questOps.advanceLearningNode(nodeId, actor);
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
}

/**
 * Returns a bootstrapped GardenService for one user. Local owner in local-open mode gets the demo
 * visitor passes (dev/tests); every other user gets a private starter Sanctuary without them.
 */
export async function getGardenService(
  userId: string = LOCAL_OWNER_USER_ID,
  dbOverride?: DbClient,
): Promise<GardenService> {
  const db = dbOverride ?? (await getDb());
  const service = new GardenService(db, userId);
  await service.ensureBootstrapped("typical");
  return service;
}

/** Explicit per-user alias for {@link getGardenService}; userId is required. */
export async function getGardenServiceForUser(userId: string, dbOverride?: DbClient): Promise<GardenService> {
  if (!userId || !userId.trim()) {
    throw new DomainError("UNAUTHORIZED", 401, "A user id is required to open a Sanctuary.");
  }
  return getGardenService(userId, dbOverride);
}
