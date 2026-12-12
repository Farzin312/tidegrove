import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { CHAPTERS } from "@/contracts/starfall";
import { bookSchema, type Book, type BookAction, type Shelf } from "@/contracts/storybook";
import type { DbClient } from "@/storage/db";
import { StorybookStore } from "@/storage/storybook-store";
import { atlasLessons } from "./atlas-library";
import { DomainError, type ActorContext } from "./base";

export const STORYBOOK_SHELF_LIMIT = 24;
const INVITE_LIFETIME = 7 * 24 * 60 * 60 * 1000;
const topics = new Set(["", ...CHAPTERS.map(chapter => chapter.id), ...atlasLessons.map(lesson => `atlas:${lesson.id}`)]);
const code = z.string().length(32).refine(value => !/[^A-Za-z0-9_-]/.test(value));
const target = { id: z.string().uuid(), revision: z.number().int().positive().max(2_147_483_647) };
const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list") }).strict(),
  z.object({ action: z.literal("save"), book: bookSchema }).strict(),
  z.object({ action: z.literal("preview"), code }).strict(),
  z.object({ action: z.literal("join"), code }).strict(),
  z.object({ action: z.literal("share"), ...target }).strict(),
  z.object({ action: z.literal("revoke"), ...target }).strict(),
  z.object({ action: z.literal("remove"), ...target }).strict(),
  z.object({ action: z.literal("restart"), ...target }).strict(),
  z.object({ action: z.literal("answer"), ...target, choice: z.number().int().min(0).max(2) }).strict(),
]) satisfies z.ZodType<BookAction>;

function inviteUnavailable(): never {
  throw new DomainError("BOOK_INVITE_UNAVAILABLE", 404, "This storybook invitation is unavailable.");
}

function staleRevision(): never {
  throw new DomainError("STALE_REVISION", 409, "Reopen the storybook to see its latest changes.");
}

async function addBook(store: StorybookStore, json: string, sourceId: string | null) {
  if (await store.count() >= STORYBOOK_SHELF_LIMIT) {
    throw new DomainError("BOOK_SHELF_FULL", 409, `Your shelf holds up to ${STORYBOOK_SHELF_LIMIT} storybooks.`);
  }
  await store.insert(randomUUID(), json, sourceId);
}

type BookMutation = Extract<z.infer<typeof command>, { id: string }>;

async function updateBook(store: StorybookStore, action: BookMutation, now: number) {
  const { id, revision } = action;
  const record = await store.get(id, now);
  if (!record) throw new DomainError("BOOK_NOT_FOUND", 404, "This storybook is unavailable.");
  if (revision !== record.revision) staleRevision();

  const { book, step, finishes } = record;
  let write: Promise<{ changes: number }>;
  switch (action.action) {
    case "answer":
      if (book.scenes[step]?.correct !== action.choice) return;
      write = store.progress(id, revision, step + 1, finishes + Number(step + 1 === book.scenes.length));
      break;
    case "restart":
      write = store.progress(id, revision, 0, finishes);
      break;
    case "share":
      write = store.invite(id, revision, randomBytes(24).toString("base64url"), new Date(now + INVITE_LIFETIME).toISOString());
      break;
    case "revoke":
      write = store.invite(id, revision, null, null);
      break;
    case "remove":
      write = store.remove(id, revision);
      break;
  }
  if ((await write).changes !== 1) staleRevision();
}

export async function storybook(db: DbClient, owner: string, actor: ActorContext, raw: unknown): Promise<Shelf | Book> {
  if (actor.type !== "human") throw new DomainError("PLAYER_ONLY", 403, "Only a player can use the storybook shelf.");
  const action = command.parse(raw);
  if (action.action === "list") {
    return db.transaction(tx => new StorybookStore(tx, owner).shelf(Date.now()), "read");
  }
  if (action.action === "preview") {
    const book = await db.transaction(tx => new StorybookStore(tx, owner).preview(action.code, new Date().toISOString()), "read");
    return book ?? inviteUnavailable();
  }
  if (action.action === "save" && action.book.scenes.some(scene => !topics.has(scene.topic))) {
    throw new DomainError("BOOK_TOPIC_INVALID", 400, "Choose a shipped chapter or Atlas lesson, or leave the topic blank.");
  }
  return db.transaction(async tx => {
    const store = new StorybookStore(tx, owner);
    await store.lockShelf();
    const now = Date.now();
    if (action.action === "save") {
      await addBook(store, JSON.stringify(action.book), null);
    } else if (action.action === "join") {
      const source = await store.source(action.code, new Date(now).toISOString());
      if (!source) inviteUnavailable();
      const existing = await store.copyOf(source.id);
      if (existing) await store.bringToFront(existing.id);
      else await addBook(store, source.book_json, source.id);
    } else {
      await updateBook(store, action, now);
    }
    return store.shelf(now);
  });
}
