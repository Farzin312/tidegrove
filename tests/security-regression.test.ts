import { describe, expect, it } from "vitest";
import { openSqliteDb } from "@/storage/db";
import { DEMO_CLIENT_TOKENS, seedFixture } from "@/storage/fixtures";
import { DomainError, GardenService, HUMAN_ACTOR } from "@/domain/garden-service";
import { runGardenerTurn } from "@/mcp/gardener-agent";
import { assertFirstPartyHumanRequest } from "@/app/api/http";

async function setupService(preset: "typical" | "hostile" | "empty" = "typical") {
  const db = await openSqliteDb(":memory:");
  await seedFixture(db, preset);
  return new GardenService(db);
}

describe("Security, Privacy & Correctness Regression Suite (Cross-Family Review Fixes)", () => {
  it("prevents private sibling leakage via shared sources.raw_text in inspect_idea and non-private JSON export", async () => {
    const svc = await setupService("typical");
    const claude = await svc.authenticateBearerToken(DEMO_CLIENT_TOKENS.claudeDesktop);

    const batch = await svc.captureIdeas(
      {
        rawText: "Public thought about heirloom tomatoes.\n\nPRIVATE_CANARY_9911 salary negotiation plan.",
        autoSplit: true,
      },
      HUMAN_ACTOR,
    );
    expect(batch.ideas).toHaveLength(2);
    const [publicSeed, privateSeed] = batch.ideas;

    // Make the second sibling private
    await svc.updateIdea(
      privateSeed.id,
      {
        expectedRevision: privateSeed.revision,
        privacy: { clientReadable: false, embeddable: false, resurfaceable: false },
      },
      HUMAN_ACTOR,
    );

    // External client inspecting the public sibling must NOT receive the combined batch raw_text!
    const detail = await svc.getIdeaDetail(publicSeed.id, claude);
    expect(detail.source?.rawText).not.toContain("PRIVATE_CANARY_9911");
    expect(detail.source?.rawText).toContain("heirloom tomatoes");
    expect(detail.batchSiblings).toHaveLength(0);

    // Non-private JSON export must also redact sources.rawText containing an excluded sibling!
    const nonPrivateExport = await svc.exportGardenJson(false);
    expect(JSON.stringify(nonPrivateExport)).not.toContain("PRIVATE_CANARY_9911");
  });

  it("propagates privacy immediately to linked drafts and deletes Seed Stall listings when a seed becomes private", async () => {
    const svc = await setupService("typical");
    const claude = await svc.authenticateBearerToken(DEMO_CLIENT_TOKENS.claudeDesktop);

    // Create a public seed, quote it in a draft, and list it on the Seed Stall
    const planted = await svc.captureIdeas({ rawText: "Draftable secret seed DRAFT_CANARY_7722" }, HUMAN_ACTOR);
    const seed = planted.ideas[0];
    const { draft } = await svc.createDraft(
      { title: "Linked Essay", linkedIdeaIds: [seed.id] },
      HUMAN_ACTOR,
    );
    await svc.listIdeaOnMarket(seed.id, 25, HUMAN_ACTOR);
    expect((await svc.listDrafts(claude)).some((d) => d.id === draft.id)).toBe(true);
    expect((await svc.listMarketCatalog()).items.some((m) => m.sourceIdeaId === seed.id)).toBe(true);

    // Lock the seed into Private Greenhouse
    await svc.updateIdea(
      seed.id,
      {
        expectedRevision: seed.revision,
        privacy: { clientReadable: false, embeddable: false, resurfaceable: false },
      },
      HUMAN_ACTOR,
    );

    // Linked draft must immediately disappear from external clients AND market listing must be removed!
    expect((await svc.listDrafts(claude)).some((d) => d.id === draft.id)).toBe(false);
    await expect(svc.getDraftDetail(draft.id, claude)).rejects.toThrowError(DomainError);
    expect((await svc.listMarketCatalog()).items.some((m) => m.sourceIdeaId === seed.id)).toBe(false);
  });

  it("keeps restoreGardenJson atomic: invalid bundles never wipe existing seeds, and valid restores keep audit history", async () => {
    const svc = await setupService("typical");
    const beforeCount = (await svc.searchIdeas({ limit: 100 }, HUMAN_ACTOR)).total;
    const beforeOps = (await svc.listOperations(50)).length;
    expect(beforeCount).toBeGreaterThan(5);

    // Malformed bundle with valid schemaVersion but missing required arrays must throw WITHOUT clearing DB
    await expect(
      svc.restoreGardenJson({ schemaVersion: "idea-branch-v1" } as never),
    ).rejects.toThrowError(DomainError);
    expect((await svc.searchIdeas({ limit: 100 }, HUMAN_ACTOR)).total).toBe(beforeCount);

    // Valid round-trip preserves operations journal
    const validBundle = await svc.exportGardenJson(true);
    const restored = await svc.restoreGardenJson(validBundle);
    expect(restored.restoredIdeas).toBe(validBundle.ideas.length);
    expect((await svc.listOperations(50)).length).toBeGreaterThanOrEqual(beforeOps);
  });

  it("enforces scope, target visibility, rich preview payload, uncapped pending list, and complete delete scrubbing at the Gate", async () => {
    const svc = await setupService("hostile");
    const voiceOnly = await svc.authenticateBearerToken(DEMO_CLIENT_TOKENS.voiceCaptureOnly);
    const claude = await svc.authenticateBearerToken(DEMO_CLIENT_TOKENS.claudeDesktop);

    // 1. capture_only cannot queue sensitive actions
    await expect(
      svc.requestSensitiveAction(
        { actionType: "delete_idea", payload: { ideaId: "idea_curiosity" }, rationale: "Unauthorized delete" },
        voiceOnly,
      ),
    ).rejects.toThrowError(/lacks required scope 'read'/);

    // 2. External client cannot queue deletion of a private idea (unified 404, no existence leak)
    await expect(
      svc.requestSensitiveAction(
        { actionType: "delete_idea", payload: { ideaId: "idea_hostile_private_injection" }, rationale: "Probe private" },
        claude,
      ),
    ).rejects.toThrowError(/Idea not found/);

    // 3. Valid delete request enriches payload with targetTitle + targetExcerpt
    const appr = await svc.requestSensitiveAction(
      { actionType: "delete_idea", payload: { ideaId: "idea_curiosity" }, rationale: "User requested removal" },
      claude,
    );
    expect(appr.payload.targetTitle).toBe("Does convenience quietly erode human curiosity?");
    expect(typeof appr.payload.targetExcerpt).toBe("string");

    // 4. Invalid decision is rejected
    await expect(svc.resolvePendingApproval(appr.id, "bogus" as never, HUMAN_ACTOR)).rejects.toThrowError(DomainError);

    // 5. Pending list never drops pending approvals even when > 50 exist
    for (let i = 0; i < 55; i += 1) {
      await svc.requestSensitiveAction(
        { actionType: "export_ideas", payload: { tag: `batch_${i}` }, rationale: `Flood test ${i}` },
        claude,
      );
    }
    const allApprovals = await svc.listPendingApprovals();
    expect(allApprovals.filter((a) => a.status === "pending").length).toBeGreaterThanOrEqual(56);

    // 6. Permanent deletion scrubs sources, market listings, and operations snapshots
    await svc.listIdeaOnMarket("idea_curiosity", 30, HUMAN_ACTOR);
    await svc.resolvePendingApproval(appr.id, "approved", HUMAN_ACTOR);
    await expect(svc.getIdeaDetail("idea_curiosity", HUMAN_ACTOR)).rejects.toThrowError(DomainError);
    expect((await svc.listMarketCatalog()).items.some((m) => m.sourceIdeaId === "idea_curiosity")).toBe(false);
    const opsForDeleted = (await svc.listOperations(100)).filter((o) => o.entityId === "idea_curiosity");
    expect(opsForDeleted.every((o) => o.beforeSnapshot === null && o.afterSnapshot === null)).toBe(true);
    expect(JSON.stringify(opsForDeleted)).not.toContain("Does convenience quietly erode");
  });

  it("prevents external clients from forging fidelity, inflating human revisit/wallet on water_idea, or clobbering newer edits on undo", async () => {
    const svc = await setupService("typical");
    const claude = await svc.authenticateBearerToken(DEMO_CLIENT_TOKENS.claudeDesktop);

    // 1. External capture always forces assistant_relayed even if client claims 'typed'
    const cap = await svc.captureIdeas(
      { rawText: "External thought claiming typed", fidelity: "typed" },
      claude,
    );
    expect(cap.ideas[0].sourceFidelity).toBe("assistant_relayed");

    // 2. External water_idea must NOT bump human revisitCount or award human wallet coins
    const walletBefore = await svc.getWallet();
    const ideaBefore = (await svc.getIdeaDetail(cap.ideas[0].id, HUMAN_ACTOR)).idea;
    const extWater = await svc.waterIdea(cap.ideas[0].id, { openQuestion: "What makes this durable?" }, claude);
    expect(extWater.idea.revisitCount).toBe(ideaBefore.revisitCount);
    expect(extWater.reward.dewdrops).toBe(0);
    expect((await svc.getWallet()).dewdrops).toBe(walletBefore.dewdrops);

    // 3. Human edits the captured seed -> external client CANNOT undo its capture!
    const current = (await svc.getIdeaDetail(cap.ideas[0].id, HUMAN_ACTOR)).idea;
    await svc.updateIdea(cap.ideas[0].id, { expectedRevision: current.revision, title: "Human refined title" }, HUMAN_ACTOR);
    await expect(svc.undoChangeset(cap.operationId, claude)).rejects.toThrowError(/newer revisions/);

    // 4. Archived seed is NOT returned by content-hash dedup
    const solo = await svc.captureIdeas({ rawText: "Fresh cedar notebook smell" }, HUMAN_ACTOR);
    await svc.updateIdea(solo.ideas[0].id, { expectedRevision: solo.ideas[0].revision, state: "archived" }, HUMAN_ACTOR);
    const recaptured = await svc.captureIdeas({ rawText: "Fresh cedar notebook smell" }, HUMAN_ACTOR);
    expect(recaptured.deduplicated).toBe(false);
    expect(recaptured.ideas[0].id).not.toBe(solo.ideas[0].id);

    // 5. Re-linking after undo reactivates the edge instead of returning rejected
    const linked = await svc.linkIdeas(
      { fromIdeaId: recaptured.ideas[0].id, toIdeaId: "idea_curiosity", relationType: "relates_to", rationale: "First link" },
      HUMAN_ACTOR,
    );
    await svc.undoChangeset(linked.operationId, HUMAN_ACTOR);
    const relinked = await svc.linkIdeas(
      { fromIdeaId: recaptured.ideas[0].id, toIdeaId: "idea_curiosity", relationType: "relates_to", rationale: "Second link" },
      HUMAN_ACTOR,
    );
    expect(relinked.edge.status).toBe("accepted");

    // 6. Morning Dew skipReward prevents double Dewdrop award
    const dewBefore = (await svc.getWallet()).dewdrops;
    await svc.recordReviewFeedback({ ideaId: "idea_curiosity", status: "revisited", skipReward: true }, HUMAN_ACTOR);
    expect((await svc.getWallet()).dewdrops).toBe(dewBefore);
  });

  it("keeps Gardener honest: never impersonates Claude Desktop, never acts on random fallback or private seeds, and honors capture prefixes", async () => {
    const svc = await setupService("hostile");

    // 1. "Plant: remove friction..." must capture, NOT queue delete!
    const planted = await runGardenerTurn(svc, {
      message: "Plant: remove friction from the morning sketching ritual",
      companionId: "sproutling",
    });
    expect(planted.mcpTraces.some((t) => t.toolName === "capture_ideas" && t.ok)).toBe(true);
    expect(planted.mcpTraces.some((t) => t.toolName === "request_sensitive_action")).toBe(false);

    // 2. Journaled under dedicated in-app Gardener connection, never Claude Desktop
    const latestOp = (await svc.listOperations(1))[0];
    expect(latestOp.attestedConnectionId).toBe("conn_in_app_gardener");
    expect(latestOp.claimedActorLabel).toContain("Sproutling In-App Gardener");

    // 3. "Note to self: risks of sourdough..." must capture, NOT run canned pre-mortem on unrelated seed!
    const note = await runGardenerTurn(svc, {
      message: "Note to self: the risks of sourdough over-fermentation in summer",
      companionId: "sproutling",
    });
    expect(note.mcpTraces.some((t) => t.toolName === "capture_ideas" && t.ok)).toBe(true);
    expect(note.mcpTraces.some((t) => t.toolName === "manage_goals_and_scenarios")).toBe(false);

    // 4. Deleting a non-existent seed must NOT fall back to the most recent seed
    const pendingBefore = (await svc.listPendingApprovals()).length;
    const miss = await runGardenerTurn(svc, {
      message: "Delete my zebra unicycle thing",
      companionId: "bramble",
    });
    expect(miss.mcpTraces.some((t) => t.toolName === "request_sensitive_action")).toBe(false);
    expect((await svc.listPendingApprovals()).length).toBe(pendingBefore);

    // 5. Watering a focused Private Greenhouse seed must NOT silently water a different seed
    const privAttempt = await runGardenerTurn(svc, {
      message: "Water this",
      companionId: "sproutling",
      focusedIdeaId: "idea_hostile_private_injection",
    });
    expect(privAttempt.mcpTraces.some((t) => t.toolName === "water_idea")).toBe(false);
    expect(privAttempt.reply.toLowerCase()).toContain("private greenhouse");
  });

  it("blocks Seed Stall relisting abuse and own-listing purchases, and blocks Bearer/cross-site calls to first-party Gate routes", async () => {
    const svc = await setupService("typical");

    const listed = await svc.listIdeaOnMarket("idea_curiosity", 40, HUMAN_ACTOR);
    await expect(
      svc.listIdeaOnMarket("idea_curiosity", 40, HUMAN_ACTOR),
    ).rejects.toThrowError(/already shared/);
    await expect(svc.purchaseMarketItem(listed.listing.id, HUMAN_ACTOR)).rejects.toThrowError(/already own this blueprint/);

    // First-party API guard rejects MCP bearer tokens and cross-site requests
    const bearerReq = new Request("http://127.0.0.1:3000/api/gate", {
      method: "POST",
      headers: { authorization: "Bearer ib_live_fake", "x-idea-branch-ui": "1" },
    });
    expect(() => assertFirstPartyHumanRequest(bearerReq)).toThrowError(/External bearer-token clients/);

    const crossSiteReq = new Request("http://127.0.0.1:3000/api/gate", {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site", "x-idea-branch-ui": "1" },
    });
    expect(() => assertFirstPartyHumanRequest(crossSiteReq)).toThrowError(/Cross-site/);

    const validUiReq = new Request("http://127.0.0.1:3000/api/gate", {
      method: "POST",
      headers: { host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000", "x-idea-branch-ui": "1" },
    });
    expect(() => assertFirstPartyHumanRequest(validUiReq)).not.toThrow();
  });
});
