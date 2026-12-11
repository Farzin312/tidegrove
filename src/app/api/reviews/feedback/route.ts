import { jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { service, actor } = await resolveHumanRequest(req);
    return jsonOk(await service.recordReviewFeedback(body, actor));
  } catch (err) {
    return jsonError(err);
  }
}
