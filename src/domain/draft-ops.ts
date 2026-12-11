import {
  CreateDraftInputSchema,
  UpdateDraftInputSchema,
} from "@/contracts/schemas";
import type {
  DraftBlock,
  DraftRecord,
  DraftRevisionRecord,
  IdeaRecord,
  IdeaSummaryView,
  PrivacyFlags,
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

export class DraftOperations {
  constructor(private readonly core: DomainCore) {}

  rowToDraft(r: Record<string, unknown>): DraftRecord {
    return {
      id: String(r.id),
      title: String(r.title),
      purpose: String(r.purpose),
      audience: String(r.audience),
      tone: String(r.tone),
      form: String(r.form),
      structure: String(r.structure),
      aiContribution: String(r.ai_contribution) as DraftRecord["aiContribution"],
      blocks: parseJson<DraftBlock[]>(r.blocks_json, []),
      linkedIdeaIds: parseJson<string[]>(r.linked_idea_ids_json, []),
      privacy: {
        clientReadable: Boolean(Number(r.client_readable ?? 0)),
        embeddable: Boolean(Number(r.embeddable ?? 0)),
        resurfaceable: Boolean(Number(r.resurfaceable ?? 0)),
      },
      revision: Number(r.revision ?? 1),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  private async privateIdeaIds(): Promise<Set<string>> {
    const rows = await this.core.query<{ id: string }>(
      "SELECT id FROM ideas WHERE user_id = ? AND client_readable = 0",
      [this.core.userId],
    );
    return new Set(rows.map((r) => r.id));
  }

  private async hasPrivateLinkedIdea(linkedIds: string[]): Promise<boolean> {
    if (linkedIds.length === 0) return false;
    const priv = await this.privateIdeaIds();
    return linkedIds.some((id) => priv.has(id));
  }

  async listDrafts(actor: ActorContext = HUMAN_ACTOR): Promise<DraftRecord[]> {
    this.core.assertScope(actor, "read");
    const drafts = (
      await this.core.query<Record<string, unknown>>(
        "SELECT * FROM drafts WHERE user_id = ? ORDER BY updated_at DESC",
        [this.core.userId],
      )
    ).map((r) => this.rowToDraft(r));
    if (actor.type === "human") return drafts;
    const priv = await this.privateIdeaIds();
    return drafts.filter(
      (d) => d.privacy.clientReadable && !d.linkedIdeaIds.some((id) => priv.has(id)),
    );
  }

  async getDraftDetail(
    id: string,
    actor: ActorContext = HUMAN_ACTOR,
  ): Promise<{ draft: DraftRecord; revisions: DraftRevisionRecord[]; sourceIdeas: IdeaSummaryView[] }> {
    this.core.assertScope(actor, "read");
    const userId = this.core.userId;
    const row = await this.core.queryOne<Record<string, unknown>>(
      "SELECT * FROM drafts WHERE user_id = ? AND id = ?",
      [userId, id],
    );
    if (!row) throw new DomainError("NOT_FOUND", 404, "Draft not found.");
    const draft = this.rowToDraft(row);
    if (
      actor.type === "external_client" &&
      (!draft.privacy.clientReadable || (await this.hasPrivateLinkedIdea(draft.linkedIdeaIds)))
    ) {
      throw new DomainError("NOT_FOUND", 404, "Draft not found.");
    }
    const revisions: DraftRevisionRecord[] = (
      await this.core.query<Record<string, unknown>>(
        "SELECT * FROM draft_revisions WHERE user_id = ? AND draft_id = ? ORDER BY revision DESC",
        [userId, id],
      )
    ).map((r) => ({
      id: String(r.id),
      draftId: String(r.draft_id),
      revision: Number(r.revision),
      title: String(r.title),
      blocks: parseJson<DraftBlock[]>(r.blocks_json, []),
      actorLabel: String(r.actor_label),
      reason: String(r.reason),
      createdAt: String(r.created_at),
    }));
    const sourceIdeas: IdeaRecord[] = [];
    for (const ideaId of draft.linkedIdeaIds) {
      const iRow = await this.core.getIdeaRow(ideaId);
      if (iRow) {
        const idea = this.core.rowToIdea(iRow);
        if (actor.type === "human" || idea.privacy.clientReadable) sourceIdeas.push(idea);
      }
    }
    return { draft, revisions, sourceIdeas: await this.core.enrichIdeaSummaries(sourceIdeas) };
  }

  async createDraft(rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "draft");
    const input = CreateDraftInputSchema.parse(rawInput);
    const linkedPrivacy: PrivacyFlags = { clientReadable: true, embeddable: true, resurfaceable: true };
    const linkedIdeas: IdeaRecord[] = [];
    for (const ideaId of input.linkedIdeaIds) {
      const idea = await this.core.getIdeaRawOrThrow(ideaId, actor);
      linkedIdeas.push(idea);
      linkedPrivacy.clientReadable &&= idea.privacy.clientReadable;
      linkedPrivacy.embeddable &&= idea.privacy.embeddable;
      linkedPrivacy.resurfaceable &&= idea.privacy.resurfaceable;
    }

    const blocks: DraftBlock[] =
      input.blocks.length > 0
        ? input.blocks.map((b) => ({
            ...b,
            origin: actor.type === "external_client" && b.origin === "human" ? "ai_suggested" : b.origin,
            unsupportedClaimFlag:
              b.unsupportedClaimFlag || (actor.type === "external_client" && b.sourceIdeaIds.length === 0),
          }))
        : [
            {
              id: uid("blk"),
              kind: "heading",
              content: input.title,
              origin: actor.type === "external_client" ? "ai_suggested" : "human",
              sourceIdeaIds: linkedIdeas.map((i) => i.id),
              unsupportedClaimFlag: false,
              note: null,
            },
            ...linkedIdeas.map((idea) => ({
              id: uid("blk"),
              kind: "quote" as const,
              content: idea.verbatimText,
              origin: "quoted_seed" as const,
              sourceIdeaIds: [idea.id],
              unsupportedClaimFlag: false,
              note: `Quoted verbatim from '${idea.title}'`,
            })),
          ];

    const id = uid("draft");
    const ts = nowIso();
    await this.core.execute(
      `INSERT INTO drafts (id, user_id, title, purpose, audience, tone, form, structure, ai_contribution, blocks_json, linked_idea_ids_json, client_readable, embeddable, resurfaceable, revision, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [
        id,
        this.core.userId,
        input.title,
        input.purpose,
        input.audience,
        input.tone,
        input.form,
        input.structure,
        input.aiContribution,
        JSON.stringify(blocks),
        JSON.stringify(input.linkedIdeaIds),
        linkedPrivacy.clientReadable ? 1 : 0,
        linkedPrivacy.embeddable ? 1 : 0,
        linkedPrivacy.resurfaceable ? 1 : 0,
        ts,
        ts,
      ],
    );
    await this.core.execute(
      `INSERT INTO draft_revisions (id, user_id, draft_id, revision, title, blocks_json, actor_label, reason, created_at)
       VALUES (?, ?, ?, 1, ?, ?, ?, 'Initial draft created', ?)`,
      [uid("drev"), this.core.userId, id, input.title, JSON.stringify(blocks), actor.label, ts],
    );
    await this.core.awardWallet({ sunbeams: 40 });
    const draft = (await this.getDraftDetail(id, HUMAN_ACTOR)).draft;
    const op = await this.core.recordOperation({
      action: "create_draft",
      entityType: "draft",
      entityId: id,
      actor,
      summary: `Harvested draft '${draft.title}' from ${input.linkedIdeaIds.length} seed(s)`,
      beforeSnapshot: null,
      afterSnapshot: { draftId: id },
    });
    return { draft, operationId: op.id };
  }

  async updateDraft(id: string, rawInput: unknown, actor: ActorContext = HUMAN_ACTOR) {
    this.core.assertScope(actor, "draft");
    const userId = this.core.userId;
    const input = UpdateDraftInputSchema.parse(rawInput);
    const { draft: current } = await this.getDraftDetail(id, actor);
    if (current.revision !== input.expectedRevision) {
      throw new DomainError(
        "REVISION_CONFLICT",
        409,
        `Draft concurrency conflict: expected revision ${input.expectedRevision}, server is at ${current.revision}.`,
      );
    }
    let nextBlocks = [...current.blocks];
    if (input.patchBlocks && input.patchBlocks.length > 0) {
      for (const patch of input.patchBlocks) {
        if (patch.op === "add" && patch.block) {
          const safeBlock: DraftBlock = {
            ...patch.block,
            origin: actor.type === "external_client" ? "ai_suggested" : patch.block.origin,
            unsupportedClaimFlag:
              patch.block.unsupportedClaimFlag ||
              (actor.type === "external_client" && patch.block.sourceIdeaIds.length === 0),
          };
          const idx = patch.afterBlockId ? nextBlocks.findIndex((b) => b.id === patch.afterBlockId) : -1;
          if (idx >= 0) nextBlocks.splice(idx + 1, 0, safeBlock);
          else nextBlocks.push(safeBlock);
        } else if (patch.op === "update" && patch.blockId && patch.block) {
          const idx = nextBlocks.findIndex((b) => b.id === patch.blockId);
          if (idx >= 0) {
            const prev = nextBlocks[idx];
            if (actor.type === "external_client" && prev.origin === "human") {
              throw new DomainError("HUMAN_BLOCK_PROTECTED", 403, `External client cannot overwrite human block '${patch.blockId}'.`);
            }
            nextBlocks[idx] = {
              ...patch.block,
              origin: actor.type === "human" && prev.origin === "ai_suggested" ? "human_edited_ai" : patch.block.origin,
            };
          }
        } else if (patch.op === "remove" && patch.blockId) {
          const prev = nextBlocks.find((b) => b.id === patch.blockId);
          if (prev && actor.type === "external_client" && prev.origin === "human") {
            throw new DomainError("HUMAN_BLOCK_PROTECTED", 403, `External client cannot delete human block '${patch.blockId}'.`);
          }
          nextBlocks = nextBlocks.filter((b) => b.id !== patch.blockId);
        }
      }
    } else if (input.blocks) {
      if (actor.type === "external_client") {
        throw new DomainError("PATCH_REQUIRED", 400, "External clients must use patchBlocks to preserve attribution.");
      }
      nextBlocks = input.blocks;
    }

    const nextLinkedIds = input.linkedIdeaIds ?? current.linkedIdeaIds;
    const nextPrivacy: PrivacyFlags = { ...current.privacy };
    for (const ideaId of nextLinkedIds) {
      const iRow = await this.core.queryOne<{ client_readable: number; embeddable: number; resurfaceable: number }>(
        "SELECT client_readable, embeddable, resurfaceable FROM ideas WHERE user_id = ? AND id = ?",
        [userId, ideaId],
      );
      if (iRow) {
        nextPrivacy.clientReadable &&= Boolean(Number(iRow.client_readable));
        nextPrivacy.embeddable &&= Boolean(Number(iRow.embeddable));
        nextPrivacy.resurfaceable &&= Boolean(Number(iRow.resurfaceable));
      }
    }
    const nextTitle = input.title ?? current.title;
    const nextRev = current.revision + 1;
    const ts = nowIso();
    const upd = await this.core.execute(
      `UPDATE drafts SET title = ?, purpose = ?, audience = ?, tone = ?, form = ?, structure = ?, ai_contribution = ?,
       blocks_json = ?, linked_idea_ids_json = ?, client_readable = ?, embeddable = ?, resurfaceable = ?,
       revision = ?, updated_at = ? WHERE user_id = ? AND id = ? AND revision = ?`,
      [
        nextTitle,
        input.purpose ?? current.purpose,
        input.audience ?? current.audience,
        input.tone ?? current.tone,
        input.form ?? current.form,
        input.structure ?? current.structure,
        input.aiContribution ?? current.aiContribution,
        JSON.stringify(nextBlocks),
        JSON.stringify(nextLinkedIds),
        nextPrivacy.clientReadable ? 1 : 0,
        nextPrivacy.embeddable ? 1 : 0,
        nextPrivacy.resurfaceable ? 1 : 0,
        nextRev,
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
        `Draft concurrency conflict: expected revision ${input.expectedRevision}.`,
      );
    }
    await this.core.execute(
      `INSERT INTO draft_revisions (id, user_id, draft_id, revision, title, blocks_json, actor_label, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [uid("drev"), userId, id, nextRev, nextTitle, JSON.stringify(nextBlocks), actor.label, input.reason, ts],
    );

    const updated = (await this.getDraftDetail(id, HUMAN_ACTOR)).draft;
    const op = await this.core.recordOperation({
      action: "update_draft",
      entityType: "draft",
      entityId: id,
      actor,
      summary: `${input.reason} (rev ${current.revision} → ${nextRev})`,
      beforeSnapshot: { draft: current },
      afterSnapshot: { draft: updated },
    });
    return { draft: updated, operationId: op.id };
  }

  async exportDraftMarkdown(draftId: string, includeProvenance = true): Promise<string> {
    const { draft, sourceIdeas } = await this.getDraftDetail(draftId, HUMAN_ACTOR);
    const ideaMap = new Map(sourceIdeas.map((i) => [i.id, i]));
    const lines = [
      `# ${draft.title}`,
      "",
      `> **Form:** ${draft.form} · **Purpose:** ${draft.purpose} · **Audience:** ${draft.audience} · **Tone:** ${draft.tone}`,
      "",
    ];
    for (const block of draft.blocks) {
      const originLabel: Record<DraftBlock["origin"], string> = {
        human: "Your words",
        quoted_seed: "Verbatim seed quote",
        human_edited_ai: "Co-written (you edited AI)",
        ai_suggested: "AI suggestion",
      };
      const sources = block.sourceIdeaIds.map((id) => ideaMap.get(id)?.title ?? id).join(", ");
      const meta = includeProvenance
        ? ` <!-- origin: ${originLabel[block.origin]}${sources ? ` | sources: ${sources}` : ""}${block.unsupportedClaimFlag ? " | UNSUPPORTED_CLAIM" : ""} -->`
        : "";
      if (block.kind === "heading") lines.push(`## ${block.content}${meta}`, "");
      else if (block.kind === "quote") lines.push(`> ${block.content}${meta}`, "");
      else if (block.kind === "callout") lines.push(`> [!NOTE] ${block.content}${meta}`, "");
      else lines.push(`${block.content}${meta}`, "");
    }
    if (includeProvenance && sourceIdeas.length > 0) {
      lines.push("---", "", "## Provenance & Source Seeds", "");
      for (const i of sourceIdeas) {
        lines.push(`- **${i.title}** (\`${i.id}\`, fidelity: \`${i.sourceFidelity}\`, stance: \`${i.stance}\`)`);
      }
    }
    return lines.join("\n");
  }
}
