import { z } from "zod";
import { deskRecord, type DeskLedger, type DeskMarks, type DeskPage, type DeskResponse } from "@/contracts/study-desk";
import type { DbClient } from "@/storage/db";
import { DomainError, type ActorContext } from "./base";
import { deskExercise, deskShelf, type DeskKey } from "./desk-library";
import { gradeReading, labCases, publicStage } from "./atlas-lab";
import { checkDesk } from "./desk-grading";

const topic = z.string().min(7).max(96);
const target = { topic, id: z.string().min(1).max(96) };
const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("ledger") }).strict(),
  z.object({ action: z.literal("open"), topic }).strict(),
  z.object({ action: z.literal("read"), ...target, tick: z.number().int().min(0).max(200000) }).strict(),
  z.object({
    action: z.literal("check"), ...target,
    entries: z.array(z.object({ text: z.string().trim().min(1).max(400), unit: z.string().max(64).optional() }).strict()).min(1).max(8),
  }).strict(),
  // Learner prose stays in the editor. Only the request for the printed example and
  // the subsequent confirmation that a self-review took place cross this boundary.
  z.object({ action: z.literal("compare"), ...target }).strict(),
  z.object({ action: z.literal("review"), ...target, covered: z.array(z.boolean()).min(1).max(8) }).strict(),
]);

interface Row { topic: string; card_id: string; finished: number }

function marksFor(cards: DeskKey[], stages: { id: string }[], rows: Row[]) {
  const marks: DeskMarks = {};
  for (const row of rows) {
    const card = cards.find(item => item.id === row.card_id);
    if (card || stages.some(item => item.id === row.card_id)) {
      marks[row.card_id] = row.finished ? card?.kind === "written" ? "reviewed" : "solved" : "revisit";
    }
  }
  return marks;
}

async function readLedger(db: DbClient, owner: string): Promise<DeskLedger> {
  const saved = await db.query<Row>("SELECT topic, card_id, finished FROM study_desk WHERE user_id = ?", [owner]);
  const sections = new Map<string, Row[]>();
  for (const row of saved) {
    const pages = sections.get(row.topic) ?? [];
    pages.push(row);
    sections.set(row.topic, pages);
  }
  const ledger: DeskLedger = {};
  for (const [id, rows] of sections) {
    // An updated curriculum can retire a lesson without invalidating the rest of the ledger.
    try {
      const cards = deskShelf(id);
      const stages = labCases(id);
      const current = marksFor(cards, stages, rows);
      if (Object.keys(current).length) ledger[id] = deskRecord(cards, current, stages);
    } catch (reason) {
      if (!(reason instanceof DomainError && reason.code === "UNKNOWN_LESSON")) throw reason;
    }
  }
  return ledger;
}

function reject(message: string): never {
  throw new DomainError("INVALID_EXERCISE", 400, message);
}

export async function studyDesk(db: DbClient, owner: string, actor: ActorContext, raw: unknown):
Promise<DeskPage | DeskLedger | DeskResponse> {
  if (actor.type !== "human") throw new DomainError("PLAYER_ONLY", 403, "Only a player can work at the study desk.");
  const data = command.parse(raw);
  if (data.action === "ledger") return readLedger(db, owner);
  const cards = deskShelf(data.topic);
  const stages = labCases(data.topic);
  const marks = async (connection: DbClient) => marksFor(cards, stages, await connection.query<Row>(
    "SELECT topic, card_id, finished FROM study_desk WHERE user_id = ? AND topic = ?", [owner, data.topic],
  ));
  if (data.action === "open") return {
    topic: data.topic, cards: cards.map(deskExercise), stages: stages.map(publicStage), marks: await marks(db),
  };
  const record = (finished: boolean) => db.transaction(async tx => {
    // Replays and concurrent tabs converge on the same mark. A later miss never takes a seal away.
    await tx.execute(`INSERT INTO study_desk (user_id, topic, card_id, finished) VALUES (?, ?, ?, ?)
      ON CONFLICT (user_id, topic, card_id) DO UPDATE SET finished = excluded.finished
      WHERE study_desk.finished < excluded.finished`, [owner, data.topic, data.id, finished ? 1 : 0]);
    return marks(tx);
  });
  if (data.action === "read") {
    const stage = stages.find(entry => entry.id === data.id);
    if (!stage) reject("Choose a reading from this experiment.");
    const reading = gradeReading(stage, data.tick);
    return { reading, marks: await record(reading.correct) };
  }

  const card = cards.find(entry => entry.id === data.id);
  if (!card) reject("Reopen the lesson to see its current exercises.");
  if (data.action === "check") {
    const results = checkDesk(card, data.entries);
    return { results, note: card.note, marks: await record(results.every(part => part.verdict === "correct")) };
  }
  if (card.kind !== "written") reject("Choose an explanation to review.");
  if (data.action === "compare") {
    const comparison = { example: card.example, criteria: [...card.criteria], note: card.note };
    return { comparison, marks: await marks(db) };
  }
  if (data.covered.length !== card.criteria.length) reject("Compare each point before finishing your review.");
  return { marks: await record(true) };
}
