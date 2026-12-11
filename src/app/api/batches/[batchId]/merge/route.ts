import { jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  context: { params: Promise<{ batchId: string }> },
) {
  try {
    const { batchId } = await context.params;
    const { service, actor } = await resolveHumanRequest(req);
    return jsonOk(await service.mergeBatchSiblings(batchId, actor));
  } catch (err) {
    return jsonError(err);
  }
}
