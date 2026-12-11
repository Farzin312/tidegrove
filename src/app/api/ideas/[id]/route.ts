import { assertFirstPartyHumanRequest, jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const { service, actor } = await resolveHumanRequest(req);
    return jsonOk(await service.getIdeaDetail(id, actor));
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
    return jsonOk(await service.updateIdea(id, body, actor));
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertFirstPartyHumanRequest(req);
    const { id } = await context.params;
    const { service, actor } = await resolveHumanRequest(req);
    return jsonOk(await service.deleteIdeaDirect(id, actor));
  } catch (err) {
    return jsonError(err);
  }
}
