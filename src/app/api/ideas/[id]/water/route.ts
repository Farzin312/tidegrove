import { jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    let body: { openQuestion?: string; tendingNote?: string } = {};
    try {
      body = (await req.json()) as { openQuestion?: string; tendingNote?: string };
    } catch {
      // empty body is fine for 1-click Quick Sip watering!
    }
    const { service, actor } = await resolveHumanRequest(req);
    return jsonOk(await service.waterIdea(id, body, actor));
  } catch (err) {
    return jsonError(err);
  }
}
