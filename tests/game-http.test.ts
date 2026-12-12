import { afterEach, expect, it, vi } from "vitest";
import { gameRoute } from "@/app/api/game-http";
import { jsonOk } from "@/app/api/http";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

it("links game requests and logs without reflecting student work, identifiers or provider diagnostics", async () => {
  vi.stubEnv("STARFALL_REQUEST_LOG", "all");
  const logs: string[] = [];
  for (const method of ["info", "warn", "error"] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => { logs.push(...args.map(String)); });
  }
  const send = (action: string) => new Request("https://class.test/private?code=PRIVATE", {
    method: "POST", headers: { "x-request-id": "PRIVATE", cookie: "PRIVATE" },
    body: JSON.stringify({ action, answer: "PRIVATE", name: "PRIVATE" }),
  });
  const good = gameRoute("books", async (_, read) => { await read(); return jsonOk({ ok: true }); });
  const bad = gameRoute("drafts", async (_, read) => { await read(); throw Error("PRIVATE"); });
  const success = await good(send("share"));
  const unknown = await good(send("PRIVATE"));
  const failed = await bad(send("PRIVATE"));
  const oversized = await bad(send("x".repeat(24576)));
  expect([success.status, unknown.status, failed.status, oversized.status]).toEqual([200, 200, 500, 413]);
  expect(await failed.text()).not.toContain("PRIVATE");
  expect(logs).toHaveLength(4);
  expect(logs.join("")).not.toContain("PRIVATE");
  const events = logs.map(line => JSON.parse(line));
  expect(events.map(event => event.operation)).toEqual(["share", "submit", "draft", "submit"]);
  for (const [i, res] of [success, unknown, failed, oversized].entries()) {
    expect(res.headers.get("x-request-id")).toBe(events[i].requestId);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  }
  expect(new Set(events.map(event => event.requestId)).size).toBe(4);
});
