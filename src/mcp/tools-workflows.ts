import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { wrapUntrustedDataEnvelope } from "@/contracts/engines";
import type { ActorContext, GardenService } from "@/domain/garden-service";
import { errTool, okTool } from "./tools-core";

const MUTATE_ANNOTATIONS = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };

export function registerWorkflowTools(
  server: McpServer,
  service: GardenService,
  actor: ActorContext,
): void {
  // 6. manage_goals_and_scenarios
  server.registerTool(
    "manage_goals_and_scenarios",
    {
      title: "Goals, Weather Pre-Mortems & Comparisons",
      description:
        "Inspect user goals, save structured weather pre-mortems (tailwinds, named storm clouds, frost hard-constraints, reversible experiments, ordinal ratings with evidence tags — no fabricated probabilities), or compare two ideas honestly.",
      inputSchema: {
        action: z.enum(["get_goals", "save_scenario", "compare_ideas"]),
        idea_id: z.string().optional(),
        compare_with_idea_id: z.string().optional(),
        profile_id: z.enum(["product", "philosophical", "story", "life_decision"]).optional(),
        title: z.string().optional(),
        assumptions: z.array(z.string()).optional(),
        tailwinds: z.array(z.string()).optional(),
        storm_clouds: z
          .array(z.object({ title: z.string(), mechanism: z.string(), early_warning: z.string(), mitigation: z.string() }))
          .optional(),
        frost_constraints: z.array(z.string()).optional(),
        experiments: z
          .array(z.object({ hypothesis: z.string(), reversible_step: z.string(), timebox: z.string() }))
          .optional(),
        ratings: z
          .array(
            z.object({
              dimension: z.string(),
              band: z.enum(["strong", "mixed", "stretch", "unknown"]),
              weight: z.number().optional(),
              rationale: z.string().optional(),
              evidence_tag: z.enum(["from_notes", "general_knowledge", "speculation"]).optional(),
            }),
          )
          .optional(),
      },
      annotations: MUTATE_ANNOTATIONS,
    },
    async (args) => {
      try {
        if (args.action === "get_goals") {
          service.assertScope(actor, "read");
          return okTool(wrapUntrustedDataEnvelope({ goals: await service.listGoals() }));
        }
        if (args.action === "compare_ideas") {
          return okTool(wrapUntrustedDataEnvelope(await service.compareIdeas(args.idea_id ?? "", args.compare_with_idea_id ?? "", actor)));
        }
        const saved = await service.saveScenarioRun(
          {
            ideaId: args.idea_id ?? "",
            profileId: args.profile_id ?? "product",
            title: args.title ?? "Weather Pre-Mortem",
            assumptions: args.assumptions ?? [],
            tailwinds: args.tailwinds ?? [],
            stormClouds: args.storm_clouds?.map((c) => ({
              title: c.title, mechanism: c.mechanism, earlyWarning: c.early_warning, mitigation: c.mitigation,
            })) ?? [],
            frostConstraints: args.frost_constraints ?? [],
            experiments: args.experiments?.map((e) => ({
              hypothesis: e.hypothesis, reversibleStep: e.reversible_step, timebox: e.timebox,
            })) ?? [],
            ratings: args.ratings?.map((r) => ({
              dimension: r.dimension, band: r.band, numericValue: null, weight: r.weight ?? 1,
              rationale: r.rationale ?? "", evidenceTag: r.evidence_tag ?? "speculation",
            })) ?? [],
          },
          actor,
        );
        return okTool({ saved: true, scenarioId: saved.scenario.id, coverage: saved.scenario.coverage, operationId: saved.operationId });
      } catch (e) {
        return errTool(e);
      }
    },
  );

  // 7. manage_reviews
  server.registerTool(
    "manage_reviews",
    {
      title: "Daily Dew Queue & Reminders",
      description:
        "Retrieve today's capped anti-guilt resurface queue and cross-pollination pair, schedule an explicit timezone-aware review reminder, or record review feedback.",
      inputSchema: {
        action: z.enum(["get_queue", "schedule_reminder", "record_feedback"]),
        idea_id: z.string().optional(),
        due_at: z.string().optional().describe("ISO date/datetime for explicit reminder."),
        timezone: z.string().optional(),
        reason: z.string().optional(),
        feedback_status: z.enum(["revisited", "snoozed", "dormant", "muted", "wrong_reason"]).optional(),
        snooze_days: z.number().int().min(1).max(365).optional(),
      },
      annotations: MUTATE_ANNOTATIONS,
    },
    async (args) => {
      try {
        if (args.action === "get_queue") return okTool(wrapUntrustedDataEnvelope(await service.getReviewQueue(actor)));
        if (args.action === "schedule_reminder") {
          const res = await service.scheduleReview(
            {
              ideaId: args.idea_id ?? "",
              dueAt: args.due_at ?? "",
              timezone: args.timezone ?? "America/New_York",
              reason: args.reason ?? "Scheduled reminder",
            },
            actor,
          );
          return okTool({ scheduled: true, reviewId: res.review.id, dueAt: res.review.dueAt, timezone: res.review.timezone, operationId: res.operationId });
        }
        const res = await service.recordReviewFeedback(
          { ideaId: args.idea_id ?? "", status: args.feedback_status ?? "revisited", snoozeDays: args.snooze_days },
          actor,
        );
        return okTool(wrapUntrustedDataEnvelope({ recorded: true, review: res.review, operationId: res.operationId }));
      } catch (e) {
        return errTool(e);
      }
    },
  );

  // 8. manage_draft
  server.registerTool(
    "manage_draft",
    {
      title: "Block-Provenance Writing Studio",
      description:
        "List drafts, create a draft from selected source idea IDs, or apply safe block-level patches (preserving human-authored blocks and flagging unsupported claims) with expected_revision concurrency check.",
      inputSchema: {
        action: z.enum(["list", "create", "patch_blocks"]),
        draft_id: z.string().optional(),
        expected_revision: z.number().int().min(1).optional(),
        title: z.string().optional(),
        purpose: z.string().optional(),
        audience: z.string().optional(),
        tone: z.string().optional(),
        form: z.string().optional(),
        linked_idea_ids: z.array(z.string()).optional(),
        patch_blocks: z
          .array(
            z.object({
              op: z.enum(["add", "update", "remove"]),
              block_id: z.string().optional(),
              after_block_id: z.string().nullable().optional(),
              kind: z.enum(["heading", "paragraph", "quote", "callout"]).optional(),
              content: z.string().optional(),
              source_idea_ids: z.array(z.string()).optional(),
              note: z.string().nullable().optional(),
            }),
          )
          .optional(),
        reason: z.string().optional(),
      },
      annotations: MUTATE_ANNOTATIONS,
    },
    async (args) => {
      try {
        if (args.action === "list") return okTool(wrapUntrustedDataEnvelope({ drafts: await service.listDrafts(actor) }));
        if (args.action === "create") {
          const res = await service.createDraft(
            {
              title: args.title ?? "Untitled Draft",
              purpose: args.purpose ?? "Explore",
              audience: args.audience ?? "General readers",
              tone: args.tone ?? "Conversational",
              form: args.form ?? "Essay",
              linkedIdeaIds: args.linked_idea_ids ?? [],
            },
            actor,
          );
          return okTool({ created: true, draftId: res.draft.id, revision: res.draft.revision, blockCount: res.draft.blocks.length, operationId: res.operationId });
        }
        const res = await service.updateDraft(
          args.draft_id ?? "",
          {
            expectedRevision: args.expected_revision ?? 1,
            patchBlocks: args.patch_blocks?.map((p, idx) => ({
              op: p.op,
              blockId: p.block_id,
              afterBlockId: p.after_block_id ?? null,
              block:
                p.op !== "remove"
                  ? {
                      id: p.block_id ?? `blk_mcp_${Date.now()}_${idx}`,
                      kind: p.kind ?? "paragraph",
                      content: p.content ?? "",
                      origin: "ai_suggested" as const,
                      sourceIdeaIds: p.source_idea_ids ?? [],
                      unsupportedClaimFlag: (p.source_idea_ids ?? []).length === 0,
                      note: p.note ?? "Suggested via MCP",
                    }
                  : undefined,
            })),
            reason: args.reason ?? "Patched draft blocks via MCP",
          },
          actor,
        );
        return okTool({ updated: true, draftId: res.draft.id, revision: res.draft.revision, blockCount: res.draft.blocks.length, operationId: res.operationId });
      } catch (e) {
        return errTool(e);
      }
    },
  );

  // 9. request_sensitive_action (Prompt-injection safe human-in-the-loop Gate!)
  server.registerTool(
    "request_sensitive_action",
    {
      title: "Request Sensitive Action (Human Gate Approval)",
      description:
        "Queue permanent deletion, bulk export, or batch merge at the Garden Gate for explicit first-party human approval. External clients NEVER execute permanent deletion or bulk export directly.",
      inputSchema: {
        action_type: z.enum(["delete_idea", "export_ideas", "merge_ideas"]),
        idea_id: z.string().optional(),
        batch_id: z.string().optional(),
        tag: z.string().optional(),
        rationale: z.string().min(4),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
    },
    async (args) => {
      try {
        const approval = await service.requestSensitiveAction(
          {
            actionType: args.action_type,
            payload: { ideaId: args.idea_id ?? null, batchId: args.batch_id ?? null, tag: args.tag ?? null },
            rationale: args.rationale,
          },
          actor,
        );
        return okTool({
          executed: false,
          status: "pending_human_approval",
          approvalId: approval.id,
          message:
            "Queued at the Garden Gate (/gate). Sensitive actions require explicit confirmation by the human owner inside Idea Branch.",
        });
      } catch (e) {
        return errTool(e);
      }
    },
  );

  // 10. undo_changeset
  server.registerTool(
    "undo_changeset",
    {
      title: "Undo Changeset Safely",
      description:
        "Create a compensating forward operation reversing a supported prior changeset created by this client. Refuses silent clobbering if newer human revisions exist.",
      inputSchema: { operation_id: z.string().min(1) },
      annotations: MUTATE_ANNOTATIONS,
    },
    async (args) => {
      try {
        return okTool(wrapUntrustedDataEnvelope({ undone: true, ...await service.undoChangeset(args.operation_id, actor) }));
      } catch (e) {
        return errTool(e);
      }
    },
  );

  // 12. get_life_sanctuary (Unified Idea Branch + Tidemark Lifestyle RPG State)
  server.registerTool(
    "get_life_sanctuary",
    {
      title: "Inspect Unified Life Sanctuary (Mind + Tidemark Vitality)",
      description:
        "Read today's Vitality, Clarity, Craft, and Calm attributes, Tidemark fuel/training/hydration/sleep logs, Daily Crossroads choice, and 3D Sanctuary aura.",
      inputSchema: {},
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async () => {
      try {
        return okTool(wrapUntrustedDataEnvelope(await service.getLifeSanctuaryState(actor)));
      } catch (e) {
        return errTool(e);
      }
    },
  );

  // 13. log_vitality_ritual (Tidemark Health & Habit -> Garden Sunbeams/Dewdrops!)
  server.registerTool(
    "log_vitality_ritual",
    {
      title: "Log Tidemark Vitality Ritual",
      description:
        "Log a real-world nutrition (fuel), training, hydration, sleep, or mindfulness ritual to power the 3D Wizard Sanctuary aura and award Sunbeams & Dewdrops.",
      inputSchema: {
        category: z.enum(["fuel", "training", "hydration", "sleep", "mindfulness"]),
        title: z.string().min(1).max(160),
        amount_label: z.string().max(80).optional(),
        metric_value: z.number().optional(),
        metric_unit: z.string().max(24).optional(),
      },
      annotations: MUTATE_ANNOTATIONS,
    },
    async (args) => {
      try {
        const res = await service.logVitalityRitual(
          {
            category: args.category,
            title: args.title,
            amountLabel: args.amount_label ?? "",
            metricValue: args.metric_value ?? null,
            metricUnit: args.metric_unit ?? null,
            source: "mcp",
          },
          actor,
        );
        return okTool(
          wrapUntrustedDataEnvelope({
            logged: true,
            log: res.log,
            auraCue: res.auraCue,
            vitalityAura: res.state.vitalityAura,
            attributes: res.state.attributes,
            wallet: res.state.wallet,
            operationId: res.operationId,
          }),
        );
      } catch (e) {
        return errTool(e);
      }
    },
  );

  // 14. manage_life_quests (Custom user "Aim For" metric goals & Sanctuary mode settings!)
  server.registerTool(
    "manage_life_quests",
    {
      title: "Manage Custom Life Aims, Metrics & Sanctuary Settings",
      description:
        "List user-created Life Quests (things the user aims for with measurable metrics), create a new measurable Life Quest, log progress (+delta or new_value), or adjust Sanctuary play style.",
      inputSchema: {
        action: z.enum(["list", "create", "log_metric", "update_settings"]),
        quest_id: z.string().optional(),
        title: z.string().optional(),
        pillar: z.enum(["body", "mind", "craft", "calm", "custom"]).optional(),
        unit: z.string().optional(),
        start_value: z.number().optional(),
        current_value: z.number().optional(),
        target_value: z.number().optional(),
        step_size: z.number().optional(),
        delta: z.number().optional(),
        new_value: z.number().optional(),
        note: z.string().optional(),
        play_style: z.enum(["wizard_rpg", "calm_garden", "direct_fast"]).optional(),
      },
      annotations: MUTATE_ANNOTATIONS,
    },
    async (args) => {
      try {
        if (args.action === "list") {
          return okTool(
            wrapUntrustedDataEnvelope({
              quests: await service.listLifeQuests(actor),
              settings: await service.getSanctuarySettings(),
            }),
          );
        }
        if (args.action === "create") {
          const res = await service.createLifeQuest(
            {
              title: args.title ?? "New Life Aim",
              pillar: args.pillar ?? "custom",
              unit: args.unit ?? "steps",
              startValue: args.start_value ?? 0,
              currentValue: args.current_value,
              targetValue: args.target_value ?? 10,
              stepSize: args.step_size ?? 1,
            },
            actor,
          );
          return okTool(wrapUntrustedDataEnvelope({ created: true, ...res }));
        }
        if (args.action === "update_settings") {
          service.assertScope(actor, "cultivate");
          return okTool({
            updated: true,
            settings: await service.updateSanctuarySettings({ playStyle: args.play_style }),
          });
        }
        const res = await service.logQuestMetric(
          {
            questId: args.quest_id ?? "",
            delta: args.delta,
            newValue: args.new_value,
            note: args.note ?? "Logged via MCP",
            source: "mcp",
          },
          actor,
        );
        return okTool(wrapUntrustedDataEnvelope({ logged: true, ...res }));
      } catch (e) {
        return errTool(e);
      }
    },
  );

  // 15. get_living_weather (fairy-tale weather derived from real-life rhythm)
  server.registerTool(
    "get_living_weather",
    {
      title: "Read Living Sanctuary Weather",
      description:
        "Return the Sanctuary's current fairy-tale weather state (e.g. Golden Sunbreak, Morning Mist), its poetic description, and the honest real-life reason it was chosen (Body Tide, watering, study, rest, or a manual Weather Compass override).",
      inputSchema: {},
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async () => {
      try {
        service.assertScope(actor, "read");
        const weather = await service.getLivingWeather();
        return okTool({
          kind: weather.kind,
          label: weather.label,
          poeticLine: weather.poeticLine,
          reason: weather.reason,
          weather,
        });
      } catch (e) {
        return errTool(e);
      }
    },
  );

  // 16. simulate_life_trajectory (deterministic "Where am I heading?" forecast)
  server.registerTool(
    "simulate_life_trajectory",
    {
      title: "Simulate Life Trajectory (30/90/180 days)",
      description:
        "Deterministic, zero-AI projection of where the user's current weekly rhythm leads over 30, 90, or 180 days: projected weather, blooms, mastered learning nodes, habit tier, Body Tide, and the single biggest lever to change. Built only from non-private data; no fabricated certainty.",
      inputSchema: {
        horizon_days: z.union([z.literal(30), z.literal(90), z.literal(180)]).optional(),
        weekly_workouts: z.number().min(0).max(7).optional(),
        sleep_hours_avg: z.number().min(4).max(10).optional(),
        weekly_ideas_watered: z.number().min(0).max(14).optional(),
        weekly_study_sessions: z.number().min(0).max(14).optional(),
        weekly_thorn_redirects: z.number().min(0).max(14).optional(),
      },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async (args) => {
      try {
        const projection = await service.simulateTrajectory(
          {
            horizonDays: args.horizon_days,
            weeklyWorkouts: args.weekly_workouts,
            sleepHoursAvg: args.sleep_hours_avg,
            weeklyIdeasWatered: args.weekly_ideas_watered,
            weeklyStudySessions: args.weekly_study_sessions,
            weeklyThornRedirects: args.weekly_thorn_redirects,
          },
          actor,
        );
        return okTool(projection);
      } catch (e) {
        return errTool(e);
      }
    },
  );

  // 17. get_identity_portrait (privacy-filtered "who is this person becoming")
  server.registerTool(
    "get_identity_portrait",
    {
      title: "Read Identity Portrait",
      description:
        "Privacy-filtered portrait of the user over time: active Life Aims, recent stance shifts (changed_mind), Body Tide, Learning constellations, and Tend habit rhythms. Private Greenhouse seeds and private Thorns are never included.",
      inputSchema: {},
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async () => {
      try {
        return okTool(wrapUntrustedDataEnvelope(await service.getIdentityPortrait(actor)));
      } catch (e) {
        return errTool(e);
      }
    },
  );

  // 18. get_daily_surfacing (one-call daily life reminder + Drift Spirits + Morning Dew for any external AI agent)
  server.registerTool(
    "get_daily_surfacing",
    {
      title: "Daily Life Surfacing & Gentle Reminders",
      description:
        "Single-call daily check-in for external AI assistants (Claude, Codex, ChatGPT, Siri Shortcuts) so the user never has to open the game UI to stay on track: returns Living Weather, Morning Dew due ideas, active non-private Drift Spirits (real-life friction), 7-day Body Tide, next Learning Atlas path step, and one calm next action.",
      inputSchema: {},
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async () => {
      try {
        return okTool(wrapUntrustedDataEnvelope(await service.getDailySurfacing(actor)));
      } catch (e) {
        return errTool(e);
      }
    },
  );

  server.registerTool(
    "get_study_plan",
    {
      title: "Starfall study guide",
      description: "Recommend a skill and a study activity. No battle prompts, answers, journal entries or duel information. Never plays for the learner.",
      inputSchema: {},
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async () => {
      try {
        return okTool(wrapUntrustedDataEnvelope(await service.studyPlan(actor)));
      } catch (err) {
        return errTool(err);
      }
    },
  );

  server.registerTool(
    "get_spoken_lesson",
    {
      title: "Campaign and Atlas voice lessons",
      description:
        "Read a short spoken lesson and practice recap. Search the Learning Atlas with search, then pass a returned topic when the learner chooses. A search only reads public lesson names. Leave both empty to read the open or suggested lesson. A current question is shown only to the assistant holding it. Never ask the learner to look at a screen. Pause if they are driving or busy.",
      inputSchema: {
        topic: z.string().max(96).optional().describe("Campaign skill (pier, keeper, bells, wings, crown, tides, stars, gears, program) or an atlas: lesson ID."),
        search: z.string().trim().min(1).max(140).optional().describe("Only a few curriculum keywords or a lesson title. No transcript. Omit topic when searching."),
      },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async (args) => {
      try {
        if (args.search) {
          if (args.topic) return { isError: true, ...okTool({ error: "BAD_QUERY", message: "Choose a topic or a search." }) };
          return okTool(service.findVoiceLessons(actor, args.search));
        }
        return okTool(await service.spokenLesson(actor, args.topic));
      } catch (err) {
        return errTool(err);
      }
    },
  );

  server.registerTool(
    "practice_by_voice",
    {
      title: "Campaign and Atlas voice practice",
      description:
        "One audio-only turn. Needs read and cultivate scopes. Start opens four campaign problems or up to four Atlas questions with numbered choices. For Atlas accept one or two. Resume continues here. Offer a hint only when asked. Answer checks the number the learner gave. Speak the returned `say` line. Never ask the learner to look at or tap a screen, and pause immediately if they are driving or busy. Use a fresh turn_id every call; repeat it only to retry the identical call. Send only the spoken number: no names, raw transcripts, secrets, API keys or health details. Never answer for the learner. Separate from the adventure: no combat, XP, coins, gear, mastery or duels. For a passing thought use capture_ideas; for water, sleep or training use log_vitality_ritual.",
      inputSchema: {
        action: z.enum(["start", "resume", "answer", "hint"]),
        turn_id: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/).describe("Fresh unique id for this call (8-64 letters, digits, - or _). Reuse only to retry the identical call."),
        topic: z.string().max(96).optional().describe("For start, use a campaign skill or an atlas: topic from get_study_plan or get_spoken_lesson."),
        restart: z.boolean().optional().describe("start only. Abandon an open practice and begin again."),
        task_id: z.string().max(40).optional().describe("answer and hint: the id of the question being answered."),
        answer: z.string().max(40).optional().describe("answer only: just the number the learner said, e.g. \"7\" or \"seven\"."),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async (args) => {
      try {
        return okTool(
          await service.practiceByVoice(actor, {
            action: args.action,
            turnId: args.turn_id,
            topic: args.topic,
            restart: args.restart,
            taskId: args.task_id,
            answer: args.answer,
          }),
        );
      } catch (err) {
        return errTool(err);
      }
    },
  );

  // Read-only MCP Resources
  server.registerResource(
    "garden-summary",
    "ideabranch://garden/summary",
    {
      title: "Authorized Garden Summary",
      description: "High-level counts and recent non-private ideas in Idea Branch.",
      mimeType: "application/json",
    },
    async (uri) => {
      const res = await service.searchIdeas({ limit: 8 }, actor);
      const body = wrapUntrustedDataEnvelope({
        stats: res.stats,
        recentTitles: res.ideas.map((i) => ({ id: i.id, title: i.title, stage: i.growthStage, authorship: i.authorship })),
      });
      return { contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(body, null, 2) }] };
    },
  );

  server.registerResource(
    "active-goals",
    "ideabranch://goals/active",
    {
      title: "User Active Goals",
      description: "Active goals and hard constraints used for Weather Pre-Mortem alignment.",
      mimeType: "application/json",
    },
    async (uri) => {
      service.assertScope(actor, "read");
      const body = wrapUntrustedDataEnvelope({ goals: (await service.listGoals()).filter((g) => g.active) });
      return { contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(body, null, 2) }] };
    },
  );
}
