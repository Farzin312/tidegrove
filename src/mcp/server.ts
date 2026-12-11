import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ActorContext, GardenService } from "@/domain/garden-service";
import { registerCoreTools } from "./tools-core";
import { registerWorkflowTools } from "./tools-workflows";

/**
 * Create a thin model-agnostic MCP server wired directly to shared GardenService.
 * Every read of user-owned prose is wrapped in an explicit untrusted-data envelope.
 * Destructive/bulk-export actions ALWAYS queue at the Garden Gate for human approval.
 */
export function createIdeaBranchMcpServer(
  service: GardenService,
  actor: ActorContext,
): McpServer {
  const server = new McpServer({
    name: "tidegrove",
    version: "1.0.0",
  });

  registerCoreTools(server, service, actor);
  registerWorkflowTools(server, service, actor);

  return server;
}
