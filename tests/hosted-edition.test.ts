import { afterEach, describe, expect, it, vi } from "vitest";
import { edition, pages } from "@/app/story/edition";
import { getDb, openSqliteDb } from "@/storage/db";
import { isAuthRequired } from "@/storage/auth";
import { getGardenService, HUMAN_ACTOR } from "@/domain/garden-service";
import { assertFirstPartyHumanRequest, jsonError, jsonOk } from "@/app/api/http";
import { errTool } from "@/mcp/tools-core";

afterEach(() => vi.unstubAllEnvs());

describe("hosted game", () => {
  it("serves static book pages with the same art and no references to local files", async () => {
    const files = await pages();
    expect(files.filter(file => file.startsWith("chapter-"))).toHaveLength(9);
    expect(files.filter(file => file.startsWith("realm-"))).toHaveLength(31);
    for (const file of [undefined, ...files]) {
      const response = await edition(file);
      const text = await response.text();
      expect(response.ok).toBe(true);
      expect(text).not.toMatch(/\.\.\/public\/|\.\.\/story\.html/);
      expect(response.headers.get("content-type")).toContain(file?.endsWith(".js") ? "javascript" : file?.endsWith(".css") ? "css" : "html");
    }
    expect((await edition("../.env")).status).toBe(404);
    expect((await edition("../story.html")).status).toBe(404);
  });
  it("rejects local overrides and missing persistence on the hosting platform", async () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("TIDEGROVE_AUTH_MODE", "local_open");
    vi.stubEnv("TIDEGROVE_FORCE_SQLITE", "1");
    vi.stubEnv("IDEA_BRANCH_DB_PATH", ":memory:");
    expect(isAuthRequired()).toBe(true);
    await expect(getDb()).rejects.toThrow("PostgreSQL");
  });
  it("starts even a local garden empty and preserves the first planting on reload", async () => {
    const db = await openSqliteDb(":memory:");
    try {
      const service = await getGardenService(undefined, db);
      expect(await service.listClientConnections()).toEqual([]);
      expect(await service.getWallet()).toMatchObject({ totalWaterings: 0, unlockedUpgrades: [] });
      expect((await service.searchIdeas({}, HUMAN_ACTOR)).ideas).toHaveLength(0);
      await service.captureIdeas({ items: [{ verbatimText: "What wakes the ferry keeper?" }], fidelity: "typed" });
      expect((await (await getGardenService(undefined, db)).searchIdeas({}, HUMAN_ACTOR)).ideas).toHaveLength(1);
    } finally { await db.close(); }
  });
  it("guards private responses and never repeats diagnostics in HTTP, logs or MCP", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const error = new Error("PRIVATE_CONNECTION_STRING");
      expect(await jsonError(error).text()).not.toContain(error.message);
      expect(JSON.stringify(errTool(error))).not.toContain(error.message);
      expect(JSON.stringify(log.mock.calls)).not.toContain(error.message);
      expect(jsonOk({}).headers.get("cache-control")).toContain("no-store");
      expect(() => assertFirstPartyHumanRequest(new Request("https://app.test/api/ideas", {
        method: "POST", headers: { "sec-fetch-site": "same-site" },
      }))).toThrow();
    } finally { log.mockRestore(); }
  });
});
