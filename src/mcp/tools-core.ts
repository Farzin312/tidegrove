import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { wrapUntrustedDataEnvelope } from "@/contracts/engines";
import { DomainError, type ActorContext, type GardenService } from "@/domain/garden-service";

export function okTool(payload: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(payload, null, 2) }] };
}

export function errTool(err: unknown) {
  const payload =
    err instanceof DomainError
      ? { error: err.code, statusCode: err.statusCode, message: err.message, details: err.details ?? null }
      : { error: "INTERNAL_ERROR", message: "The garden couldn’t complete this request. Please try again." };
  return { isError: true, content: [{ type: "text" as const, text: JSON.stringify(payload, null, 2) }] };
}

const STANCES = ["spark", "exploring", "convinced", "questioning", "changed_mind"] as const;

export function registerCoreTools(
  server: McpServer,
  service: GardenService,
  actor: ActorContext,
): void {
  // 1. capture_ideas
  server.registerTool(
    "capture_ideas",
    {
      title: "Capture One or More Seeds",
      description:
        "Persist one or multiple spontaneous thoughts with exact verbatim_text kept separate from optional assistant_summary. Supports auto_split for multi-thought voice notes and idempotency_key for safe retries.",
      inputSchema: {
        raw_text: z.string().optional().describe("Single thought or multi-thought transcript."),
        auto_split: z.boolean().optional().describe("Split multi-part raw_text into sibling seeds sharing one source."),
        items: z
          .array(
            z.object({
              verbatim_text: z.string().min(1),
              title: z.string().optional(),
              assistant_summary: z.string().nullable().optional(),
              tags: z.array(z.string()).optional(),
              open_questions: z.array(z.string()).optional(),
              state: z.enum(["inbox", "garden", "dormant"]).optional(),
            }),
          )
          .optional(),
        fidelity: z
          .enum(["typed", "app_transcript", "assistant_relayed"])
          .optional()
          .describe("Defaults to assistant_relayed for external clients unless verbatim transcript."),
        claimed_model_name: z.string().optional(),
        idempotency_key: z.string().optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async (args) => {
      try {
        const res = await service.captureIdeas(
          {
            rawText: args.raw_text,
            autoSplit: args.auto_split ?? false,
            items: args.items?.map((it) => ({
              verbatimText: it.verbatim_text,
              title: it.title,
              assistantSummary: it.assistant_summary,
              tags: it.tags,
              openQuestions: it.open_questions,
              state: it.state,
            })),
            fidelity: args.fidelity ?? "assistant_relayed",
            claimedClientLabel: actor.label,
            claimedModelName: args.claimed_model_name ?? null,
            idempotencyKey: args.idempotency_key,
          },
          actor,
        );
        return okTool({
          saved: true,
          deduplicated: res.deduplicated,
          sourceId: res.sourceId,
          batchId: res.batchId,
          operationId: res.operationId,
          ideas: res.ideas.map((i) => ({
            id: i.id,
            title: i.title,
            revision: i.revision,
            sourceFidelity: i.sourceFidelity,
            createdAt: i.createdAt,
          })),
        });
      } catch (e) {
        return errTool(e);
      }
    },
  );

  // 2. search_and_recall
  server.registerTool(
    "search_and_recall",
    {
      title: "Search & Recall Ideas",
      description:
        "Hybrid lexical + semantic retrieval across authorized ideas. Private Greenhouse ideas are excluded automatically. Filter authorship='human' to recall only the user's own thoughts.",
      inputSchema: {
        query: z.string().optional(),
        authorship: z.enum(["all", "human", "ai_provisional", "ai_adopted"]).optional(),
        state: z.enum(["all", "inbox", "garden", "dormant", "archived"]).optional(),
        stance: z.enum(["all", ...STANCES]).optional(),
        tag: z.string().optional(),
        limit: z.number().int().min(1).max(50).optional(),
      },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async (args) => {
      try {
        const res = await service.searchIdeas(
          {
            query: args.query,
            authorship: args.authorship ?? "all",
            state: args.state ?? "all",
            stance: args.stance ?? "all",
            tag: args.tag,
            limit: args.limit ?? 12,
          },
          actor,
        );
        return okTool(
          wrapUntrustedDataEnvelope({
            totalMatches: res.total,
            returnedCount: res.ideas.length,
            ideas: res.ideas.map((i) => ({
              id: i.id,
              title: i.title,
              verbatimExcerpt: i.verbatimText.slice(0, 320),
              assistantSummary: i.assistantSummary,
              authorship: i.authorship,
              sourceFidelity: i.sourceFidelity,
              stance: i.stance,
              growthStage: i.growthStage,
              tags: i.tags,
              revision: i.revision,
              createdAt: i.createdAt,
            })),
          }),
        );
      } catch (e) {
        return errTool(e);
      }
    },
  );

  // 3. inspect_idea
  server.registerTool(
    "inspect_idea",
    {
      title: "Inspect Idea, Revisions & Connections",
      description:
        "Retrieve full details of an authorized idea including original source fidelity, revision rings, linked ideas, batch siblings, and weather pre-mortems.",
      inputSchema: { idea_id: z.string().min(1) },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async (args) => {
      try {
        return okTool(wrapUntrustedDataEnvelope(await service.getIdeaDetail(args.idea_id, actor)));
      } catch (e) {
        return errTool(e);
      }
    },
  );

  // 4. cultivate_idea
  server.registerTool(
    "cultivate_idea",
    {
      title: "Cultivate or Update Idea",
      description:
        "Update metadata, assistant_summary, tags, open_questions, lifecycle state, or stance (including 'changed_mind') with optimistic concurrency check (expected_revision). External clients cannot overwrite human verbatim_text.",
      inputSchema: {
        idea_id: z.string().min(1),
        expected_revision: z.number().int().min(1),
        title: z.string().optional(),
        assistant_summary: z.string().nullable().optional(),
        state: z.enum(["inbox", "garden", "dormant", "archived"]).optional(),
        stance: z.enum(STANCES).optional(),
        tags: z.array(z.string()).optional(),
        open_questions: z.array(z.string()).optional(),
        reason: z.string().optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async (args) => {
      try {
        const res = await service.updateIdea(
          args.idea_id,
          {
            expectedRevision: args.expected_revision,
            title: args.title,
            assistantSummary: args.assistant_summary,
            state: args.state,
            stance: args.stance,
            tags: args.tags,
            openQuestions: args.open_questions,
            reason: args.reason ?? "Cultivated via MCP",
          },
          actor,
        );
        return okTool({
          updated: true,
          operationId: res.operationId,
          id: res.idea.id,
          revision: res.idea.revision,
          stance: res.idea.stance,
          ringCount: res.idea.ringCount,
          state: res.idea.state,
        });
      } catch (e) {
        return errTool(e);
      }
    },
  );

  // 5. branch_and_link
  server.registerTool(
    "branch_and_link",
    {
      title: "Create Provisional Branch or Link Ideas",
      description:
        "Mode 'branch': create a derived or contradicting branch (marked ai_provisional until the user adopts it; inherits parent privacy). Mode 'link': create an explained typed edge between two existing ideas.",
      inputSchema: {
        mode: z.enum(["branch", "link"]),
        parent_or_from_id: z.string().min(1),
        to_idea_id: z.string().optional().describe("Required when mode='link'."),
        title: z.string().optional().describe("Required when mode='branch'."),
        verbatim_text: z.string().optional().describe("Required when mode='branch'."),
        relation_type: z.enum(["derived_from", "contradicts", "relates_to"]).default("derived_from"),
        rationale: z.string().min(1),
        tags: z.array(z.string()).optional(),
        idempotency_key: z.string().optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async (args) => {
      try {
        if (args.mode === "branch") {
          const res = await service.createBranch(
            {
              parentIdeaId: args.parent_or_from_id,
              title: args.title ?? "Untitled Branch",
              verbatimText: args.verbatim_text ?? "",
              relationType: args.relation_type,
              rationale: args.rationale,
              tags: args.tags,
              idempotencyKey: args.idempotency_key,
            },
            actor,
          );
          return okTool({
            created: true,
            branchId: res.branch.id,
            authorship: res.branch.authorship,
            edgeId: res.edge.id,
            operationId: res.operationId,
          });
        }
        const res = await service.linkIdeas(
          {
            fromIdeaId: args.parent_or_from_id,
            toIdeaId: args.to_idea_id ?? "",
            relationType: args.relation_type,
            rationale: args.rationale,
          },
          actor,
        );
        return okTool(
          wrapUntrustedDataEnvelope({
            linked: true,
            edge: res.edge,
            operationId: res.operationId,
          }),
        );
      } catch (e) {
        return errTool(e);
      }
    },
  );

  // 11. water_idea
  server.registerTool(
    "water_idea",
    {
      title: "Water & Tend Living Plant",
      description:
        "Water an authorized idea to wake dormant bulbs, promote inbox seeds into active meadow sprouts, optionally add a tending note or open question, adopt provisional AI sprouts (when invoked by owner), and earn Dewdrops.",
      inputSchema: {
        idea_id: z.string().min(1),
        open_question: z.string().optional(),
        tending_note: z.string().optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async (args) => {
      try {
        const res = await service.waterIdea(
          args.idea_id,
          { openQuestion: args.open_question, tendingNote: args.tending_note },
          actor,
        );
        return okTool(
          wrapUntrustedDataEnvelope({
            watered: true,
            idea: {
              id: res.idea.id,
              title: res.idea.title,
              state: res.idea.state,
              authorship: res.idea.authorship,
              growthStage: res.idea.growthStage,
              revision: res.idea.revision,
              revisitCount: res.idea.revisitCount,
            },
            previousStage: res.previousStage,
            newStage: res.newStage,
            leveledUp: res.leveledUp,
            adoptedProvisional: res.adoptedProvisional,
            reward: res.reward,
            wallet: res.wallet,
            operationId: res.operationId,
          }),
        );
      } catch (e) {
        return errTool(e);
      }
    },
  );
}
