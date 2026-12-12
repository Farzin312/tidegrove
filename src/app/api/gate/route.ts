import { assertFirstPartyHumanRequest, jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";
import { isAuthRequired, LOCAL_OWNER_USER_ID } from "@/domain/auth-service";
import { z } from "zod";
import { readJson } from "@/app/api/game-http";
import type { GardenExportBundle } from "@/contracts/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { service, user } = await resolveHumanRequest(req);
    return jsonOk({
      activeFixture: await service.getActiveFixture(),
      canLoadFixture: !isAuthRequired() && user.id === LOCAL_OWNER_USER_ID,
      clients: await service.listClientConnections(),
      pendingApprovals: await service.listPendingApprovals(),
      operations: await service.listOperations(40),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    assertFirstPartyHumanRequest(req);
    const { service, actor, user } = await resolveHumanRequest(req);
    const body = z.discriminatedUnion("action", [
      z.object({ action: z.literal("mint_client"), input: z.unknown() }),
      z.object({ action: z.literal("revoke_client"), clientId: z.string() }),
      z.object({ action: z.literal("resolve_approval"), approvalId: z.string(), decision: z.enum(["approved", "rejected"]) }),
      z.object({ action: z.literal("undo"), operationId: z.string() }),
      z.object({ action: z.literal("load_fixture"), preset: z.enum(["empty", "first-run", "typical", "dense", "hostile"]) }),
      z.object({ action: z.literal("export_markdown"), tag: z.string().optional(), includePrivate: z.boolean().optional() }),
      z.object({ action: z.literal("export_json"), includePrivate: z.boolean().optional() }),
      z.object({ action: z.literal("restore_json"), bundle: z.unknown() }),
    ]).parse(await readJson(req, 4 * 1024 * 1024));
    switch (body.action) {
      case "mint_client":
        return jsonOk(await service.createClientConnection(body.input, actor), 201);
      case "revoke_client":
        return jsonOk({ client: await service.revokeClientConnection(body.clientId, actor) });
      case "resolve_approval":
        return jsonOk(
          await service.resolvePendingApproval(body.approvalId, body.decision, actor),
        );
      case "undo":
        return jsonOk(await service.undoChangeset(body.operationId, actor));
      case "load_fixture":
        if (isAuthRequired() || user.id !== LOCAL_OWNER_USER_ID) return jsonOk({ error: "LOCAL_ONLY" }, 403);
        return jsonOk(await service.loadFixture(body.preset));
      case "export_markdown":
        return jsonOk({
          markdown: await service.exportIdeasMarkdown({
            tag: body.tag,
            includePrivate: Boolean(body.includePrivate),
          }),
        });
      case "export_json":
        return jsonOk({ bundle: await service.exportGardenJson(Boolean(body.includePrivate)) });
      case "restore_json":
        return jsonOk(await service.restoreGardenJson(body.bundle as GardenExportBundle));
      default:
        return jsonOk({ error: "UNKNOWN_ACTION" }, 400);
    }
  } catch (err) {
    return jsonError(err);
  }
}
