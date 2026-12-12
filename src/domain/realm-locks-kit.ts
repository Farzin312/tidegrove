/** Three brass tiles in the order the chosen route reads them. Each is a whole number from 2 to 6. */
export type Tiles = { a: number; b: number; c: number; rise: boolean; easy: boolean; hard: boolean };
export type LockTask = { prompt: string; answer: number; hint: string; explanation: string };

/**
 * Lock four turns the tiles into one measurement. That measurement means the same thing at every level,
 * so a learner can change pace before lock five without changing its story.
 * Lock five receives a result that lock four can really produce from the same tiles.
 */
export type RealmLocks = {
  fourth: (tiles: Tiles) => LockTask;
  fifth: (tiles: Tiles, measured: number) => LockTask;
};

/** A count that may be one. */
export const many = (count: number, one: string, more = one + "s") => `${count} ${count === 1 ? one : more}`;

export const task = (prompt: string, answer: number, hint: string, explanation: string): LockTask =>
  ({ prompt, answer, hint, explanation });
