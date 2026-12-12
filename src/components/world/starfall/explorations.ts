import type { CHAPTERS } from "@/contracts/starfall";
import { runProgram, simulateGears, TEETH } from "@/contracts/workshop";

export type ChapterId = (typeof CHAPTERS)[number]["id"];
export type Settings = Record<string, number>;
export interface Knob {
  id: string;
  label: string;
  start: number;
  min?: number;
  max?: number;
  /** Keep the picture possible. Nobody can light more lamps than the pier holds. */
  limit?: (now: Settings) => number;
  options?: readonly number[];
}
export interface Exploration {
  knobs: Knob[];
  wonder: string;
  answer: string;
  read: (now: Settings) => { line: string; detail: string };
}

const many = (count: number, one: string, more = one + "s") => `${count} ${count === 1 ? one : more}`;
export const MILL_SPEED = 24;
/** Bramble’s pouches all weigh the same. The player finds out how much by levelling the pans. */
export const POUCH = 5;
export const LAMP_PLACES = [8, 4, 2, 1];
export const asBits = (value: number) => value.toString(2).padStart(LAMP_PLACES.length, "0");
export const programLines = ({ add, mul, swapped }: Settings) => {
  const lines = ["add " + add, "mul " + mul];
  return swapped ? lines.reverse() : lines;
};

/** Small working models with nothing to get wrong. Each sentence is worked out from the settings on show. */
export const explorations: Record<ChapterId, Exploration> = {
  pier: {
    knobs: [
      { id: "total", label: "Lamps on the pier", min: 1, max: 12, start: 9 },
      { id: "lit", label: "Lamps lit", min: 0, limit: now => now.total, start: 4 },
    ],
    wonder: "Light one more lamp. Which counts change, and which stays put?",
    answer: "Each lamp you light moves from the dark group to the lit group. The total stays put, so lit and dark always join to make it. Take one group from the total and the other is left.",
    read: ({ total, lit }) => ({
      line: `${lit} lit + ${total - lit} dark = ${many(total, "lamp")}`,
      detail: `To find the dark ones, take the lit lamps away: ${total} − ${lit} = ${total - lit}.`,
    }),
  },
  keeper: {
    knobs: [
      { id: "seats", label: "Seats on the boat", min: 3, max: 14, start: 9 },
      { id: "people", label: "Travellers", min: 0, limit: now => now.seats, start: 4 },
      { id: "kept", label: "Seats kept back", min: 0, limit: now => Math.min(2, now.seats - now.people), start: 1 },
    ],
    wonder: "Give the boat one more seat. How many more tickets can Barnaby sell?",
    answer: "One extra seat means one extra ticket when the same people travel and the same seats are kept back. If you shrink the boat too far, watch who still fits.",
    read: ({ seats, people, kept }) => ({
      line: `${seats} − ${people} − ${kept} = ${seats - people - kept} for sale`,
      detail: `${people} + ${kept} = ${many(people + kept, "seat")} off sale. Check: ${seats - people - kept} + ${people + kept} = ${seats}.`,
    }),
  },
  bells: {
    knobs: [
      { id: "stems", label: "Stems", min: 1, max: 6, start: 4 },
      { id: "bells", label: "Bells on each stem", min: 1, max: 6, start: 3 },
    ],
    wonder: "Swap the two numbers. What happens to the total?",
    answer: "The total stays the same. Four stems of 3 and three stems of 4 both use 12 bells. Division starts from that total and asks for one of the two numbers.",
    read: ({ stems, bells }) => ({
      line: `${stems} × ${bells} = ${many(stems * bells, "bell")}`,
      detail: `Share ${many(stems * bells, "bell")} equally over ${many(stems, "stem")}: ${stems * bells} ÷ ${stems} = ${bells} on each.`,
    }),
  },
  wings: {
    knobs: [
      { id: "bands", label: "Equal bands", min: 2, max: 6, start: 3 },
      { id: "filled", label: "Bands filled", min: 0, limit: now => now.bands, start: 2 },
      { id: "spoons", label: "Spoons in each band", min: 1, max: 5, start: 4 },
    ],
    wonder: "Change the spoons in each band. What grows, and what stays the same?",
    answer: "More spoons in every band make a bigger batch. The fraction filled stays the same, so the mixture keeps its taste.",
    read: ({ bands, filled, spoons }) => ({
      line: `${filled}/${bands} of ${bands * spoons} = ${many(filled * spoons, "spoon")}`,
      detail: `One band is ${bands * spoons} ÷ ${bands} = ${spoons}. Filled to empty is ${filled} to ${bands - filled} in bands and ${filled * spoons} to ${(bands - filled) * spoons} in spoons.`,
    }),
  },
  crown: {
    knobs: [
      { id: "pouches", label: "Pouches on the left", min: 1, max: 4, start: 3 },
      { id: "loose", label: "Loose stones on the left", min: 0, max: 6, start: 4 },
      { id: "taken", label: "Stones taken from both pans", min: 0, limit: now => now.loose, start: 0 },
    ],
    wonder: "Take stones from both pans until only pouches are left on one side. What do you know now?",
    answer: "Doing the same to both pans keeps them level. Once the pouches stand alone, share the stones equally among them. That share is x, the weight of one pouch.",
    read: ({ pouches, loose, taken }) => {
      const left = loose - taken;
      const right = pouches * POUCH + left;
      const bag = pouches === 1 ? "x" : pouches + "x";
      return {
        line: left ? `${bag} + ${left} = ${right}` : `${bag} = ${right}`,
        detail: left ? `${taken ? `${many(taken, "stone")} gone from each pan. Still level.` : "The pans are level. x is the weight of one pouch."}`
          : pouches === 1 ? `Only the pouch is left. It weighs ${right} stones.`
          : `Only pouches are left. ${right} ÷ ${pouches} = ${POUCH} stones in each.`,
      };
    },
  },
  tides: {
    knobs: [
      { id: "pace", label: "Metres each second", min: 1, max: 5, start: 3 },
      { id: "seconds", label: "Seconds", min: 0, max: 6, start: 2 },
    ],
    wonder: "Add one second at a time. How far does the skiff move each time?",
    answer: "The same distance every second. That is what a steady rate means. Multiply the rate by the time to get the total. If the trip took more than zero seconds, divide the distance by the time to find the speed.",
    read: ({ pace, seconds }) => ({
      line: `${pace} m/s × ${seconds} s = ${pace * seconds} m`,
      detail: `A lamp works the same way. At ${many(pace, "watt")} for ${many(seconds, "second")} it uses ${many(pace * seconds, "joule")}.`,
    }),
  },
  stars: {
    knobs: [{ id: "value", label: "Number to send", min: 0, max: 15, start: 5 }],
    wonder: "Add 1 a few times. Which lamp changes every time?",
    answer: "The lamp on the right, worth 1. Each lamp to its left is worth twice as much, so one extra lamp doubles the number of patterns. Repeating a small change like “add 1” is a loop.",
    read: ({ value }) => {
      const lit = LAMP_PLACES.filter(place => value & place);
      return {
        line: `${asBits(value)} = ${lit.length > 1 ? lit.join(" + ") + " = " : ""}${value}`,
        detail: `Four lamps make 2 × 2 × 2 × 2 = 16 patterns, from 0 to 15.`,
      };
    },
  },
  gears: {
    knobs: [
      { id: "driver", label: "Driver teeth", options: TEETH, start: 12 },
      { id: "follower", label: "Follower teeth", options: TEETH, start: 24 },
    ],
    wonder: "Swap the big wheel and the small one. What happens to the speed?",
    answer: "Each tooth that passes moves both wheels along by one tooth. A small driver needs several turns to bring a big follower round once, so the follower is slow. Swap them and the ratio flips.",
    read: ({ driver, follower }) => {
      const { output } = simulateGears({ kind: "gears", rpm: MILL_SPEED, shafts: 1, target: MILL_SPEED }, driver + "," + follower);
      return {
        line: `${MILL_SPEED} rpm × ${driver}/${follower} = ${output} rpm`,
        detail: `The follower turns the other way, ${output < MILL_SPEED ? "more slowly" : output > MILL_SPEED ? "faster" : "at the same speed"}.`,
      };
    },
  },
  program: {
    knobs: [
      { id: "input", label: "Sensor reading", min: 0, max: 9, start: 2 },
      { id: "add", label: "Number to add", min: 0, max: 5, start: 1 },
      { id: "mul", label: "Number to multiply by", min: 1, max: 4, start: 3 },
      { id: "swapped", label: "Swap the two lines", options: [0, 1], start: 0 },
    ],
    wonder: "Swap the two lines. Does the same reading still send the same light?",
    answer: "Usually not. Each line works on whatever the line before it left behind, so the order is part of the program. Trying several readings shows you the rule and not just one lucky result.",
    read: now => {
      const { trace } = runProgram(programLines(now).join("\n"), now.input, 2);
      return { line: trace.join(" → "), detail: `${programLines(now).join(", then ")}. The reading ${trace[0]} becomes ${trace[2]}.` };
    },
  },
};

export const opening = (id: ChapterId): Settings => Object.fromEntries(explorations[id].knobs.map(knob => [knob.id, knob.start]));

export const ceiling = (knob: Knob, now: Settings) => knob.limit?.(now) ?? knob.max ?? Math.max(...knob.options ?? [knob.start]);

/** Turn one knob, then bring later ones back into range in the order they depend on each other. */
export function turnKnob(id: ChapterId, now: Settings, key: string, value: number): Settings {
  const next = { ...now, [key]: value };
  for (const knob of explorations[id].knobs) {
    if (!knob.options) next[knob.id] = Math.max(knob.min ?? 0, Math.min(ceiling(knob, next), next[knob.id]));
  }
  return next;
}
