import {
  CreateBranchInputSchema,
  LinkIdeasInputSchema,
  UpdateIdeaInputSchema,
} from "@/contracts/schemas";
import type {
  Authorship,
  EdgeRelationType,
  IdeaEdgeRecord,
  IdeaLifecycleState,
  IdeaRecord,
  IdeaRevisionRecord,
  IdeaStance,
  IdeaSummaryView,
  PrivacyFlags,
  SourceRecord,
} from "@/contracts/types";
import {
  DomainCore,
  DomainError,
  HUMAN_ACTOR,
  nowIso,
  parseJson,
  uid,
  type ActorContext,
} from "./base";
import type { CaptureAndSearchOps } from "./capture-ops";

const PRIVATE_SIBLING_SQL =
  "SELECT 1 AS hit FROM ideas WHERE user_id = ? AND source_id = ? AND client_readable = 0 LIMIT 1";
const ARCHIVE_IDEA_SQL = "UPDATE ideas SET state = 'archived', updated_at = ? WHERE user_id = ? AND id = ?";
const MARK_GRAFTED_SQL = "UPDATE ideas SET grafted = 1 WHERE user_id = ? AND id = ?";
const DELIST_IDEA_SQL = "DELETE FROM market_items WHERE user_id = ? AND source_idea_id = ?";
const PRIVATIZE_DRAFT_SQL =
  "UPDATE drafts SET client_readable = 0, embeddable = 0, resurfaceable = 0 WHERE user_id = ? AND id = ?";

function rowToEdge(r: Record<string, unknown>): IdeaEdgeRecord {
  return {
    id: String(r.id),
    fromIdeaId: String(r.from_idea_id),
    toIdeaId: String(r.to_idea_id),
    relationType: String(r.relation_type) as EdgeRelationType,
    rationale: String(r.rationale),
    status: String(r.status) as IdeaEdgeRecord["status"],
    origin: String(r.origin) as IdeaEdgeRecord["origin"],
    attestedConnectionId: r.attested_connection_id ? String(r.attested_connection_id) : null,
    createdAt: String(r.created_at),
  };
}

export class CultivateAndGraphOps {
  constructor(
    private readonly core: DomainCore,
    private readonly capture: CaptureAndSearchOps,
  ) {}

  async mergeBatchSiblings(batchId: string, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "cultivate");
    const userId = this.core.userId;
    const rows = await this.core.query<Record<string, unknown>>(
      "SELECT * FROM ideas WHERE user_id = ? AND batch_id = ? AND state != 'archived' ORDER BY created_at ASC",
      [userId, batchId],
    );
    if (rows.length < 2) {
      throw new DomainError("INVALID_MERGE", 400, `Batch '${batchId}' needs at least 2 active siblings.`);
    }
    const siblings = rows.map((r) => this.core.rowToIdea(r));
    if (actor.type === "external_client" && siblings.some((s) => !s.privacy.clientReadable)) {
      throw new DomainError("FORBIDDEN", 403, "Cannot merge batch containing private greenhouse seeds.");
    }
    const primary = siblings[0];
    const combinedText = siblings.map((s) => s.verbatimText).join("\n\n");
    const combinedTags = Array.from(new Set(siblings.flatMap((s) => s.tags)));
    const combinedQuestions = Array.from(new Set(siblings.flatMap((s) => s.openQuestions)));
    const strictPrivacy: PrivacyFlags = {
      clientReadable: siblings.every((s) => s.privacy.clientReadable),
      embeddable: siblings.every((s) => s.privacy.embeddable),
      resurfaceable: siblings.every((s) => s.privacy.resurfaceable),
    };
    const ts = nowIso();
    await this.core.execute(
      `UPDATE ideas SET verbatim_text = ?, tags_json = ?, open_questions_json = ?, grafted = 1,
       client_readable = ?, embeddable = ?, resurfaceable = ?, revision = ?, updated_at = ?
       WHERE user_id = ? AND id = ?`,
      [
        combinedText,
        JSON.stringify(combinedTags),
        JSON.stringify(combinedQuestions),
        strictPrivacy.clientReadable ? 1 : 0,
        strictPrivacy.embeddable ? 1 : 0,
        strictPrivacy.resurfaceable ? 1 : 0,
        primary.revision + 1,
        ts,
        userId,
        primary.id,
      ],
    );
    for (const other of siblings.slice(1)) {
      await this.core.execute(ARCHIVE_IDEA_SQL, [ts, userId, other.id]);
      await this.core.removeIdeaFts(other.id);
    }
    await this.core.syncIdeaFts({
      id: primary.id,
      title: primary.title,
      verbatimText: combinedText,
      assistantSummary: primary.assistantSummary,
      tags: combinedTags,
      embeddable: strictPrivacy.embeddable,
    });
    const op = await this.core.recordOperation({
      action: "merge_batch",
      entityType: "idea",
      entityId: primary.id,
      actor,
      summary: `Re-merged ${siblings.length} siblings from batch ${batchId}`,
      beforeSnapshot: { siblings },
      afterSnapshot: { primaryId: primary.id },
    });
    const updated = await this.core.getIdeaRawOrThrow(primary.id, actor);
    return { mergedIdea: await this.core.enrichOne(updated), operationId: op.id };
  }

  async getIdeaDetail(id: string, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "read");
    const userId = this.core.userId;
    const idea = await this.core.getIdeaRawOrThrow(id, actor);
    const enriched = await this.core.enrichOne(idea);

    const srcRow = await this.core.queryOne<Record<string, unknown>>(
      "SELECT * FROM sources WHERE user_id = ? AND id = ?",
      [userId, idea.sourceId],
    );
    let safeSourceRawText = srcRow ? String(srcRow.raw_text) : "";
    if (srcRow && actor.type === "external_client") {
      // Never leak private sibling text via shared batch sources.raw_text!
      const privSibling = await this.core.queryOne(PRIVATE_SIBLING_SQL, [userId, idea.sourceId]);
      if (privSibling || idea.batchId) safeSourceRawText = idea.verbatimText;
    }
    const source: SourceRecord | null = srcRow
      ? {
          id: String(srcRow.id),
          fidelity: String(srcRow.fidelity) as SourceRecord["fidelity"],
          rawText: safeSourceRawText,
          attestedConnectionId: srcRow.attested_connection_id ? String(srcRow.attested_connection_id) : null,
          claimedClientLabel: String(srcRow.claimed_client_label),
          claimedModelName: srcRow.claimed_model_name ? String(srcRow.claimed_model_name) : null,
          capturedAt: String(srcRow.captured_at),
          batchId: srcRow.batch_id ? String(srcRow.batch_id) : null,
        }
      : null;

    const revisions: IdeaRevisionRecord[] = (
      await this.core.query<Record<string, unknown>>(
        "SELECT * FROM idea_revisions WHERE user_id = ? AND idea_id = ? ORDER BY revision DESC",
        [userId, id],
      )
    ).map((r) => ({
      id: String(r.id),
      ideaId: String(r.idea_id),
      revision: Number(r.revision),
      title: String(r.title),
      verbatimText: String(r.verbatim_text),
      assistantSummary: r.assistant_summary ? String(r.assistant_summary) : null,
      stance: String(r.stance) as IdeaStance,
      state: String(r.state) as IdeaLifecycleState,
      tags: parseJson<string[]>(r.tags_json, []),
      actorType: String(r.actor_type) as IdeaRevisionRecord["actorType"],
      attestedConnectionId: r.attested_connection_id ? String(r.attested_connection_id) : null,
      claimedActorLabel: String(r.claimed_actor_label),
      reason: String(r.reason),
      createdAt: String(r.created_at),
    }));

    const edgeRows = await this.core.query<Record<string, unknown>>(
      `SELECT e.*, f.title AS from_title, f.authorship AS from_auth, f.client_readable AS from_readable,
              t.title AS to_title, t.authorship AS to_auth, t.client_readable AS to_readable
       FROM idea_edges e
       JOIN ideas f ON f.id = e.from_idea_id AND f.user_id = e.user_id
       JOIN ideas t ON t.id = e.to_idea_id AND t.user_id = e.user_id
       WHERE e.user_id = ? AND (e.from_idea_id = ? OR e.to_idea_id = ?) AND e.status != 'rejected'
       ORDER BY e.created_at DESC`,
      [userId, id, id],
    );

    const edges = edgeRows
      .filter(
        (r) =>
          actor.type === "human" ||
          (Boolean(Number(r.from_readable)) && Boolean(Number(r.to_readable))),
      )
      .map((r) => {
        const outgoing = String(r.from_idea_id) === id;
        return {
          ...rowToEdge(r),
          direction: (outgoing ? "outgoing" : "incoming") as "outgoing" | "incoming",
          neighborTitle: String(outgoing ? r.to_title : r.from_title),
          neighborAuthorship: String(outgoing ? r.to_auth : r.from_auth) as Authorship,
        };
      });

    let batchSiblings: IdeaSummaryView[] = [];
    if (idea.batchId) {
      const sibRows = await this.core.query<Record<string, unknown>>(
        "SELECT * FROM ideas WHERE user_id = ? AND batch_id = ? AND id != ? AND state != 'archived'",
        [userId, idea.batchId, idea.id],
      );
      batchSiblings = await this.core.enrichIdeaSummaries(
        sibRows
          .map((r) => this.core.rowToIdea(r))
          .filter((s) => actor.type === "human" || s.privacy.clientReadable),
      );
    }

    return { idea: enriched, source, revisions, edges, batchSiblings };
  }

  async getNeighborhoodGraph(centerIdeaId: string | null, depth = 2, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "read");
    const userId = this.core.userId;
    const maxDepth = Math.max(1, Math.min(3, depth));
    const allRows = await this.core.query<Record<string, unknown>>(
      "SELECT * FROM ideas WHERE user_id = ? AND state != 'archived' ORDER BY updated_at DESC",
      [userId],
    );
    const allowedMap = new Map<string, IdeaRecord>();
    for (const r of allRows) {
      const idea = this.core.rowToIdea(r);
      if (actor.type === "external_client" && !idea.privacy.clientReadable) continue;
      allowedMap.set(idea.id, idea);
    }
    if (allowedMap.size === 0) {
      return { centerId: null, nodes: [] as IdeaSummaryView[], edges: [] as IdeaEdgeRecord[] };
    }

    const allEdges: IdeaEdgeRecord[] = (
      await this.core.query<Record<string, unknown>>(
        "SELECT * FROM idea_edges WHERE user_id = ? AND status != 'rejected'",
        [userId],
      )
    )
      .map(rowToEdge)
      .filter((e) => allowedMap.has(e.fromIdeaId) && allowedMap.has(e.toIdeaId));

    let effectiveCenter =
      centerIdeaId && allowedMap.has(centerIdeaId) ? centerIdeaId : null;
    if (!effectiveCenter) {
      const degree = new Map<string, number>();
      for (const e of allEdges) {
        degree.set(e.fromIdeaId, (degree.get(e.fromIdeaId) ?? 0) + 1);
        degree.set(e.toIdeaId, (degree.get(e.toIdeaId) ?? 0) + 1);
      }
      let bestId = Array.from(allowedMap.keys())[0];
      let bestDeg = -1;
      for (const id of allowedMap.keys()) {
        const deg = degree.get(id) ?? 0;
        if (deg > bestDeg) {
          bestDeg = deg;
          bestId = id;
        }
      }
      effectiveCenter = bestId;
    }

    const visited = new Set<string>([effectiveCenter]);
    let frontier = new Set<string>([effectiveCenter]);
    for (let d = 0; d < maxDepth; d++) {
      const next = new Set<string>();
      for (const e of allEdges) {
        if (frontier.has(e.fromIdeaId) && !visited.has(e.toIdeaId) && visited.size < 20) {
          visited.add(e.toIdeaId);
          next.add(e.toIdeaId);
        }
        if (frontier.has(e.toIdeaId) && !visited.has(e.fromIdeaId) && visited.size < 20) {
          visited.add(e.fromIdeaId);
          next.add(e.fromIdeaId);
        }
      }
      frontier = next;
      if (frontier.size === 0) break;
    }
    if (visited.size === 1) {
      for (const id of allowedMap.keys()) {
        if (visited.size >= 5) break;
        visited.add(id);
      }
    }

    return {
      centerId: effectiveCenter,
      nodes: await this.core.enrichIdeaSummaries(Array.from(visited).map((id) => allowedMap.get(id)!)),
      edges: allEdges.filter((e) => visited.has(e.fromIdeaId) && visited.has(e.toIdeaId)),
    };
  }

  async updateIdea(id: string, rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "cultivate");
    const userId = this.core.userId;
    const input = UpdateIdeaInputSchema.parse(rawInput);
    const current = await this.core.getIdeaRawOrThrow(id, actor);
    if (current.revision !== input.expectedRevision) {
      throw new DomainError(
        "REVISION_CONFLICT",
        409,
        `Concurrency conflict on idea ${id}: expected revision ${input.expectedRevision}, server is at ${current.revision}.`,
        { expectedRevision: input.expectedRevision, currentRevision: current.revision },
      );
    }
    if (
      actor.type === "external_client" &&
      input.verbatimText !== undefined &&
      input.verbatimText !== current.verbatimText &&
      current.authorship === "human"
    ) {
      throw new DomainError(
        "VERBATIM_PROTECTED",
        403,
        "External clients cannot overwrite human verbatim text. Update assistantSummary or create a branch instead.",
      );
    }

    const nextTitle = input.title ?? current.title;
    const nextVerbatim = input.verbatimText ?? current.verbatimText;
    const nextSummary =
      input.assistantSummary !== undefined ? input.assistantSummary : current.assistantSummary;
    const nextState = input.state ?? current.state;
    const nextStance = input.stance ?? current.stance;
    const nextTags = input.tags ?? current.tags;
    const nextQuestions = input.openQuestions ?? current.openQuestions;
    const nextPrivacy: PrivacyFlags = {
      clientReadable: input.privacy?.clientReadable ?? current.privacy.clientReadable,
      embeddable: input.privacy?.embeddable ?? current.privacy.embeddable,
      resurfaceable: input.privacy?.resurfaceable ?? current.privacy.resurfaceable,
    };
    const nextAuthorship: Authorship =
      input.adoptProvisional && actor.type === "human" && current.authorship === "ai_provisional"
        ? "ai_adopted"
        : current.authorship;
    const nextRingCount = current.ringCount + (nextStance !== current.stance ? 1 : 0);
    const nextRevision = current.revision + 1;
    const ts = nowIso();

    const upd = await this.core.execute(
      `UPDATE ideas SET title = ?, verbatim_text = ?, assistant_summary = ?, state = ?, authorship = ?,
       stance = ?, ring_count = ?, tags_json = ?, open_questions_json = ?,
       client_readable = ?, embeddable = ?, resurfaceable = ?,
       revision = ?, revisit_count = ?, last_user_engaged_at = ?, updated_at = ?
       WHERE user_id = ? AND id = ? AND revision = ?`,
      [
        nextTitle,
        nextVerbatim,
        nextSummary,
        nextState,
        nextAuthorship,
        nextStance,
        nextRingCount,
        JSON.stringify(nextTags),
        JSON.stringify(nextQuestions),
        nextPrivacy.clientReadable ? 1 : 0,
        nextPrivacy.embeddable ? 1 : 0,
        nextPrivacy.resurfaceable ? 1 : 0,
        nextRevision,
        actor.type === "human" ? current.revisitCount + 1 : current.revisitCount,
        actor.type === "human" ? ts : current.lastUserEngagedAt,
        ts,
        userId,
        id,
        input.expectedRevision,
      ],
    );
    if (upd.changes === 0) {
      throw new DomainError(
        "REVISION_CONFLICT",
        409,
        `Concurrency conflict on idea ${id}: expected revision ${input.expectedRevision}.`,
      );
    }

    // Propagate tightened privacy immediately to linked drafts AND remove any Seed Stall listing!
    if (!nextPrivacy.clientReadable) {
      await this.core.execute(DELIST_IDEA_SQL, [userId, id]);
      const draftRows = await this.core.query<{ id: string; linked_idea_ids_json: string }>(
        "SELECT id, linked_idea_ids_json FROM drafts WHERE user_id = ? AND client_readable = 1",
        [userId],
      );
      for (const dr of draftRows) {
        const linked = parseJson<string[]>(dr.linked_idea_ids_json, []);
        if (linked.includes(id)) {
          await this.core.execute(PRIVATIZE_DRAFT_SQL, [userId, dr.id]);
        }
      }
    }

    await this.core.execute(
      `INSERT INTO idea_revisions (id, user_id, idea_id, revision, title, verbatim_text, assistant_summary, stance, state, tags_json, actor_type, attested_connection_id, claimed_actor_label, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        uid("rev"),
        userId,
        id,
        nextRevision,
        nextTitle,
        nextVerbatim,
        nextSummary,
        nextStance,
        nextState,
        JSON.stringify(nextTags),
        actor.type,
        actor.connectionId,
        actor.label,
        input.adoptProvisional ? "Adopted provisional AI sprout" : input.reason,
        ts,
      ],
    );

    await this.core.syncIdeaFts({
      id,
      title: nextTitle,
      verbatimText: nextVerbatim,
      assistantSummary: nextSummary,
      tags: nextTags,
      embeddable: nextPrivacy.embeddable && nextState !== "archived",
    });

    const updated = await this.core.getIdeaRawOrThrow(id, HUMAN_ACTOR);
    const op = await this.core.recordOperation({
      action: input.adoptProvisional
        ? "adopt_sprout"
        : nextStance === "changed_mind" && current.stance !== "changed_mind"
          ? "stance_changed_mind"
          : "update_idea",
      entityType: "idea",
      entityId: id,
      actor,
      summary: `${input.reason} (rev ${current.revision} → ${nextRevision})`,
      beforeSnapshot: { idea: current },
      afterSnapshot: { idea: updated },
    });
    if (nextStance === "changed_mind" && current.stance !== "changed_mind") {
      await this.core.recordLifeEvent({
        realm: "mind",
        eventType: "stance_changed_mind",
        entityType: "idea",
        entityId: id,
        polarity: "positive",
        actor,
        payload: { fromStance: current.stance, ringCount: nextRingCount, clientReadable: nextPrivacy.clientReadable },
        occurredAt: ts,
      });
    }
    return { idea: await this.core.enrichOne(updated), operationId: op.id };
  }

  async createBranch(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "cultivate");
    const userId = this.core.userId;
    const input = CreateBranchInputSchema.parse(rawInput);
    const parent = await this.core.getIdeaRawOrThrow(input.parentIdeaId, actor);
    const idem = await this.core.checkIdempotency<{ branch: IdeaSummaryView; edge: IdeaEdgeRecord; operationId: string }>(
      `branch:${actor.connectionId ?? "human"}`, input.idempotencyKey, input,
    );
    if (idem.hit) {
      if (actor.type === "external_client") await this.core.getIdeaRawOrThrow(idem.response.branch.id, actor);
      return idem.response;
    }
    const ts = nowIso();
    const sourceId = uid("src");
    const branchId = uid("idea");
    const edgeId = uid("edge");
    const authorship: Authorship = actor.type === "external_client" ? "ai_provisional" : "human";
    const fidelity = actor.type === "external_client" ? "assistant_relayed" : "typed";
    const inheritedPrivacy: PrivacyFlags = actor.type === "human" && input.privateBranch
      ? { clientReadable: false, embeddable: false, resurfaceable: false }
      : { ...parent.privacy };
    const tags = input.tags ?? parent.tags.slice(0, 3);

    await this.core.execute(
      `INSERT INTO sources (id, user_id, fidelity, raw_text, attested_connection_id, claimed_client_label, claimed_model_name, captured_at, batch_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      [sourceId, userId, fidelity, input.verbatimText, actor.connectionId, actor.label, actor.claimedModelName ?? null, ts],
    );

    await this.core.execute(
      `INSERT INTO ideas (
        id, user_id, source_id, batch_id, source_span_json, title, verbatim_text, assistant_summary,
        state, authorship, stance, ring_count, grafted, tags_json, open_questions_json,
        client_readable, embeddable, resurfaceable, source_fidelity, attested_connection_id,
        claimed_client_label, revision, revisit_count, last_user_engaged_at, created_at, updated_at
      ) VALUES (?, ?, ?, NULL, NULL, ?, ?, NULL, 'garden', ?, ?, 1, 0, ?, '[]', ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?)`,
      [
        branchId,
        userId,
        sourceId,
        input.title,
        input.verbatimText,
        authorship,
        input.stance,
        JSON.stringify(tags),
        inheritedPrivacy.clientReadable ? 1 : 0,
        inheritedPrivacy.embeddable ? 1 : 0,
        inheritedPrivacy.resurfaceable ? 1 : 0,
        fidelity,
        actor.connectionId,
        actor.label,
        ts,
        ts,
        ts,
      ],
    );

    await this.core.execute(
      `INSERT INTO idea_revisions (id, user_id, idea_id, revision, title, verbatim_text, assistant_summary, stance, state, tags_json, actor_type, attested_connection_id, claimed_actor_label, reason, created_at)
       VALUES (?, ?, ?, 1, ?, ?, NULL, ?, 'garden', ?, ?, ?, ?, ?, ?)`,
      [
        uid("rev"),
        userId,
        branchId,
        input.title,
        input.verbatimText,
        input.stance,
        JSON.stringify(tags),
        actor.type,
        actor.connectionId,
        actor.label,
        `Branched (${input.relationType}) from '${parent.title}'`,
        ts,
      ],
    );

    const edgeStatus = actor.type === "external_client" ? "suggested" : "accepted";
    await this.core.execute(
      `INSERT INTO idea_edges (id, user_id, from_idea_id, to_idea_id, relation_type, rationale, status, origin, attested_connection_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [edgeId, userId, parent.id, branchId, input.relationType, input.rationale, edgeStatus, actor.type, actor.connectionId, ts],
    );

    await this.core.syncIdeaFts({
      id: branchId,
      title: input.title,
      verbatimText: input.verbatimText,
      assistantSummary: null,
      tags,
      embeddable: inheritedPrivacy.embeddable,
    });

    await this.core.awardWallet({ sunbeams: 15 });

    const branch = await this.core.enrichOne(await this.core.getIdeaRawOrThrow(branchId, HUMAN_ACTOR));
    const edge: IdeaEdgeRecord = {
      id: edgeId,
      fromIdeaId: parent.id,
      toIdeaId: branchId,
      relationType: input.relationType,
      rationale: input.rationale,
      status: edgeStatus,
      origin: actor.type,
      attestedConnectionId: actor.connectionId,
      createdAt: ts,
    };
    const op = await this.core.recordOperation({
      action: "create_branch",
      entityType: "idea",
      entityId: branchId,
      actor,
      summary: `Grew ${input.relationType} branch '${branch.title}'`,
      beforeSnapshot: null,
      afterSnapshot: { branchId, edgeId, parentId: parent.id },
    });
    const result = { branch, edge, operationId: op.id };
    await this.core.saveIdempotency(idem.scopeKey, idem.payloadHash, result);
    return result;
  }

  async linkIdeas(
    rawInput: unknown,
    actor: ActorContext = HUMAN_ACTOR,
  ): Promise<{ edge: IdeaEdgeRecord; operationId: string }> {
    this.core.assertScope(actor, "cultivate");
    const userId = this.core.userId;
    const input = LinkIdeasInputSchema.parse(rawInput);
    if (input.fromIdeaId === input.toIdeaId) {
      throw new DomainError("INVALID_EDGE", 400, "An idea cannot link to itself.");
    }
    const fromIdea = await this.core.getIdeaRawOrThrow(input.fromIdeaId, actor);
    const toIdea = await this.core.getIdeaRawOrThrow(input.toIdeaId, actor);

    const existing = await this.core.queryOne<Record<string, unknown>>(
      "SELECT * FROM idea_edges WHERE user_id = ? AND from_idea_id = ? AND to_idea_id = ? AND relation_type = ?",
      [userId, fromIdea.id, toIdea.id, input.relationType],
    );
    if (existing) {
      const existingStatus = String(existing.status);
      if (existingStatus === "rejected") {
        const nextStatus = actor.type === "external_client" ? "suggested" : input.status;
        await this.core.execute(
          "UPDATE idea_edges SET status = ?, rationale = ? WHERE user_id = ? AND id = ?",
          [nextStatus, input.rationale, userId, String(existing.id)],
        );
        const reactivated: IdeaEdgeRecord = {
          ...rowToEdge(existing),
          rationale: input.rationale,
          status: nextStatus,
          origin: actor.type,
          attestedConnectionId: actor.connectionId,
        };
        const op = await this.core.recordOperation({
          action: "link_ideas",
          entityType: "edge",
          entityId: reactivated.id,
          actor,
          summary: `Re-linked edge ${reactivated.id} (${input.relationType})`,
          beforeSnapshot: null,
          afterSnapshot: { edge: reactivated },
        });
        return { edge: reactivated, operationId: op.id };
      }
      return { edge: rowToEdge(existing), operationId: "op_existing_edge" };
    }

    const edgeId = uid("edge");
    const ts = nowIso();
    const status = actor.type === "external_client" ? "suggested" : input.status;
    await this.core.execute(
      `INSERT INTO idea_edges (id, user_id, from_idea_id, to_idea_id, relation_type, rationale, status, origin, attested_connection_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [edgeId, userId, fromIdea.id, toIdea.id, input.relationType, input.rationale, status, actor.type, actor.connectionId, ts],
    );

    const edge: IdeaEdgeRecord = {
      id: edgeId,
      fromIdeaId: fromIdea.id,
      toIdeaId: toIdea.id,
      relationType: input.relationType,
      rationale: input.rationale,
      status,
      origin: actor.type,
      attestedConnectionId: actor.connectionId,
      createdAt: ts,
    };
    const op = await this.core.recordOperation({
      action: "link_ideas",
      entityType: "edge",
      entityId: edgeId,
      actor,
      summary: `Linked '${fromIdea.title}' —[${input.relationType}]→ '${toIdea.title}'`,
      beforeSnapshot: null,
      afterSnapshot: { edge },
    });
    return { edge, operationId: op.id };
  }

  async graftCrossPollination(
    leftIdeaId: string,
    rightIdeaId: string,
    title: string,
    verbatimText: string,
    actor: ActorContext = HUMAN_ACTOR,
  ) {
    this.core.assertScope(actor, "cultivate");
    const left = await this.core.getIdeaRawOrThrow(leftIdeaId, actor);
    const right = await this.core.getIdeaRawOrThrow(rightIdeaId, actor);
    const strictPrivacy: PrivacyFlags = {
      clientReadable: left.privacy.clientReadable && right.privacy.clientReadable,
      embeddable: left.privacy.embeddable && right.privacy.embeddable,
      resurfaceable: left.privacy.resurfaceable && right.privacy.resurfaceable,
    };
    const captured = await this.capture.captureIdeas(
      {
        items: [
          {
            title,
            verbatimText,
            state: "garden",
            stance: "spark",
            tags: Array.from(new Set([...left.tags.slice(0, 2), ...right.tags.slice(0, 2), "hybrid"])),
            privacy: strictPrivacy,
          },
        ],
        fidelity: actor.type === "external_client" ? "assistant_relayed" : "typed",
      },
      actor,
    );
    const hybridId = captured.ideas[0].id;
    await this.core.execute(MARK_GRAFTED_SQL, [this.core.userId, hybridId]);
    const edge1 = (await this.linkIdeas(
      { fromIdeaId: left.id, toIdeaId: hybridId, relationType: "derived_from", rationale: `Cross-pollinated with '${right.title}'` },
      actor,
    )).edge;
    const edge2 = (await this.linkIdeas(
      { fromIdeaId: right.id, toIdeaId: hybridId, relationType: "derived_from", rationale: `Cross-pollinated with '${left.title}'` },
      actor,
    )).edge;
    await this.core.awardWallet({ dewdrops: 25 });
    const refreshed = await this.core.getIdeaRawOrThrow(hybridId, actor);
    return {
      hybrid: await this.core.enrichOne(refreshed),
      edges: [edge1, edge2],
      operationId: captured.operationId,
    };
  }
}
