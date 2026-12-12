import { randomUUID } from "node:crypto";
import { ZodError } from "zod";
import { AuthError } from "@/domain/auth-service";
import { DomainError } from "@/domain/base";
import { jsonOk } from "./http";

type Area = "story" | "desk" | "together" | "duel" | "books" | "drafts";
type Endpoint = (req: Request, read: () => Promise<unknown>) => Promise<Response>;
const operations = new Set([
  "start", "check", "cast", "next", "hint", "leave", "equip", "plan", "harvest", "share", "decide", "descend", "explore", "dial", "chest",
  "open", "ledger", "read", "review", "compare", "list", "save", "remove", "restart", "preview", "join", "answer", "revoke",
  "create", "signal", "find", "link", "abandon",
]);

/** Enforce byte limits even for streamed requests with no declared length. */
export async function readJson(req: Request, limit: number): Promise<unknown> {
  const large = new DomainError("PAYLOAD_TOO_LARGE", 413, "This request is too large.");
  const invalid = new DomainError("VALIDATION_ERROR", 400, "Check the request format and try again.");
  if (Number(req.headers.get("content-length")) > limit) {
    void req.body?.cancel().catch(() => undefined);
    throw large;
  }
  if (!req.body) throw invalid;
  const reader = req.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let text = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) throw large;
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode()) as unknown;
  } catch (error) {
    void reader.cancel().catch(() => undefined);
    throw error === large ? large : invalid;
  } finally {
    reader.releaseLock();
  }
}

function failure(error: unknown) {
  if (error instanceof AuthError || error instanceof DomainError) {
    return jsonOk({ error: error.code, message: error.message }, error.statusCode);
  }
  if (error instanceof ZodError) {
    return jsonOk({ error: "VALIDATION_ERROR", message: "Check the fields and try again." }, 400);
  }
  return jsonOk({ error: "INTERNAL_ERROR", message: "The game couldn’t complete this request. Please try again." }, 500);
}

/** Server-generated references only. Never log request URLs, headers, identifiers, errors or payloads. */
export function gameRoute(area: Area, endpoint: Endpoint) {
  return async function serve(req: Request) {
    const requestId = randomUUID();
    const started = Date.now();
    let operation = req.method === "GET" ? "load" : "submit";
    let response: Response;
    try {
      response = await endpoint(req, async () => {
        const data = await readJson(req, area === "drafts" ? 24576 : 65536);
        if (area === "drafts") operation = "draft";
        else if (data && typeof data === "object" && "action" in data &&
          typeof data.action === "string" && operations.has(data.action)) operation = data.action;
        return data;
      });
    } catch (error) {
      response = failure(error);
    }
    response.headers.set("cache-control", area === "duel" || area === "together" ? "no-store" : "private, no-store");
    response.headers.set("x-request-id", requestId);
    response.headers.set("x-content-type-options", "nosniff");
    const status = response.status;
    const event = { event: "starfall.request", requestId, area, operation, status, durationMs: Math.max(0, Date.now() - started) };
    const audit = area === "books" && ["save", "share", "revoke", "join", "remove"].includes(operation) || operation === "draft";
    if (process.env.NODE_ENV !== "test" || process.env.STARFALL_REQUEST_LOG === "all") {
      if (status >= 500) console.error(JSON.stringify(event));
      else if (status >= 400) console.warn(JSON.stringify(event));
      else if (audit || process.env.STARFALL_REQUEST_LOG === "all") console.info(JSON.stringify(event));
    }
    return response;
  };
}
