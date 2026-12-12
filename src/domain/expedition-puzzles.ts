import { randomBytes, randomInt } from "node:crypto";
import type { ExpeditionConfig, ExpeditionRole, ExpeditionTask } from "@/contracts/expedition";

export type Pair<T> = Record<ExpeditionRole, T>;
export const token = () => randomBytes(12).toString("hex");

export interface Puzzle {
  id: string;
  prompt: string;
  unit: string;
  solution: number;
  hint: string;
  explanation: string;
  assisted: boolean;
  missed: boolean;
}

function puzzle(prompt: string, unit: string, solution: number, hint: string, explanation: string): Puzzle {
  return { id: token(), prompt, unit, solution, hint, explanation, assisted: false, missed: false };
}

export function showPuzzle(p: Puzzle, findings: string[]): ExpeditionTask {
  return {
    id: p.id, prompt: p.prompt, unit: p.unit, findings,
    hint: p.assisted || p.missed ? p.hint : null,
    feedback: p.missed ? p.explanation + " Try again. Your partner’s work is safe." : null,
  };
}

const tiers = { foundation: 0, intermediate: 1, synthesis: 2 };
function privateReading(config: ExpeditionConfig, side: string, turn: number, avoid?: number): Puzzle {
  const tier = tiers[config.difficulty];
  const max = 8 + tier * 4;
  const initial = randomInt(3, max + 1);
  const k = randomInt(2, 5);
  const extra = randomInt(2, 7);
  const ratio = tier === 2 ? randomInt(2, 5) : 1;
  const repeats = randomInt(3, 6);
  const denominator = k + 1;
  const numerator = randomInt(1, denominator);
  const reading = (n: number) => {
    if (config.mission === "gears") {
      if (tier === 0) return puzzle(
        `The ${side} wheel makes ${n} turns. Its small gear spins ${k} times per wheel turn. How many spins?`,
        "spins", n * k, "Count one group of spins for each turn.",
        "The spins per turn repeat for every wheel turn. Multiply those two numbers.",
      );
      const driver = 6 * k;
      const follower = 6 * extra;
      const input = n * extra;
      const step = ratio === 1 ? "" : ` A belt then multiplies the follower’s turns by ${ratio}.`;
      return puzzle(
        `The ${side} driver has ${driver} teeth and turns ${input} times. Its follower has ${follower} teeth.${step} How many turns reach the output?`,
        "turns", n * k * ratio, "The same number of teeth must pass on both gears.",
        "Multiply driver teeth by turns. Divide by follower teeth to get follower turns." +
          (ratio === 1 ? "" : " Apply the belt multiplier last."),
      );
    }
    if (config.mission === "ferry") {
      if (tier === 0) return puzzle(
        `The ${side} tower repeats a group of ${k} flashes ${n} times, then flashes ${extra} more times. How many flashes in all?`,
        "flashes", k * n + extra, "The final flashes happen only once.",
        "Multiply the group size by the repeat count before adding the final flashes.",
      );
      const end = n + (repeats - 1) * k;
      return tier === 1 ? puzzle(
        `The ${side} tower sends ${n}, ${n + k}, ${n + 2 * k} flashes in its first three groups. The increase stays the same. How many flashes in group ${repeats + 1}?`,
        "flashes", end + k, "Count the gaps between groups, starting at group one.",
        "Subtract the first count from the second. Add that increase once per gap to the first count.",
      ) : puzzle(
        `The ${side} tower sends ${repeats} groups. The first has ${n} flashes and each next group adds ${k} flashes. How many flashes across all groups?`,
        "flashes", (n + end) * repeats / 2, "Write down each group in order. The first and last balance each other.",
        "Count every group once. The average of the first and last counts times the number of groups gives the total.",
      );
    }
    if (tier === 0) return puzzle(
      `The ${side} spring fills ${n} cups of ${k} mL each. How much nectar is that?`,
      "mL", n * k, "All cups have the same volume.",
      "Multiply the cup count by the amount in each cup to keep the result in millilitres.",
    );
    const batches = tier === 1 ? 1 : 2 + turn % 3;
    return puzzle(
      `At the ${side} spring, nectar makes up ${numerator}/${denominator} of each ${denominator * n} mL batch. How many mL of nectar in ${batches === 1 ? "one batch" : batches + " batches"}?`,
      "mL", n * numerator * batches, "Find the size of one equal part first.",
      "Divide each batch by the denominator, take as many parts as the numerator says, then count all batches.",
    );
  };
  const first = reading(initial);
  // With the other measurements held fixed, each formula strictly increases with n.
  // One different value is sufficient even with a deterministic source of randomness.
  return first.solution === avoid ? reading(initial === max ? 3 : initial + 1) : first;
}

export function startReadings(config: ExpeditionConfig, turn: number): Pair<Puzzle> {
  const host = privateReading(config, "west", turn);
  return { host, guest: privateReading(config, "east", turn, host.solution) };
}

/**
 * Both verified readings drive one mechanism. Share only the calibrated outputs
 * (never submissions, private prompts or answer keys). Two different checks of
 * the same combined quantity must agree before either tactic takes effect.
 */
export function linkReadings(config: ExpeditionConfig, readings: Pair<Puzzle>): { puzzles: Pair<Puzzle>; findings: string[] } {
  const tier = tiers[config.difficulty];
  const west = readings.host.solution;
  const east = readings.guest.solution;
  const factor = randomInt(2, 4 + tier);
  const reserve = randomInt(2, 8);
  if (config.mission === "gears") {
    const a = west * 2, b = east * 3;
    const lift = a + b - reserve;
    return {
      findings: [`West spool · ${a} cm`, `East spool · ${b} cm`],
      puzzles: {
        host: puzzle(
          `Join both spool lengths. The knot uses ${reserve} cm. How many cm can the lift use?`,
          "cm", lift, "The knot shortens the joined rope.",
          "Add west and east, then subtract the knot length once.",
        ),
        guest: puzzle(
          `Join both spools and allow ${reserve} cm for one knot. Each usable cm lifts ${factor} g. What load can the lift carry?`,
          "g", lift * factor, "Find the usable length before converting it to a load.",
          "Add the two lengths, subtract the knot, then multiply by grams per centimetre.",
        ),
      },
    };
  }
  if (config.mission === "ferry") {
    const a = west * 2, b = east * 3, total = (a + b) * factor;
    return {
      findings: [`West beacon · ${a} seconds`, `East beacon · ${b} seconds`],
      puzzles: {
        host: puzzle(
          `The ferry needs ${factor} complete west-then-east signals. Allow another ${reserve} seconds for docking at the end. How long until it docks?`,
          "seconds", total + reserve, "Both beacons run once per signal.",
          "Add both beacon times, multiply by the repeats, then add docking time once.",
        ),
        guest: puzzle(
          `Send west then east, with no overlap. How many seconds of light for ${factor} complete signals?`,
          "seconds", total, "Count the time of a complete pair first.",
          "Add west and east for one signal before multiplying by the number of signals.",
        ),
      },
    };
  }
  const a = west * factor, b = east * factor;
  return {
    findings: [`West cistern · ${a} mL`, `East cistern · ${b} mL`],
    puzzles: {
      host: puzzle(
        `Blend both cisterns. Divide the blend equally among ${factor} beds. How much goes to each bed?`,
        "mL", west + east, "Mix the full volumes before sharing.",
        "Add both volumes and divide the total by the bed count.",
      ),
      guest: puzzle(
        `Share both cisterns equally among ${factor} beds. Each bed also gets ${reserve} mL of rain. How much liquid per bed?`,
        "mL", west + east + reserve, "Rain is measured per bed.",
        "Divide the combined nectar by the number of beds before adding one bed’s rain.",
      ),
    },
  };
}
