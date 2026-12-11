import { jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const { service, actor } = await resolveHumanRequest(req);
    return jsonOk(
      await service.createBranch({ ...body, parentIdeaId: id }, actor),
      201,
    );
  } catch (err) {
    return jsonError(err);
  }
}
