import crypto from "node:crypto";
import { CreateClientInputSchema } from "@/contracts/schemas";
import type {
  ClientConnectionRecord,
  ClientScope,
  IdeaRecord,
  OperationChangesetRecord,
  PendingApprovalRecord,
} from "@/contracts/types";
import {
  DomainCore,
  DomainError,
  HUMAN_ACTOR,
  nowIso,
  parseJson,
  sha256,
  uid,
  type ActorContext,
} from "./base";
import type { CaptureAndSearchOps } from "./capture-ops";
import type { CultivateAndGraphOps } from "./cultivate-ops";

function rowToApproval(r: Record<string, unknown>): PendingApprovalRecord {
  return {
    id: String(r.id),
    actionType: String(r.action_type) as PendingApprovalRecord["actionType"],
    status: String(r.status) as PendingApprovalRecord["status"],
    requestedByConnectionId: r.requested_by_connection_id ? String(r.requested_by_connection_id) : null,
    requestedByLabel: String(r.requested_by_label),
    payload: parseJson<Record<string, unknown>>(r.payload_json, {}),
    rationale: String(r.rationale),
    createdAt: String(r.created_at),
    resolvedAt: r.resolved_at ? String(r.resolved_at) : null,
  };
}

export class GateAndBackupOps {
  constructor(
    private readonly core: DomainCore,
    private readonly capture: CaptureAndSearchOps,
    private readonly cultivate: CultivateAndGraphOps,
  ) {}

  async listClientConnections(): Promise<ClientConnectionRecord[]> {
    return (
      await this.core.query<Record<string, unknown>>(
        "SELECT * FROM client_connections WHERE user_id = ? ORDER BY created_at DESC",
        [this.core.userId],
      )
    ).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      clientKind: String(r.client_kind) as ClientConnectionRecord["clientKind"],
      scopes: parseJson<ClientScope[]>(r.scopes_json, []),
      tokenPreview: String(r.token_preview),
      revokedAt: r.revoked_at ? String(r.revoked_at) : null,
      lastUsedAt: r.last_used_at ? String(r.last_used_at) : null,
      createdAt: String(r.created_at),
    }));
  }

  async createClientConnection(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "admin");
    const input = CreateClientInputSchema.parse(rawInput);
    const id = uid("conn");
    const plainToken = `ib_live_${crypto.randomBytes(18).toString("hex")}`;
    const preview = `${plainToken.slice(0, 11)}...${plainToken.slice(-4)}`;
    const ts = nowIso();
    await this.core.execute(
      `INSERT INTO client_connections (id, user_id, name, client_kind, scopes_json, token_hash, token_preview, revoked_at, last_used_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)`,
      [id, this.core.userId, input.name, input.clientKind, JSON.stringify(input.scopes), sha256(plainToken), preview, ts],
    );
    await this.core.recordOperation({
      action: "mint_client_token",
      entityType: "client_connection",
      entityId: id,
      actor,
      summary: `Minted visitor pass for '${input.name}' [${input.scopes.join(", ")}]`,
      beforeSnapshot: null,
      afterSnapshot: { id, name: input.name, scopes: input.scopes },
    });
    const connection: ClientConnectionRecord = {
      id,
      name: input.name,
      clientKind: input.clientKind,
      scopes: input.scopes,
      tokenPreview: preview,
      revokedAt: null,
      lastUsedAt: null,
      createdAt: ts,
    };
    return { connection, plainTokenOnce: plainToken };
  }

  async revokeClientConnection(id: string, actor: ActorContext = HUMAN_ACTOR): Promise<ClientConnectionRecord> {
    this.core.assertScope(actor, "admin");
    const ts = nowIso();
    const res = await this.core.execute(
      "UPDATE client_connections SET revoked_at = ? WHERE user_id = ? AND id = ?",
      [ts, this.core.userId, id],
    );
    if (res.changes === 0) throw new DomainError("NOT_FOUND", 404, `Client '${id}' not found.`);
    await this.core.recordOperation({
      action: "revoke_client_token",
      entityType: "client_connection",
      entityId: id,
      actor,
      summary: `Closed Garden Gate pass ${id}`,
      beforeSnapshot: null,
      afterSnapshot: { id, revokedAt: ts },
    });
    const revoked = (await this.listClientConnections()).find((c) => c.id === id);
    if (!revoked) throw new DomainError("NOT_FOUND", 404, `Client '${id}' not found.`);
    return revoked;
  }

  async requestSensitiveAction(
    input: { actionType: "delete_idea" | "export_ideas" | "merge_ideas"; payload: Record<string, unknown>; rationale: string },
    actor: ActorContext,
  ): Promise<PendingApprovalRecord> {
    // Capture-only tokens may NEVER queue deletions, exports, or merges!
    this.core.assertScope(actor, "read");
    const enrichedPayload: Record<string, unknown> = { ...input.payload };
    if (input.actionType === "delete_idea") {
      const targetId = typeof input.payload.ideaId === "string" ? input.payload.ideaId.trim() : "";
      if (!targetId) {
        throw new DomainError("VALIDATION_ERROR", 400, "delete_idea requires a valid ideaId.");
      }
      // Verify the requester is allowed to see the idea (never allow targeting private seeds!)
      const target = await this.core.getIdeaRawOrThrow(targetId, actor);
      enrichedPayload.targetTitle = target.title;
      enrichedPayload.targetExcerpt = target.verbatimText.slice(0, 180);
    }
    const id = uid("appr");
    const ts = nowIso();
    await this.core.execute(
      `INSERT INTO pending_approvals (id, user_id, action_type, status, requested_by_connection_id, requested_by_label, payload_json, rationale, created_at, resolved_at)
       VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, ?, NULL)`,
      [id, this.core.userId, input.actionType, actor.connectionId, actor.label, JSON.stringify(enrichedPayload), input.rationale, ts],
    );
    await this.core.recordOperation({
      action: "queue_sensitive_approval",
      entityType: "pending_approval",
      entityId: id,
      actor,
      summary: `Held '${input.actionType}' at Garden Gate for human confirmation`,
      beforeSnapshot: null,
      afterSnapshot: { approvalId: id, actionType: input.actionType },
    });
    return {
      id,
      actionType: input.actionType,
      status: "pending",
      requestedByConnectionId: actor.connectionId,
      requestedByLabel: actor.label,
      payload: enrichedPayload,
      rationale: input.rationale,
      createdAt: ts,
      resolvedAt: null,
    };
  }

  async listPendingApprovals(): Promise<PendingApprovalRecord[]> {
    // Always include ALL pending approvals plus the 50 most recent resolved ones so pending items never drop off.
    const userId = this.core.userId;
    const pending = await this.core.query<Record<string, unknown>>(
      "SELECT * FROM pending_approvals WHERE user_id = ? AND status = 'pending'",
      [userId],
    );
    const resolved = await this.core.query<Record<string, unknown>>(
      "SELECT * FROM pending_approvals WHERE user_id = ? AND status != 'pending' ORDER BY created_at DESC LIMIT 50",
      [userId],
    );
    return [...pending, ...resolved]
      .map(rowToApproval)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
  }

  async resolvePendingApproval(approvalId: string, decision: "approved" | "rejected", actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "admin");
    if (decision !== "approved" && decision !== "rejected") {
      throw new DomainError("VALIDATION_ERROR", 400, "Decision must be 'approved' or 'rejected'.");
    }
    const userId = this.core.userId;
    const row = await this.core.queryOne<Record<string, unknown>>(
      "SELECT * FROM pending_approvals WHERE user_id = ? AND id = ?",
      [userId, approvalId],
    );
    if (!row) throw new DomainError("NOT_FOUND", 404, `Approval '${approvalId}' not found.`);
    const current = rowToApproval(row);
    if (current.status !== "pending") throw new DomainError("ALREADY_RESOLVED", 409, `Already ${current.status}.`);
    const ts = nowIso();
    let executionResult: Record<string, unknown> | null = null;
    if (decision === "approved") {
      if (current.actionType === "delete_idea") {
        if (typeof current.payload.ideaId !== "string" || !current.payload.ideaId.trim()) {
          throw new DomainError("VALIDATION_ERROR", 400, "Delete approval is missing a valid ideaId.");
        }
        executionResult = await this.deleteIdeaDirect(current.payload.ideaId, actor);
      } else if (current.actionType === "export_ideas") {
        const md = await this.exportIdeasMarkdown({
          tag: typeof current.payload.tag === "string" ? current.payload.tag : undefined,
          includePrivate: false,
        });
        executionResult = { exportedChars: md.length, markdownPreview: md.slice(0, 500) };
      } else if (current.actionType === "merge_ideas" && typeof current.payload.batchId === "string") {
        const merged = await this.cultivate.mergeBatchSiblings(current.payload.batchId, actor);
        executionResult = { mergedIdeaId: merged.mergedIdea.id };
      }
    }
    await this.core.execute(
      "UPDATE pending_approvals SET status = ?, resolved_at = ? WHERE user_id = ? AND id = ?",
      [decision, ts, userId, approvalId],
    );
    await this.core.recordOperation({
      action: `gate_${decision}`,
      entityType: "pending_approval",
      entityId: approvalId,
      actor,
      summary: `Human ${decision} '${current.actionType}' from ${current.requestedByLabel}`,
      beforeSnapshot: { status: "pending" },
      afterSnapshot: { status: decision, executionResult },
    });
    return { approval: { ...current, status: decision, resolvedAt: ts }, executionResult };
  }

  async deleteIdeaDirect(ideaId: string, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "admin");
    const userId = this.core.userId;
    const existing = await this.core.getIdeaRawOrThrow(ideaId, HUMAN_ACTOR);
    await this.core.removeIdeaFts(ideaId);
    await this.core.execute("DELETE FROM market_items WHERE user_id = ? AND source_idea_id = ?", [userId, ideaId]);
    await this.core.execute("DELETE FROM content_dedup WHERE user_id = ? AND idea_id = ?", [userId, ideaId]);
    await this.core.execute("DELETE FROM ideas WHERE user_id = ? AND id = ?", [userId, ideaId]);
    // Scrub orphaned source raw_text & historical operation snapshots so permanent delete leaves no text behind!
    const remainingForSource = await this.core.count(
      "SELECT COUNT(*) AS c FROM ideas WHERE user_id = ? AND source_id = ?",
      [userId, existing.sourceId],
    );
    if (remainingForSource === 0) {
      await this.core.execute("DELETE FROM sources WHERE user_id = ? AND id = ?", [userId, existing.sourceId]);
    } else {
      const pubSiblings = await this.core.query<{ verbatim_text: string }>(
        "SELECT verbatim_text FROM ideas WHERE user_id = ? AND source_id = ?",
        [userId, existing.sourceId],
      );
      await this.core.execute("UPDATE sources SET raw_text = ? WHERE user_id = ? AND id = ?", [
        pubSiblings.map((s) => s.verbatim_text).join("\n\n"),
        userId,
        existing.sourceId,
      ]);
    }
    await this.core.execute(
      "UPDATE operations SET before_snapshot_json = NULL, after_snapshot_json = NULL WHERE user_id = ? AND entity_id = ?",
      [userId, ideaId],
    );
    const op = await this.core.recordOperation({
      action: "delete_idea",
      entityType: "idea",
      entityId: ideaId,
      actor,
      summary: `Permanently removed idea ${ideaId} (primary storage, FTS, source & snapshots scrubbed)`,
      beforeSnapshot: null,
      afterSnapshot: null,
    });
    return { deletedIdeaId: ideaId, operationId: op.id };
  }

  async listOperations(limit = 40): Promise<OperationChangesetRecord[]> {
    const safeLimit = Math.max(1, Math.min(500, Math.floor(Number(limit) || 40)));
    return (
      await this.core.query<Record<string, unknown>>(
        "SELECT * FROM operations WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
        [this.core.userId, safeLimit],
      )
    ).map((r) => ({
      id: String(r.id),
      action: String(r.action),
      entityType: String(r.entity_type),
      entityId: String(r.entity_id),
      actorType: String(r.actor_type) as OperationChangesetRecord["actorType"],
      attestedConnectionId: r.attested_connection_id ? String(r.attested_connection_id) : null,
      claimedActorLabel: String(r.claimed_actor_label),
      summary: String(r.summary),
      beforeSnapshot: parseJson(r.before_snapshot_json, null),
      afterSnapshot: parseJson(r.after_snapshot_json, null),
      undoneByOperationId: r.undone_by_operation_id ? String(r.undone_by_operation_id) : null,
      createdAt: String(r.created_at),
    }));
  }

  async undoChangeset(operationId: string, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "cultivate");
    const userId = this.core.userId;
    const row = await this.core.queryOne<Record<string, unknown>>(
      "SELECT * FROM operations WHERE user_id = ? AND id = ?",
      [userId, operationId],
    );
    if (!row) throw new DomainError("NOT_FOUND", 404, `Operation '${operationId}' not found.`);
    if (row.undone_by_operation_id) throw new DomainError("ALREADY_UNDONE", 409, "Operation already undone.");
    if (actor.type === "external_client" && String(row.attested_connection_id ?? "") !== actor.connectionId) {
      throw new DomainError("UNDO_FORBIDDEN", 403, "External clients may only undo their own changesets.");
    }
    const action = String(row.action);
    const entityId = String(row.entity_id);
    const before = parseJson<Record<string, unknown> | null>(row.before_snapshot_json, null);
    const after = parseJson<Record<string, unknown> | null>(row.after_snapshot_json, null);
    const ts = nowIso();
    let message = "";

    if (action === "update_idea" || action === "adopt_sprout" || action === "stance_changed_mind") {
      const prevIdea = before?.idea as IdeaRecord | undefined;
      const afterIdea = after?.idea as IdeaRecord | undefined;
      if (!prevIdea || !afterIdea) throw new DomainError("UNDO_UNSUPPORTED", 400, "Missing snapshot.");
      const live = await this.core.getIdeaRawOrThrow(entityId, HUMAN_ACTOR);
      if (live.revision !== afterIdea.revision) {
        throw new DomainError(
          "UNDO_CONFLICT",
          409,
          `Cannot undo '${operationId}': '${live.title}' has newer revisions (at rev ${live.revision}, expected ${afterIdea.revision}).`,
        );
      }
      const nextRev = live.revision + 1;
      await this.core.execute(
        `UPDATE ideas SET title = ?, verbatim_text = ?, assistant_summary = ?, state = ?, authorship = ?,
         stance = ?, ring_count = ?, tags_json = ?, open_questions_json = ?,
         client_readable = ?, embeddable = ?, resurfaceable = ?, revision = ?, updated_at = ?
         WHERE user_id = ? AND id = ?`,
        [
          prevIdea.title,
          prevIdea.verbatimText,
          prevIdea.assistantSummary,
          prevIdea.state,
          prevIdea.authorship,
          prevIdea.stance,
          prevIdea.ringCount,
          JSON.stringify(prevIdea.tags),
          JSON.stringify(prevIdea.openQuestions),
          prevIdea.privacy.clientReadable ? 1 : 0,
          prevIdea.privacy.embeddable ? 1 : 0,
          prevIdea.privacy.resurfaceable ? 1 : 0,
          nextRev,
          ts,
          userId,
          entityId,
        ],
      );
      await this.core.syncIdeaFts({
        id: entityId,
        title: prevIdea.title,
        verbatimText: prevIdea.verbatimText,
        assistantSummary: prevIdea.assistantSummary,
        tags: prevIdea.tags,
        embeddable: prevIdea.privacy.embeddable && prevIdea.state !== "archived",
      });
      message = `Restored idea ${entityId} via compensating revision ${nextRev}.`;
    } else if (action === "capture_idea" || action === "capture_batch" || action === "create_branch") {
      const ids = (after?.ideaIds as string[] | undefined) ?? (after?.branchId ? [String(after.branchId)] : [entityId]);
      // Conflict & privacy safety check BEFORE archiving any captured/branched idea!
      for (const tid of ids) {
        const live = await this.core.getIdeaRawOrThrow(tid, actor);
        if (live.revision > 1) {
          throw new DomainError(
            "UNDO_CONFLICT",
            409,
            `Cannot undo '${operationId}': idea ${tid} has newer revisions (rev ${live.revision}).`,
          );
        }
      }
      for (const tid of ids) {
        await this.core.execute(
          "UPDATE ideas SET state = 'archived', revision = revision + 1, updated_at = ? WHERE user_id = ? AND id = ?",
          [ts, userId, tid],
        );
        await this.core.removeIdeaFts(tid);
      }
      message = `Reversibly archived ${ids.length} seed(s).`;
    } else if (action === "link_ideas") {
      await this.core.execute("UPDATE idea_edges SET status = 'rejected' WHERE user_id = ? AND id = ?", [userId, entityId]);
      message = `Reversed link ${entityId}.`;
    } else if (action === "schedule_review") {
      await this.core.execute("UPDATE reviews SET status = 'muted', updated_at = ? WHERE user_id = ? AND id = ?", [
        ts,
        userId,
        entityId,
      ]);
      message = `Canceled reminder ${entityId}.`;
    } else {
      throw new DomainError("UNDO_UNSUPPORTED", 400, `Operation '${action}' cannot be undone automatically.`);
    }

    const comp = await this.core.recordOperation({
      action: "compensating_undo",
      entityType: String(row.entity_type),
      entityId,
      actor,
      summary: `Undid ${operationId}: ${message}`,
      beforeSnapshot: after,
      afterSnapshot: before,
    });
    await this.core.execute("UPDATE operations SET undone_by_operation_id = ? WHERE user_id = ? AND id = ?", [
      comp.id,
      userId,
      operationId,
    ]);
    return { compensatingOperationId: comp.id, undoneOperationId: operationId, message };
  }

  async exportIdeasMarkdown(options: { tag?: string; includePrivate?: boolean } = {}): Promise<string> {
    const { ideas } = await this.capture.searchIdeas({ state: "all", tag: options.tag, limit: 200 }, HUMAN_ACTOR);
    const filtered = options.includePrivate ? ideas : ideas.filter((i) => i.privacy.clientReadable);
    const lines = [`# Idea Branch Export`, "", `Exported ${filtered.length} idea(s) on ${nowIso()}.`, ""];
    for (const idea of filtered) {
      lines.push(
        `## ${idea.title}`,
        `- **ID:** \`${idea.id}\` | **Stage:** ${idea.growthStage} | **Species:** ${idea.seedSpecies} | **Authorship:** ${idea.authorship} | **Stance:** ${idea.stance} (Rings: ${idea.ringCount})`,
        "",
        `> ${idea.verbatimText}`,
        "",
      );
    }
    return lines.join("\n");
  }
}
