import { describe, expect, it } from "vitest";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { openSqliteDb } from "@/storage/db";
import { seedFixture } from "@/storage/fixtures";
import { GardenService, HUMAN_ACTOR } from "@/domain/garden-service";
import { createIdeaBranchMcpServer } from "@/mcp/server";

async function rpc(service: GardenService, method: string, params: Record<string, unknown>) {
  const server = createIdeaBranchMcpServer(service, HUMAN_ACTOR);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  await server.connect(transport);
  try {
    const res = await transport.handleRequest(
      new Request("http://localhost/api/mcp", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      }),
    );
    return await res.text();
  } finally {
    await server.close().catch(() => {});
  }
}

describe("bootstrap smoke", () => {
  it("opens an async in-memory SQLite Sanctuary and seeds the typical fixture", async () => {
    const db = await openSqliteDb(":memory:");
    const seeded = await seedFixture(db, "typical");
    expect(seeded.ideasSeeded).toBeGreaterThan(0);
    const service = new GardenService(db);
    expect(await service.getActiveFixture()).toBe("typical");
    expect((await service.searchIdeas({ limit: 5 }, HUMAN_ACTOR)).ideas.length).toBeGreaterThan(0);
    await db.close();
  });

  it("exposes the 'tidegrove' 1.0.0 MCP server with the weather, trajectory, and portrait tools", async () => {
    const db = await openSqliteDb(":memory:");
    await seedFixture(db, "typical");
    const service = new GardenService(db);

    const init = await rpc(service, "initialize", {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "smoke", version: "0.0.0" },
    });
    expect(init).toContain('"name":"tidegrove"');
    expect(init).toContain('"version":"1.0.0"');

    const list = await rpc(service, "tools/list", {});
    for (const tool of ["get_living_weather", "simulate_life_trajectory", "get_identity_portrait", "capture_ideas"]) {
      expect(list).toContain(`"${tool}"`);
    }
    await db.close();
  });
});
