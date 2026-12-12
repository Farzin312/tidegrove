import { z } from "zod";
import type { GardenExportBundle } from "@/contracts/types";
import { DomainError } from "./base";

const MAX_RECORDS = 5_000;
const MAX_VALUES = 200_000;
const MAX_TEXT_UNITS = 4 * 1024 * 1024;

const text = z.string();
const id = text.min(1).max(256);
const integer = z.number().int().min(0).max(2_147_483_647);
const texts = z.array(text);
const connection = { attestedConnectionId: id.nullable() };
const batch = { batchId: id.nullable() };
const timestamps = { createdAt: text, updatedAt: text };
const fidelity = z.enum(["typed", "app_transcript", "assistant_relayed"]);
const actor = z.enum(["human", "external_client", "system"]);
const privacy = z.object({ clientReadable: z.boolean(), embeddable: z.boolean(), resurfaceable: z.boolean() });
const ideaContent = {
  title: text,
  verbatimText: text,
  assistantSummary: text.nullable(),
  state: z.enum(["inbox", "garden", "dormant", "archived"]),
  stance: z.enum(["spark", "exploring", "convinced", "questioning", "changed_mind"]),
  tags: texts,
  revision: integer.min(1),
};
const blocks = z.array(z.object({
  id: text.min(1),
  kind: z.enum(["heading", "paragraph", "quote", "callout"]),
  content: text,
  origin: z.enum(["human", "ai_suggested", "human_edited_ai", "quoted_seed"]),
  sourceIdeaIds: texts,
  unsupportedClaimFlag: z.boolean(),
  note: text.nullable(),
}));

const bundleSchema = z.object({
  schemaVersion: z.literal("idea-branch-v1"),
  exportedAt: text,
  sources: z.array(z.object({
    id, fidelity, ...connection, ...batch,
    rawText: text,
    claimedClientLabel: text,
    claimedModelName: text.nullable(),
    capturedAt: text,
  })),
  ideas: z.array(z.object({
    id, ...ideaContent, ...connection, ...batch, ...timestamps, privacy,
    sourceId: id,
    sourceSpan: z.object({ startOffset: integer, endOffset: integer }).nullable(),
    authorship: z.enum(["human", "ai_provisional", "ai_adopted"]),
    ringCount: integer,
    grafted: z.boolean(),
    openQuestions: texts,
    sourceFidelity: fidelity,
    claimedClientLabel: text,
    revisitCount: integer,
    lastUserEngagedAt: text,
  })),
  revisions: z.array(z.object({
    id, ...ideaContent, ...connection,
    ideaId: id,
    actorType: actor,
    claimedActorLabel: text,
    reason: text,
    createdAt: text,
  })),
  edges: z.array(z.object({
    id, ...connection,
    fromIdeaId: id,
    toIdeaId: id,
    relationType: z.enum(["derived_from", "contradicts", "relates_to"]),
    rationale: text,
    status: z.enum(["accepted", "suggested", "rejected"]),
    origin: actor,
    createdAt: text,
  })),
  goals: z.array(z.object({
    id, ...timestamps,
    title: text,
    description: text,
    priority: z.enum(["core", "supporting", "exploratory"]),
    hardConstraint: text.nullable(),
    active: z.boolean(),
  })),
  scenarios: z.array(z.object({
    id, ...connection,
    ideaId: id,
    parentScenarioId: text.nullable(),
    profileId: z.enum(["product", "philosophical", "story", "life_decision"]),
    title: text,
    assumptions: texts,
    tailwinds: texts,
    stormClouds: z.array(z.object({ id: text, title: text, mechanism: text, earlyWarning: text, mitigation: text })),
    frostConstraints: texts,
    experiments: z.array(z.object({
      id: text, hypothesis: text, reversibleStep: text, timebox: text,
      status: z.enum(["planned", "running", "completed"]),
      outcomeNote: text.nullable(),
    })),
    ratings: z.array(z.object({
      dimension: text,
      band: z.enum(["strong", "mixed", "stretch", "unknown"]),
      numericValue: z.number().min(0).max(1).nullable(),
      weight: z.number().finite().min(0),
      rationale: text,
      evidenceTag: z.enum(["from_notes", "general_knowledge", "speculation"]),
    })),
    raterLabel: text,
    checkBackDueAt: text.nullable(),
    outcomeCheckBack: z.object({
      checkedAt: text,
      summary: text,
      calibration: z.enum(["better_than_expected", "as_expected", "hit_storm_cloud", "pivoted"]),
    }).nullable(),
    createdAt: text,
  })),
  reviews: z.array(z.object({
    id, ...timestamps,
    ideaId: id,
    scheduleType: z.enum(["explicit_reminder", "smart_resurface"]),
    dueAt: text,
    timezone: text,
    reason: text,
    status: z.enum(["pending", "revisited", "snoozed", "dormant", "muted", "wrong_reason"]),
    feedbackNote: text.nullable(),
    snoozedUntil: text.nullable(),
  })),
  drafts: z.array(z.object({
    id, ...timestamps, blocks, privacy,
    title: text,
    purpose: text,
    audience: text,
    tone: text,
    form: text,
    structure: text,
    aiContribution: z.enum(["outline_only", "critique", "light_editing", "collaborative", "full_draft"]),
    linkedIdeaIds: texts,
    revision: integer.min(1),
  })),
  draftRevisions: z.array(z.object({
    id, blocks,
    draftId: id,
    revision: integer.min(1),
    title: text,
    actorLabel: text,
    reason: text,
    createdAt: text,
  })),
});

export function invalidBundle(): DomainError {
  return new DomainError("INVALID_BUNDLE", 400, "Backup bundle is invalid or exceeds restore limits.");
}

/** Bound validation work before schema parsing, including fields omitted by the schema. */
function assertSize(raw: unknown): void {
  let records = 0;
  let values = 0;
  let textUnits = 0;

  function countText(value: string) {
    textUnits += value.length;
    if (textUnits > MAX_TEXT_UNITS || value.includes("\0")) throw invalidBundle();
  }

  function visit(value: unknown, depth: number) {
    if (++values > MAX_VALUES || depth > 8) throw invalidBundle();
    if (typeof value === "string") countText(value);
    else if (Array.isArray(value)) {
      if (depth === 1) records += value.length;
      if (records > MAX_RECORDS || value.length > MAX_VALUES - values) throw invalidBundle();
      for (const item of value) visit(item, depth + 1);
    } else if (value && typeof value === "object") {
      const record = value as Record<string, unknown>;
      for (const key in record) {
        if (!Object.hasOwn(record, key)) continue;
        countText(key);
        visit(record[key], depth + 1);
      }
    }
  }

  visit(raw, 0);
}

export function parseBackupBundle(raw: unknown): GardenExportBundle {
  assertSize(raw);
  const parsed = bundleSchema.safeParse(raw);
  if (!parsed.success) throw invalidBundle();
  const bundle = parsed.data;
  const { schemaVersion, exportedAt, ...collections } = bundle;
  const ids = (rows: { id: string }[]) => new Set(rows.map(row => row.id));
  for (const rows of Object.values(collections)) {
    if (ids(rows).size !== rows.length) throw invalidBundle();
  }

  const sources = ids(bundle.sources);
  const ideas = ids(bundle.ideas);
  const drafts = ids(bundle.drafts);
  const edgeKeys = new Set(bundle.edges.map(edge => JSON.stringify([edge.fromIdeaId, edge.toIdeaId, edge.relationType])));
  if (
    bundle.ideas.some(idea => !sources.has(idea.sourceId)) ||
    [...bundle.revisions, ...bundle.scenarios, ...bundle.reviews].some(row => !ideas.has(row.ideaId)) ||
    bundle.edges.some(edge => !ideas.has(edge.fromIdeaId) || !ideas.has(edge.toIdeaId)) ||
    bundle.draftRevisions.some(row => !drafts.has(row.draftId)) ||
    edgeKeys.size !== bundle.edges.length
  ) throw invalidBundle();

  return { schemaVersion, exportedAt, ...collections };
}
