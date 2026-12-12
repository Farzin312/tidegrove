import type { Difficulty } from "@/contracts/starfall";
import type { FerryBoard } from "@/contracts/lantern-pier";
import type { StarQuestion } from "./star-questions";

/** Reuse the same part-whole relationship across physical lights, a ledger and a mechanical counter. */
export function pierProblem(stage: "pier" | "keeper", solved: number, seed: number, level: Difficulty): StarQuestion {
  const range = level === "foundation" ? 4 : level === "intermediate" ? 7 : 10;
  const people = 2 + seed % range;
  const open = 1 + Math.floor(seed / 11) % range;
  const reserve = level === "synthesis" ? 2 : 1;
  const problem = (interaction: FerryBoard, prompt: string, answer: number, hint: string, explanation: string): StarQuestion =>
    ({ interaction, prompt, answer: String(answer), choices: [], level, hint, explanation });

  if (stage === "pier") {
    const total = people + open;
    if (solved % 2 === 1) {
      const lost = level === "synthesis" ? 1 + seed % (people - 1) : 0;
      return problem({ kind: "ferry", mode: "join", total, occupied: people, reserved: lost },
        `${people} lamps glow on the pier. ${open} more ${open === 1 ? "lights" : "light"} up.${lost ? " The wind puts out " + lost + "." : ""} How many shine now?`,
        total - lost, "Join both groups. Take away any lights the wind put out.",
        `${people} + ${open} = ${total}.${lost ? " After the gust, " + total + " − " + lost + " = " + (total - lost) + "." : ""} The lights form a path through the mist.`);
    }
    const extra = level === "synthesis" ? 1 + seed % people : 0;
    return problem({ kind: "ferry", mode: "lanterns", total: total + extra, occupied: people, reserved: 0 },
      `There are ${total} lamps on the pier.${extra ? " Barnaby hangs " + extra + (extra === 1 ? " more lamp." : " more lamps.") : ""} Only ${people} are lit. How many are dark?`,
      open + extra, "Find how many lamps there are in all. Count on from the number already lit.",
      `${total + extra} − ${people} = ${open + extra} dark ${open + extra === 1 ? "lamp" : "lamps"}. Check by adding them back. ${people} + ${open + extra} = ${total + extra}.`);
  }

  const total = people + open + reserve;
  const seats = reserve === 1 ? "one seat for Nell" : "one seat for Nell and one for the ferryman";
  if (solved === 0) return problem({ kind: "ferry", mode: "seats", total, occupied: people, reserved: reserve },
    `The ferry has ${total} seats. ${people} are taken. Save ${seats}. How many more tickets may Barnaby sell?`,
    open, "Set aside the reserved places as well as the ones already occupied.",
    `${total} − ${people} − ${reserve} = ${open}. Barnaby turns the little sign on Nell’s seat to Reserved.`);
  if (solved === 1) return problem({ kind: "ferry", mode: "seats", total, occupied: open, reserved: reserve },
    `The ferry has ${total} seats. Barnaby has set aside ${seats}. He still has ${open} ${open === 1 ? "ticket" : "tickets"} to sell. How many passengers have already boarded?`,
    people, "Count the unsold and reserved seats together. The rest have passengers.",
    `${total} − (${open} + ${reserve}) = ${people} on board. The ledger balances.`);

  // A constant-offset counter. Demonstrate the same rule at another capacity without showing the setting.
  const withheld = people + reserve;
  return problem({ kind: "ferry", mode: "signal", total, occupied: people, reserved: reserve },
    `Set the ticket machine to subtract the same number from every boat’s capacity. ${people} passengers travel together. Keep ${seats}. What should the machine subtract?`,
    withheld, "The boat can change size. Which places always stay off sale?",
    `Withhold ${people} + ${reserve} = ${withheld} seats. A ${total}-seat boat can sell ${open} ${open === 1 ? "ticket" : "tickets"}. A ${total + 2}-seat boat can sell ${open + 2}. The bell falls quiet.`);
}
