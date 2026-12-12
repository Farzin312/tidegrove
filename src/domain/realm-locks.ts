import type { PassageRun } from "@/contracts/passages";
import { LEVELS, type Difficulty } from "@/contracts/starfall";
import { COMPUTING_LOCKS } from "./realm-locks-computing";
import type { RealmLocks, Tiles } from "./realm-locks-kit";
import { MACHINE_LOCKS } from "./realm-locks-machines";
import { NATURE_LOCKS } from "./realm-locks-nature";
import type { StarQuestion } from "./star-questions";

const LOCKS: Record<string, RealmLocks> = { ...COMPUTING_LOCKS, ...MACHINE_LOCKS, ...NATURE_LOCKS };

/**
 * The last two locks of a realm passage. Lock four (step 3) combines the three brass tiles.
 * Lock five (step 4) applies that result, stored as the fourth reading, to the realm's next problem.
 */
export function realmLock(run: PassageRun, level: Difficulty): StarQuestion {
  const realm = run.id.slice(6);
  if (!run.id.startsWith("realm:") || !Object.hasOwn(LOCKS, realm)) throw new RangeError("Unknown realm passage.");
  const locks = LOCKS[realm];
  const rise = run.path === "rise";
  const [a, b, c] = rise ? run.readings : run.readings.slice(0, 3).reverse();
  const tiles = (pace: Difficulty): Tiles => ({ a, b, c, rise, easy: pace === "foundation", hard: pace === "synthesis" });
  const ask = ({ answer, ...task }: ReturnType<RealmLocks["fourth"]>, opening = ""): StarQuestion =>
    ({ ...task, prompt: opening + task.prompt, answer: String(answer), choices: [], level });
  if (run.step === 3) return ask(locks.fourth(tiles(level)));

  // The pace may have changed since lock four, so accept its result from any level.
  const measured = run.readings[3];
  if (LEVELS.some(pace => locks.fourth(tiles(pace)).answer === measured)) return ask(locks.fifth(tiles(level), measured));
  // Passages saved before these puzzles existed hold a count of soundings. Measure the same tiles again.
  const redrawn = locks.fourth(tiles(level)).answer;
  return ask(locks.fifth(tiles(level), redrawn), `The tide has redrawn lock four, and it now reads ${redrawn}. `);
}
