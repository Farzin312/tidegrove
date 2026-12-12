import { randomUUID } from "node:crypto";
import { z } from "zod";
import { CHAPTERS } from "@/contracts/starfall";
import { bookPrompt, bookSchema, type Book } from "@/contracts/storybook";
import {
  availableDraftCredits, discardDraft, lastDraft,
  commitDraftCredit,
  releaseDraftCredit,
  reserveDraftCredit,
} from "@/storage/book-drafts";
import { getDb } from "@/storage/db";
import { atlasLessons } from "./atlas-library";
import { LOCAL_OWNER_USER_ID } from "./auth-service";
import { DomainError } from "./base";

const draftRequest = z.object({
  requestId: z.string().uuid().optional(),
  goal: z.string().min(1).max(140)
    .refine((goal) => goal.trim().length > 0 && !/[\p{Cc}\p{Cf}<>]|(?:https?:|www\.|@)/iu.test(goal))
    .transform((goal) => goal.trim()),
}).strict();

const validTopics = new Set([
  "",
  ...CHAPTERS.map(({ id }) => id),
  ...atlasLessons.map(({ id }) => `atlas:${id}`),
]);

interface DraftConfig {
  endpoint: string;
  apiKey: string;
  model: string;
  allowance: number;
}

function draftConfig(userId: string): DraftConfig | null {
  const {
    STARFALL_DRAFTS_ENABLED, STARFALL_DRAFTS_CREDITS, STARFALL_DRAFTS_BASE_URL,
    STARFALL_DRAFTS_API_KEY, STARFALL_DRAFTS_MODEL,
  } = process.env;
  if (STARFALL_DRAFTS_ENABLED !== "1" || !userId || userId === LOCAL_OWNER_USER_ID) return null;
  const apiKey = STARFALL_DRAFTS_API_KEY?.trim();
  const model = STARFALL_DRAFTS_MODEL?.trim();
  if (!apiKey || !model || !STARFALL_DRAFTS_BASE_URL || !STARFALL_DRAFTS_CREDITS) return null;
  try {
    const base = new URL(STARFALL_DRAFTS_BASE_URL);
    if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash) return null;
    const allowances: unknown = JSON.parse(STARFALL_DRAFTS_CREDITS);
    if (!allowances || typeof allowances !== "object" || Array.isArray(allowances) || !Object.hasOwn(allowances, userId)) return null;
    const allowance = (allowances as Record<string, unknown>)[userId];
    if (typeof allowance !== "number" || !Number.isInteger(allowance) || allowance <= 0 || allowance > 2_147_483_647) return null;
    return { endpoint: `${base.href.replace(/\/+$/, "")}/chat/completions`, apiKey, model, allowance };
  } catch {
    return null;
  }
}

async function generateBook(config: DraftConfig, goal: string): Promise<Book> {
  try {
    const signal = AbortSignal.timeout(20_000);
    const response = await fetch(config.endpoint, {
      method: "POST",
      redirect: "error",
      signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${config.apiKey}` },
      body: JSON.stringify({
        model: config.model,
        temperature: 0.3,
        max_tokens: 4000,
        response_format: { type: "json_object" },
        messages: [{ role: "user", content: bookPrompt(goal) }],
      }),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error("Draft provider rejected the request.");
    }
    const payload = await response.json() as { choices?: Array<{ message?: { content?: unknown } }> };
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== "string") throw new Error("Missing draft content.");
    const book = bookSchema.parse(JSON.parse(content));
    if (!book.scenes.every(({ topic }) => validTopics.has(topic))) throw new Error("Unknown draft topic.");
    signal.throwIfAborted();
    return book;
  } catch {
    throw new DomainError("DRAFT_FAILED", 502, "The drafting provider could not return a valid storybook.");
  }
}

export async function getBookDraftCredits(userId: string): Promise<number> {
  const config = draftConfig(userId);
  return config ? availableDraftCredits(await getDb(), userId, config.allowance) : 0;
}

export async function createBookDraft(
  userId: string, input: unknown, signal: AbortSignal,
): Promise<{ book: Book; credits: number }> {
  const request = draftRequest.safeParse(input);
  if (!request.success) {
    throw new DomainError("INVALID_DRAFT_GOAL", 400, "Enter a learning goal in 1–140 characters. Leave out links, email addresses and markup.");
  }
  const config = draftConfig(userId);
  if (!config) throw new DomainError("DRAFT_UNAVAILABLE", 503, "Managed drafting is unavailable for this account.");
  const db = await getDb();
  const id = request.data.requestId ?? randomUUID();
  if (request.data.requestId) {
    const recent = await lastDraft(db, userId);
    if (recent?.requestId === id) return { book: recent.book, credits: await availableDraftCredits(db, userId, config.allowance) };
  }
  if (signal.aborted) throw new DomainError("DRAFT_CANCELLED", 409, "Draft cancelled before sending.");
  if (!await reserveDraftCredit(db, userId, config.allowance, id)) {
    throw new DomainError("DRAFT_CREDIT_UNAVAILABLE", 409, "Check your latest draft. A request is in progress or you’ve reached your drafting limit.");
  }
  try {
    const book = await generateBook(config, request.data.goal);
    const used = await commitDraftCredit(db, userId, id, book);
    if (used === null) throw new DomainError("DRAFT_EXPIRED", 409, "The draft reservation expired. Try again.");
    return { book, credits: Math.max(0, config.allowance - used) };
  } catch (error) {
    // If storage is temporarily unavailable, the reservation expires on its own.
    await releaseDraftCredit(db, userId, id).catch(() => {});
    throw error;
  }
}

export async function recoverBookDraft(userId: string) {
  return lastDraft(await getDb(), userId);
}

export async function forgetBookDraft(userId: string, input: unknown) {
  const { discard } = z.object({ discard: z.string().uuid() }).strict().parse(input);
  const result = await discardDraft(await getDb(), userId, discard);
  if (!result.changes) throw new DomainError("STALE_DRAFT", 409, "Check the latest draft before removing it.");
  return { discarded: true };
}
