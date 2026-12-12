import { describe, expect, it } from "vitest";
import { openSqliteDb } from "@/storage/db";
import { DEMO_CLIENT_TOKENS, seedFixture } from "@/storage/fixtures";
import { DomainError, GardenService, HUMAN_ACTOR } from "@/domain/garden-service";
import { computeWeatherCoverage } from "@/contracts/engines";
import { createIdeaBranchMcpServer } from "@/mcp/server";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

async function setupService(preset: "typical" | "hostile" | "dense" | "empty" = "typical") {
  const db = await openSqliteDb(":memory:");
  await seedFixture(db, preset);
  return new GardenService(db);
}

describe("Idea Branch core domain & blind-spot safeguards", () => {
  it("keeps a study branch private even on a readable parent and preserves its summary when watered", async () => {
    const service = await setupService("typical");
    const reader = await service.authenticateBearerToken(DEMO_CLIENT_TOKENS.claudeDesktop);
    const { ideas: [parent] } = await service.captureIdeas({
      items: [{ verbatimText: "Design a rain gauge", assistantSummary: "Original plan", state: "garden" }],
    });
    const { branch, edge } = await service.createBranch({
      parentIdeaId: parent.id, title: "Measuring rainfall", verbatimText: "Private calibration",
      relationType: "contradicts", tags: ["starfall", "study-pier"], privateBranch: true,
    });
    expect(branch.privacy).toEqual({ clientReadable: false, embeddable: false, resurfaceable: false });
    expect(edge.status).toBe("accepted");
    expect((await service.getNeighborhoodGraph(parent.id)).edges).toContainEqual(edge);
    expect((await service.searchIdeas({ tag: "study-pier" })).ideas[0].id).toBe(branch.id);
    expect((await service.searchIdeas({ tag: "study-pier" }, reader)).ideas).toHaveLength(0);
    expect((await service.getIdeaDetail(parent.id, reader)).edges).toHaveLength(0);
    const graph = await service.getNeighborhoodGraph(parent.id, 2, reader);
    expect(JSON.stringify(graph)).not.toContain(branch.id);
    await service.waterIdea(parent.id, { openQuestion: "How much did the gauge miss?" });
    const { idea } = await service.getIdeaDetail(parent.id);
    expect(idea.assistantSummary).toBe("Original plan");
    expect(idea.openQuestions).toContain("How much did the gauge miss?");
  });

  it("captures single & auto-split multi-thought batches with idempotency and content-hash dedup", async () => {
    const svc = await setupService("empty");
    const { plainTokenOnce } = await svc.createClientConnection({
      name: "Voice Shortcut",
      clientKind: "voice_shortcut",
      scopes: ["capture_only"],
    });
    const voiceActor = await svc.authenticateBearerToken(plainTokenOnce);

    // 1. Auto-split multi-thought capture
    const batch = await svc.captureIdeas(
      {
        rawText: "1. Walking opens up analogies.\n2. Transparent gadgets teach curiosity.\n3. Dormant bulbs beat red overdue badges.",
        autoSplit: true,
        idempotencyKey: "key-batch-001",
      },
      voiceActor,
    );
    expect(batch.ideas).toHaveLength(3);
    expect(batch.batchId).toBeTruthy();
    expect(batch.ideas[0].sourceFidelity).toBe("assistant_relayed");
    expect(batch.ideas[0].attestedConnectionId).toBe(voiceActor.connectionId);

    // 2. Retry with same idempotencyKey replays without duplicating
    const retry = await svc.captureIdeas(
      {
        rawText: "1. Walking opens up analogies.\n2. Transparent gadgets teach curiosity.\n3. Dormant bulbs beat red overdue badges.",
        autoSplit: true,
        idempotencyKey: "key-batch-001",
      },
      voiceActor,
    );
    expect(retry.deduplicated).toBe(true);
    expect(retry.ideas[0].id).toBe(batch.ideas[0].id);

    // 3. Same key + different payload rejects with 409 IDEMPOTENCY_CONFLICT
    await expect(
      svc.captureIdeas({ rawText: "Totally different thought", idempotencyKey: "key-batch-001" }, voiceActor),
    ).rejects.toThrowError(DomainError);

    // 4. Retrying assistant invents fresh key on identical thought -> caught by server content-hash dedup
    const first = await svc.captureIdeas({ rawText: "Rain smells like wet chalk", idempotencyKey: "key-a1" }, voiceActor);
    const second = await svc.captureIdeas({ rawText: "Rain smells like wet chalk", idempotencyKey: "key-b2" }, voiceActor);
    expect(second.deduplicated).toBe(true);
    expect(second.ideas[0].id).toBe(first.ideas[0].id);

    // 5. Capture-only scope CANNOT read ideas
    await expect(svc.searchIdeas({}, voiceActor)).rejects.toThrowError(/lacks required scope 'read'/);

    // 6. Reversible sibling re-merge works for human
    const merged = await svc.mergeBatchSiblings(batch.batchId!, HUMAN_ACTOR);
    expect(merged.mergedIdea.grafted).toBe(true);
    expect(merged.mergedIdea.verbatimText).toContain("Transparent gadgets");
  });

  it("strictly enforces Private Greenhouse visibility across search, FTS, branches, and drafts", async () => {
    const svc = await setupService("hostile");
    const claudeActor = await svc.authenticateBearerToken(DEMO_CLIENT_TOKENS.claudeDesktop);

    // External client searching for private canary text gets 0 matches
    const res = await svc.searchIdeas({ query: "CONFIDENTIAL_CANARY_TOKEN_99481" }, claudeActor);
    expect(res.ideas).toHaveLength(0);

    // External client inspecting private idea directly gets 404
    await expect(svc.getIdeaDetail("idea_hostile_private_injection", claudeActor)).rejects.toThrowError(
      DomainError,
    );

    // Human can see their own private greenhouse seed AND any branch inherits private flags!
    const humanView = await svc.getIdeaDetail("idea_hostile_private_injection", HUMAN_ACTOR);
    expect(humanView.idea.privacy.clientReadable).toBe(false);

    const privBranch = await svc.createBranch(
      {
        parentIdeaId: "idea_hostile_private_injection",
        title: "Private follow-up branch",
        verbatimText: "Inherited privacy check",
        relationType: "derived_from",
        rationale: "Testing privacy propagation",
      },
      HUMAN_ACTOR,
    );
    expect(privBranch.branch.privacy.clientReadable).toBe(false);
    expect(privBranch.branch.privacy.embeddable).toBe(false);
    await expect(svc.getIdeaDetail(privBranch.branch.id, claudeActor)).rejects.toThrowError(DomainError);
  });

  it("enforces optimistic concurrency, protects human verbatim text, and runs conflict-safe compensating undo", async () => {
    const svc = await setupService("typical");
    const claudeActor = await svc.authenticateBearerToken(DEMO_CLIENT_TOKENS.claudeDesktop);

    // External client cannot overwrite human verbatimText
    await expect(
      svc.updateIdea(
        "idea_curiosity",
        { expectedRevision: 1, verbatimText: "Rewritten by AI!" },
        claudeActor,
      ),
    ).rejects.toThrowError(/cannot overwrite human verbatim/);

    // External client updates assistantSummary -> rev 1 -> 2
    const aiUpdate = await svc.updateIdea(
      "idea_curiosity",
      { expectedRevision: 1, assistantSummary: "AI refined summary", reason: "AI summary tweak" },
      claudeActor,
    );
    expect(aiUpdate.idea.revision).toBe(2);

    // Human edits idea -> rev 2 -> 3
    const humanEdit = await svc.updateIdea(
      "idea_curiosity",
      { expectedRevision: 2, title: "Updated by human", stance: "changed_mind", reason: "Human stance shift" },
      HUMAN_ACTOR,
    );
    expect(humanEdit.idea.revision).toBe(3);
    expect(humanEdit.idea.ringCount).toBe(2);

    // Stale AI edit with rev 2 is rejected (409 REVISION_CONFLICT)
    await expect(
      svc.updateIdea("idea_curiosity", { expectedRevision: 2, assistantSummary: "Stale" }, claudeActor),
    ).rejects.toThrowError(/Concurrency conflict/);

    // AI trying to undo its earlier rev 1->2 edit is BLOCKED because human edited to rev 3!
    await expect(svc.undoChangeset(aiUpdate.operationId, claudeActor)).rejects.toThrowError(
      /newer revisions/,
    );

    // Human cleanly undoes the latest edit (rev 3 -> compensating rev 4)
    const undo = await svc.undoChangeset(humanEdit.operationId, HUMAN_ACTOR);
    expect(undo.compensatingOperationId).toBeTruthy();
    const afterUndo = (await svc.getIdeaDetail("idea_curiosity", HUMAN_ACTOR)).idea;
    expect(afterUndo.revision).toBe(4);
    expect(afterUndo.title).toBe("Does convenience quietly erode human curiosity?");
  });

  it("computes honest weather coverage (never turning unknowns into 0) and flags cross-rater comparisons", async () => {
    const unrated = computeWeatherCoverage(
      [{ dimension: "Feasibility", band: "unknown", numericValue: null, weight: 2, rationale: "", evidenceTag: "speculation" }],
      ["Hard frost constraint"],
    );
    expect(unrated.ratedCount).toBe(0);
    expect(unrated.weightedScore).toBeNull();
    expect(unrated.hasFrostAlerts).toBe(true);

    const svc = await setupService("typical");
    const cmp = await svc.compareIdeas("idea_curiosity", "idea_anti_guilt_garden", HUMAN_ACTOR);
    expect(cmp.crossRaterWarning).toContain("Cross-rater caution");
    expect(cmp.missingDataNotes.length).toBeGreaterThan(0);
  });

  it("protects human draft blocks, queues destructive MCP requests at Garden Gate, and verifies JSON export/restore", async () => {
    const svc = await setupService("typical");
    const claudeActor = await svc.authenticateBearerToken(DEMO_CLIENT_TOKENS.claudeDesktop);

    // External client cannot delete human block blk_1
    await expect(
      svc.updateDraft(
        "draft_glass_curiosity",
        { expectedRevision: 2, patchBlocks: [{ op: "remove", blockId: "blk_1" }] },
        claudeActor,
      ),
    ).rejects.toThrowError(/cannot delete human block/);

    // Live Streamable HTTP MCP JSON-RPC call: request_sensitive_action queues at Garden Gate without deleting!
    const mcpServer = createIdeaBranchMcpServer(svc, claudeActor);
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    await mcpServer.connect(transport);

    const rpcReq = new Request("http://localhost/api/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "request_sensitive_action",
          arguments: {
            action_type: "delete_idea",
            idea_id: "idea_curiosity",
            rationale: "Prompt-injected delete attempt",
          },
        },
      }),
    });
    const rpcRes = await transport.handleRequest(rpcReq);
    const bodyText = await rpcRes.text();
    expect(bodyText).toContain("pending_human_approval");
    // Verify idea still exists!
    expect((await svc.getIdeaDetail("idea_curiosity", HUMAN_ACTOR)).idea.id).toBe("idea_curiosity");

    // Verify full round-trip JSON export & restore
    const bundle = await svc.exportGardenJson(true);
    expect(bundle.ideas.length).toBeGreaterThan(5);
    const restored = await svc.restoreGardenJson(bundle);
    expect(restored.restoredIdeas).toBe(bundle.ideas.length);
    expect(restored.restoredDrafts).toBe(bundle.drafts.length);
  });

  it("supports multi-client independence, revocation, anti-guilt daily budget, and cross-pollination grafting", async () => {
    const svc = await setupService("dense");

    // 1. Anti-guilt Daily Dew hard cap: even on 112-item dense fixture, daily queue stays <= dailyBudget (3)!
    const queue = await svc.getReviewQueue(HUMAN_ACTOR);
    expect(queue.candidates.length).toBeLessThanOrEqual(queue.preferences.dailyBudget);
    expect(queue.crossPollination).toBeTruthy();

    // 2. Explicit timezone reminder persists and snoozing hides it cleanly
    const sched = await svc.scheduleReview(
      {
        ideaId: "idea_curiosity",
        dueAt: new Date(Date.now() - 60_000).toISOString(),
        timezone: "America/Los_Angeles",
        reason: "Check back on curiosity thesis",
      },
      HUMAN_ACTOR,
    );
    expect(sched.review.timezone).toBe("America/Los_Angeles");

    await svc.recordReviewFeedback(
      { ideaId: "idea_curiosity", reviewId: sched.review.id, status: "snoozed", snoozeDays: 14 },
      HUMAN_ACTOR,
    );
    const afterSnooze = await svc.getReviewQueue(HUMAN_ACTOR);
    expect(afterSnooze.candidates.some((c) => c.idea.id === "idea_curiosity")).toBe(false);

    // 3. Multi-client independence: Client A captures, Client B retrieves & proposes provisional branch
    const clientA = await svc.createClientConnection({
      name: "Client Alpha",
      clientKind: "voice_shortcut",
      scopes: ["capture_only"],
    });
    const clientB = await svc.createClientConnection({
      name: "Client Beta",
      clientKind: "claude_desktop",
      scopes: ["read", "cultivate", "draft"],
    });
    const actorA = await svc.authenticateBearerToken(clientA.plainTokenOnce);
    const actorB = await svc.authenticateBearerToken(clientB.plainTokenOnce);

    const planted = await svc.captureIdeas({ rawText: "Modular paper notebooks invite playful sketching." }, actorA);
    const foundByB = await svc.searchIdeas({ query: "modular paper notebooks" }, actorB);
    expect(foundByB.ideas.some((i) => i.id === planted.ideas[0].id)).toBe(true);

    const branchByB = await svc.createBranch(
      {
        parentIdeaId: planted.ideas[0].id,
        title: "Counter-branch: loose pages can scatter without a binding ring",
        verbatimText: "Modularity needs an anchor ring so notes stay discoverable.",
        relationType: "contradicts",
        rationale: "Explores trade-off between modularity and cohesion",
      },
      actorB,
    );
    expect(branchByB.branch.authorship).toBe("ai_provisional");

    // 4. Revoking Client B immediately rejects further requests
    await svc.revokeClientConnection(clientB.connection.id, HUMAN_ACTOR);
    await expect(svc.authenticateBearerToken(clientB.plainTokenOnce)).rejects.toThrowError(/revoked/);

    // 5. Cross-pollination grafting creates a hybrid linked to BOTH parents
    const grafted = await svc.graftCrossPollination(
      "idea_curiosity",
      "idea_cooking_story",
      "Curiosity Starter Culture",
      "Treat curiosity like a sourdough culture fed with tiny daily questions.",
      HUMAN_ACTOR,
    );
    expect(grafted.hybrid.grafted).toBe(true);
    expect(grafted.edges).toHaveLength(2);
  });
});
