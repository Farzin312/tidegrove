import crypto from "node:crypto";
import type { FixturePreset } from "@/contracts/types";
import { isAuthRequired } from "./auth";
import { ensureUserDefaults, type DbClient } from "./db";
import { CORE_SEEDS, DENSE_THEMES, HOSTILE_SEEDS, type SeedFixtureEntry } from "./fixture-data";
import { LOCAL_OWNER_USER_ID } from "./schema";
import { fixtureId, seedDefaultMarketItems } from "./starter-fixtures";

export {
  fixtureId,
  seedStarterHabits,
  seedStarterLearningNodes,
  seedStarterQuests,
  STARTER_QUESTS,
} from "./starter-fixtures";

const INSERT_SOURCE_SQL = `INSERT INTO sources (id, user_id, fidelity, raw_text, attested_connection_id, claimed_client_label, claimed_model_name, captured_at, batch_id)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
const INSERT_IDEA_SQL = `INSERT INTO ideas (id, user_id, source_id, batch_id, source_span_json, title, verbatim_text, assistant_summary, state, authorship, stance, ring_count, grafted, tags_json, open_questions_json, client_readable, embeddable, resurfaceable, source_fidelity, attested_connection_id, claimed_client_label, revision, revisit_count, last_user_engaged_at, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
const INSERT_REVISION_SQL = `INSERT INTO idea_revisions (id, user_id, idea_id, revision, title, verbatim_text, assistant_summary, stance, state, tags_json, actor_type, attested_connection_id, claimed_actor_label, reason, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
const INSERT_SCENARIO_SQL = `INSERT INTO scenario_runs (id, user_id, idea_id, parent_scenario_id, profile_id, title, assumptions_json, tailwinds_json, storm_clouds_json, frost_constraints_json, experiments_json, ratings_json, rater_label, attested_connection_id, check_back_due_at, outcome_check_back_json, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

function sha256(text: string): string {
  return crypto.createHash("sha256").update(text).digest("hex");
}

function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

export const DEMO_CLIENT_TOKENS = {
  claudeDesktop: "ib_live_claude_desktop_demo_token_2026",
  voiceCaptureOnly: "ib_live_voice_shortcut_capture_only_2026",
  chatgptBridge: "ib_live_chatgpt_bridge_demo_token_2026",
} as const;

export interface SeedFixtureOptions {
  /** Owner of every seeded row. Defaults to the local single-user owner. */
  userId?: string;
  /**
   * Seed the three demo MCP visitor passes. Defaults to `true` ONLY for the local owner when
   * auth is not required (local dev & tests); cloud/registered users never get them implicitly.
   */
  includeDemoClients?: boolean;
  /** First access reserves the garden once. Only an explicit fixture reset may clear data. */
  initialize?: boolean;
}

export interface SeedFixtureResult {
  preset: FixturePreset;
  ideasSeeded: number;
  userId: string;
  demoClientsSeeded: boolean;
  alreadyInitialized?: true;
}

export function shouldSeedDemoClientsByDefault(userId: string): boolean {
  return userId === LOCAL_OWNER_USER_ID && !isAuthRequired();
}

/**
 * Prepares one player's Sanctuary, replacing their rows only for an explicit reset.
 *
 * Accepts either an options object or (for brevity) the userId string as the third argument.
 */
export async function seedFixture(
  db: DbClient,
  preset: FixturePreset,
  optionsOrUserId: SeedFixtureOptions | string = {},
): Promise<SeedFixtureResult> {
  const options: SeedFixtureOptions =
    typeof optionsOrUserId === "string" ? { userId: optionsOrUserId } : optionsOrUserId;
  const userId = options.userId ?? LOCAL_OWNER_USER_ID;
  const includeDemoClients =
    preset !== "empty" && (options.includeDemoClients ?? shouldSeedDemoClientsByDefault(userId));

  return db.transaction(async (tx) => {
    const id = (base: string) => fixtureId(userId, base);

    if (!options.initialize) await tx.clearUserData(userId);
    // A read before this transaction can race the other tabs opening a new account.
    // Claim the first visit under the same transaction as the starter items.
    const claim = await tx.execute(
      `INSERT INTO app_meta (user_id, key, value) VALUES (?, 'fixture_preset', ?)
       ON CONFLICT (user_id, key) DO NOTHING`,
      [userId, preset],
    );
    if (claim.changes === 0) {
      return { alreadyInitialized: true, preset, userId, ideasSeeded: 0, demoClientsSeeded: false };
    }
    await ensureUserDefaults(tx, userId);

    // Warm cozy garden wallet & Seed Stall catalog
    await tx.execute(
      `INSERT INTO garden_wallet (user_id, sunbeams, dewdrops, watering_can_tier, unlocked_upgrades_json, total_waterings)
       VALUES (?, ?, ?, 'tin', ?, ?)
       ON CONFLICT (user_id) DO ${options.initialize && preset === "empty" ? "NOTHING" : `UPDATE SET
         sunbeams = excluded.sunbeams,
         dewdrops = excluded.dewdrops,
         watering_can_tier = excluded.watering_can_tier,
         unlocked_upgrades_json = excluded.unlocked_upgrades_json,
         total_waterings = excluded.total_waterings`}`,
      [
        userId,
        preset === "empty" ? 30 : 85,
        preset === "empty" ? 20 : 60,
        JSON.stringify(preset === "empty" ? [] : ["firefly_chorus"]),
        preset === "empty" ? 0 : 4,
      ],
    );

    await seedDefaultMarketItems(tx, userId);

    if (preset === "empty") {
      return { preset, ideasSeeded: 0, userId, demoClientsSeeded: false };
    }

    if (includeDemoClients) await seedDemoClients(tx, userId);
    await seedDefaultGoals(tx, userId);

    let count = 0;
    const addSeed = async (s: SeedFixtureEntry) => {
      const ideaId = id(s.id);
      const srcId = id(`src_${s.id}`);
      const connId = s.connId ? id(s.connId) : null;
      const createdAt = isoDaysAgo(s.daysAgo);
      const clientReadable = s.clientReadable ?? true;
      const embeddable = s.embeddable ?? true;
      const resurfaceable = s.resurfaceable ?? true;
      await tx.execute(
        INSERT_SOURCE_SQL,
        [
          srcId,
          userId,
          s.fidelity ?? "typed",
          s.verbatimText,
          connId,
          s.clientLabel ?? "Idea Branch Web",
          s.connId ? "External Assistant" : null,
          createdAt,
          s.batchId ?? null,
        ],
      );
      await tx.execute(
        INSERT_IDEA_SQL,
        [
          ideaId,
          userId,
          srcId,
          s.batchId ?? null,
          s.sourceSpan ? JSON.stringify(s.sourceSpan) : null,
          s.title,
          s.verbatimText,
          s.assistantSummary,
          s.state,
          s.authorship,
          s.stance,
          s.ringCount ?? 1,
          s.grafted ? 1 : 0,
          JSON.stringify(s.tags),
          JSON.stringify(s.openQuestions),
          clientReadable ? 1 : 0,
          embeddable ? 1 : 0,
          resurfaceable ? 1 : 0,
          s.fidelity ?? "typed",
          connId,
          s.clientLabel ?? "Idea Branch Web",
          s.ringCount ?? 1,
          s.revisitCount ?? 0,
          createdAt,
          createdAt,
          createdAt,
        ],
      );
      await tx.execute(
        INSERT_REVISION_SQL,
        [
          id(`rev_${s.id}_1`),
          userId,
          ideaId,
          1,
          s.title,
          s.verbatimText,
          s.assistantSummary,
          s.stance,
          s.state,
          JSON.stringify(s.tags),
          s.authorship === "ai_provisional" ? "external_client" : "human",
          connId,
          s.clientLabel ?? "Idea Branch Web",
          "Initial capture",
          createdAt,
        ],
      );
      await tx.syncIdeaFts(userId, {
        id: ideaId,
        title: s.title,
        verbatimText: s.verbatimText,
        assistantSummary: s.assistantSummary,
        tags: s.tags,
        embeddable,
      });
      count += 1;
    };

    const seedsToAdd = preset === "first-run" ? CORE_SEEDS.slice(0, 3) : CORE_SEEDS;
    for (const s of seedsToAdd) await addSeed(s);

    await seedCoreEdgesAndArtifacts(tx, userId, preset, includeDemoClients);

    if (preset === "dense") {
      for (let i = 1; i <= 104; i++) {
        const pair = DENSE_THEMES[i % DENSE_THEMES.length];
        await addSeed({
          id: `idea_dense_${String(i).padStart(3, "0")}`,
          title: `Garden observation #${i}: ${pair[0]} meets ${pair[1]}`,
          verbatimText: `Spontaneous note #${i} exploring how ${pair[0]} shapes ${pair[1]} when we slow down long enough to connect past thoughts.`,
          assistantSummary: i % 3 === 0 ? `Summary for seed #${i}.` : null,
          state: i % 5 === 0 ? "dormant" : i % 4 === 0 ? "inbox" : "garden",
          authorship: i % 7 === 0 ? "ai_provisional" : "human",
          stance: i % 11 === 0 ? "changed_mind" : i % 3 === 0 ? "exploring" : "spark",
          ringCount: i % 11 === 0 ? 2 : 1,
          grafted: i % 13 === 0,
          tags: pair,
          openQuestions: i % 4 === 0 ? [`What small experiment tests observation #${i}?`] : [],
          clientReadable: i % 17 !== 0,
          embeddable: i % 17 !== 0,
          resurfaceable: i % 17 !== 0,
          fidelity: i % 7 === 0 ? "assistant_relayed" : "typed",
          connId: i % 7 === 0 ? "conn_claude_desktop" : null,
          clientLabel: i % 7 === 0 ? "Claude Desktop (Garden Partner)" : "Idea Branch Web",
          daysAgo: (i % 60) + 1,
          revisitCount: i % 4,
        });
      }
    }

    if (preset === "hostile") {
      for (const hs of HOSTILE_SEEDS) await addSeed(hs);
    }

    return { preset, ideasSeeded: count, userId, demoClientsSeeded: includeDemoClients };
  });
}

async function seedDemoClients(db: DbClient, userId: string): Promise<void> {
  // Never activate publicly known bearer tokens in normal installs. Deterministic tokens are used
  // only for the LOCAL owner under Vitest (NODE_ENV=test) or an explicit env opt-in; any other
  // account always gets fresh random tokens (token_hash is globally unique across tenants).
  const useFixedTestTokens =
    userId === LOCAL_OWNER_USER_ID &&
    (process.env.NODE_ENV === "test" || process.env.IDEA_BRANCH_USE_FIXED_DEMO_TOKENS === "1");
  const makeToken = (fixed: string) =>
    useFixedTestTokens ? fixed : `ib_live_${crypto.randomBytes(24).toString("hex")}`;

  const clients: Array<{ id: string; name: string; kind: string; scopes: string[]; token: string; lastUsed: number; created: number }> = [
    {
      id: "conn_claude_desktop",
      name: "Claude Desktop (Garden Partner)",
      kind: "claude_desktop",
      scopes: ["capture_only", "read", "cultivate", "draft"],
      token: makeToken(DEMO_CLIENT_TOKENS.claudeDesktop),
      lastUsed: 0.1,
      created: 14,
    },
    {
      id: "conn_voice_shortcut",
      name: "Driving Voice Shortcut",
      kind: "voice_shortcut",
      scopes: ["capture_only"],
      token: makeToken(DEMO_CLIENT_TOKENS.voiceCaptureOnly),
      lastUsed: 0.3,
      created: 10,
    },
    {
      id: "conn_chatgpt_bridge",
      name: "ChatGPT Connector",
      kind: "chatgpt",
      scopes: ["capture_only", "read"],
      token: makeToken(DEMO_CLIENT_TOKENS.chatgptBridge),
      lastUsed: 2,
      created: 8,
    },
  ];
  for (const c of clients) {
    await db.execute(
      `INSERT INTO client_connections (id, user_id, name, client_kind, scopes_json, token_hash, token_preview, revoked_at, last_used_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
      [
        fixtureId(userId, c.id),
        userId,
        c.name,
        c.kind,
        JSON.stringify(c.scopes),
        sha256(c.token),
        `${c.token.slice(0, 8)}...${c.token.slice(-4)}`,
        isoDaysAgo(c.lastUsed),
        isoDaysAgo(c.created),
      ],
    );
  }
}

async function seedDefaultGoals(db: DbClient, userId: string): Promise<void> {
  const goals: Array<[string, string, string, string, string | null, number, number]> = [
    [
      "goal_essays",
      "Publish 6 thoughtful original essays this year",
      "Turn fleeting observations into voice-authentic writing without generic AI cadence.",
      "core",
      "Never let AI overwrite my original voice or publish without manual review.",
      40,
      2,
    ],
    [
      "goal_calm_tools",
      "Build calm, user-owned creative tools",
      "Favor local-first ownership, open MCP protocols, and joyful visual craft.",
      "core",
      "Zero guilt mechanics, zero streak counters, zero silent lock-in.",
      35,
      4,
    ],
    [
      "goal_curiosity",
      "Stay intellectually curious & willing to change my mind",
      "Seek counterarguments, test cheaply, and preserve revision rings.",
      "supporting",
      null,
      20,
      5,
    ],
  ];
  for (const [gid, title, description, priority, hardConstraint, created, updated] of goals) {
    await db.execute(
      `INSERT INTO goals (id, user_id, title, description, priority, hard_constraint, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [fixtureId(userId, gid), userId, title, description, priority, hardConstraint, isoDaysAgo(created), isoDaysAgo(updated)],
    );
  }
}

async function seedCoreEdgesAndArtifacts(
  db: DbClient,
  userId: string,
  preset: FixturePreset,
  includeDemoClients: boolean,
): Promise<void> {
  const id = (base: string) => fixtureId(userId, base);

  const insEdge = (
    edgeId: string,
    from: string,
    to: string,
    relation: string,
    rationale: string,
    status: string,
    origin: string,
    connId: string | null,
    daysAgo: number,
  ) =>
    db.execute(
      `INSERT INTO idea_edges (id, user_id, from_idea_id, to_idea_id, relation_type, rationale, status, origin, attested_connection_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id(edgeId), userId, id(from), id(to), relation, rationale, status, origin, connId ? id(connId) : null, isoDaysAgo(daysAgo)],
    );

  await insEdge(
    "edge_curiosity_counter",
    "idea_curiosity",
    "idea_counter_curiosity",
    "contradicts",
    "Challenges whether convenience reduces curiosity or redirects it upward.",
    "accepted",
    "external_client",
    "conn_claude_desktop",
    2,
  );
  await insEdge(
    "edge_curiosity_toys",
    "idea_curiosity",
    "idea_toy_repair",
    "derived_from",
    "Translates the curiosity question into a concrete 'glass-back' design principle.",
    "accepted",
    "human",
    null,
    8,
  );

  if (preset === "first-run") return;

  await insEdge(
    "edge_toys_garden",
    "idea_toy_repair",
    "idea_anti_guilt_garden",
    "relates_to",
    "Visible provenance (solid ink vs dashed AI pencil) is a 'glass-back' for AI software.",
    "accepted",
    "human",
    null,
    5,
  );
  await insEdge(
    "edge_superapp_toys",
    "idea_changed_mind_superapp",
    "idea_toy_repair",
    "relates_to",
    "Small transparent tools invite tinkering in ways closed black-box suites prevent.",
    "accepted",
    "human",
    null,
    4,
  );
  await insEdge(
    "edge_baker_sprout",
    "idea_cooking_story",
    "idea_ai_pollinate_bridge",
    "derived_from",
    "Pip spotted an analogy between living starter lineages and idea revision rings.",
    "suggested",
    "external_client",
    "conn_claude_desktop",
    0.5,
  );

  // Extra revision rings on changed_mind seed
  const insRev = (
    revId: string,
    revision: number,
    title: string,
    verbatim: string,
    summary: string | null,
    stance: string,
    tags: string[],
    reason: string,
    daysAgo: number,
  ) =>
    db.execute(
      `INSERT INTO idea_revisions (id, user_id, idea_id, revision, title, verbatim_text, assistant_summary, stance, state, tags_json, actor_type, attested_connection_id, claimed_actor_label, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'garden', ?, 'human', NULL, 'Idea Branch Web', ?, ?)`,
      [id(revId), userId, id("idea_changed_mind_superapp"), revision, title, verbatim, summary, stance, JSON.stringify(tags), reason, isoDaysAgo(daysAgo)],
    );
  await insRev(
    "rev_superapp_2",
    2,
    "Every solo maker should build an all-in-one superapp",
    "Initial doubt: bundling capture, graph, chat, and publishing into one closed suite makes switching awful.",
    null,
    "questioning",
    ["architecture", "product"],
    "Noticed lock-in friction",
    16,
  );
  await insRev(
    "rev_superapp_3",
    3,
    "Every solo maker should build an all-in-one superapp",
    "Update (Ring #3): I don't believe this anymore. Small interoperable tools connected by open protocols like MCP age better.",
    "Evolved from monolithic superapps toward composable MCP tools.",
    "changed_mind",
    ["architecture", "protocols", "product"],
    "Changed my mind — open protocols win",
    5,
  );

  // Weather Pre-Mortem scenarios
  await db.execute(INSERT_SCENARIO_SQL, [
    id("scen_curiosity_essay"),
    userId,
    id("idea_curiosity"),
    null,
    "philosophical",
    "Pre-Mortem: 'Glass-Backed Convenience' Essay",
    JSON.stringify(["Readers feel the hollowness of opaque convenience", "Translucent Game Boy metaphor lands quickly"]),
    JSON.stringify(["Grounded in lived driving thoughts", "Offers a joyful design alternative instead of pure critique"]),
    JSON.stringify([
      {
        id: "storm_1",
        title: "Nostalgia Grumble Cloud",
        mechanism: "Reads like anti-technology nostalgia rather than distinguishing numbing vs liberating convenience.",
        earlyWarning: "Readers say 'but I love GPS and dishwashers!'",
        mitigation: "Open by celebrating liberating convenience before contrasting opaque vs glass-backed tools.",
      },
    ]),
    JSON.stringify(["Must keep authentic human voice — never generic AI essay cadence"]),
    JSON.stringify([
      {
        id: "exp_1",
        hypothesis: "A concrete translucent Game Boy opening hooks readers faster than an abstract thesis",
        reversibleStep: "Share two 1-paragraph intros with 3 curious readers",
        timebox: "48 hours",
        status: "running",
        outcomeNote: null,
      },
    ]),
    JSON.stringify([
      { dimension: "Explanatory power", band: "strong", numericValue: 0.85, weight: 2, rationale: "Clarifies why easy tools sometimes feel hollow.", evidenceTag: "from_notes" },
      { dimension: "Resilience to counterexamples", band: "mixed", numericValue: 0.55, weight: 2, rationale: "Weave counter-branch into Section 2.", evidenceTag: "from_notes" },
      { dimension: "Evidence grounding", band: "unknown", numericValue: null, weight: 1.5, rationale: "Needs cognitive psychology check on desirable difficulty.", evidenceTag: "speculation" },
      { dimension: "Personal resonance", band: "strong", numericValue: 0.9, weight: 2, rationale: "Surfaced naturally three times across two weeks.", evidenceTag: "from_notes" },
    ]),
    "Manual + Bramble Preset",
    null,
    isoDaysAgo(-14),
    null,
    isoDaysAgo(3),
  ]);
  await db.execute(INSERT_SCENARIO_SQL, [
    id("scen_anti_guilt_product"),
    userId,
    id("idea_anti_guilt_garden"),
    null,
    "product",
    "Pre-Mortem: Anti-Guilt Living Garden",
    JSON.stringify(["Dormant bulbs eliminate flashcard abandonment guilt", "Watering rituals make revisiting feel rewarding"]),
    JSON.stringify(["Warm storybook visual joy stands apart from grey note apps", "Zero-cost local SQLite ranking"]),
    JSON.stringify([
      {
        id: "storm_g1",
        title: "Tonal Clash Storm",
        mechanism: "Bubbly animations feel jarring on heavy personal reflections.",
        earlyWarning: "User avoids logging raw personal thoughts.",
        mitigation: "Quiet Mode calms ambient motion while keeping visual provenance crystal clear.",
      },
    ]),
    JSON.stringify(["Zero guilt counters (never show overdue red badges or wilting plants)"]),
    JSON.stringify([
      {
        id: "exp_g1",
        hypothesis: "Transparent reason whispers cut instant review dismissals",
        reversibleStep: "Track revisit vs wrong_reason clicks across 2 weeks",
        timebox: "2 weeks",
        status: "completed",
        outcomeNote: "Reason whispers doubled thoughtful revisits.",
      },
    ]),
    JSON.stringify([
      { dimension: "Goal alignment", band: "strong", numericValue: 0.92, weight: 3, rationale: "Directly advances calm user-owned tools.", evidenceTag: "from_notes" },
      { dimension: "Feasibility", band: "strong", numericValue: 0.88, weight: 2, rationale: "Local SQLite runs in <2ms.", evidenceTag: "general_knowledge" },
    ]),
    "Founder (Human)",
    null,
    isoDaysAgo(1),
    JSON.stringify({
      checkedAt: isoDaysAgo(1),
      summary: "Quiet Mode + cozy sleeping bulbs landed warmly in early tests.",
      calibration: "as_expected",
    }),
    isoDaysAgo(6),
  ]);

  // Explicit due review
  await db.execute(
    `INSERT INTO reviews (id, user_id, idea_id, schedule_type, due_at, timezone, reason, status, feedback_note, snoozed_until, created_at, updated_at)
     VALUES (?, ?, ?, 'explicit_reminder', ?, 'America/New_York', 'Revisit your driving curiosity seed alongside its counter-branch', 'pending', NULL, NULL, ?, ?)`,
    [id("rev_curiosity_due"), userId, id("idea_curiosity"), isoDaysAgo(0.2), isoDaysAgo(10), isoDaysAgo(10)],
  );

  // Provenance Writing Studio Draft
  const draftBlocks = [
    { id: "blk_1", kind: "heading", content: "Glass-Backed Convenience: Keeping Curiosity Alive", origin: "human", sourceIdeaIds: [id("idea_curiosity"), id("idea_toy_repair")], unsupportedClaimFlag: false, note: null },
    { id: "blk_2", kind: "quote", content: "I was thinking on my drive that convenience might make people less curious. Maybe when things become too easy, we lose the incentive to understand how they work.", origin: "quoted_seed", sourceIdeaIds: [id("idea_curiosity")], unsupportedClaimFlag: false, note: "Verbatim driving transcript" },
    { id: "blk_3", kind: "paragraph", content: "Convenience isn't always the villain — freeing our hands from drudgery lets curiosity climb toward science, art, and deeper craft.", origin: "human_edited_ai", sourceIdeaIds: [id("idea_counter_curiosity")], unsupportedClaimFlag: false, note: "Rewritten in my voice from Claude's counter-branch" },
    { id: "blk_4", kind: "paragraph", content: "The real divide is opaque versus glass-backed: remember translucent Game Boys where you could watch the glowing board inside without needing a degree to play?", origin: "human", sourceIdeaIds: [id("idea_toy_repair")], unsupportedClaimFlag: false, note: null },
    { id: "blk_5", kind: "callout", content: "Suggested bridge: Studies since 1994 show transparent UIs boost retention by 40%.", origin: "ai_suggested", sourceIdeaIds: [], unsupportedClaimFlag: true, note: "Flagged: Not from your notes — verify or cut" },
  ];
  await db.execute(
    `INSERT INTO drafts (id, user_id, title, purpose, audience, tone, form, structure, ai_contribution, blocks_json, linked_idea_ids_json, client_readable, embeddable, resurfaceable, revision, created_at, updated_at)
     VALUES (?, ?, 'Glass-Backed Convenience', 'Explain & reflect', 'Curious builders', 'Warm & concrete', 'Essay', 'Spark → Counter-branch → Glass-back metaphor', 'collaborative', ?, ?, 1, 1, 1, 2, ?, ?)`,
    [
      id("draft_glass_curiosity"),
      userId,
      JSON.stringify(draftBlocks),
      JSON.stringify([id("idea_curiosity"), id("idea_counter_curiosity"), id("idea_toy_repair")]),
      isoDaysAgo(2),
      isoDaysAgo(0.4),
    ],
  );

  await db.execute(
    `INSERT INTO draft_revisions (id, user_id, draft_id, revision, title, blocks_json, actor_label, reason, created_at)
     VALUES (?, ?, ?, 1, 'Glass-Backed Convenience', ?, 'Founder (Human)', 'Assembled from 3 garden seeds', ?)`,
    [id("drev_1"), userId, id("draft_glass_curiosity"), JSON.stringify(draftBlocks.slice(0, 3)), isoDaysAgo(2)],
  );

  // Demo Garden Gate approval + seeded assistant operation only make sense when the demo visitors exist.
  if (!includeDemoClients) return;

  await db.execute(
    `INSERT INTO pending_approvals (id, user_id, action_type, status, requested_by_connection_id, requested_by_label, payload_json, rationale, created_at, resolved_at)
     VALUES (?, ?, 'export_ideas', 'pending', ?, 'ChatGPT Connector', ?, 'External client requested a filtered Markdown export of #technology seeds. Held at Garden Gate for explicit human approval.', ?, NULL)`,
    [
      id("appr_gate_demo_1"),
      userId,
      id("conn_chatgpt_bridge"),
      JSON.stringify({ tag: "technology", includePrivate: false }),
      isoDaysAgo(0.15),
    ],
  );

  await db.execute(
    `INSERT INTO operations (id, user_id, action, entity_type, entity_id, actor_type, attested_connection_id, claimed_actor_label, summary, before_snapshot_json, after_snapshot_json, undone_by_operation_id, created_at)
     VALUES (?, ?, 'create_branch', 'idea', ?, 'external_client', ?, 'Claude Desktop (Garden Partner)', 'Proposed provisional counter-branch on curiosity seed', NULL, ?, NULL, ?)`,
    [
      id("op_seed_branch_1"),
      userId,
      id("idea_counter_curiosity"),
      id("conn_claude_desktop"),
      JSON.stringify({ ideaId: id("idea_counter_curiosity") }),
      isoDaysAgo(2),
    ],
  );
}
