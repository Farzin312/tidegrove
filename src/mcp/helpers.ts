import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { ActorContext, GardenService } from "@/domain/garden-service";
import { createIdeaBranchMcpServer } from "./server";
export { errTool, okTool } from "./tools-core";

export interface McpToolCallResult {
  ok: boolean;
  data: unknown;
  rawText: string;
}

function parseRpcPayload(bodyText: string): Record<string, unknown> {
  const trimmed = bodyText.trim();
  if (!trimmed) return {};
  if (trimmed.startsWith("{")) return JSON.parse(trimmed) as Record<string, unknown>;
  const lines = trimmed.split(/\r?\n/).filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim());
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const parsed = JSON.parse(lines[i]) as Record<string, unknown>;
      if ("result" in parsed || "error" in parsed) return parsed;
    } catch { /* ignore non-JSON SSE frames */ }
  }
  return {};
}

export async function invokeMcpToolOverTransport(
  service: GardenService,
  actor: ActorContext,
  toolName: string,
  args: Record<string, unknown>,
): Promise<McpToolCallResult> {
  const server = createIdeaBranchMcpServer(service, actor);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  await server.connect(transport);
  try {
    const req = new Request("http://localhost/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: toolName, arguments: args } }),
    });
    const res = await transport.handleRequest(req);
    const rpc = parseRpcPayload(await res.text());
    if (rpc.error) return { ok: false, data: rpc.error, rawText: JSON.stringify(rpc.error) };
    const result = (rpc.result ?? {}) as { isError?: boolean; content?: Array<{ type?: string; text?: string }> };
    const rawText = result.content?.find((c) => c.type === "text")?.text ?? "";
    let data: unknown = rawText;
    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch {
      data = { text: rawText };
    }
    return { ok: !result.isError && res.ok, data, rawText };
  } finally {
    await server.close().catch(() => {});
  }
}
