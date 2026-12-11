export type SourceFidelity = "typed" | "app_transcript" | "assistant_relayed";

export type Authorship = "human" | "ai_provisional" | "ai_adopted";

export type IdeaLifecycleState = "inbox" | "garden" | "dormant" | "archived";

export type IdeaStance =
  | "spark"
  | "exploring"
  | "convinced"
  | "questioning"
  | "changed_mind";

export type GrowthStage = "seed" | "sprout" | "sapling" | "tree" | "bloom" | "bulb";

export type EdgeRelationType = "derived_from" | "contradicts" | "relates_to";

export type EdgeStatus = "accepted" | "suggested" | "rejected";

export type EvidenceSourceTag = "from_notes" | "general_knowledge" | "speculation";

export type OrdinalBand = "strong" | "mixed" | "stretch" | "unknown";

export type EvaluationProfileId = "product" | "philosophical" | "story" | "life_decision";

export type DraftBlockOrigin =
  | "human"
  | "ai_suggested"
  | "human_edited_ai"
  | "quoted_seed";

export type ClientScope = "capture_only" | "read" | "cultivate" | "draft";

export type FixturePreset = "empty" | "first-run" | "typical" | "dense" | "hostile";

export interface PrivacyFlags {
  clientReadable: boolean;
  embeddable: boolean;
  resurfaceable: boolean;
}

export interface SourceRecord {
  id: string;
  fidelity: SourceFidelity;
  rawText: string;
  attestedConnectionId: string | null;
  claimedClientLabel: string;
  claimedModelName: string | null;
  capturedAt: string;
  batchId: string | null;
}

export interface SourceSpan {
  startOffset: number;
  endOffset: number;
}

export interface IdeaRecord {
  id: string;
  sourceId: string;
  batchId: string | null;
  sourceSpan: SourceSpan | null;
  title: string;
  verbatimText: string;
  assistantSummary: string | null;
  state: IdeaLifecycleState;
  authorship: Authorship;
  stance: IdeaStance;
  ringCount: number;
  grafted: boolean;
  tags: string[];
  openQuestions: string[];
  privacy: PrivacyFlags;
  sourceFidelity: SourceFidelity;
  attestedConnectionId: string | null;
  claimedClientLabel: string;
  revision: number;
  revisitCount: number;
  lastUserEngagedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface IdeaSummaryView extends IdeaRecord {
  growthStage: GrowthStage;
  seedSpecies: import("./garden-economy").SeedSpecies;
  hydratedRecently: boolean;
  branchCount: number;
  edgeCount: number;
  draftCount: number;
  scenarioCount: number;
}

export interface IdeaRevisionRecord {
  id: string;
  ideaId: string;
  revision: number;
  title: string;
  verbatimText: string;
  assistantSummary: string | null;
  stance: IdeaStance;
  state: IdeaLifecycleState;
  tags: string[];
  actorType: "human" | "external_client" | "system";
  attestedConnectionId: string | null;
  claimedActorLabel: string;
  reason: string;
  createdAt: string;
}

export interface IdeaEdgeRecord {
  id: string;
  fromIdeaId: string;
  toIdeaId: string;
  relationType: EdgeRelationType;
  rationale: string;
  status: EdgeStatus;
  origin: "human" | "external_client" | "system";
  attestedConnectionId: string | null;
  createdAt: string;
}

export interface GoalRecord {
  id: string;
  title: string;
  description: string;
  priority: "core" | "supporting" | "exploratory";
  hardConstraint: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WeatherRating {
  dimension: string;
  band: OrdinalBand;
  numericValue: number | null; // optional 0..1 user-set value; never auto-filled for unknown
  weight: number; // user-editable >= 0
  rationale: string;
  evidenceTag: EvidenceSourceTag;
}

export interface StormCloudItem {
  id: string;
  title: string;
  mechanism: string;
  earlyWarning: string;
  mitigation: string;
}

export interface ExperimentItem {
  id: string;
  hypothesis: string;
  reversibleStep: string;
  timebox: string;
  status: "planned" | "running" | "completed";
  outcomeNote: string | null;
}

export interface OutcomeCheckBack {
  checkedAt: string;
  summary: string;
  calibration: "better_than_expected" | "as_expected" | "hit_storm_cloud" | "pivoted";
}

export interface ScenarioRunRecord {
  id: string;
  ideaId: string;
  parentScenarioId: string | null;
  profileId: EvaluationProfileId;
  title: string;
  assumptions: string[];
  tailwinds: string[];
  stormClouds: StormCloudItem[];
  frostConstraints: string[];
  experiments: ExperimentItem[];
  ratings: WeatherRating[];
  raterLabel: string;
  attestedConnectionId: string | null;
  checkBackDueAt: string | null;
  outcomeCheckBack: OutcomeCheckBack | null;
  createdAt: string;
}

export interface WeatherCoverageSummary {
  ratedCount: number;
  totalCount: number;
  coverageRatio: number;
  weightedScore: number | null; // null when ratedCount === 0
  bandSummary: OrdinalBand;
  hasFrostAlerts: boolean;
  frostCount: number;
  speculationShare: number;
}

export interface ReviewRecord {
  id: string;
  ideaId: string;
  scheduleType: "explicit_reminder" | "smart_resurface";
  dueAt: string;
  timezone: string;
  reason: string;
  status: "pending" | "revisited" | "snoozed" | "dormant" | "muted" | "wrong_reason";
  feedbackNote: string | null;
  snoozedUntil: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResurfaceCandidate {
  idea: IdeaSummaryView;
  scheduleType: "explicit_reminder" | "smart_resurface";
  reviewId: string | null;
  dueAt: string | null;
  priorityScore: number;
  reasons: string[];
  signalBreakdown: {
    age: number;
    openQuestions: number;
    connections: number;
    relevance: number;
    novelty: number;
    fatiguePenalty: number;
  };
}

export interface CrossPollinationPair {
  pairKey: string;
  leftIdea: IdeaSummaryView;
  rightIdea: IdeaSummaryView;
  bridgePrompt: string;
  distanceReason: string;
}

export interface ReviewPreferences {
  dailyBudget: number; // 1..5, default 3
  quietHoursStart: number; // 0..23
  quietHoursEnd: number; // 0..23
  timezone: string;
  includeProvisionalAi: boolean;
}

export interface DraftBlock {
  id: string;
  kind: "heading" | "paragraph" | "quote" | "callout";
  content: string;
  origin: DraftBlockOrigin;
  sourceIdeaIds: string[];
  unsupportedClaimFlag: boolean;
  note: string | null;
}

export interface DraftRecord {
  id: string;
  title: string;
  purpose: string;
  audience: string;
  tone: string;
  form: string;
  structure: string;
  aiContribution: "outline_only" | "critique" | "light_editing" | "collaborative" | "full_draft";
  blocks: DraftBlock[];
  linkedIdeaIds: string[];
  privacy: PrivacyFlags;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface DraftRevisionRecord {
  id: string;
  draftId: string;
  revision: number;
  title: string;
  blocks: DraftBlock[];
  actorLabel: string;
  reason: string;
  createdAt: string;
}

export interface ClientConnectionRecord {
  id: string;
  name: string;
  clientKind: "claude_desktop" | "chatgpt" | "codex" | "voice_shortcut" | "custom_mcp";
  scopes: ClientScope[];
  tokenPreview: string;
  revokedAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface PendingApprovalRecord {
  id: string;
  actionType: "delete_idea" | "export_ideas" | "merge_ideas";
  status: "pending" | "approved" | "rejected";
  requestedByConnectionId: string | null;
  requestedByLabel: string;
  payload: Record<string, unknown>;
  rationale: string;
  createdAt: string;
  resolvedAt: string | null;
}

export interface OperationChangesetRecord {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actorType: "human" | "external_client" | "system";
  attestedConnectionId: string | null;
  claimedActorLabel: string;
  summary: string;
  beforeSnapshot: Record<string, unknown> | null;
  afterSnapshot: Record<string, unknown> | null;
  undoneByOperationId: string | null;
  createdAt: string;
}

export interface UntrustedDataEnvelope<T> {
  securityNotice: string;
  taintLevel: "untrusted_user_content";
  attestedServerTime: string;
  data: T;
}

export interface GardenExportBundle {
  schemaVersion: "idea-branch-v1";
  exportedAt: string;
  sources: SourceRecord[];
  ideas: IdeaRecord[];
  revisions: IdeaRevisionRecord[];
  edges: IdeaEdgeRecord[];
  goals: GoalRecord[];
  scenarios: ScenarioRunRecord[];
  reviews: ReviewRecord[];
  drafts: DraftRecord[];
  draftRevisions: DraftRevisionRecord[];
}
