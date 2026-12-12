import { z } from "zod";

export const PrivacyFlagsSchema = z.object({
  clientReadable: z.boolean().default(true),
  embeddable: z.boolean().default(true),
  resurfaceable: z.boolean().default(true),
});

export const CaptureIdeaItemSchema = z.object({
  verbatimText: z.string().trim().min(1, "Thought text cannot be empty").max(12000),
  title: z.string().trim().max(240).optional(),
  assistantSummary: z.string().trim().max(2000).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(48)).max(16).optional(),
  openQuestions: z.array(z.string().trim().min(1).max(400)).max(10).optional(),
  state: z.enum(["inbox", "garden", "dormant", "archived"]).optional(),
  stance: z
    .enum(["spark", "exploring", "convinced", "questioning", "changed_mind"])
    .optional(),
  privacy: PrivacyFlagsSchema.partial().optional(),
  sourceSpan: z
    .object({
      startOffset: z.number().int().min(0),
      endOffset: z.number().int().min(0),
    })
    .nullable()
    .optional(),
});

export const CaptureIdeasInputSchema = z.object({
  items: z.array(CaptureIdeaItemSchema).min(1).max(20).optional(),
  rawText: z.string().trim().min(1).max(25000).optional(),
  autoSplit: z.boolean().default(false),
  fidelity: z.enum(["typed", "app_transcript", "assistant_relayed"]).default("typed"),
  claimedClientLabel: z.string().trim().max(80).default("Idea Branch Web"),
  claimedModelName: z.string().trim().max(80).nullable().optional(),
  idempotencyKey: z.string().trim().min(4).max(128).optional(),
  privacy: PrivacyFlagsSchema.partial().optional(),
});

export const UpdateIdeaInputSchema = z.object({
  expectedRevision: z.number().int().min(1),
  title: z.string().trim().min(1).max(240).optional(),
  verbatimText: z.string().trim().min(1).max(12000).optional(),
  assistantSummary: z.string().trim().max(2000).nullable().optional(),
  state: z.enum(["inbox", "garden", "dormant", "archived"]).optional(),
  stance: z
    .enum(["spark", "exploring", "convinced", "questioning", "changed_mind"])
    .optional(),
  tags: z.array(z.string().trim().min(1).max(48)).max(16).optional(),
  openQuestions: z.array(z.string().trim().min(1).max(400)).max(10).optional(),
  privacy: PrivacyFlagsSchema.partial().optional(),
  adoptProvisional: z.boolean().optional(),
  reason: z.string().trim().max(300).default("Updated idea"),
});

export const CreateBranchInputSchema = z.object({
  parentIdeaId: z.string().min(1),
  privateBranch: z.boolean().optional(),
  title: z.string().trim().min(1).max(240),
  verbatimText: z.string().trim().min(1).max(12000),
  relationType: z.enum(["derived_from", "contradicts", "relates_to"]).default("derived_from"),
  rationale: z.string().trim().min(1).max(500).default("Explored as a branch"),
  stance: z
    .enum(["spark", "exploring", "convinced", "questioning", "changed_mind"])
    .default("exploring"),
  tags: z.array(z.string().trim().min(1).max(48)).max(16).optional(),
  idempotencyKey: z.string().trim().min(4).max(128).optional(),
});

export const LinkIdeasInputSchema = z.object({
  fromIdeaId: z.string().min(1),
  toIdeaId: z.string().min(1),
  relationType: z.enum(["derived_from", "contradicts", "relates_to"]),
  rationale: z.string().trim().min(1).max(500),
  status: z.enum(["accepted", "suggested", "rejected"]).default("accepted"),
});

export const SearchIdeasInputSchema = z.object({
  query: z.string().trim().max(300).optional(),
  state: z.enum(["all", "inbox", "garden", "dormant", "archived"]).default("all"),
  authorship: z
    .enum(["all", "human", "ai_provisional", "ai_adopted"])
    .default("all"),
  stance: z
    .enum(["all", "spark", "exploring", "convinced", "questioning", "changed_mind"])
    .default("all"),
  onlyPrivateGreenhouse: z.boolean().default(false),
  tag: z.string().trim().max(48).optional(),
  limit: z.number().int().min(1).max(200).default(50),
  offset: z.number().int().min(0).default(0),
});

export const SaveScenarioInputSchema = z.object({
  ideaId: z.string().min(1),
  parentScenarioId: z.string().nullable().optional(),
  profileId: z.enum(["product", "philosophical", "story", "life_decision"]).default("product"),
  title: z.string().trim().min(1).max(200),
  assumptions: z.array(z.string().trim().min(1).max(400)).max(12).default([]),
  tailwinds: z.array(z.string().trim().min(1).max(400)).max(10).default([]),
  stormClouds: z
    .array(
      z.object({
        id: z.string().optional(),
        title: z.string().trim().min(1).max(160),
        mechanism: z.string().trim().min(1).max(500),
        earlyWarning: z.string().trim().min(1).max(300),
        mitigation: z.string().trim().min(1).max(400),
      }),
    )
    .max(10)
    .default([]),
  frostConstraints: z.array(z.string().trim().min(1).max(300)).max(8).default([]),
  experiments: z
    .array(
      z.object({
        id: z.string().optional(),
        hypothesis: z.string().trim().min(1).max(300),
        reversibleStep: z.string().trim().min(1).max(400),
        timebox: z.string().trim().min(1).max(80),
        status: z.enum(["planned", "running", "completed"]).default("planned"),
        outcomeNote: z.string().trim().max(500).nullable().optional(),
      }),
    )
    .max(8)
    .default([]),
  ratings: z
    .array(
      z.object({
        dimension: z.string().trim().min(1).max(100),
        band: z.enum(["strong", "mixed", "stretch", "unknown"]),
        numericValue: z.number().min(0).max(1).nullable().default(null),
        weight: z.number().min(0).max(10).default(1),
        rationale: z.string().trim().max(400).default(""),
        evidenceTag: z
          .enum(["from_notes", "general_knowledge", "speculation"])
          .default("speculation"),
      }),
    )
    .max(12)
    .default([]),
  checkBackDueAt: z.string().nullable().optional(),
});

export const CheckBackInputSchema = z.object({
  summary: z.string().trim().min(1).max(1000),
  calibration: z.enum([
    "better_than_expected",
    "as_expected",
    "hit_storm_cloud",
    "pivoted",
  ]),
});

export const GoalInputSchema = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(600).default(""),
  priority: z.enum(["core", "supporting", "exploratory"]).default("core"),
  hardConstraint: z.string().trim().max(300).nullable().optional(),
  active: z.boolean().default(true),
});

export const ScheduleReviewInputSchema = z.object({
  ideaId: z.string().min(1),
  dueAt: z.string().min(4),
  timezone: z.string().trim().max(80).default("America/New_York"),
  reason: z.string().trim().min(1).max(300).default("Scheduled reminder"),
});

export const ReviewFeedbackInputSchema = z.object({
  ideaId: z.string().min(1),
  reviewId: z.string().nullable().optional(),
  status: z.enum(["revisited", "snoozed", "dormant", "muted", "wrong_reason"]),
  snoozeDays: z.number().int().min(1).max(365).optional(),
  feedbackNote: z.string().trim().max(400).nullable().optional(),
  skipReward: z.boolean().optional(),
});

export const DraftBlockSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["heading", "paragraph", "quote", "callout"]).default("paragraph"),
  content: z.string().max(10000),
  origin: z.enum(["human", "ai_suggested", "human_edited_ai", "quoted_seed"]),
  sourceIdeaIds: z.array(z.string()).default([]),
  unsupportedClaimFlag: z.boolean().default(false),
  note: z.string().max(300).nullable().default(null),
});

export const CreateDraftInputSchema = z.object({
  title: z.string().trim().min(1).max(240),
  purpose: z.string().trim().max(120).default("Explore"),
  audience: z.string().trim().max(120).default("General readers"),
  tone: z.string().trim().max(120).default("Conversational & curious"),
  form: z.string().trim().max(120).default("Essay"),
  structure: z.string().trim().max(120).default("Exploratory argument"),
  aiContribution: z
    .enum(["outline_only", "critique", "light_editing", "collaborative", "full_draft"])
    .default("collaborative"),
  linkedIdeaIds: z.array(z.string()).default([]),
  blocks: z.array(DraftBlockSchema).default([]),
});

export const UpdateDraftInputSchema = z.object({
  expectedRevision: z.number().int().min(1),
  title: z.string().trim().min(1).max(240).optional(),
  purpose: z.string().trim().max(120).optional(),
  audience: z.string().trim().max(120).optional(),
  tone: z.string().trim().max(120).optional(),
  form: z.string().trim().max(120).optional(),
  structure: z.string().trim().max(120).optional(),
  aiContribution: z
    .enum(["outline_only", "critique", "light_editing", "collaborative", "full_draft"])
    .optional(),
  linkedIdeaIds: z.array(z.string()).optional(),
  blocks: z.array(DraftBlockSchema).optional(),
  patchBlocks: z
    .array(
      z.object({
        op: z.enum(["add", "update", "remove"]),
        blockId: z.string().optional(),
        afterBlockId: z.string().nullable().optional(),
        block: DraftBlockSchema.optional(),
      }),
    )
    .optional(),
  reason: z.string().trim().max(300).default("Edited draft"),
});

export const CreateClientInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  clientKind: z
    .enum(["claude_desktop", "chatgpt", "codex", "voice_shortcut", "custom_mcp"])
    .default("custom_mcp"),
  scopes: z
    .array(z.enum(["capture_only", "read", "cultivate", "draft"]))
    .min(1)
    .default(["capture_only"]),
});
