import {
  computeQuestProgress,
  CreateLearningNodeSchema,
  CreateLifeQuestSchema,
  DEFAULT_SANCTUARY_SETTINGS,
  LogHabitSystemSchema,
  LogQuestMetricSchema,
  UpdateSanctuarySettingsSchema,
  type HabitSystemRecord,
  type LearningNodeRecord,
  type LifeQuestRecord,
  type MasteryLevel,
  type SanctuarySettings,
} from "@/contracts/quests";
import type { GardenWallet } from "@/contracts/garden-economy";
import { resolveWayfarerProfile } from "@/contracts/avatar";
import {
  seedStarterHabits,
  seedStarterLearningNodes,
  seedStarterQuests,
} from "@/storage/fixtures";
import { DomainCore, DomainError, HUMAN_ACTOR, nowIso, parseJson, uid, type ActorContext } from "./base";

const MASTERY_ORDER: MasteryLevel[] = ["explored", "practiced", "built", "mastered"];
const DEFAULT_ATLAS_URL = "https://learning-atlas-kappa.vercel.app";

/** Habit rewards: honest noticing is never farmable; composting a thorn never out-earns tending. */
const HABIT_REWARDS = {
  tended: { sunbeams: 15, dewdrops: 10 },
  composted: { sunbeams: 10, dewdrops: 10 },
  noticed: { sunbeams: 0, dewdrops: 0 },
} as const;

/** Static per-outcome counter updates (never interpolate column names into SQL). */
const HABIT_INCREMENT_SQL = {
  tended: "UPDATE habit_systems SET tended_count = tended_count + 1, last_logged_at = ? WHERE user_id = ? AND id = ?",
  noticed: "UPDATE habit_systems SET noticed_count = noticed_count + 1, last_logged_at = ? WHERE user_id = ? AND id = ?",
  composted:
    "UPDATE habit_systems SET composted_count = composted_count + 1, last_logged_at = ? WHERE user_id = ? AND id = ?",
} as const;

type Row = Record<string, unknown>;

function rowToHabit(r: Row): HabitSystemRecord {
  return {
    id: String(r.id),
    title: String(r.title),
    polarity: String(r.polarity) as HabitSystemRecord["polarity"],
    pillar: String(r.pillar) as HabitSystemRecord["pillar"],
    replacementHabit: String(r.replacement_habit ?? ""),
    clientReadable: Boolean(Number(r.client_readable ?? 1)),
    tendedCount: Number(r.tended_count ?? 0),
    noticedCount: Number(r.noticed_count ?? 0),
    compostedCount: Number(r.composted_count ?? 0),
    lastLoggedAt: r.last_logged_at ? String(r.last_logged_at) : null,
  };
}

function rowToLearningNode(r: Row): LearningNodeRecord {
  return {
    id: String(r.id),
    domain: String(r.domain),
    topic: String(r.topic),
    level: String(r.level) as MasteryLevel,
    evidenceNote: String(r.evidence_note ?? ""),
    atlasUrl: r.atlas_url ? String(r.atlas_url) : null,
    updatedAt: String(r.updated_at),
  };
}

export class QuestOperations {
  constructor(private readonly core: DomainCore) {}

  // ---------------------------------------------------------------------------
  // Life Aims (quests)
  // ---------------------------------------------------------------------------

  private async ensureStarterQuests(): Promise<void> {
    const count = await this.core.count("SELECT COUNT(*) AS c FROM life_quests WHERE user_id = ?", [
      this.core.userId,
    ]);
    if (count > 0) return;
    await seedStarterQuests(this.core.db, this.core.userId);
  }

  rowToQuest(r: Row): LifeQuestRecord {
    const startValue = Number(r.start_value ?? 0);
    const currentValue = Number(r.current_value ?? 0);
    const targetValue = Number(r.target_value ?? 10);
    const { ratio, stage } = computeQuestProgress(startValue, currentValue, targetValue);
    return {
      id: String(r.id),
      title: String(r.title),
      pillar: String(r.pillar ?? "custom") as LifeQuestRecord["pillar"],
      unit: String(r.unit ?? "units"),
      startValue,
      currentValue,
      targetValue,
      stepSize: Number(r.step_size ?? 1),
      progressRatio: ratio,
      stage,
      metricHistory: parseJson<LifeQuestRecord["metricHistory"]>(r.history_json, []),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  private async getQuestRow(id: string): Promise<Row | null> {
    return this.core.queryOne<Row>("SELECT * FROM life_quests WHERE user_id = ? AND id = ?", [
      this.core.userId,
      id,
    ]);
  }

  async listQuests(actor: ActorContext = HUMAN_ACTOR): Promise<LifeQuestRecord[]> {
    this.core.assertScope(actor, "read");
    await this.ensureStarterQuests();
    const rows = await this.core.query<Row>(
      "SELECT * FROM life_quests WHERE user_id = ? ORDER BY updated_at DESC",
      [this.core.userId],
    );
    return rows.map((r) => this.rowToQuest(r));
  }

  async createQuest(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "cultivate");
    await this.ensureStarterQuests();
    const input = CreateLifeQuestSchema.parse(rawInput);
    const current = input.currentValue ?? input.startValue;
    if (input.targetValue === input.startValue) {
      throw new DomainError("INVALID_TARGET", 400, "Target value must differ from start value.");
    }
    const id = uid("quest");
    const ts = nowIso();
    const history = [
      { at: ts, value: current, delta: 0, note: "Quest planted", source: actor.type === "external_client" ? "mcp" : "manual" },
    ];
    await this.core.execute(
      `INSERT INTO life_quests
       (id, user_id, title, pillar, unit, start_value, current_value, target_value, step_size, history_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, this.core.userId, input.title, input.pillar, input.unit, input.startValue, current, input.targetValue, input.stepSize, JSON.stringify(history), ts, ts],
    );
    await this.core.awardWallet({ sunbeams: 15 });
    const op = await this.core.recordOperation({
      action: "create_life_quest",
      entityType: "quest",
      entityId: id,
      actor,
      summary: `Planted Life Aim '${input.title}' (target ${input.targetValue} ${input.unit})`,
      beforeSnapshot: null,
      afterSnapshot: { id, title: input.title, targetValue: input.targetValue, unit: input.unit },
    });
    await this.core.recordLifeEvent({
      realm: "aims",
      eventType: "aim_planted",
      entityType: "quest",
      entityId: id,
      metricKey: input.unit,
      numericValue: current,
      unit: input.unit,
      polarity: "positive",
      actor,
      payload: { title: input.title, pillar: input.pillar, targetValue: input.targetValue },
      occurredAt: ts,
    });
    const row = await this.getQuestRow(id);
    if (!row) throw new DomainError("QUEST_FAILED", 500, "Life Aim could not be read back.");
    return { quest: this.rowToQuest(row), wallet: await this.core.getWallet(), operationId: op.id };
  }

  async logQuestMetric(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "cultivate");
    await this.ensureStarterQuests();
    const input = LogQuestMetricSchema.parse(rawInput);
    const row = await this.getQuestRow(input.questId);
    if (!row) throw new DomainError("NOT_FOUND", 404, "Life Quest not found.");
    const before = this.rowToQuest(row);
    const nextValue =
      input.newValue !== undefined
        ? input.newValue
        : before.currentValue + (input.delta !== undefined ? input.delta : before.stepSize);
    const delta = Number((nextValue - before.currentValue).toFixed(2));
    const ts = nowIso();
    const source = actor.type === "external_client" ? "mcp" : input.source;
    const history = [
      ...before.metricHistory,
      { at: ts, value: nextValue, delta, note: input.note || "Progress logged", source },
    ].slice(-30);
    await this.core.execute(
      "UPDATE life_quests SET current_value = ?, history_json = ?, updated_at = ? WHERE user_id = ? AND id = ?",
      [nextValue, JSON.stringify(history), ts, this.core.userId, before.id],
    );

    const updatedRow = await this.getQuestRow(before.id);
    if (!updatedRow) throw new DomainError("NOT_FOUND", 404, "Life Quest not found.");
    const after = this.rowToQuest(updatedRow);
    const leveledUp = after.stage !== before.stage;
    const sunbeams = leveledUp ? 35 : 15;
    const dewdrops = leveledUp ? 20 : 10;
    await this.core.awardWallet({ sunbeams, dewdrops });
    const op = await this.core.recordOperation({
      action: "log_quest_metric",
      entityType: "quest",
      entityId: before.id,
      actor,
      summary: `Logged ${nextValue} ${after.unit} on '${after.title}' (${Math.round(after.progressRatio * 100)}%)`,
      beforeSnapshot: { currentValue: before.currentValue },
      afterSnapshot: { currentValue: nextValue, stage: after.stage },
    });
    await this.core.recordLifeEvent({
      realm: "aims",
      eventType: after.stage === "bloom" && before.stage !== "bloom" ? "aim_bloomed" : "aim_metric_logged",
      entityType: "quest",
      entityId: before.id,
      metricKey: after.unit,
      numericValue: nextValue,
      unit: after.unit,
      polarity: delta >= 0 ? "positive" : "neutral",
      sourceRealm: source === "tidemark" ? "tidemark" : undefined,
      actor,
      payload: { delta, fromStage: before.stage, toStage: after.stage, progressRatio: after.progressRatio },
      occurredAt: ts,
    });
    return {
      quest: after,
      leveledUp,
      reward: { sunbeams, dewdrops },
      wallet: await this.core.getWallet(),
      operationId: op.id,
    };
  }

  // ---------------------------------------------------------------------------
  // Sanctuary settings
  // ---------------------------------------------------------------------------

  async getSanctuarySettings(): Promise<SanctuarySettings> {
    const raw = await this.core.getMeta("sanctuary_settings_json");
    const parsed = parseJson<Partial<SanctuarySettings>>(raw, {});
    const merged: SanctuarySettings = {
      ...DEFAULT_SANCTUARY_SETTINGS,
      ...parsed,
      wayfarer: resolveWayfarerProfile(parsed.wayfarer),
      customIslands: Array.isArray(parsed.customIslands) ? parsed.customIslands : [],
      activeIslandId: parsed.activeIslandId || "hearth_isle",
      preferredVessel: parsed.preferredVessel || "sky_skiff",
    };
    return { ...merged, weatherOverride: merged.weatherOverride ?? "auto" };
  }

  async updateSanctuarySettings(rawInput: unknown): Promise<SanctuarySettings> {
    const patch = UpdateSanctuarySettingsSchema.parse(rawInput);
    const current = await this.getSanctuarySettings();
    const { wayfarer: wayfarerPatch, ...rest } = patch;
    const definedRest = Object.fromEntries(
      Object.entries(rest).filter(([, v]) => v !== undefined),
    ) as Partial<SanctuarySettings>;
    const nextWayfarer = wayfarerPatch
      ? {
          ...current.wayfarer,
          ...Object.fromEntries(Object.entries(wayfarerPatch).filter(([, v]) => v !== undefined)),
        }
      : current.wayfarer;
    const next: SanctuarySettings = {
      ...current,
      ...definedRest,
      wayfarer: nextWayfarer,
    };
    await this.core.setMeta("sanctuary_settings_json", JSON.stringify(next));
    return next;
  }

  // ---------------------------------------------------------------------------
  // Learning Atlas constellations
  // ---------------------------------------------------------------------------

  private async ensureStarterLearningAndHabits(): Promise<void> {
    const userId = this.core.userId;
    const lc = await this.core.count("SELECT COUNT(*) AS c FROM learning_nodes WHERE user_id = ?", [userId]);
    if (lc === 0) await seedStarterLearningNodes(this.core.db, userId);
    const hc = await this.core.count("SELECT COUNT(*) AS c FROM habit_systems WHERE user_id = ?", [userId]);
    if (hc === 0) await seedStarterHabits(this.core.db, userId);
  }

  async listLearningNodes(actor: ActorContext = HUMAN_ACTOR): Promise<LearningNodeRecord[]> {
    this.core.assertScope(actor, "read");
    await this.ensureStarterLearningAndHabits();
    const rows = await this.core.query<Row>(
      "SELECT * FROM learning_nodes WHERE user_id = ? ORDER BY updated_at DESC",
      [this.core.userId],
    );
    return rows.map(rowToLearningNode);
  }

  /**
   * Upserts one learning node with zero duplicates: by (user, source_realm, external_node_id) when
   * an external id is given (Learning Atlas sync), otherwise by (user, lower(domain), lower(topic)).
   * Mastery never silently regresses on re-log, and rewards are paid only for new nodes or real
   * level-ups (re-logging the same node earns nothing).
   */
  async upsertLearningNode(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "cultivate");
    await this.ensureStarterLearningAndHabits();
    const input = CreateLearningNodeSchema.parse(rawInput);
    const userId = this.core.userId;
    const ts = nowIso();
    const externalNodeId = input.externalNodeId?.trim() || null;
    const sourceRealm = input.sourceRealm;

    let existing: Row | null = null;
    if (externalNodeId) {
      existing = await this.core.queryOne<Row>(
        "SELECT * FROM learning_nodes WHERE user_id = ? AND source_realm = ? AND external_node_id = ? LIMIT 1",
        [userId, sourceRealm, externalNodeId],
      );
    }
    if (!existing) {
      existing = await this.core.queryOne<Row>(
        `SELECT * FROM learning_nodes
         WHERE user_id = ? AND lower(domain) = lower(CAST(? AS TEXT)) AND lower(topic) = lower(CAST(? AS TEXT))
         ORDER BY updated_at DESC LIMIT 1`,
        [userId, input.domain, input.topic],
      );
      // Never merge into a node already bound to a DIFFERENT external id from the same realm.
      if (
        existing &&
        externalNodeId &&
        existing.external_node_id &&
        String(existing.source_realm) === sourceRealm &&
        String(existing.external_node_id) !== externalNodeId
      ) {
        existing = null;
      }
    }

    let id: string;
    let created = false;
    let leveledUp = false;
    let level: MasteryLevel = input.level;
    if (existing) {
      id = String(existing.id);
      const prevLevel = String(existing.level) as MasteryLevel;
      level =
        MASTERY_ORDER.indexOf(input.level) > MASTERY_ORDER.indexOf(prevLevel) ? input.level : prevLevel;
      leveledUp = level !== prevLevel;
      await this.core.execute(
        `UPDATE learning_nodes SET domain = ?, topic = ?, level = ?, evidence_note = ?, atlas_url = ?,
           source_realm = ?, external_node_id = ?, updated_at = ?
         WHERE user_id = ? AND id = ?`,
        [
          input.domain,
          input.topic,
          level,
          input.evidenceNote || String(existing.evidence_note ?? ""),
          input.atlasUrl ?? (existing.atlas_url ? String(existing.atlas_url) : DEFAULT_ATLAS_URL),
          externalNodeId ? sourceRealm : String(existing.source_realm ?? sourceRealm),
          externalNodeId ?? (existing.external_node_id ? String(existing.external_node_id) : null),
          ts,
          userId,
          id,
        ],
      );
    } else {
      id = uid("learn");
      created = true;
      await this.core.execute(
        `INSERT INTO learning_nodes (id, user_id, domain, topic, level, evidence_note, atlas_url, source_realm, external_node_id, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, userId, input.domain, input.topic, input.level, input.evidenceNote, input.atlasUrl ?? DEFAULT_ATLAS_URL, sourceRealm, externalNodeId, ts],
      );
    }

    const reward = created ? { sunbeams: 20, dewdrops: 10 } : leveledUp ? { sunbeams: 25, dewdrops: 15 } : { sunbeams: 0, dewdrops: 0 };
    if (reward.sunbeams || reward.dewdrops) await this.core.awardWallet(reward);

    await this.core.recordOperation({
      action: "learning_atlas_node",
      entityType: "learning",
      entityId: id,
      actor,
      summary: created
        ? `Expanded Learning Atlas: ${input.domain} → ${input.topic} (${level})`
        : `Refreshed Learning Atlas node ${input.domain} → ${input.topic} (${level})`,
      beforeSnapshot: existing ? { level: String(existing.level) } : null,
      afterSnapshot: { id, domain: input.domain, topic: input.topic, level },
    });
    if (created || leveledUp) {
      await this.core.recordLifeEvent({
        realm: "mastery",
        eventType: created ? "learning_node_planted" : "learning_mastery_advanced",
        entityType: "learning",
        entityId: id,
        metricKey: "mastery_level",
        numericValue: MASTERY_ORDER.indexOf(level),
        unit: "level",
        polarity: "positive",
        sourceRealm: sourceRealm === "learning_atlas" ? "learning_atlas" : undefined,
        externalEventId: externalNodeId,
        actor,
        payload: { domain: input.domain, topic: input.topic, level },
        occurredAt: ts,
      });
    }
    return {
      nodeId: id,
      created,
      leveledUp,
      level,
      reward,
      nodes: await this.listLearningNodes(actor),
      wallet: await this.core.getWallet(),
    };
  }

  async advanceLearningNode(
    nodeId: string,
    actor: ActorContext = HUMAN_ACTOR,
    evidenceNote?: string,
  ) {
    this.core.assertScope(actor, "cultivate");
    if (actor.type === "external_client") {
      throw new DomainError(
        "HUMAN_CONFIRMATION_REQUIRED",
        403,
        "External agents cannot unilaterally advance permanent Learning mastery; propose via Learning Atlas or let the human confirm.",
      );
    }
    await this.ensureStarterLearningAndHabits();
    const userId = this.core.userId;
    const row = await this.core.queryOne<Row>("SELECT * FROM learning_nodes WHERE user_id = ? AND id = ?", [
      userId,
      nodeId,
    ]);
    if (!row) throw new DomainError("NOT_FOUND", 404, "Learning node not found.");
    const cur = String(row.level) as MasteryLevel;
    const next = MASTERY_ORDER[Math.min(MASTERY_ORDER.length - 1, MASTERY_ORDER.indexOf(cur) + 1)];
    const combinedEvidence = (evidenceNote?.trim() || String(row.evidence_note ?? "")).trim();
    if (next !== cur && (next === "built" || next === "mastered") && combinedEvidence.length < 6) {
      throw new DomainError(
        "EVIDENCE_REQUIRED",
        400,
        "Record what you actually built, shipped, or taught (at least 6 characters) before unlocking Built or Mastered.",
      );
    }
    const ts = nowIso();
    let wallet: GardenWallet;
    if (next === cur) {
      // Already mastered: no farming by re-advancing.
      wallet = await this.core.getWallet();
    } else {
      await this.core.execute(
        "UPDATE learning_nodes SET level = ?, evidence_note = ?, updated_at = ? WHERE user_id = ? AND id = ?",
        [next, combinedEvidence, ts, userId, nodeId],
      );
      wallet = await this.core.awardWallet({ sunbeams: 25, dewdrops: 15 });
      await this.core.recordLifeEvent({
        realm: "mastery",
        eventType: "learning_mastery_advanced",
        entityType: "learning",
        entityId: nodeId,
        metricKey: "mastery_level",
        numericValue: MASTERY_ORDER.indexOf(next),
        unit: "level",
        polarity: "positive",
        actor,
        payload: { domain: String(row.domain), topic: String(row.topic), from: cur, to: next },
        occurredAt: ts,
      });
    }
    return { level: next, nodes: await this.listLearningNodes(actor), wallet };
  }

  // ---------------------------------------------------------------------------
  // Habit & Thorn systems
  // ---------------------------------------------------------------------------

  async listHabitSystems(actor: ActorContext = HUMAN_ACTOR): Promise<HabitSystemRecord[]> {
    this.core.assertScope(actor, "read");
    await this.ensureStarterLearningAndHabits();
    const rows = await this.core.query<Row>(
      "SELECT * FROM habit_systems WHERE user_id = ? ORDER BY polarity ASC, title ASC",
      [this.core.userId],
    );
    const habits = rows.map(rowToHabit);
    return actor.type === "external_client" ? habits.filter((h) => h.clientReadable) : habits;
  }

  /**
   * Logs a habit or thorn honestly:
   *  - `noticed`  → noticed_count + 1, never tended_count, awards 0 (zero-shame, zero farming)
   *  - `composted`→ composted_count + 1, awards 10 Sunbeams / 10 Dewdrops (thorns only)
   *  - `tended`   → tended_count + 1, awards 15 Sunbeams / 10 Dewdrops
   * New thorns default to private (`client_readable = 0`); new tend habits default to readable.
   */
  async logHabitSystem(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "cultivate");
    await this.ensureStarterLearningAndHabits();
    const input = LogHabitSystemSchema.parse(rawInput);
    const userId = this.core.userId;
    const ts = nowIso();
    let id = input.habitId;
    let createdNow = false;
    if (!id) {
      if (!input.title) throw new DomainError("VALIDATION_ERROR", 400, "Provide habitId or title.");
      id = uid(input.polarity === "thorn" ? "thorn" : "hab");
      createdNow = true;
      const clientReadable = input.clientReadable ?? input.polarity !== "thorn";
      await this.core.execute(
        `INSERT INTO habit_systems (id, user_id, title, polarity, pillar, replacement_habit, client_readable, tended_count, noticed_count, composted_count, last_logged_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?)`,
        [id, userId, input.title, input.polarity, input.pillar, input.replacementHabit ?? "", clientReadable ? 1 : 0, ts],
      );
    }
    const existingRow = await this.core.queryOne<Row>("SELECT * FROM habit_systems WHERE user_id = ? AND id = ?", [
      userId,
      id,
    ]);
    if (!existingRow) throw new DomainError("NOT_FOUND", 404, "Habit system not found.");
    const existing = rowToHabit(existingRow);
    if (actor.type === "external_client" && !existing.clientReadable && !createdNow) {
      throw new DomainError("NOT_FOUND", 404, "Habit system not found.");
    }

    if (input.habitId && (input.replacementHabit !== undefined || input.clientReadable !== undefined)) {
      await this.core.execute(
        "UPDATE habit_systems SET replacement_habit = ?, client_readable = ? WHERE user_id = ? AND id = ?",
        [
          input.replacementHabit ?? existing.replacementHabit,
          (input.clientReadable ?? existing.clientReadable) ? 1 : 0,
          userId,
          id,
        ],
      );
    }

    const isThorn = existing.polarity === "thorn";
    const outcome: "tended" | "noticed" | "composted" =
      input.outcome === "composted" && !isThorn ? "tended" : input.outcome;
    const column =
      outcome === "noticed" ? "noticed_count" : outcome === "composted" ? "composted_count" : "tended_count";
    const eventType = `${isThorn ? "thorn" : "habit"}_${outcome}`;

    // Real-life progression guard: positive habit roots / thorn redirects credit once per local calendar day.
    // Honest `noticed` logs always record freely with 0 reward.
    const tz = await this.core.getUserTimezone();
    const todayLocal = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(ts));
    const alreadyCreditedToday =
      outcome !== "noticed" &&
      (await this.core.count(
        `SELECT COUNT(*) AS c FROM life_events
         WHERE user_id = ? AND realm = 'habits' AND entity_id = ? AND event_type = ? AND local_date = ?`,
        [userId, id, eventType, todayLocal],
      )) > 0;

    if (!alreadyCreditedToday) {
      await this.core.execute(HABIT_INCREMENT_SQL[outcome], [ts, userId, id]);
    }
    const reward = alreadyCreditedToday ? { sunbeams: 0, dewdrops: 0 } : HABIT_REWARDS[outcome];
    const wallet =
      reward.sunbeams || reward.dewdrops ? await this.core.awardWallet({ ...reward }) : await this.core.getWallet();

    await this.core.recordLifeEvent({
      realm: "habits",
      eventType,
      entityType: "habit",
      entityId: id,
      metricKey: column,
      numericValue: 1,
      unit: "log",
      polarity: outcome === "noticed" ? "neutral" : "positive",
      actor,
      payload: {
        polarity: existing.polarity,
        pillar: existing.pillar,
        clientReadable: input.clientReadable ?? existing.clientReadable,
      },
      occurredAt: ts,
    });

    const updatedRow = await this.core.queryOne<Row>("SELECT * FROM habit_systems WHERE user_id = ? AND id = ?", [
      userId,
      id,
    ]);
    const habit = updatedRow ? rowToHabit(updatedRow) : existing;
    return {
      habit,
      outcome,
      reward: { ...reward },
      habits: await this.listHabitSystems(actor),
      wallet,
    };
  }

  /** Back-compat alias for {@link logHabitSystem}. */
  logHabitOrThorn(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    return this.logHabitSystem(rawInput, actor);
  }
}
