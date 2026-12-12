import { describePassage, passageReady, passageTopics, type PassageRun } from "@/contracts/passages";
import { orchard } from "@/contracts/remembering-tree";
import type { Difficulty, Lesson, StarAction, StarProfile, Trial } from "@/contracts/starfall";
import { DomainError } from "./base";
import { learningTurn, type TurnMemory } from "./learning-turn";
import { realmLock } from "./realm-locks";
import type { StarQuestion } from "./star-questions";

type Explore = Extract<StarAction, { action: "explore" }>;
type Pick = Extract<StarAction, { action: "harvest" | "share" }>;
const locked = (reason: string) => new DomainError("INVALID_TURN", 409, reason);

export function pickFruit(profile: StarProfile, command: Pick, now: number) {
  const fruit = orchard(profile).find(item => item.id === command.fruit);
  if (!fruit) throw locked("This pear has not ripened yet.");
  if (command.action === "harvest") {
    if (fruit.keepsake) throw locked("This pear has already reached the cottage.");
    (profile.basket ??= {})[fruit.id] = { pickedAt: now };
    return;
  }
  if (!fruit.keepsake) throw locked("Bring the pear to the cottage first.");
  if (fruit.keepsake.guest) throw locked("That pear is already in your memory book.");
  fruit.keepsake.guest = command.guest;
  fruit.keepsake.sharedAt = now;
}

/** The route sets the direction in which the readings are used, and the final lock. */
export function planPassage(profile: StarProfile, library: Lesson[], command: Explore): PassageRun {
  const id = command.passage;
  if (!passageReady(id, profile, library)) throw locked("Complete the lessons on this branch before entering.");
  const topics = passageTopics(id, library);
  const start = id.startsWith("realm:") ? (profile.passages?.[id]?.clears ?? 0) * 3 : 0;
  const chosen = Array.from({ length: 3 }, (_, i) => topics[(start + i) % topics.length]);
  if (command.path === "fall") {
    if (topics.length === 2) chosen.splice(0, 3, topics[1], topics[0], topics[1]);
    else chosen.reverse();
  }
  return { id, skills: chosen, step: 0, attempts: 0, assisted: false, readings: [], path: command.path };
}

/** A wisp, a moth, then three locks. Every technique is available in quiet practice. */
export function enterRoom(battle: Trial, run: PassageRun) {
  const info = describePassage(run.id)!;
  battle.passage = run;
  battle.topic = run.skills[Math.min(run.step, 2)];
  battle.title = info.title;
  if (run.step > 2) return;
  battle.foe = run.step === 0 ? "wisp" : run.step === 1 ? "moth" : run.id === "lens" ? "keeper" : "stag";
  battle.enemy = run.step === 0 ? "Compass Wisp" : run.step === 1 ? "Silt Moth" : info.guardian;
  battle.enemyHp = battle.maxEnemyHp = run.step < 2 ? 2 : 6;
  battle.guardian = run.step === 2 ? { solved: 0 } : undefined;
  if (battle.practice) battle.practice.target = 5;
}

const stations = {
  cistern: ["Locate the glass hatch.", "Trace the nectar pipe.", "Open the first sluice."],
  clock: ["Read the moon dial.", "Free the jammed chain.", "Level the counterweight."],
  lens: ["Locate the unlit window.", "Align the prism.", "Wake the old signal board."],
};

/** The dial repeats 2, 3, 4, 5, 6. For a design use its output, for words count the marks. */
export function brassTile(solution: StarQuestion) {
  const { interaction, answer } = solution;
  const output = interaction?.kind === "gears" ? interaction.target :
    interaction?.kind === "program" ? interaction.examples.at(-1)!.target : Number(answer);
  const marks = Number.isFinite(output) ? Math.trunc(Math.abs(output)) : (answer.match(/[\p{Letter}\p{Number}]/gu) ?? []).length;
  // 0 and 1 wrap back to 5 and 6. Small whole-number answers stay on their mark.
  const tick = marks % 5;
  return tick < 2 ? tick + 5 : tick;
}

/** Three discoveries each free a marked brass tile. The two synthesis turns refer to those exact tiles. */
export function passageQuestion(
  battle: Trial & TurnMemory, lesson: Lesson | undefined, level: Difficulty, seed: number,
): StarQuestion {
  const run = battle.passage!;
  const easier = level === "foundation";
  const [a, b, c, measured] = run.readings;
  const up = run.path === "rise";
  if (run.step < 3) {
    const prefix = stations[run.id as keyof typeof stations]?.[run.step] ?? "Recover chart fragment " + (run.step + 1) + ".";
    const task = learningTurn(battle, lesson, battle.topic, battle.turn, level, seed, false);
    return { ...task, prompt: prefix + " " + task.prompt };
  }
  const ask = (prompt: string, answer: number, hint: string, explanation: string): StarQuestion =>
    ({ prompt, level, answer: String(answer), hint, explanation, choices: [] });
  const last = run.step === 4;
  const difficult = level === "synthesis";
  if (run.id === "cistern") {
    const parts = up ? b : b + 1;
    if (!last) {
      const drops = a * parts * c;
      return ask(`The ${up ? "upper" : "lower"} pipe feeds ${a} rows of ${parts} lilies. Each lily needs ${c} drops. How many drops fill the rows?`,
        drops, "Count the lilies first, then the drops.",
        `${a} × ${parts} × ${c} = ${drops} drops. The leaf begins to rise.`);
    }
    // A falling-tide save from the older pipe layout was divided into a shares.
    const shares = measured === a * parts * c ? parts : up ? b : a;
    const take = difficult ? shares - 1 : Math.min(shares, (easier ? 1 : Math.ceil(b / 2)) + (up ? 0 : 1));
    const amount = measured / shares * take;
    return ask(`The cistern holds ${measured} drops. Float the leaf by releasing ${take}/${shares} of them. How many drops do you release?`,
      amount, "Find a single share first, then count the shares you need.",
      `${measured} ÷ ${shares} × ${take} = ${amount}. The moth crawls out onto the rim.`);
  }
  if (run.id === "clock") {
    const weight = up ? b : b + 1;
    const load = a * weight + c;
    if (!last) return ask(`The ${up ? "inland" : "outbound"} cradle weighs ${load} kg. A ${c} kg hook and ${a} equal weights balance it. How heavy is each weight in kg?`,
      weight, "Remove the hook from the total before dividing it equally.",
      `(${load} − ${c}) ÷ ${a} = ${weight} kg. The clock starts.`);
    const speed = (difficult ? c : 1) + (up ? 1 : 2);
    const seconds = up ? a : a + 1;
    const delay = easier ? 0 : a;
    const height = seconds * speed * measured;
    return ask(`Each kg on one weight lifts the cradle ${speed} m per second. Your weight is ${measured} kg. ${delay ? "It takes " + delay + " seconds to release the catch. " : ""}How many seconds in total until the cradle has risen ${height} m?`,
      seconds + delay, "Find metres per second, divide the height by that speed, then allow for the catch.",
      `The lift moves ${speed * measured} m each second. ${height} ÷ ${speed * measured} = ${seconds} seconds${delay ? ", plus " + delay + " for the catch" : ""}.`);
  }
  if (run.id === "lens") {
    const teeth = (up ? a : a + 1) * 6;
    const revolutions = teeth * c / 6;
    if (!last) return ask(`A ${teeth}-tooth driver turns ${b * c} times. Its follower has ${b * 6} teeth. How many times does the lens on the follower turn?`,
      revolutions, "Match the total number of teeth passing the contact point.",
      `${teeth} × ${b * c} ÷ ${b * 6} = ${revolutions} lens turns.`);
    const factor = difficult ? c : 2;
    return ask(`The lamp receives ${measured}. Run “${up ? "multiply by " + factor + ", then add " + b : "add " + b + ", then multiply by " + factor}”. How many flashes?`,
      up ? measured * factor + b : (measured + b) * factor, "Carry the result of the first line into the second.",
      up ? `${measured} × ${factor} + ${b} = ${measured * factor + b}.` : `(${measured} + ${b}) × ${factor} = ${(measured + b) * factor}.`);
  }
  return realmLock(run, level);
}

export function clearPassage(profile: StarProfile, run: PassageRun, now: number) {
  const ledger = profile.passages ??= {};
  const past = ledger[run.id];
  ledger[run.id] = {
    clears: (past?.clears ?? 0) + 1,
    best: Math.min(past?.best ?? Infinity, run.attempts),
    unaided: !!past?.unaided || (!run.assisted && run.attempts === 5),
    firstAt: past?.firstAt ?? now,
    skills: past?.skills ?? [...new Set(run.skills)],
  };
}
