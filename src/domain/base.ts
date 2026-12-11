import crypto from "node:crypto";
import { computeGrowthStage } from "@/contracts/engines";
import {
  inferSeedSpecies,
  type GardenWallet,
  type WateringCanTier,
} from "@/contracts/garden-economy";
import type {
  Authorship,
  ClientScope,
  IdeaLifecycleState,
  IdeaRecord,
  IdeaStance,
  IdeaSummaryView,
  OperationChangesetRecord,
} from "@/contracts/types";
import type { DbClient, SqlParam } from "@/storage/db";
import { LOCAL_OWNER_USER_ID } from "@/storage/schema";

export class DomainError extends Error {
  constructor(
    public readonly code: string,
    public readonly statusCode: number,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export interface ActorContext {
  type: "human" | "external_client";
  connectionId: string | null;
  label: string;
  scopes: Array<ClientScope | "admin">;
  claimedModelName?: string | null;
}

export const HUMAN_ACTOR: ActorContext = {
  type: "human",
  connectionId: null,
  label: "Founder (Human)",
  scopes: ["capture_only", "read", "cultivate", "draft", "admin"],
};

export function uid(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

export function sha256(text: string): string {
  return crypto.createHash("sha256").update(text).digest("hex");
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string") return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** YYYY-MM-DD calendar date in the given IANA timezone (falls back to UTC on bad zones). */
export function localDateKey(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/** 0..23 hour of day in the given IANA timezone (falls back to server local time on bad zones). */
export function localHourIn(date: Date, timeZone: string): number {
  try {
    const raw = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      hourCycle: "h23",
    }).format(date);
    const hour = Number.parseInt(raw, 10);
    return Number.isFinite(hour) ? hour % 24 : date.getHours();
  } catch {
    return date.getHours();
  }
}

export type LifeEventPolarity = "positive" | "neutral" | "negative";

export interface LifeEventInput {
  /** Which part of the island this happened in, e.g. body | mind | mastery | habits | aims. */
  realm: string;
  eventType: string;
  entityType?: string | null;
  entityId?: string | null;
  metricKey?: string | null;
  numericValue?: number | null;
  unit?: string | null;
  polarity?: LifeEventPolarity;
  sourceRealm?: string;
  externalEventId?: string | null;
  /** When set, a second write with the same key for this user is a no-op that returns the first event. */
  idempotencyKey?: string | null;
  authorityRank?: number;
  actor?: ActorContext;
  payload?: Record<string, unknown>;
  occurredAt?: string;
}

export interface LifeEventRecordResult {
  id: string;
  localDate: string;
  occurredAt: string;
  replayed: boolean;
}

type Row = Record<string, unknown>;

/**
 * Shared multi-tenant domain kernel. Every statement issued from here (and from every *Ops class
 * built on top of it) is scoped to `this.userId`, and is written in dialect-neutral SQL so the same
 * code runs against local SQLite and Supabase Postgres.
 */
export class DomainCore {
  constructor(
    public readonly db: DbClient,
    public readonly userId: string = LOCAL_OWNER_USER_ID,
  ) {}

  // ---------------------------------------------------------------------------
  // Thin user-scoped query helpers
  // ---------------------------------------------------------------------------

  query<T = Row>(sql: string, params: SqlParam[] = []): Promise<T[]> {
    return this.db.query<T>(sql, params);
  }

  queryOne<T = Row>(sql: string, params: SqlParam[] = []): Promise<T | null> {
    return this.db.queryOne<T>(sql, params);
  }

  execute(sql: string, params: SqlParam[] = []): Promise<{ changes: number }> {
    return this.db.execute(sql, params);
  }

  async count(sql: string, params: SqlParam[] = []): Promise<number> {
    const row = await this.db.queryOne<{ c: unknown }>(sql, params);
    return Number(row?.c ?? 0);
  }

  async syncIdeaFts(idea: {
    id: string;
    title: string;
    verbatimText: string;
    assistantSummary: string | null;
    tags: string[];
    embeddable: boolean;
  }): Promise<void> {
    await this.db.syncIdeaFts(this.userId, idea);
  }

  /** Removes an idea from the keyword index (SQLite FTS5); Postgres indexes rows directly. */
  async removeIdeaFts(ideaId: string): Promise<void> {
    await this.db.syncIdeaFts(this.userId, {
      id: ideaId,
      title: "",
      verbatimText: "",
      assistantSummary: null,
      tags: [],
      embeddable: false,
    });
  }

  async getMeta(key: string): Promise<string | null> {
    const row = await this.db.queryOne<{ value: string }>(
      "SELECT value FROM app_meta WHERE user_id = ? AND key = ?",
      [this.userId, key],
    );
    return row?.value ?? null;
  }

  async setMeta(key: string, value: string): Promise<void> {
    await this.db.execute(
      `INSERT INTO app_meta (user_id, key, value) VALUES (?, ?, ?)
       ON CONFLICT (user_id, key) DO UPDATE SET value = excluded.value`,
      [this.userId, key, value],
    );
  }

  async getUserTimezone(): Promise<string> {
    const row = await this.db.queryOne<{ timezone: string }>(
      "SELECT timezone FROM review_preferences WHERE user_id = ?",
      [this.userId],
    );
    return row?.timezone || "America/New_York";
  }

  // ---------------------------------------------------------------------------
  // Auth & scopes
  // ---------------------------------------------------------------------------

  async authenticateBearerToken(
    rawToken: string | null | undefined,
    claimedModelName?: string | null,
  ): Promise<ActorContext> {
    if (!rawToken || !rawToken.trim()) {
      throw new DomainError(
        "UNAUTHORIZED",
        401,
        "Missing Bearer client token. Create a scoped client token at the Garden Gate.",
      );
    }
    const token = rawToken.replace(/^Bearer\s+/i, "").trim();
    const hash = sha256(token);
    const row = await this.db.queryOne<{
      id: string;
      name: string;
      scopes_json: string;
      revoked_at: string | null;
    }>(
      `SELECT id, name, scopes_json, revoked_at FROM client_connections WHERE user_id = ? AND token_hash = ?`,
      [this.userId, hash],
    );

    if (!row) {
      throw new DomainError("UNAUTHORIZED", 401, "Invalid client token.");
    }
    if (row.revoked_at) {
      throw new DomainError(
        "TOKEN_REVOKED",
        403,
        `Client connection '${row.name}' was revoked at ${row.revoked_at}.`,
      );
    }

    await this.db.execute(
      "UPDATE client_connections SET last_used_at = ? WHERE user_id = ? AND id = ?",
      [nowIso(), this.userId, row.id],
    );

    const scopes = parseJson<ClientScope[]>(row.scopes_json, []);
    return {
      type: "external_client",
      connectionId: row.id,
      label: row.name,
      scopes,
      claimedModelName: claimedModelName ?? null,
    };
  }

  assertScope(actor: ActorContext, required: ClientScope | "admin"): void {
    if (actor.scopes.includes("admin")) return;
    if (actor.scopes.includes(required)) return;
    throw new DomainError(
      "FORBIDDEN_SCOPE",
      403,
      `Client '${actor.label}' lacks required scope '${required}'. Granted scopes: [${actor.scopes.join(", ")}].`,
      { required, granted: actor.scopes },
    );
  }

  // ---------------------------------------------------------------------------
  // Ideas
  // ---------------------------------------------------------------------------

  rowToIdea(row: Row): IdeaRecord {
    return {
      id: String(row.id),
      sourceId: String(row.source_id),
      batchId: row.batch_id ? String(row.batch_id) : null,
      sourceSpan: parseJson(row.source_span_json, null),
      title: String(row.title),
      verbatimText: String(row.verbatim_text),
      assistantSummary: row.assistant_summary ? String(row.assistant_summary) : null,
      state: String(row.state) as IdeaLifecycleState,
      authorship: String(row.authorship) as Authorship,
      stance: String(row.stance) as IdeaStance,
      ringCount: Number(row.ring_count ?? 1),
      grafted: Boolean(Number(row.grafted ?? 0)),
      tags: parseJson<string[]>(row.tags_json, []),
      openQuestions: parseJson<string[]>(row.open_questions_json, []),
      privacy: {
        clientReadable: Boolean(Number(row.client_readable ?? 0)),
        embeddable: Boolean(Number(row.embeddable ?? 0)),
        resurfaceable: Boolean(Number(row.resurfaceable ?? 0)),
      },
      sourceFidelity: String(row.source_fidelity) as IdeaRecord["sourceFidelity"],
      attestedConnectionId: row.attested_connection_id
        ? String(row.attested_connection_id)
        : null,
      claimedClientLabel: String(row.claimed_client_label),
      revision: Number(row.revision ?? 1),
      revisitCount: Number(row.revisit_count ?? 0),
      lastUserEngagedAt: String(row.last_user_engaged_at),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  async getIdeaRow(id: string): Promise<Row | null> {
    return this.db.queryOne<Row>("SELECT * FROM ideas WHERE user_id = ? AND id = ?", [
      this.userId,
      id,
    ]);
  }

  async enrichIdeaSummaries(ideas: IdeaRecord[]): Promise<IdeaSummaryView[]> {
    if (ideas.length === 0) return [];
    const branchCounts = new Map<string, number>();
    const edgeCounts = new Map<string, number>();
    const scenarioCounts = new Map<string, number>();
    const draftCounts = new Map<string, number>();

    const edges = await this.db.query<{
      from_idea_id: string;
      to_idea_id: string;
      relation_type: string;
    }>(
      "SELECT from_idea_id, to_idea_id, relation_type FROM idea_edges WHERE user_id = ? AND status != 'rejected'",
      [this.userId],
    );

    for (const e of edges) {
      edgeCounts.set(e.from_idea_id, (edgeCounts.get(e.from_idea_id) ?? 0) + 1);
      edgeCounts.set(e.to_idea_id, (edgeCounts.get(e.to_idea_id) ?? 0) + 1);
      if (e.relation_type === "derived_from" || e.relation_type === "contradicts") {
        branchCounts.set(e.from_idea_id, (branchCounts.get(e.from_idea_id) ?? 0) + 1);
      }
    }

    const scenarios = await this.db.query<{ idea_id: string; cnt: unknown }>(
      "SELECT idea_id, COUNT(*) AS cnt FROM scenario_runs WHERE user_id = ? GROUP BY idea_id",
      [this.userId],
    );
    for (const s of scenarios) scenarioCounts.set(s.idea_id, Number(s.cnt));

    const drafts = await this.db.query<{ linked_idea_ids_json: string }>(
      "SELECT linked_idea_ids_json FROM drafts WHERE user_id = ?",
      [this.userId],
    );
    for (const d of drafts) {
      for (const id of parseJson<string[]>(d.linked_idea_ids_json, [])) {
        draftCounts.set(id, (draftCounts.get(id) ?? 0) + 1);
      }
    }

    const nowMs = Date.now();
    return ideas.map((idea) => {
      const branchCount = branchCounts.get(idea.id) ?? 0;
      const edgeCount = edgeCounts.get(idea.id) ?? 0;
      const draftCount = draftCounts.get(idea.id) ?? 0;
      const scenarioCount = scenarioCounts.get(idea.id) ?? 0;
      const hydratedRecently =
        nowMs - Date.parse(idea.lastUserEngagedAt) <= 48 * 3_600_000 &&
        idea.revisitCount > 0;
      return {
        ...idea,
        branchCount,
        edgeCount,
        draftCount,
        scenarioCount,
        hydratedRecently,
        seedSpecies: inferSeedSpecies({
          tags: idea.tags,
          text: `${idea.title} ${idea.verbatimText}`,
          grafted: idea.grafted,
          clientReadable: idea.privacy.clientReadable,
        }),
        growthStage: computeGrowthStage({
          state: idea.state,
          branchCount,
          edgeCount,
          revisitCount: idea.revisitCount,
          draftCount,
          scenarioCount,
        }),
      };
    });
  }

  async enrichOne(idea: IdeaRecord): Promise<IdeaSummaryView> {
    const [enriched] = await this.enrichIdeaSummaries([idea]);
    return enriched;
  }

  async getIdeaRawOrThrow(id: string, actor: ActorContext): Promise<IdeaRecord> {
    const row = await this.getIdeaRow(id);
    if (!row) {
      throw new DomainError("NOT_FOUND", 404, "Idea not found.");
    }
    const idea = this.rowToIdea(row);
    if (actor.type === "external_client" && !idea.privacy.clientReadable) {
      throw new DomainError("NOT_FOUND", 404, "Idea not found.");
    }
    return idea;
  }

  // ---------------------------------------------------------------------------
  // Operation log, life events & idempotency
  // ---------------------------------------------------------------------------

  async recordOperation(input: {
    action: string;
    entityType: string;
    entityId: string;
    actor: ActorContext;
    summary: string;
    beforeSnapshot: Record<string, unknown> | null;
    afterSnapshot: Record<string, unknown> | null;
  }): Promise<OperationChangesetRecord> {
    const id = uid("op");
    const createdAt = nowIso();
    await this.db.execute(
      `INSERT INTO operations (
        id, user_id, action, entity_type, entity_id, actor_type, attested_connection_id,
        claimed_actor_label, summary, before_snapshot_json, after_snapshot_json,
        undone_by_operation_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
      [
        id,
        this.userId,
        input.action,
        input.entityType,
        input.entityId,
        input.actor.type,
        input.actor.connectionId,
        input.actor.label,
        input.summary,
        input.beforeSnapshot ? JSON.stringify(input.beforeSnapshot) : null,
        input.afterSnapshot ? JSON.stringify(input.afterSnapshot) : null,
        createdAt,
      ],
    );
    return {
      id,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      actorType: input.actor.type,
      attestedConnectionId: input.actor.connectionId,
      claimedActorLabel: input.actor.label,
      summary: input.summary,
      beforeSnapshot: input.beforeSnapshot,
      afterSnapshot: input.afterSnapshot,
      undoneByOperationId: null,
      createdAt,
    };
  }

  /**
   * Appends one row to the user's append-only `life_events` ledger. Domain ops call this for
   * vitality rituals, aim metrics, habit/thorn logs, learning mastery and idea waterings so that
   * weather, Body Tide, trajectories and portraits can all read one honest timeline.
   */
  async recordLifeEvent(input: LifeEventInput): Promise<LifeEventRecordResult> {
    if (input.idempotencyKey) {
      const existing = await this.db.queryOne<{ id: string; local_date: string; occurred_at: string }>(
        "SELECT id, local_date, occurred_at FROM life_events WHERE user_id = ? AND idempotency_key = ? LIMIT 1",
        [this.userId, input.idempotencyKey],
      );
      if (existing) {
        return {
          id: existing.id,
          localDate: existing.local_date,
          occurredAt: existing.occurred_at,
          replayed: true,
        };
      }
    }
    const id = uid("evt");
    const createdAt = nowIso();
    const occurredAt = input.occurredAt ?? createdAt;
    const timezone = await this.getUserTimezone();
    const occurredDate = new Date(occurredAt);
    const localDate = localDateKey(
      Number.isNaN(occurredDate.getTime()) ? new Date() : occurredDate,
      timezone,
    );
    const actor = input.actor ?? HUMAN_ACTOR;
    const authorityRank = input.authorityRank ?? (actor.type === "human" ? 80 : 40);
    await this.db.execute(
      `INSERT INTO life_events (
        id, user_id, occurred_at, local_date, timezone, realm, event_type, entity_type, entity_id,
        metric_key, numeric_value, unit, polarity, source_realm, external_event_id, idempotency_key,
        authority_rank, actor_type, attested_connection_id, payload_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        this.userId,
        occurredAt,
        localDate,
        timezone,
        input.realm,
        input.eventType,
        input.entityType ?? null,
        input.entityId ?? null,
        input.metricKey ?? null,
        input.numericValue ?? null,
        input.unit ?? null,
        input.polarity ?? "neutral",
        input.sourceRealm ?? (actor.type === "external_client" ? "mcp" : "sanctuary"),
        input.externalEventId ?? null,
        input.idempotencyKey ?? null,
        authorityRank,
        actor.type,
        actor.connectionId,
        JSON.stringify(input.payload ?? {}),
        createdAt,
      ],
    );
    return { id, localDate, occurredAt, replayed: false };
  }

  async checkIdempotency<T>(
    scope: string,
    idempotencyKey: string | undefined,
    payload: unknown,
  ): Promise<
    | { hit: true; response: T }
    | { hit: false; scopeKey: string | null; payloadHash: string }
  > {
    const payloadHash = sha256(JSON.stringify(payload));
    if (!idempotencyKey) return { hit: false, scopeKey: null, payloadHash };
    const scopeKey = `${scope}:${idempotencyKey}`;
    const existing = await this.db.queryOne<{ payload_hash: string; response_json: string }>(
      "SELECT payload_hash, response_json FROM idempotency_keys WHERE user_id = ? AND scope_key = ?",
      [this.userId, scopeKey],
    );
    if (!existing) return { hit: false, scopeKey, payloadHash };
    if (existing.payload_hash !== payloadHash) {
      throw new DomainError(
        "IDEMPOTENCY_CONFLICT",
        409,
        `Idempotency key '${idempotencyKey}' was already used with a different request payload.`,
      );
    }
    return { hit: true, response: JSON.parse(existing.response_json) as T };
  }

  async saveIdempotency(scopeKey: string | null, payloadHash: string, response: unknown): Promise<void> {
    if (!scopeKey) return;
    await this.db.execute(
      `INSERT INTO idempotency_keys (user_id, scope_key, payload_hash, response_json, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (user_id, scope_key) DO UPDATE SET
         payload_hash = excluded.payload_hash,
         response_json = excluded.response_json,
         created_at = excluded.created_at`,
      [this.userId, scopeKey, payloadHash, JSON.stringify(response), nowIso()],
    );
  }

  // ---------------------------------------------------------------------------
  // Garden wallet
  // ---------------------------------------------------------------------------

  private async ensureWalletRow(): Promise<void> {
    await this.db.execute(
      `INSERT INTO garden_wallet (user_id, sunbeams, dewdrops, watering_can_tier, unlocked_upgrades_json, total_waterings)
       VALUES (?, 85, 60, 'tin', '["firefly_chorus"]', 0)
       ON CONFLICT (user_id) DO NOTHING`,
      [this.userId],
    );
  }

  async getWallet(): Promise<GardenWallet> {
    const row = await this.db.queryOne<Row>("SELECT * FROM garden_wallet WHERE user_id = ?", [
      this.userId,
    ]);
    return {
      sunbeams: Number(row?.sunbeams ?? 85),
      dewdrops: Number(row?.dewdrops ?? 60),
      wateringCanTier: String(row?.watering_can_tier ?? "tin") as WateringCanTier,
      unlockedUpgrades: parseJson<string[]>(row?.unlocked_upgrades_json, ["firefly_chorus"]),
      totalWaterings: Number(row?.total_waterings ?? 0),
    };
  }

  /**
   * Applies a wallet delta atomically in SQL (no read-modify-write race on balances) and clamps
   * balances at zero. Returns the wallet as stored afterwards.
   */
  async awardWallet(delta: {
    sunbeams?: number;
    dewdrops?: number;
    incrementWaterings?: boolean;
    setCanTier?: WateringCanTier;
    addUpgrade?: string;
  }): Promise<GardenWallet> {
    await this.ensureWalletRow();
    const sun = Math.round(delta.sunbeams ?? 0);
    const dew = Math.round(delta.dewdrops ?? 0);
    await this.db.execute(
      `UPDATE garden_wallet SET
         sunbeams = CASE WHEN sunbeams + ? < 0 THEN 0 ELSE sunbeams + ? END,
         dewdrops = CASE WHEN dewdrops + ? < 0 THEN 0 ELSE dewdrops + ? END,
         total_waterings = total_waterings + ?
       WHERE user_id = ?`,
      [sun, sun, dew, dew, delta.incrementWaterings ? 1 : 0, this.userId],
    );
    if (delta.setCanTier) {
      await this.db.execute("UPDATE garden_wallet SET watering_can_tier = ? WHERE user_id = ?", [
        delta.setCanTier,
        this.userId,
      ]);
    }
    if (delta.addUpgrade) {
      const cur = await this.getWallet();
      const nextUpgrades = Array.from(new Set([...cur.unlockedUpgrades, delta.addUpgrade]));
      await this.db.execute("UPDATE garden_wallet SET unlocked_upgrades_json = ? WHERE user_id = ?", [
        JSON.stringify(nextUpgrades),
        this.userId,
      ]);
    }
    return this.getWallet();
  }
}
