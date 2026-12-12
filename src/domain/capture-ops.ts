import {
  buildTermVector,
  cosineSimilarity,
  segmentMultiThoughts,
  suggestTitleFromText,
} from "@/contracts/engines";
import type { WateringResult } from "@/contracts/garden-economy";
import { CaptureIdeasInputSchema, SearchIdeasInputSchema } from "@/contracts/schemas";
import type {
  Authorship,
  IdeaLifecycleState,
  IdeaRecord,
  IdeaStance,
  IdeaSummaryView,
  PrivacyFlags,
} from "@/contracts/types";
import {
  DomainCore,
  DomainError,
  HUMAN_ACTOR,
  nowIso,
  sha256,
  uid,
  type ActorContext,
} from "./base";

export interface CaptureIdeasResult {
  sourceId: string;
  batchId: string | null;
  ideas: IdeaSummaryView[];
  deduplicated: boolean;
  operationId: string;
}

export interface SearchIdeasResult {
  total: number;
  ideas: IdeaSummaryView[];
  stats: {
    totalSeeds: number;
    activeGarden: number;
    inboxCount: number;
    provisionalAiSprouts: number;
    privateGreenhouse: number;
    dormantBulbs: number;
  };
}

export class CaptureAndSearchOps {
  constructor(private readonly core: DomainCore) {}

  async captureIdeas(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR): Promise<CaptureIdeasResult> {
    this.core.assertScope(actor, "capture_only");
    const input = CaptureIdeasInputSchema.parse(rawInput);
    const userId = this.core.userId;

    const idem = await this.core.checkIdempotency<CaptureIdeasResult>(`capture:${actor.connectionId ?? "human"}`, input.idempotencyKey, input);
    if (idem.hit) {
      // The owner can lock or delete any sibling after the first acknowledgement.
      if (actor.type === "external_client") {
        for (const idea of idem.response.ideas) await this.core.getIdeaRawOrThrow(idea.id, actor);
      }
      return { ...idem.response, deduplicated: true };
    }

    const basePrivacy: PrivacyFlags = {
      clientReadable: input.privacy?.clientReadable ?? true,
      embeddable: input.privacy?.embeddable ?? true,
      resurfaceable: input.privacy?.resurfaceable ?? true,
    };

    const normalizedItems: Array<{
      verbatimText: string;
      title: string;
      assistantSummary: string | null;
      tags: string[];
      openQuestions: string[];
      state: IdeaLifecycleState;
      stance: IdeaStance;
      privacy: PrivacyFlags;
      sourceSpan: { startOffset: number; endOffset: number } | null;
    }> = [];

    let fullRawText = input.rawText ?? "";
    if (input.items && input.items.length > 0) {
      fullRawText = input.rawText ?? input.items.map((it) => it.verbatimText).join("\n\n");
      let cursor = 0;
      for (const item of input.items) {
        const span = item.sourceSpan ?? {
          startOffset: cursor,
          endOffset: cursor + item.verbatimText.length,
        };
        cursor = span.endOffset + 2;
        normalizedItems.push({
          verbatimText: item.verbatimText,
          title: item.title?.trim() || suggestTitleFromText(item.verbatimText),
          assistantSummary: item.assistantSummary ?? null,
          tags: item.tags ?? [],
          openQuestions: item.openQuestions ?? [],
          state: item.state ?? "inbox",
          stance: item.stance ?? "spark",
          privacy: {
            clientReadable: item.privacy?.clientReadable ?? basePrivacy.clientReadable,
            embeddable: item.privacy?.embeddable ?? basePrivacy.embeddable,
            resurfaceable: item.privacy?.resurfaceable ?? basePrivacy.resurfaceable,
          },
          sourceSpan: span,
        });
      }
    } else if (input.rawText) {
      const segments = input.autoSplit
        ? segmentMultiThoughts(input.rawText)
        : [{ text: input.rawText.trim(), startOffset: 0, endOffset: input.rawText.trim().length }];
      for (const seg of segments) {
        normalizedItems.push({
          verbatimText: seg.text,
          title: suggestTitleFromText(seg.text),
          assistantSummary: null,
          tags: [],
          openQuestions: [],
          state: "inbox",
          stance: "spark",
          privacy: basePrivacy,
          sourceSpan: { startOffset: seg.startOffset, endOffset: seg.endOffset },
        });
      }
    } else {
      throw new DomainError("VALIDATION_ERROR", 400, "Provide either 'rawText' or 'items'.");
    }

    if (actor.type === "external_client" && normalizedItems.length === 1) {
      const dedupKey = `${actor.connectionId}:${sha256(normalizedItems[0].verbatimText.trim().toLowerCase())}`;
      const existingDedup = await this.core.queryOne<{ idea_id: string; created_at: string }>(
        "SELECT idea_id, created_at FROM content_dedup WHERE user_id = ? AND dedup_key = ?",
        [userId, dedupKey],
      );
      if (existingDedup && Date.now() - Date.parse(existingDedup.created_at) < 10 * 60_000) {
        const row = await this.core.queryOne<Record<string, unknown>>(
          "SELECT * FROM ideas WHERE user_id = ? AND id = ? AND state != 'archived'",
          [userId, existingDedup.idea_id],
        );
        if (row) {
          const existing = this.core.rowToIdea(row);
          if (!existing.privacy.clientReadable) throw new DomainError("NOT_FOUND", 404, "Idea not found.");
          if (!actor.scopes.includes("read") && existing.revision > 1) {
            throw new DomainError("CAPTURE_CHANGED", 409, "This note was saved and has since changed. Check your garden.");
          }
          const response: CaptureIdeasResult = {
            sourceId: existing.sourceId,
            batchId: existing.batchId,
            ideas: await this.core.enrichIdeaSummaries([existing]),
            deduplicated: true,
            operationId: "op_dedup_replay",
          };
          await this.core.saveIdempotency(idem.scopeKey, idem.payloadHash, response);
          return response;
        }
      }
    }

    const sourceId = uid("src");
    const batchId = normalizedItems.length > 1 ? uid("batch") : null;
    const ts = nowIso();
    const fidelity =
      actor.type === "external_client"
        ? "assistant_relayed"
        : input.fidelity;

    await this.core.execute(
      `INSERT INTO sources (id, user_id, fidelity, raw_text, attested_connection_id, claimed_client_label, claimed_model_name, captured_at, batch_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sourceId,
        userId,
        fidelity,
        fullRawText,
        actor.connectionId,
        actor.type === "external_client" ? actor.label : input.claimedClientLabel,
        input.claimedModelName ?? actor.claimedModelName ?? null,
        ts,
        batchId,
      ],
    );

    const created: IdeaRecord[] = [];
    for (const item of normalizedItems) {
      const ideaId = uid("idea");
      await this.core.execute(
        `INSERT INTO ideas (
          id, user_id, source_id, batch_id, source_span_json, title, verbatim_text, assistant_summary,
          state, authorship, stance, ring_count, grafted, tags_json, open_questions_json,
          client_readable, embeddable, resurfaceable, source_fidelity, attested_connection_id,
          claimed_client_label, revision, revisit_count, last_user_engaged_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'human', ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?)`,
        [
          ideaId,
          userId,
          sourceId,
          batchId,
          item.sourceSpan ? JSON.stringify(item.sourceSpan) : null,
          item.title,
          item.verbatimText,
          item.assistantSummary,
          item.state,
          item.stance,
          JSON.stringify(item.tags),
          JSON.stringify(item.openQuestions),
          item.privacy.clientReadable ? 1 : 0,
          item.privacy.embeddable ? 1 : 0,
          item.privacy.resurfaceable ? 1 : 0,
          fidelity,
          actor.connectionId,
          actor.type === "external_client" ? actor.label : input.claimedClientLabel,
          ts,
          ts,
          ts,
        ],
      );
      await this.core.execute(
        `INSERT INTO idea_revisions (id, user_id, idea_id, revision, title, verbatim_text, assistant_summary, stance, state, tags_json, actor_type, attested_connection_id, claimed_actor_label, reason, created_at)
         VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Initial capture', ?)`,
        [
          uid("rev"),
          userId,
          ideaId,
          item.title,
          item.verbatimText,
          item.assistantSummary,
          item.stance,
          item.state,
          JSON.stringify(item.tags),
          actor.type,
          actor.connectionId,
          actor.label,
          ts,
        ],
      );
      await this.core.syncIdeaFts({
        id: ideaId,
        title: item.title,
        verbatimText: item.verbatimText,
        assistantSummary: item.assistantSummary,
        tags: item.tags,
        embeddable: item.privacy.embeddable,
      });
      if (actor.type === "external_client") {
        const dedupKey = `${actor.connectionId}:${sha256(item.verbatimText.trim().toLowerCase())}`;
        await this.core.execute(
          `INSERT INTO content_dedup (user_id, dedup_key, idea_id, created_at) VALUES (?, ?, ?, ?)
           ON CONFLICT (user_id, dedup_key) DO UPDATE SET idea_id = excluded.idea_id, created_at = excluded.created_at`,
          [userId, dedupKey, ideaId, ts],
        );
      }
      const row = await this.core.getIdeaRow(ideaId);
      if (!row) throw new DomainError("CAPTURE_FAILED", 500, "Captured idea could not be read back.");
      created.push(this.core.rowToIdea(row));
    }

    await this.core.awardWallet({ sunbeams: 5 * created.length });

    const op = await this.core.recordOperation({
      action: normalizedItems.length > 1 ? "capture_batch" : "capture_idea",
      entityType: "idea",
      entityId: created[0].id,
      actor,
      summary:
        created.length > 1
          ? `Planted ${created.length} seeds in batch ${batchId}`
          : `Planted seed '${created[0].title}'`,
      beforeSnapshot: null,
      afterSnapshot: { ideaIds: created.map((i) => i.id), sourceId, batchId },
    });

    const response: CaptureIdeasResult = {
      sourceId,
      batchId,
      ideas: await this.core.enrichIdeaSummaries(created),
      deduplicated: false,
      operationId: op.id,
    };
    await this.core.saveIdempotency(idem.scopeKey, idem.payloadHash, response);
    return response;
  }

  async waterIdea(
    id: string,
    input: { openQuestion?: string; tendingNote?: string } = {},
    actor: ActorContext = HUMAN_ACTOR,
  ): Promise<WateringResult> {
    this.core.assertScope(actor, "cultivate");
    const userId = this.core.userId;
    const rawBefore = await this.core.getIdeaRawOrThrow(id, actor);
    const enrichedBefore = await this.core.enrichOne(rawBefore);
    const previousStage = enrichedBefore.growthStage;

    const isHuman = actor.type === "human";
    const adoptedProvisional = isHuman && rawBefore.authorship === "ai_provisional";
    const trimmedQuestion = input.openQuestion?.trim() ?? "";
    const trimmedNote = input.tendingNote?.trim() ?? "";
    const hasSubstantiveThought =
      (trimmedQuestion.length > 0 && !rawBefore.openQuestions.includes(trimmedQuestion)) ||
      (isHuman && trimmedNote.length > 0 && trimmedNote !== (rawBefore.assistantSummary ?? "").trim());

    const timezone = await this.core.getUserTimezone();
    const todayLocalDate = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    if (isHuman && !adoptedProvisional && !hasSubstantiveThought) {
      const tendedToday = await this.core.count(
        `SELECT COUNT(*) AS c FROM life_events
         WHERE user_id = ? AND entity_type = 'idea' AND entity_id = ? AND event_type = 'idea_watered' AND local_date = ?`,
        [userId, id, todayLocalDate],
      );
      if (tendedToday > 0) {
        return {
          idea: enrichedBefore,
          previousStage,
          newStage: previousStage,
          leveledUp: false,
          adoptedProvisional: false,
          reward: {
            dewdrops: 0,
            sunbeams: 0,
            celebrationText:
              "Already tended today — return tomorrow or add a new question, branch, or pre-mortem to grow this idea further.",
          },
          wallet: await this.core.getWallet(),
          operationId: "noop_already_tended_today",
        };
      }
    }

    const nextAuthorship: Authorship = adoptedProvisional ? "ai_adopted" : rawBefore.authorship;
    const nextState: IdeaLifecycleState =
      isHuman && (rawBefore.state === "inbox" || rawBefore.state === "dormant")
        ? "garden"
        : rawBefore.state;
    const nextQuestions =
      input.openQuestion && input.openQuestion.trim()
        ? Array.from(new Set([...rawBefore.openQuestions, input.openQuestion.trim()]))
        : rawBefore.openQuestions;
    const nextSummary =
      isHuman && input.tendingNote && input.tendingNote.trim()
        ? input.tendingNote.trim()
        : rawBefore.assistantSummary;
    const nextRevision = rawBefore.revision + 1;
    const nextRevisit = isHuman ? rawBefore.revisitCount + 1 : rawBefore.revisitCount;
    const nextEngagedAt = isHuman ? nowIso() : rawBefore.lastUserEngagedAt;
    const ts = nowIso();

    const upd = await this.core.execute(
      `UPDATE ideas SET state = ?, authorship = ?, assistant_summary = ?, open_questions_json = ?,
       revision = ?, revisit_count = ?, last_user_engaged_at = ?, updated_at = ?
       WHERE user_id = ? AND id = ? AND revision = ?`,
      [
        nextState,
        nextAuthorship,
        nextSummary,
        JSON.stringify(nextQuestions),
        nextRevision,
        nextRevisit,
        nextEngagedAt,
        ts,
        userId,
        id,
        rawBefore.revision,
      ],
    );
    if (upd.changes === 0) {
      throw new DomainError("REVISION_CONFLICT", 409, "Idea was updated concurrently; please retry.");
    }

    await this.core.execute(
      `INSERT INTO idea_revisions (id, user_id, idea_id, revision, title, verbatim_text, assistant_summary, stance, state, tags_json, actor_type, attested_connection_id, claimed_actor_label, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        uid("rev"),
        userId,
        id,
        nextRevision,
        rawBefore.title,
        rawBefore.verbatimText,
        nextSummary,
        rawBefore.stance,
        nextState,
        JSON.stringify(rawBefore.tags),
        actor.type,
        actor.connectionId,
        actor.label,
        adoptedProvisional
          ? "Watered & adopted AI sprout into garden"
          : input.openQuestion
            ? `Watered with question: ${input.openQuestion.trim()}`
            : isHuman
              ? "Watered & tended in meadow"
              : "Tended note via assistant",
        ts,
      ],
    );

    const rawAfter = await this.core.getIdeaRawOrThrow(id, HUMAN_ACTOR);
    const enrichedAfter = await this.core.enrichOne(rawAfter);
    const newStage = enrichedAfter.growthStage;
    const leveledUp = previousStage !== newStage;

    const currentWallet = await this.core.getWallet();
    const dewBonus = isHuman ? (currentWallet.wateringCanTier === "tin" ? 10 : 15) : 0;
    const sunBonus = isHuman ? (leveledUp ? 10 : adoptedProvisional ? 8 : 0) : 0;
    const wallet = isHuman
      ? await this.core.awardWallet({
          dewdrops: dewBonus,
          sunbeams: sunBonus,
          incrementWaterings: true,
        })
      : currentWallet;

    const celebrationText = !isHuman
      ? "Added assistant tending note (human engagement metrics unchanged)"
      : adoptedProvisional
        ? `Adopted AI sprout into solid ink! +${dewBonus} Dewdrops`
        : leveledUp
          ? `Grew from ${previousStage} to ${newStage}! +${dewBonus} Dewdrops · +${sunBonus} Sunbeams`
          : `Refreshed plant · +${dewBonus} Dewdrops`;

    const op = await this.core.recordOperation({
      action: "update_idea",
      entityType: "idea",
      entityId: id,
      actor,
      summary: celebrationText,
      beforeSnapshot: { idea: rawBefore },
      afterSnapshot: { idea: rawAfter },
    });

    await this.core.recordLifeEvent({
      realm: "mind",
      eventType: isHuman ? "idea_watered" : "idea_tended_by_assistant",
      entityType: "idea",
      entityId: id,
      metricKey: "idea_waterings",
      numericValue: 1,
      unit: "watering",
      polarity: "positive",
      actor,
      payload: {
        previousStage,
        newStage,
        leveledUp,
        adoptedProvisional,
        clientReadable: rawAfter.privacy.clientReadable,
      },
      occurredAt: ts,
    });

    return {
      idea: enrichedAfter,
      previousStage,
      newStage,
      leveledUp,
      adoptedProvisional,
      reward: { dewdrops: dewBonus, sunbeams: sunBonus, celebrationText },
      wallet,
      operationId: op.id,
    };
  }

  async searchIdeas(rawInput: unknown = {}, actor: ActorContext = HUMAN_ACTOR): Promise<SearchIdeasResult> {
    this.core.assertScope(actor, "read");
    const input = SearchIdeasInputSchema.parse(rawInput);
    const allRows = await this.core.query<Record<string, unknown>>(
      "SELECT * FROM ideas WHERE user_id = ? ORDER BY updated_at DESC",
      [this.core.userId],
    );
    let allIdeas = allRows.map((r) => this.core.rowToIdea(r));
    if (actor.type === "external_client") {
      allIdeas = allIdeas.filter((i) => i.privacy.clientReadable);
    }

    const stats = {
      totalSeeds: allIdeas.filter((i) => i.state !== "archived").length,
      activeGarden: allIdeas.filter((i) => i.state === "garden").length,
      inboxCount: allIdeas.filter((i) => i.state === "inbox").length,
      provisionalAiSprouts: allIdeas.filter(
        (i) => i.authorship === "ai_provisional" && i.state !== "archived",
      ).length,
      privateGreenhouse: allIdeas.filter(
        (i) => !i.privacy.clientReadable && i.state !== "archived",
      ).length,
      dormantBulbs: allIdeas.filter((i) => i.state === "dormant").length,
    };

    let filtered = allIdeas.filter((idea) => {
      if (input.state === "all") {
        if (idea.state === "archived") return false;
      } else if (idea.state !== input.state) {
        return false;
      }
      if (input.authorship !== "all" && idea.authorship !== input.authorship) return false;
      if (input.stance !== "all" && idea.stance !== input.stance) return false;
      if (input.onlyPrivateGreenhouse && idea.privacy.clientReadable) return false;
      if (input.tag && !idea.tags.includes(input.tag)) return false;
      return true;
    });

    if (input.query && input.query.trim().length > 0) {
      const q = input.query.trim();
      const qLower = q.toLowerCase();
      const qVec = buildTermVector(q);
      const STOP = new Set(["the", "and", "for", "that", "this", "with", "from", "thing", "things", "stuff", "about", "into", "your", "have", "what", "when", "where"]);
      const rawTerms = q
        .replace(/[^a-zA-Z0-9\s]/g, " ")
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter((t) => t.length >= 2);
      const meaningfulTerms = rawTerms.filter((t) => !STOP.has(t));
      const ftsTerms = meaningfulTerms.length > 0 ? meaningfulTerms : rawTerms;
      const ftsHits = new Set<string>();
      const ftsExactHits = new Set<string>();
      if (ftsTerms.length > 0) {
        try {
          // All-terms (AND) match via the dialect-aware keyword index.
          const andRows = await this.core.db.searchIdeasFts(this.core.userId, ftsTerms.join(" "), 200);
          for (const r of andRows) ftsExactHits.add(r.idea_id);
          // Any-term (OR) match: union of per-term hits.
          for (const term of ftsTerms.slice(0, 8)) {
            const orRows = await this.core.db.searchIdeasFts(this.core.userId, term, 200);
            for (const r of orRows) ftsHits.add(r.idea_id);
          }
        } catch {
          // fall back cleanly to lexical + semantic scoring below
        }
      }
      const checkTerms = meaningfulTerms.length > 0 ? meaningfulTerms : rawTerms;
      const scored: Array<{ idea: IdeaRecord; score: number }> = [];
      for (const idea of filtered) {
        const allowSemantic = actor.type === "human" || idea.privacy.embeddable;
        const hay = `${idea.title} ${idea.verbatimText} ${idea.assistantSummary ?? ""} ${idea.tags.join(" ")}`.toLowerCase();
        const termMatchRatio =
          checkTerms.length > 0
            ? checkTerms.filter((t) => hay.includes(t)).length / checkTerms.length
            : 0;
        const ftsScore = ftsExactHits.has(idea.id)
          ? 0.9
          : ftsHits.has(idea.id)
            ? 0.65 * termMatchRatio
            : 0;
        const combined =
          (hay.includes(qLower) ? 1.2 : 0) +
          ftsScore +
          (allowSemantic ? cosineSimilarity(qVec, buildTermVector(hay)) * 0.9 : 0);
        if (combined >= 0.22) scored.push({ idea, score: combined });
      }
      scored.sort((a, b) => b.score - a.score);
      filtered = scored.map((s) => s.idea);
    }

    const total = filtered.length;
    const paged = filtered.slice(input.offset, input.offset + input.limit);
    return { total, ideas: await this.core.enrichIdeaSummaries(paged), stats };
  }
}
