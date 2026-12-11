import { jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const { service, actor } = await resolveHumanRequest(req);

    const result = await service.searchIdeas(
      {
        query: url.searchParams.get("q") ?? undefined,
        state: url.searchParams.get("state") ?? "all",
        authorship: url.searchParams.get("authorship") ?? "all",
        stance: url.searchParams.get("stance") ?? "all",
        onlyPrivateGreenhouse: url.searchParams.get("private") === "true",
        tag: url.searchParams.get("tag") ?? undefined,
        limit: Number(url.searchParams.get("limit") ?? 60),
        offset: Number(url.searchParams.get("offset") ?? 0),
      },
      actor,
    );
    return jsonOk({
      ...result,
      activeFixture: await service.getActiveFixture(),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { service, actor } = await resolveHumanRequest(req);
    const result = await service.captureIdeas(body, actor);
    return jsonOk(result, 201);
  } catch (err) {
    return jsonError(err);
  }
}
