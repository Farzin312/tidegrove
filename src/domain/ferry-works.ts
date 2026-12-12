import { runProgram, simulateGears } from "@/contracts/workshop";
import type { Difficulty, StarProfile, Trial, WorksRoute, WorksRun } from "@/contracts/starfall";
import { DomainError } from "./base";
import { pierProblem } from "./lantern-pier";
import type { StarQuestion } from "./star-questions";
import { workshopQuestion } from "./workshop";

/** All five locks belong to one saved expedition. The input and built rule come from the player's own earlier turns. */
export function worksQuestion(run: WorksRun, solved: number, level: Difficulty, seed: number): StarQuestion {
  if (run.room === 1) {
    const light = pierProblem("pier", 1, seed, level);
    return { ...light, prompt: "Read the submerged gauge. " + light.prompt,
      explanation: light.explanation + " Keep this reading for the lock below." };
  }
  if (run.room === 2) {
    // A single increasing gear pair or a two-instruction relay. Both are safe on the whole range of lamp counts.
    const task = workshopQuestion(run.route!, run.route === "gears" ? 2 : 1, seed);
    return { ...task, level: "foundation", prompt: "Power the skiff lift. " + task.prompt,
      explanation: task.explanation + " The chain pulls tight. Something taps twice against the hull." };
  }
  const lamps = run.lamps!;
  const code = run.route === "program";
  const reading = code ? runProgram(run.design!, lamps, 3).output :
    simulateGears({ kind: "gears", rpm: lamps, target: 0, shafts: 1 }, run.design!).output;
  const rule = code ? run.design!.trim().split(/\r?\n/).join(" → ") : run.design!.replace(",", " driver teeth and ") + " follower teeth";
  const ask = (prompt: string, answer: number, hint: string, explanation: string): StarQuestion =>
    ({ prompt, answer: String(answer), hint, explanation, level, choices: [] });
  if (solved === 2) return ask(
    "The gauge read " + lamps + ". Your " + (code ? "relay runs " : "mill has ") + rule + ". What is the output for that reading?",
    reading, code ? "Use the gauge reading as the starting number. Run your lines in order." : "Multiply by the driver teeth and divide by the follower teeth.",
    "With " + rule + ", " + lamps + " becomes " + reading + ". One pulse lights each step down to the skiff.");
  const submerged = 1 + seed % Math.min(reading - 1, level === "foundation" ? 3 : 6);
  if (solved === 3) return ask(
    "The lift sent " + reading + " pulses. Water swallowed " + submerged + ". How many steps lit up?",
    reading - submerged, "Each missing pulse leaves one step dark.",
    reading + " − " + submerged + " = " + (reading - submerged) + ". The light reaches a child’s handwriting on the oar.");
  const seats = level === "synthesis" ? 2 : 1;
  return ask("The cable can lift " + (lamps + submerged + seats) + " loads. The " + lamps + " lanterns each take one. Reserve " +
    seats + " for the crew. How many more loads can we carry?", submerged,
    "Count the crew and the lanterns before offering the remaining space.",
    (lamps + submerged + seats) + " − " + lamps + " − " + seats + " = " + submerged + ". The skiff rises into moonlight.");
}

/** Crossing a threshold replaces the foe. HP, focus, the ticket and any spell thread travel with you. */
export function advanceWorks(battle: Trial, route?: WorksRoute) {
  const run = battle.works;
  const crossing = run && battle.result?.correct && run.room < 3;
  if (route && (!crossing || run.room !== 1)) throw new DomainError("INVALID_TURN", 409, "Choose a route only at the fork.");
  if (!crossing) return;
  if (run.room === 1) {
    if (!route) throw new DomainError("INVALID_TURN", 409, "Choose the mill or the relay.");
    run.route = route;
    run.room = 2;
    battle.topic = route;
    battle.foe = "moth";
    battle.enemy = route === "gears" ? "Mill Moth" : "Relay Moth";
    battle.enemyHp = battle.maxEnemyHp = 2;
  } else {
    run.room = 3;
    battle.topic = "keeper";
    battle.foe = "keeper";
    battle.enemy = "Keeper of the Lift";
    battle.guardian = { solved: 0 };
    battle.enemyHp = battle.maxEnemyHp = 12;
  }
}

export function recordWorks(profile: StarProfile, run: WorksRun, now: number) {
  const routes = profile.ferryWorks ??= {};
  const past = routes[run.route!];
  routes[run.route!] = {
    firstAt: past ? past.firstAt : now,
    clears: (past?.clears ?? 0) + 1,
    best: Math.min(past?.best ?? Infinity, run.attempts),
    independent: !!past?.independent || (!run.assisted && run.attempts === 5),
  };
}
