import { jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const offset = Number(url.searchParams.get("serendipityOffset") ?? 0);
    const { service, actor } = await resolveHumanRequest(req);
    return jsonOk(await service.getReviewQueue(actor, offset));
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { service, actor } = await resolveHumanRequest(req);
    return jsonOk(await service.scheduleReview(body, actor), 201);
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { service } = await resolveHumanRequest(req);
    return jsonOk({ preferences: await service.updateReviewPreferences(body) });
  } catch (err) {
    return jsonError(err);
  }
}
