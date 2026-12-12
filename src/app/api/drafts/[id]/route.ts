import { jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const url = new URL(req.url);
    const { service, actor } = await resolveHumanRequest(req);
    if (url.searchParams.get("format") === "markdown") {
      const includeProvenance = url.searchParams.get("provenance") !== "false";
      const md = await service.exportDraftMarkdown(id, includeProvenance);
      return new Response(md, {
        status: 200,
        headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "private, no-store" },
      });
    }
    return jsonOk(await service.getDraftDetail(id, actor));
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const { service, actor } = await resolveHumanRequest(req);
    return jsonOk(await service.updateDraft(id, body, actor));
  } catch (err) {
    return jsonError(err);
  }
}
