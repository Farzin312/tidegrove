import { assertFirstPartyHumanRequest, jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";
import type { FixturePreset, GardenExportBundle } from "@/contracts/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { service } = await resolveHumanRequest(req);
    return jsonOk({
      activeFixture: await service.getActiveFixture(),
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
    const body = await req.json();
    const { service, actor } = await resolveHumanRequest(req);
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
        return jsonOk(await service.loadFixture(body.preset as FixturePreset));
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
