import {
  LogVitalityInputSchema,
  ResolveDailyChoiceInputSchema,
  UpdateTidemarkBridgeSchema,
  VITALITY_META,
  type DailyCrossroadsPrompt,
  type LifeAttributes,
  type LifeSanctuaryState,
  type TidemarkBridgeConfig,
  type VitalityCategory,
  type VitalityLogRecord,
} from "@/contracts/vitality";
import {
  DomainCore,
  DomainError,
  HUMAN_ACTOR,
  localDateKey,
  nowIso,
  parseJson,
  uid,
  type ActorContext,
} from "./base";
import type { CaptureAndSearchOps } from "./capture-ops";

const DEFAULT_TIDEMARK_URL = "https://tidemark-wheat.vercel.app";
export const DAY_MS = 86_400_000;

/** Body Tide never drops below this cozy floor — a quiet day dims the glow, it never "resets" it. */
export const BODY_TIDE_FLOOR = 0.35;
/** Rolling Body Tide window (days) and per-day recency decay. */
const BODY_TIDE_WINDOW_DAYS = 7;
const BODY_TIDE_DECAY = 0.85;
/** Window used for per-category Life Attributes (each category counted independently). */
const ATTRIBUTE_WINDOW_DAYS = 30;

const VITALITY_CATEGORIES: VitalityCategory[] = ["fuel", "training", "hydration", "sleep", "mindfulness"];

const CROSSROADS_DECK: Array<Omit<DailyCrossroadsPrompt, "dateKey" | "chosenOptionId" | "chosenAt">> = [
  {
    id: "choice_morning_compass",
    title: "Dawn at the Sanctuary Crossroads",
    story: "Warm mist lifts off the floating oak. Your apprentice holds a glowing seed in one hand and a training stone in the other. What anchors today?",
    companionId: "sproutling",
    options: [
      {
        id: "forge_body",
        label: "Forge Vitality (Tidemark Ritual)",
        whisper: "Prioritize protein + movement first — sparks Golden Hearth Glow across the island.",
        attribute: "vitality",
        sunbeams: 30,
        dewdrops: 10,
        autoVitality: { category: "training", title: "Committed to today's Tidemark training block", amountLabel: "Daily oath" },
      },
      {
        id: "tend_mind",
        label: "Tend the Idea Meadow",
        whisper: "Water a sleeping thought and follow one curious question without rushing.",
        attribute: "clarity",
        sunbeams: 15,
        dewdrops: 25,
        spawnSeedPrompt: "Morning Sanctuary intention: what single question deserves 20 unhurried minutes today?",
      },
      {
        id: "calm_rhythm",
        label: "Protect Sleep & Hydrate",
        whisper: "Slow down intentionally — calm body, clear sky, zero overdue guilt.",
        attribute: "calm",
        sunbeams: 10,
        dewdrops: 30,
        autoVitality: { category: "hydration", title: "Morning hydration ritual", amountLabel: "500 ml" },
      },
    ],
  },
  {
    id: "choice_afternoon_tide",
    title: "The Midday Energy Tide",
    story: "Pip buzzes past the Seed Stall while clouds drift across the high boughs. Afternoon focus is bending—how does your gardener respond?",
    companionId: "pip",
    options: [
      {
        id: "sunlight_walk",
        label: "15-Min Screen-Free Walk",
        whisper: "Step outside, move your legs, and let analogies surface naturally.",
        attribute: "calm",
        sunbeams: 20,
        dewdrops: 20,
        autoVitality: { category: "mindfulness", title: "Midday sunlight walk", amountLabel: "15 min" },
      },
      {
        id: "fuel_well",
        label: "Fuel with Real Food (Tidemark)",
        whisper: "Skip the crash—log a clean high-protein meal and recharge mana.",
        attribute: "vitality",
        sunbeams: 25,
        dewdrops: 15,
        autoVitality: { category: "fuel", title: "Intentional protein-forward fuel", amountLabel: "40g+ protein" },
      },
      {
        id: "craft_branch",
        label: "Ship One Tiny Artifact",
        whisper: "Turn a half-formed thought into a concrete reversible experiment.",
        attribute: "craft",
        sunbeams: 30,
        dewdrops: 10,
        spawnSeedPrompt: "Smallest concrete experiment I can test in under 30 minutes today:",
      },
    ],
  },
];

function isSafeHttpsUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    return !(
      h === "localhost" ||
      h === "::1" ||
      h.endsWith(".local") ||
      /^127\./.test(h) ||
      /^10\./.test(h) ||
      /^192\.168\./.test(h) ||
      /^169\.254\./.test(h)
    );
  } catch {
    return false;
  }
}


export interface BodyTideReading {
  /** 0.35..1 glow intensity (cozy floor, rolling 7-day). */
  vitalityAura: number;
  /** 0..1 recency-weighted mean of daily scores over the rolling window. */
  tideScore: number;
  /** Rituals logged in the rolling 7-day window. */
  logs7d: number;
  /** Daily scores, index 0 = the last 24h, index 6 = 6–7 days ago. */
  dailyScores: number[];
}

function emptyCounts(): Record<VitalityCategory, number> {
  return { fuel: 0, training: 0, hydration: 0, sleep: 0, mindfulness: 0 };
}

/**
 * One rolling-24h bucket's score. Each category saturates independently so logging one kind of
 * ritual can never lower another, and a single day is capped at 1.0 (no farming).
 */
function dayScore(c: Record<VitalityCategory, number>): number {
  return (
    Math.min(1, c.fuel / 2) * 0.25 +
    Math.min(1, c.training / 1) * 0.35 +
    Math.min(1, c.hydration / 3) * 0.15 +
    Math.min(1, (c.sleep + c.mindfulness) / 2) * 0.25
  );
}

export class VitalityOperations {
  constructor(
    private readonly core: DomainCore,
    private readonly capture: CaptureAndSearchOps,
  ) {}

  private rowToLog(r: Record<string, unknown>): VitalityLogRecord {
    return {
      id: String(r.id),
      category: String(r.category) as VitalityCategory,
      title: String(r.title),
      amountLabel: String(r.amount_label ?? ""),
      metricValue: r.metric_value === null || r.metric_value === undefined ? null : Number(r.metric_value),
      metricUnit: r.metric_unit ? String(r.metric_unit) : null,
      source: String(r.source ?? "sanctuary") as VitalityLogRecord["source"],
      sunbeamsAwarded: Number(r.sunbeams_awarded ?? 0),
      dewdropsAwarded: Number(r.dewdrops_awarded ?? 0),
      createdAt: String(r.created_at),
    };
  }

  async getTidemarkBridge(): Promise<TidemarkBridgeConfig> {
    const raw = await this.core.getMeta("tidemark_bridge_json");
    const parsed = parseJson<Partial<TidemarkBridgeConfig>>(raw, {});
    return {
      connected: parsed.connected ?? true,
      baseUrl: parsed.baseUrl || DEFAULT_TIDEMARK_URL,
      lastSyncedAt: parsed.lastSyncedAt ?? null,
      syncNote: parsed.syncNote || "Linked to Tidemark production on Vercel (Fuel, Training, Body Trends).",
    };
  }

  async updateTidemarkBridge(rawInput: unknown): Promise<TidemarkBridgeConfig> {
    const input = UpdateTidemarkBridgeSchema.parse(rawInput);
    if (!isSafeHttpsUrl(input.baseUrl)) {
      throw new DomainError("INVALID_URL", 400, "Tidemark URL must be a public https:// address.");
    }
    const next: TidemarkBridgeConfig = {
      connected: input.connected,
      baseUrl: input.baseUrl.replace(/\/+$/, ""),
      lastSyncedAt: nowIso(),
      syncNote: input.syncNote || "Connected to Tidemark on Vercel.",
    };
    await this.core.setMeta("tidemark_bridge_json", JSON.stringify(next));
    return next;
  }

  /** Rolling 7-day Body Tide with a 0.35 cozy floor (no harsh reset at midnight). */
  async computeBodyTide(now: Date = new Date()): Promise<BodyTideReading> {
    const since = new Date(now.getTime() - BODY_TIDE_WINDOW_DAYS * DAY_MS).toISOString();
    const rows = await this.core.query<{ category: string; created_at: string }>(
      "SELECT category, created_at FROM vitality_logs WHERE user_id = ? AND created_at >= ?",
      [this.core.userId, since],
    );
    const buckets = Array.from({ length: BODY_TIDE_WINDOW_DAYS }, () => emptyCounts());
    for (const r of rows) {
      const ageMs = now.getTime() - Date.parse(r.created_at);
      if (!Number.isFinite(ageMs)) continue;
      const idx = Math.min(BODY_TIDE_WINDOW_DAYS - 1, Math.max(0, Math.floor(ageMs / DAY_MS)));
      const cat = r.category as VitalityCategory;
      if (cat in buckets[idx]) buckets[idx][cat] += 1;
    }
    const dailyScores = buckets.map((b) => Number(dayScore(b).toFixed(3)));
    let weighted = 0;
    let weights = 0;
    dailyScores.forEach((score, d) => {
      const w = Math.pow(BODY_TIDE_DECAY, d);
      weighted += w * score;
      weights += w;
    });
    const tideScore = weights > 0 ? weighted / weights : 0;
    const vitalityAura = Number(
      Math.min(1, Math.max(BODY_TIDE_FLOOR, BODY_TIDE_FLOOR + (1 - BODY_TIDE_FLOOR) * tideScore)).toFixed(2),
    );
    return { vitalityAura, tideScore: Number(tideScore.toFixed(3)), logs7d: rows.length, dailyScores };
  }

  async getLifeSanctuaryState(actor: ActorContext = HUMAN_ACTOR): Promise<LifeSanctuaryState> {
    this.core.assertScope(actor, "read");
    const userId = this.core.userId;
    const now = new Date();
    const timezone = await this.core.getUserTimezone();
    const dateKey = localDateKey(now, timezone);

    // Per-category counts are computed independently (GROUP BY), never through a shared LIMIT,
    // so logging hydration can never push training out of the window and lower Vitality.
    const attrSince = new Date(now.getTime() - ATTRIBUTE_WINDOW_DAYS * DAY_MS).toISOString();
    const categoryRows = await this.core.query<{ category: string; c: unknown }>(
      "SELECT category, COUNT(*) AS c FROM vitality_logs WHERE user_id = ? AND created_at >= ? GROUP BY category",
      [userId, attrSince],
    );
    const windowCounts = emptyCounts();
    for (const r of categoryRows) {
      const cat = r.category as VitalityCategory;
      if (VITALITY_CATEGORIES.includes(cat)) windowCounts[cat] = Number(r.c);
    }

    // Today's counts in the user's own calendar day.
    const recentRows = await this.core.query<{ category: string; created_at: string }>(
      "SELECT category, created_at FROM vitality_logs WHERE user_id = ? AND created_at >= ?",
      [userId, new Date(now.getTime() - 2 * DAY_MS).toISOString()],
    );
    const todayCounts = emptyCounts();
    for (const r of recentRows) {
      const cat = r.category as VitalityCategory;
      if (!VITALITY_CATEGORIES.includes(cat)) continue;
      if (localDateKey(new Date(r.created_at), timezone) === dateKey) todayCounts[cat] += 1;
    }

    const recentLogs = (
      await this.core.query<Record<string, unknown>>(
        "SELECT * FROM vitality_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 15",
        [userId],
      )
    ).map((r) => this.rowToLog(r));

    const wallet = await this.core.getWallet();
    const ideaCount = await this.core.count(
      "SELECT COUNT(*) AS c FROM ideas WHERE user_id = ? AND state != 'archived'",
      [userId],
    );
    const draftCount = await this.core.count("SELECT COUNT(*) AS c FROM drafts WHERE user_id = ?", [userId]);
    const scenarioCount = await this.core.count("SELECT COUNT(*) AS c FROM scenario_runs WHERE user_id = ?", [userId]);
    const choicesCount = await this.core.count(
      "SELECT COUNT(*) AS c FROM daily_choices WHERE user_id = ? AND date_key >= ?",
      [userId, localDateKey(new Date(now.getTime() - ATTRIBUTE_WINDOW_DAYS * DAY_MS), timezone)],
    );

    const attributes: LifeAttributes = {
      vitality: Math.min(100, 28 + windowCounts.fuel * 10 + windowCounts.training * 14 + choicesCount * 4),
      clarity: Math.min(100, 32 + wallet.totalWaterings * 6 + scenarioCount * 10 + Math.min(20, ideaCount * 2)),
      craft: Math.min(100, 25 + draftCount * 14 + wallet.unlockedUpgrades.length * 12),
      calm: Math.min(
        100,
        30 + windowCounts.hydration * 8 + windowCounts.sleep * 14 + windowCounts.mindfulness * 12,
      ),
    };

    const tide = await this.computeBodyTide(now);

    const dayIndex = Number(dateKey.replace(/-/g, "")) % CROSSROADS_DECK.length;
    const basePrompt = CROSSROADS_DECK[dayIndex];
    const chosenRow = await this.core.queryOne<{ option_id?: string; chosen_at?: string }>(
      "SELECT option_id, chosen_at FROM daily_choices WHERE user_id = ? AND date_key = ?",
      [userId, dateKey],
    );

    const dailyChoice: DailyCrossroadsPrompt = {
      ...basePrompt,
      dateKey,
      chosenOptionId: chosenRow?.option_id ?? null,
      chosenAt: chosenRow?.chosen_at ?? null,
    };

    return {
      todayDateKey: dateKey,
      attributes,
      todayCounts,
      vitalityAura: tide.vitalityAura,
      recentLogs,
      dailyChoice,
      tidemark: await this.getTidemarkBridge(),
      wallet,
    };
  }

  private async insertVitalityLog(input: {
    id: string;
    category: VitalityCategory;
    title: string;
    amountLabel: string;
    metricValue: number | null;
    metricUnit: string | null;
    source: string;
    sunbeams: number;
    dewdrops: number;
    ts: string;
    actor: ActorContext;
  }): Promise<void> {
    await this.core.execute(
      `INSERT INTO vitality_logs
       (id, user_id, category, title, amount_label, metric_value, metric_unit, source, sunbeams_awarded, dewdrops_awarded, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.id,
        this.core.userId,
        input.category,
        input.title,
        input.amountLabel,
        input.metricValue,
        input.metricUnit,
        input.source,
        input.sunbeams,
        input.dewdrops,
        input.ts,
      ],
    );
    await this.core.recordLifeEvent({
      realm: "body",
      eventType: "vitality_ritual",
      entityType: "vitality",
      entityId: input.id,
      metricKey: input.category,
      numericValue: input.metricValue,
      unit: input.metricUnit,
      polarity: "positive",
      sourceRealm: input.source === "tidemark_sync" ? "tidemark" : input.source,
      actor: input.actor,
      payload: { title: input.title, amountLabel: input.amountLabel },
      occurredAt: input.ts,
    });
  }

  async logVitalityRitual(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "cultivate");
    const input = LogVitalityInputSchema.parse(rawInput);
    const meta = VITALITY_META[input.category];
    const id = uid("vit");
    const ts = nowIso();
    const source = actor.type === "external_client" ? "mcp" : input.source;

    // Anti-farming daily saturation caps: extra logs still record truthfully, but cannot inflate currency or Body Tide.
    const DAILY_REWARD_CAP: Record<VitalityCategory, number> = {
      sleep: 1,
      training: 2,
      fuel: 3,
      hydration: 4,
      mindfulness: 2,
    };
    const timezone = await this.core.getUserTimezone();
    const todayKey = localDateKey(new Date(ts), timezone);
    const loggedToday = await this.core.count(
      `SELECT COUNT(*) AS c FROM life_events
       WHERE user_id = ? AND realm = 'body' AND event_type = 'vitality_ritual' AND metric_key = ? AND local_date = ?`,
      [this.core.userId, input.category, todayKey],
    );
    const allowReward =
      (actor.type === "human" || input.source === "tidemark_sync") &&
      loggedToday < DAILY_REWARD_CAP[input.category];
    const sunbeams = allowReward ? meta.sunbeams : 0;
    const dewdrops = allowReward ? meta.dewdrops : 0;

    await this.insertVitalityLog({
      id,
      category: input.category,
      title: input.title,
      amountLabel: input.amountLabel || meta.defaultAmount,
      metricValue: input.metricValue ?? null,
      metricUnit: input.metricUnit ?? null,
      source,
      sunbeams,
      dewdrops,
      ts,
      actor,
    });

    if (sunbeams || dewdrops) {
      await this.core.awardWallet({ sunbeams, dewdrops });
    }
    const op = await this.core.recordOperation({
      action: "log_vitality_ritual",
      entityType: "vitality",
      entityId: id,
      actor,
      summary: allowReward
        ? `${meta.label}: ${input.title} (+${sunbeams} Sunbeams, +${dewdrops} Dewdrops)`
        : `${meta.label}: ${input.title} (logged honestly; daily tide credit already filled)`,
      beforeSnapshot: null,
      afterSnapshot: { id, category: input.category, title: input.title, amountLabel: input.amountLabel },
    });

    const state = await this.getLifeSanctuaryState(actor);
    const logRow = await this.core.queryOne<Record<string, unknown>>(
      "SELECT * FROM vitality_logs WHERE user_id = ? AND id = ?",
      [this.core.userId, id],
    );
    const log = logRow ? this.rowToLog(logRow) : state.recentLogs[0];
    return { log, auraCue: meta.auraCue, operationId: op.id, state };
  }

  async resolveDailyChoice(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "cultivate");
    const input = ResolveDailyChoiceInputSchema.parse(rawInput);
    const stateBefore = await this.getLifeSanctuaryState(actor);
    if (stateBefore.dailyChoice.id !== input.promptId) {
      throw new DomainError("STALE_PROMPT", 409, "That Crossroads prompt belongs to another day.");
    }
    if (stateBefore.dailyChoice.chosenOptionId) {
      return { alreadyChosen: true, spawnedIdeaId: null, state: stateBefore };
    }
    const option = stateBefore.dailyChoice.options.find((o) => o.id === input.optionId);
    if (!option) {
      throw new DomainError("INVALID_OPTION", 400, "Unknown Crossroads choice option.");
    }

    const ts = nowIso();
    const claimed = await this.core.execute(
      `INSERT INTO daily_choices (user_id, date_key, prompt_id, option_id, custom_note, chosen_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (user_id, date_key) DO NOTHING`,
      [this.core.userId, stateBefore.todayDateKey, input.promptId, option.id, input.customNote ?? null, ts],
    );
    if (claimed.changes === 0) {
      // A concurrent request already chose today's path — never pay twice.
      return { alreadyChosen: true, spawnedIdeaId: null, state: await this.getLifeSanctuaryState(actor) };
    }

    await this.core.awardWallet({ sunbeams: option.sunbeams, dewdrops: option.dewdrops });

    if (option.autoVitality) {
      await this.insertVitalityLog({
        id: uid("vit"),
        category: option.autoVitality.category,
        title: option.autoVitality.title,
        amountLabel: option.autoVitality.amountLabel,
        metricValue: null,
        metricUnit: null,
        source: "sanctuary",
        sunbeams: 0,
        dewdrops: 0,
        ts,
        actor,
      });
    }

    let spawnedIdeaId: string | null = null;
    if (option.spawnSeedPrompt) {
      const seedText = input.customNote?.trim()
        ? `${option.spawnSeedPrompt} ${input.customNote.trim()}`
        : option.spawnSeedPrompt;
      const planted = await this.capture.captureIdeas(
        {
          items: [
            {
              verbatimText: seedText,
              title: `Crossroads: ${option.label}`,
              tags: ["sanctuary-choice", option.attribute],
              state: "garden",
            },
          ],
        },
        actor,
      );
      spawnedIdeaId = planted.ideas[0]?.id ?? null;
    }

    await this.core.recordOperation({
      action: "daily_crossroads_choice",
      entityType: "choice",
      entityId: `${stateBefore.todayDateKey}:${option.id}`,
      actor,
      summary: `Chose '${option.label}' at the Daily Crossroads (+${option.sunbeams} Sunbeams, +${option.dewdrops} Dewdrops)`,
      beforeSnapshot: null,
      afterSnapshot: { optionId: option.id, spawnedIdeaId },
    });
    await this.core.recordLifeEvent({
      realm: "sanctuary",
      eventType: "crossroads_choice",
      entityType: "choice",
      entityId: `${stateBefore.todayDateKey}:${option.id}`,
      polarity: "positive",
      actor,
      payload: { attribute: option.attribute, spawnedIdeaId },
      occurredAt: ts,
    });

    return {
      alreadyChosen: false,
      option,
      spawnedIdeaId,
      state: await this.getLifeSanctuaryState(actor),
    };
  }
}
