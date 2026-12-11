import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { authenticateBearerGlobal } from "@/domain/auth-service";
import { getGardenServiceForUser, HUMAN_ACTOR, LOCAL_OWNER_USER_ID, type ActorContext, type GardenService } from "@/domain/garden-service";
import { createIdeaBranchMcpServer } from "./server";

const LOG_PREFIX = "[tidegrove mcp:stdio]";

function isLocalOwnerModeRequested(): boolean {
  return process.env.IDEA_BRANCH_STDIO_LOCAL_OWNER === "1" || process.env.TIDEGROVE_STDIO_LOCAL_OWNER === "1";
}

async function resolveSession(): Promise<{ service: GardenService; actor: ActorContext }> {
  const envToken = (process.env.IDEA_BRANCH_MCP_TOKEN ?? process.env.TIDEGROVE_MCP_TOKEN)?.trim();
  const claimedModel = process.env.IDEA_BRANCH_CLIENT_NAME ?? process.env.TIDEGROVE_CLIENT_NAME ?? null;

  if (envToken) {
    // Resolve the exact owner of this Visitor Pass, then re-authenticate within that user's scope.
    const client = await authenticateBearerGlobal(envToken);
    if (!client) {
      throw new Error("Invalid MCP token: no Visitor Pass matches it. Mint a scoped pass in /gate.");
    }
    const service = await getGardenServiceForUser(client.userId);
    const actor = await service.authenticateBearerToken(envToken, claimedModel);
    return { service, actor };
  }

  if (isLocalOwnerModeRequested()) {
    const service = await getGardenServiceForUser(LOCAL_OWNER_USER_ID);
    return { service, actor: HUMAN_ACTOR };
  }

  // Fail closed: never start an unscoped server.
  throw new Error(
    "Refusing to start unscoped: set TIDEGROVE_MCP_TOKEN (or IDEA_BRANCH_MCP_TOKEN) to a scoped Visitor Pass minted in /gate, or set TIDEGROVE_STDIO_LOCAL_OWNER=1 for explicit local owner mode.",
  );
}

async function main() {
  const { service, actor } = await resolveSession();
  const server = createIdeaBranchMcpServer(service, actor);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error(`${LOG_PREFIX} fatal:`, err instanceof Error ? err.message : err);
  process.exit(1);
});
