import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GardenService, HUMAN_ACTOR } from "@/domain/garden-service";
import { openSqliteDb, type DbClient } from "@/storage/db";
import { seedFixture } from "@/storage/fixtures";

describe("Garden backup restore", () => {
  let db: DbClient;
  let garden: GardenService;

  beforeEach(async () => {
    db = await openSqliteDb(":memory:");
    await seedFixture(db, "typical");
    garden = new GardenService(db);
  });

  afterEach(async () => { await db.close(); });

  it("rejects a missing source before entering a write transaction", async () => {
    const bundle = await garden.exportGardenJson();
    const before = bundle.ideas.map(idea => idea.id);
    bundle.ideas[0].sourceId = "missing-source";
    const writes = vi.spyOn(db, "transaction");

    await expect(garden.restoreGardenJson(bundle)).rejects.toMatchObject({
      code: "INVALID_BUNDLE", statusCode: 400,
    });
    expect(writes).not.toHaveBeenCalled();
    expect((await garden.exportGardenJson()).ideas.map(idea => idea.id)).toEqual(before);
  });

  it("rejects duplicate IDs, malformed nested records and oversized collections before writing", async () => {
    const bundle = await garden.exportGardenJson();
    const writes = vi.spyOn(db, "transaction");
    const invalid = [
      { ...bundle, edges: [...bundle.edges, bundle.edges[0]] },
      { ...bundle, sources: Array.from({ length: 5_001 }, () => bundle.sources[0]) },
      { ...bundle, sources: [{ ...bundle.sources[0], rawText: "x".repeat(4 * 1024 * 1024) }] },
      { ...bundle, drafts: [{ ...bundle.drafts[0], blocks: [{ ...bundle.drafts[0].blocks[0], sourceIdeaIds: [42] }] }] },
    ];
    for (const payload of invalid) {
      await expect(garden.restoreGardenJson(payload as typeof bundle)).rejects.toMatchObject({
        code: "INVALID_BUNDLE", statusCode: 400,
      });
    }
    expect(writes).not.toHaveBeenCalled();
  });

  it("imports a complete graph without reusing another account's record IDs", async () => {
    const importer = new GardenService(db, "backup-importer");
    const original = await garden.exportGardenJson();
    original.scenarios[1].parentScenarioId = original.scenarios[0].id;
    const missingIdea = "retired-idea";
    original.drafts[0].linkedIdeaIds.push(missingIdea);
    original.draftRevisions[0].blocks[0].sourceIdeaIds.push(missingIdea);
    const connection = (await garden.listClientConnections())[0];
    original.ideas[0].attestedConnectionId = connection.id;
    await expect(importer.restoreGardenJson(original)).resolves.toEqual({
      restoredIdeas: original.ideas.length, restoredDrafts: original.drafts.length,
    });

    const imported = await importer.exportGardenJson();
    const ideaIds = new Set(imported.ideas.map(idea => idea.id));
    const sourceIds = new Set(imported.sources.map(source => source.id));
    expect(original.ideas.some(idea => ideaIds.has(idea.id))).toBe(false);
    expect(imported.ideas.every(idea => sourceIds.has(idea.sourceId))).toBe(true);
    expect(imported.edges.every(edge => ideaIds.has(edge.fromIdeaId) && ideaIds.has(edge.toIdeaId))).toBe(true);
    expect(imported.reviews.every(review => ideaIds.has(review.ideaId))).toBe(true);
    expect(imported.drafts.every(draft => draft.linkedIdeaIds.every(id => ideaIds.has(id)))).toBe(true);
    expect(imported.draftRevisions.every(revision =>
      revision.blocks.every(block => block.sourceIdeaIds.every(id => ideaIds.has(id))),
    )).toBe(true);
    expect(imported.scenarios.find(scenario => scenario.title === original.scenarios[1].title)?.parentScenarioId)
      .toBe(imported.scenarios.find(scenario => scenario.title === original.scenarios[0].title)?.id);
    expect(imported.ideas.every(idea => idea.attestedConnectionId === null)).toBe(true);
    expect((await garden.getIdeaDetail(original.ideas[0].id, HUMAN_ACTOR)).idea.title).toBe(original.ideas[0].title);

    await importer.restoreGardenJson(original);
    expect((await importer.exportGardenJson()).ideas).toEqual(imported.ideas);
  });

  it("keeps same-account IDs, prior revisions, wallet and progress across a batch restore", async () => {
    await garden.loadFixture("dense");
    const before = await garden.exportGardenJson();
    const wallet = await garden.getWallet();
    const learning = await db.query("SELECT * FROM learning_nodes");
    const journal = await garden.listOperations(100);

    expect(before.ideas.length).toBeGreaterThan(32);
    await garden.restoreGardenJson(before);

    expect({ ...await garden.exportGardenJson(), exportedAt: before.exportedAt }).toEqual(before);
    expect(await garden.getWallet()).toEqual(wallet);
    expect(await db.query("SELECT * FROM learning_nodes")).toEqual(learning);
    expect(await garden.listOperations(100)).toEqual(journal);
  });

  it("rolls back when replacement would cascade into a legacy record owned by someone else", async () => {
    const original = await garden.exportGardenJson();
    const idea = original.ideas[0];
    const revision = original.revisions.find(row => row.ideaId === idea.id)!;
    await db.execute("UPDATE idea_revisions SET user_id = ? WHERE id = ?", ["legacy-owner", revision.id]);
    const existing = await db.query("SELECT * FROM ideas_fts");

    await expect(garden.restoreGardenJson(original)).rejects.toMatchObject({
      code: "RESTORE_FAILED", statusCode: 400,
    });
    expect(await db.queryOne("SELECT user_id FROM idea_revisions WHERE id = ?", [revision.id]))
      .toEqual({ user_id: "legacy-owner" });
    expect(await db.query("SELECT * FROM ideas_fts")).toEqual(existing);
  });

  it("keeps private provenance in the full backup and out of the public export", async () => {
    const bundle = await garden.exportGardenJson();
    const privateIdea = bundle.ideas[0];
    privateIdea.privacy.clientReadable = false;
    const privateDraft = bundle.drafts[0];
    const privateRevision = bundle.draftRevisions[0];
    privateRevision.blocks[0].sourceIdeaIds = [privateIdea.id];

    await garden.restoreGardenJson(bundle);
    const publicBundle = await garden.exportGardenJson(false);
    expect(publicBundle.drafts.some(draft => draft.id === privateDraft.id)).toBe(false);
    expect(publicBundle.draftRevisions.some(row => row.id === privateRevision.id)).toBe(false);
    expect((await garden.exportGardenJson()).draftRevisions).toContainEqual(privateRevision);
    await expect(garden.restoreGardenJson(publicBundle)).resolves.toMatchObject({
      restoredIdeas: publicBundle.ideas.length,
    });
  });
});
