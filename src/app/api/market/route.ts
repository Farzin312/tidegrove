import { jsonError, jsonOk, resolveHumanRequest } from "@/app/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const { service } = await resolveHumanRequest(req);
    if (url.searchParams.get("walletOnly") === "1") {
      return jsonOk({ wallet: await service.getWallet() });
    }
    return jsonOk(await service.listMarketCatalog());
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { service, actor } = await resolveHumanRequest(req);
    if (body.action === "purchase") {
      return jsonOk(await service.purchaseMarketItem(body.itemId, actor));
    }
    if (body.action === "list_idea") {
      return jsonOk(
        await service.listIdeaOnMarket(body.ideaId, Number(body.price ?? 30), actor),
        201,
      );
    }
    return jsonOk({ error: "UNKNOWN_ACTION" }, 400);
  } catch (err) {
    return jsonError(err);
  }
}
