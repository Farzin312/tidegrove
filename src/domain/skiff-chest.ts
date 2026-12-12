import type { SkiffChest, StarCommand, StarProfile, WorksRun } from "@/contracts/starfall";
import { runProgram, simulateGears } from "@/contracts/workshop";
import { DomainError } from "./base";

/** Preserve the first recovered mechanism, even if a later run takes the other passage. */
export function skiffChest(run: Pick<WorksRun, "route" | "design" | "lamps">): SkiffChest {
  const route = run.route!;
  const lamps = run.lamps ?? 4;
  const factor = route === "program" || !run.design ? 2 :
    simulateGears({ kind: "gears", rpm: 1, target: 0, shafts: 1 }, run.design).output;
  const offset = route === "program" ? runProgram(run.design ?? "mul 2\nadd 1", 0, 3).output : 0;
  const extra = 1 + lamps % 4;
  // The three counts increase strictly with the skiff count. All three fit a single dial.
  const skiff = 1 + lamps % Math.floor((9 - offset) / factor);
  const total = extra + offset + skiff * (factor + 2);
  return { route, factor, offset, extra, total, dials: [1, 1, 1], attempts: 0, guided: false, opened: false };
}

type Move = Extract<StarCommand, { action: "dial" | "chest" }>;

export function turnChest(profile: StarProfile, command: Move) {
  const chest = profile.chest;
  if (!chest || !profile.ferryWorks?.[chest.route]) throw new DomainError("INVALID_TURN", 409, "Recover the skiff first.");
  if (chest.opened) throw new DomainError("INVALID_TURN", 409, "The compass is already yours.");
  if (command.action === "dial") {
    chest.dials[command.index] = command.value;
    delete chest.feedback;
    return;
  }
  if (command.move === "hint") {
    chest.guided = true;
    return;
  }
  chest.attempts++;
  const [pier, skiff, tree] = chest.dials;
  if (pier !== skiff + chest.extra) chest.feedback = "Check the gap between Pier and Skiff. Which group has more?";
  else if (tree !== skiff * chest.factor + chest.offset) chest.feedback = "The pier matches. Run the skiff count through your machine to check Tree.";
  else if (pier + skiff + tree !== chest.total) chest.feedback = "Both rules fit. Try a " +
    (pier + skiff + tree > chest.total ? "smaller" : "larger") + " skiff count and rebuild the other two.";
  else {
    delete chest.feedback;
    chest.opened = true;
  }
}
