import { expect, it } from "vitest";
import { CHAPTERS, type StarProfile } from "@/contracts/starfall";
import { crossings, ferryRoute, ledgerEntry, storyProgress } from "@/contracts/ferry-ledger";
import { library, starfall } from "@/domain/starfall";
import { openSqliteDb } from "@/storage/db";

const win = { solved: 3, wins: 1, attempts: 3, interval: 1, due: 900_000_000 };
const complete = (): StarProfile => ({
  skills: Object.fromEntries(CHAPTERS.map(item => [item.id, win])), syllabus: [], xp: 900, relic: "reed",
});

it("keeps the log in order, hides future pages and follows earlier choices", () => {
  const profile = complete();
  profile.choices = { keeper: 1, crossing: 0 };
  delete profile.skills.bells;
  expect(storyProgress(profile)).toBe(2);
  expect(ledgerEntry(profile, library)).toBeUndefined();
  expect(ferryRoute(profile, library)).toBeUndefined();
  profile.skills.bells = win;
  expect(ledgerEntry(profile, library)?.memory).toContain("waited");
  profile.choices.keeper = 0;
  expect(ledgerEntry(profile, library)?.memory).toContain("bell");
  const notes = new Set<string>();
  let count = 0;
  for (const realm of new Set(library.map(item => item.realm))) {
    for (const item of library.filter(item => item.realm === realm)) profile.skills[item.id] = win;
    const entry = ledgerEntry(profile, library)!;
    expect(entry.done).toBe(++count);
    notes.add(entry.note);
  }
  expect(notes.size).toBe(5);
  expect(ledgerEntry(profile, library)).toMatchObject({ done: 31, total: 31 });
  expect(ferryRoute(profile, library)?.next).toBeUndefined();
});

it.each([0, 1] as const)("records first delivery %i exactly once without overriding a custom study path", async choice => {
  const db = await openSqliteDb(":memory:");
  const topic = "crossing";
  const command = { action: "decide", topic, choice };
  try {
    await expect(starfall(db, "ferry", { ...command, revision: 0 })).rejects.toThrow(/first ferry/);
    const profile = complete();
    const first = library.find(item => item.realm === crossings[choice].realm)!;
    await db.execute("INSERT INTO starfall_profiles (user_id, revision, save_json) VALUES (?, 1, ?)", [
      "ferry", JSON.stringify({ profile, battle: null }),
    ]);
    await starfall(db, "ferry", { ...command, revision: 1 });
    const view = await starfall(db, "ferry");
    expect(view.profile.choices?.crossing).toBe(choice);
    expect(view.profile.xp).toBe(900);
    expect(view.next).toBe(first.id);
    await expect(starfall(db, "ferry", { ...command, revision: 2 })).rejects.toThrow(/already/);
    const other = library.at(-1)!.id;
    expect((await starfall(db, "ferry", { action: "plan", topics: [other], revision: 2 })).next).toBe(other);
    expect((await starfall(db, "ferry", { action: "plan", topics: [], revision: 3 })).next).toBe(first.id);
  } finally {
    await db.close();
  }
});
