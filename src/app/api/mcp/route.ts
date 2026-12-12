import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createIdeaBranchMcpServer } from "@/mcp/server";
import { jsonError, resolveBearerRequest } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handleMcp(req: Request): Promise<Response> {
  try {
    const { service, actor } = await resolveBearerRequest(req);

    const server = createIdeaBranchMcpServer(service, actor);
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    await server.connect(transport);
    const result = await transport.handleRequest(req);
    result.headers.set("cache-control", "private, no-store");
    return result;
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  return handleMcp(req);
}

export async function GET(req: Request) {
  return handleMcp(req);
}

export async function DELETE(req: Request) {
  return handleMcp(req);
}
