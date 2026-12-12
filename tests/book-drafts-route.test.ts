import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/starfall/drafts/route";
import { bookPrompt, type Book } from "@/contracts/storybook";
import { VIEWER_CHANGED, VIEWER_HEADER } from "@/contracts/garden-session";
import { LOCAL_OWNER_USER_ID, registerAccount } from "@/domain/auth-service";
import { resetDbForTests } from "@/storage/db";

const approved = { provider: "https://provider.test/v1", model: "draft-test-model", context: 32768, output: 4000, json: true, reviewed: true };
const goal = "Learn how a bridge carries a load";
const scene: Book["scenes"][number] = {
  guide: "pip",
  place: "greenhouse",
  topic: "",
  story: "I need to carry these trays across the bridge.",
  lesson: "A bridge transfers its load into its supports.",
  question: "What carries the load down into the ground?",
  choices: ["The supports", "The paint", "The shadows"],
  correct: 0,
  hint: "Follow the weight from the bridge deck down.",
  explanation: "The supports connect the bridge deck to the ground.",
};
const book: Book = {
  version: 1, title: "Pip's bridge", goal, ending: "The trays reach the greenhouse.",
  scenes: [scene, { ...scene, topic: "atlas:lesson-bridge-load-path" }, { ...scene, topic: "bells" }],
};

function providerReply(draft: unknown = book): Response {
  return Response.json({ choices: [{ message: { content: JSON.stringify(draft) } }] });
}

const provider = vi.fn<typeof fetch>();
let owner: Awaited<ReturnType<typeof registerAccount>>;
let other: typeof owner;

function setAllowance(credits: number) {
  vi.stubEnv("STARFALL_DRAFTS_CREDITS", JSON.stringify({
    [owner.user.id]: credits,
    [LOCAL_OWNER_USER_ID]: 99,
  }));
}

function request(method: "GET" | "POST", token: string | null, body?: unknown, extra?: HeadersInit) {
  const headers = new Headers(extra);
  headers.set("host", "starfall.test");
  if (token) headers.set("cookie", `tidegrove_session=${token}`);
  if (body !== undefined) headers.set("content-type", "application/json");
  return new Request("https://starfall.test/api/starfall/drafts", {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function post(body: unknown = { goal }, token: string | null = owner.sessionToken, headers: Record<string, string> = {}) {
  return POST(request("POST", token, body, { "x-idea-branch-ui": "1", ...headers }));
}

async function balance(token: string | null = owner.sessionToken, headers?: HeadersInit) {
  const response = await GET(request("GET", token, undefined, headers));
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  return response.json();
}

beforeEach(async () => {
  vi.stubEnv("TIDEGROVE_FORCE_SQLITE", "1");
  vi.stubEnv("IDEA_BRANCH_DB_PATH", ":memory:");
  vi.stubEnv("TIDEGROVE_AUTH_MODE", "local_open");
  vi.stubEnv("TIDEGROVE_BETA_KEY", undefined);
  vi.stubEnv("STARFALL_DRAFTS_ENABLED", "1");
  vi.stubEnv("STARFALL_DRAFTS_BASE_URL", "https://provider.test/v1/");
  vi.stubEnv("STARFALL_DRAFTS_APPROVAL", JSON.stringify(approved));
  vi.stubEnv("STARFALL_DRAFTS_MODEL", "draft-test-model");
  vi.stubEnv("STARFALL_DRAFTS_API_KEY", "draft-test-key");
  provider.mockReset().mockImplementation(async () => providerReply());
  vi.stubGlobal("fetch", provider);
  owner = await registerAccount({ email: "reader@starfall.test", displayName: "Private Reader", password: "storybook-test-password" });
  other = await registerAccount({ email: "other@starfall.test", displayName: "Other Reader", password: "storybook-test-password" });
  setAllowance(1);
});

afterEach(async () => {
  vi.useRealTimers();
  await resetDbForTests();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("managed storybook drafting", () => {
  it("shows zero when disabled or misconfigured and makes no provider call", async () => {
    vi.stubEnv("STARFALL_DRAFTS_ENABLED", undefined);
    expect(await balance()).toEqual({ credits: 0 });
    expect((await post()).status).toBe(503);
    vi.stubEnv("STARFALL_DRAFTS_ENABLED", "1");
    vi.stubEnv("STARFALL_DRAFTS_CREDITS", "{");
    expect(await balance()).toEqual({ credits: 0 });
    setAllowance(1.5);
    expect(await balance()).toEqual({ credits: 0 });
    setAllowance(1);
    vi.stubEnv("STARFALL_DRAFTS_BASE_URL", "http://insecure.test/v1");
    expect(await balance()).toEqual({ credits: 0 });
    expect(provider).not.toHaveBeenCalled();
  });

  it("binds credits to a signed-in human and guards first-party mutations", async () => {
    expect(await balance()).toEqual({ credits: 1 });
    expect(await balance(other.sessionToken)).toEqual({ credits: 0 });
    expect(await balance(null)).toEqual({ credits: 0 });
    expect(await balance("forged")).toEqual({ credits: 0 });
    expect(await balance(owner.sessionToken, { authorization: "Bearer synthetic" })).toEqual({ credits: 0 });
    expect((await post({ goal }, null)).status).toBe(401);
    expect((await post({ goal }, "forged")).status).toBe(401);
    expect((await post({ goal }, other.sessionToken)).status).toBe(503);
    expect((await post({ goal }, owner.sessionToken, { authorization: "Bearer synthetic" })).status).toBe(403);
    expect((await post({ goal }, owner.sessionToken, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await post({ goal }, owner.sessionToken, { [VIEWER_HEADER]: "old-viewer" })).status).toBe(VIEWER_CHANGED);
    expect((await POST(request("POST", owner.sessionToken, { goal }))).status).toBe(403);
    expect(provider).not.toHaveBeenCalled();
  });

  it("rejects invalid payloads before reserving a credit", async () => {
    for (const input of [
      null, [], {}, { goal: 123 }, { goal: "" }, { goal: " " }, { goal: "a".repeat(141) },
      { goal: "Goal\n" }, { goal: "<b>Goal</b>" }, { goal: "https://example.test" },
      { goal, apiKey: "client-key" }, { goal, url: "https://client.test" }, { goal, model: "client-model" },
    ]) {
      expect((await post(input)).status).toBe(400);
    }
    expect(await balance()).toEqual({ credits: 1 });
    expect(provider).not.toHaveBeenCalled();
  });

  it("sends only the shared prompt and configured model, then charges one credit after validation", async () => {
    const response = await post({ goal: ` ${goal} ` });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ book, credits: 0 });
    expect(provider).toHaveBeenCalledTimes(1);
    const [url, options] = provider.mock.calls[0];
    expect(url).toBe("https://provider.test/v1/chat/completions");
    expect(options).toMatchObject({
      method: "POST", redirect: "error",
      headers: { "content-type": "application/json", authorization: "Bearer draft-test-key" },
    });
    expect(JSON.parse(String(options?.body))).toEqual({
      model: "draft-test-model", temperature: 0.3, max_tokens: 4000,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: bookPrompt(goal) }],
    });
    expect(await balance()).toEqual({ credits: 0 });
    expect((await post()).status).toBe(409);
    setAllowance(3);
    expect(await balance()).toEqual({ credits: 2 });
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("releases the reservation after transport, JSON, schema, or topic failure", async () => {
    setAllowance(2);
    provider
      .mockRejectedValueOnce(new Error("private transport details"))
      .mockResolvedValueOnce(new Response("private upstream details", { status: 429 }))
      .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: "invalid JSON" } }] }))
      .mockResolvedValueOnce(providerReply({ ...book, extra: "invalid" }))
      .mockResolvedValueOnce(providerReply({ ...book, scenes: [scene, { ...scene, topic: "atlas:missing" }] }));
    for (let index = 0; index < 5; index++) {
      const response = await post();
      expect(response.status).toBe(502);
      expect(await response.json()).toMatchObject({
        error: "DRAFT_FAILED", message: "The drafting provider could not return a valid storybook.",
      });
      expect(await balance()).toEqual({ credits: 2 });
    }
    expect((await post()).status).toBe(200);
    expect(await balance()).toEqual({ credits: 1 });
  });

  it("keeps each funded account's reservation and usage independent", async () => {
    vi.stubEnv("STARFALL_DRAFTS_CREDITS", JSON.stringify({ [owner.user.id]: 1, [other.user.id]: 2 }));
    const reply = Promise.withResolvers<Response>();
    provider.mockReturnValueOnce(reply.promise);
    const first = post();
    await vi.waitFor(() => expect(provider).toHaveBeenCalledTimes(1));
    expect(await balance(other.sessionToken)).toEqual({ credits: 2 });
    expect(await (await post({ goal }, other.sessionToken)).json()).toEqual({ book, credits: 1 });
    expect(await balance()).toEqual({ credits: 0 });
    reply.resolve(providerReply());
    expect(await (await first).json()).toEqual({ book, credits: 0 });
    expect(await balance(other.sessionToken)).toEqual({ credits: 1 });
  });

  it("allows at most one provider call while the final credit is reserved", async () => {
    const reply = Promise.withResolvers<Response>();
    provider.mockReturnValueOnce(reply.promise);
    const first = post();
    await vi.waitFor(() => expect(provider).toHaveBeenCalledTimes(1));
    expect(await balance()).toEqual({ credits: 0 });
    const concurrent = await Promise.all(Array.from({ length: 4 }, () => post()));
    expect(concurrent.map(({ status }) => status)).toEqual([409, 409, 409, 409]);
    reply.resolve(providerReply());
    expect((await first).status).toBe(200);
    expect(await balance()).toEqual({ credits: 0 });
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("reclaims an expired reservation and prevents the old request from committing", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const oldReply = Promise.withResolvers<Response>();
    const freshReply = Promise.withResolvers<Response>();
    provider.mockReturnValueOnce(oldReply.promise).mockReturnValueOnce(freshReply.promise);
    const old = post();
    await vi.waitFor(() => expect(provider).toHaveBeenCalledTimes(1));
    vi.setSystemTime(Date.now() + 60_001);
    expect(await balance()).toEqual({ credits: 1 });
    const fresh = post();
    await vi.waitFor(() => expect(provider).toHaveBeenCalledTimes(2));
    oldReply.resolve(providerReply());
    expect((await old).status).toBe(409);
    expect(await balance()).toEqual({ credits: 0 });
    freshReply.resolve(providerReply());
    expect(await (await fresh).json()).toEqual({ book, credits: 0 });
  });
});

it("limits paid dispatches even when the provider never returns a valid book", async () => {
  provider.mockRejectedValue(new Error("network"));
  for (let i = 0; i < 3; i++) expect((await post()).status).toBe(502);
  expect((await post()).status).toBe(409);
  expect(provider).toHaveBeenCalledTimes(3);
  expect(await balance()).toEqual({ credits: 1 });
});

it("recovers a paid draft after a lost response, without spending a second credit or crossing accounts", async () => {
  const requestId = crypto.randomUUID();
  const read = (token: string) => GET(new Request("https://starfall.test/api/starfall/drafts?recovery=1", {
    headers: { cookie: "tidegrove_session=" + token, "x-idea-branch-ui": "1" },
  }));
  expect((await post({ goal, requestId })).status).toBe(200);
  expect(await (await post({ goal, requestId })).json()).toEqual({ book, credits: 0 });
  expect(provider).toHaveBeenCalledTimes(1);
  expect(await (await read(other.sessionToken)).json()).toEqual({ latest: null });
  expect((await post({ discard: requestId }, other.sessionToken)).status).toBe(409);
  expect(await (await read(owner.sessionToken)).json()).toEqual({ latest: { requestId, book } });
  expect((await post({ discard: requestId })).status).toBe(200);
  expect(await (await read(owner.sessionToken)).json()).toEqual({ latest: null });
  setAllowance(2);
  expect((await post({ goal, requestId })).status).toBe(409);
  expect(provider).toHaveBeenCalledTimes(1);
  expect((await GET(request("GET", owner.sessionToken, undefined, { [VIEWER_HEADER]: "old" }))).status).toBe(412);
});

it("requires an exact operator-reviewed provider and model with sufficient context and JSON output", async () => {
  for (const change of [{ context: 32767 }, { reviewed: false }, { json: false }, { output: 3999 },
    { provider: "https://other.test/v1" }, { model: "other-model" }]) {
    vi.stubEnv("STARFALL_DRAFTS_APPROVAL", JSON.stringify({ ...approved, ...change }));
    expect(await balance()).toEqual({ credits: 0 });
    expect((await post()).status).toBe(503);
  }
  vi.stubEnv("STARFALL_DRAFTS_APPROVAL", undefined);
  expect((await post()).status).toBe(503);
  expect(provider).not.toHaveBeenCalled();
});

it("sends only the selected brief, and never puts source text in the recovery copy", async () => {
  const excerpt = "Local teaching text. ".repeat(250);
  const brief = { goal, guide: "pip", audience: "Year five", section: "Bridges", instructions: "Continue the ferry journey.", excerpt };
  for (const bad of [{ excerpt: "x".repeat(6001) }, { guide: "unknown" }, { instructions: "x".repeat(601) }, { file: "private" }]) {
    expect((await post({ ...brief, ...bad })).status).toBe(400);
  }
  expect(provider).not.toHaveBeenCalled();
  const requestId = crypto.randomUUID();
  expect((await post({ ...brief, requestId })).status).toBe(200);
  const payload = JSON.parse(String(provider.mock.calls[0][1]?.body));
  expect(payload.messages[0].content).toContain(excerpt.trim());
  expect(payload.messages[0].content).not.toContain(requestId);
  const result = await GET(new Request("https://starfall.test/api/starfall/drafts?recovery=1", {
    headers: { cookie: "tidegrove_session=" + owner.sessionToken, "x-idea-branch-ui": "1" },
  }));
  expect(await result.json()).toEqual({ latest: { book, requestId } });
});

it("reports insufficient source material without spending a credit", async () => {
  provider.mockResolvedValueOnce(providerReply({}));
  const response = await post({ goal, excerpt: "A different subject." });
  expect(response.status).toBe(422);
  expect(await balance()).toEqual({ credits: 1 });
});
