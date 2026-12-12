import { pulse, type SignalRule } from "@/contracts/instruments";
import type { Difficulty } from "@/contracts/starfall";
import { compose, pick, type Draw, type InstrumentQuestion } from "./instrument-kit";

const reversed = (bits: string) => [...bits].reverse().join("");
const worths = (bits: string) => [...bits].flatMap((bit, index) => bit === "1" ? [2 ** (bits.length - 1 - index)] : []);
const worth = (bits: string) => parseInt(bits, 2);
const places = (lamps: number) => Array.from({ length: lamps }, (_, index) => 2 ** (lamps - 1 - index)).join(", ");
const base = { kind: "instrument", type: "stars" } as const;

function read(level: Difficulty, draw: Draw): InstrumentQuestion {
  const easy = level === "foundation";
  const lamps = easy ? 4 : 5;
  // Two or more lit lamps, so a place value always has to be combined with another.
  const signal = (low: number, high: number, width: number) => {
    const options = Array.from({ length: high - low + 1 }, (_, index) => (low + index).toString(2).padStart(width, "0"))
      .filter(bits => worths(bits).length > 1);
    return pick(draw, options);
  };
  const first = signal(easy ? 3 : 9, easy ? 15 : 31, lamps);
  const value = worth(first);
  if (level === "synthesis") {
    const second = signal(3, 15, lamps);
    const other = worth(second);
    return compose(level, {
      interaction: { ...base, mode: "read", plates: false, flashes: [first, second] }, answer: value + other,
      prompt: `The flashes come in pairs. Bramble’s chart shows ${first}, then ${second}. The two readings add up to a marker stone on the uphill road. Which number is on the stone?`,
      hint: "The lamp on the right is worth 1. Each lamp to its left is worth twice as much. Read one flash at a time.",
      working: `${worths(first).join(" + ")} = ${value}. ${worths(second).join(" + ")} = ${other}. ${value} + ${other} = ${value + other}.`,
      check: `take ${other} from ${value + other} and you’re back at ${value}, which is ${first}.`,
      slips: [
        [value, "That is the first flash. Add the second reading."],
        [other, "That is the second flash. Add the first reading."],
        [worth(reversed(first)) + worth(reversed(second)), "You read the lamps from the wrong end. The lamp on the right is worth 1."],
        [Number(first) + Number(second), "You added these as ordinary decimal numbers. Each place here is worth double the one to its right."],
      ],
    });
  }
  return compose(level, {
    interaction: { ...base, mode: "read", plates: easy, flashes: [first] }, answer: value,
    prompt: easy ? `A light flashes from the hill. Bramble writes down ${first}, with 1 for a lit lamp and 0 for a dark one. Which number is it?`
      : `Bramble kept this flash secret for eleven years. It reads ${first}. What is it as an ordinary number?`,
    hint: easy ? "Add the numbers under the lit lamps. Leave out the dark ones."
      : "The lamp on the right is worth 1. Each lamp to its left is worth twice as much.",
    working: `The places are ${places(lamps)}. The lit ones give ${worths(first).join(" + ")} = ${value}.`,
    check: `the dark lamps are worth ${2 ** lamps - 1 - value}. Lit and dark together make ${2 ** lamps - 1}, the most ${lamps} lamps can show.`,
    slips: [
      [worths(first).length, "That counts the lit lamps. Each place has a different worth."],
      [Number(first), "Those are the lamp positions. Add what each lit lamp is worth."],
      [worth(reversed(first)), "You read the lamps from the wrong end. The lamp on the right is worth 1."],
    ],
  });
}

function send(level: Difficulty, draw: Draw): InstrumentQuestion {
  const easy = level === "foundation";
  const hard = level === "synthesis";
  const lamps = easy ? 4 : 5;
  const start = draw(3, 12);
  const step = draw(3, 12);
  const target = easy ? draw(5, 14) : hard ? start + step : draw(17, 30);
  const bits = target.toString(2);
  const reading = hard ? start.toString(2) : null;
  const gaps = worths(bits);
  return compose(level, {
    interaction: { ...base, mode: "send", lamps, plates: easy, reading }, answer: bits,
    prompt: (hard ? `The hill sends ${reading}. Bramble must send back a number ${step} greater. `
      : `Bramble wants to send the number ${target} up the hill. `) + "Set the lamps. Use 1 for lit and 0 for dark.",
    hint: hard ? "Turn the hill’s signal into an ordinary number and add. Then find the largest lamp that fits."
      : "Start with the largest lamp that fits. Light it, then make what is left with the smaller lamps.",
    working: `${hard ? `${reading} is ${start}, and ${start} + ${step} = ${target}. ` : ""}${target} = ${gaps.join(" + ")}. That lights ${bits}.`,
    check: `the places from the right are worth 1, 2, 4 and so on. The lit ones in ${bits} add back to ${target}.`,
    slips: [
      [Number(reversed(bits.padStart(lamps, "0"))), "Those are the right lamps in mirror order. The lamp worth 1 belongs on the right."],
      ...(hard ? [[Number(reading), `That repeats the hill’s signal. The reply must be ${step} greater.`] as [number, string],
        [Number(step.toString(2)), `That sends ${step}. Add it to the hill’s number first.`] as [number, string]] : []),
      [Number((target - 1).toString(2)), "Those lamps add up to one too few. Check the lamp on the right."],
      [Number((target + 1).toString(2)), "Those lamps add up to one too many. Check the lamp on the right."],
    ],
  });
}

function patterns(level: Difficulty, draw: Draw): InstrumentQuestion {
  const jammed = level === "synthesis";
  const lamps = level === "foundation" ? draw(2, 3) : draw(4, 6);
  const free = jammed ? lamps - 1 : lamps;
  const answer = 2 ** free;
  return compose(level, {
    interaction: { ...base, mode: "patterns", plates: false, lamps, jammed, lines: 8 }, answer,
    prompt: jammed
      ? `The tower has ${lamps} lamps, but the left one has jammed and is always lit. How many different signals can Bramble still send?`
      : `The tower has ${lamps} lamps. Each can be lit or dark, and all dark counts as a signal. How many different signals can Bramble send?`,
    hint: "Find every signal for one lamp, then for two. What happens to the list each time you add a lamp?",
    working: `${free} lamps can change and each has 2 states. ${Array(free).fill(2).join(" × ")} = ${answer}.`,
    check: `one fewer free lamp gives ${answer / 2} signals. Send each with the extra lamp dark, then lit, to make ${answer}.`,
    slips: [
      ...(jammed ? [[2 ** lamps, "That counts signals with the jammed lamp dark. It can’t go dark."] as [number, string]] : []),
      [2 * free, "Adding 2 for each lamp misses the combinations. Each new lamp doubles the whole list."],
      [free * free, "Each lamp has 2 states, so multiply twos. Use one 2 for every lamp that can change."],
      [answer - 1, jammed ? "One signal is missing. Try the one where only the jammed lamp is lit."
        : "One signal is missing. Did you count all the lamps dark?"],
    ],
  });
}

function loop(level: Difficulty, draw: Draw): InstrumentQuestion {
  const easy = level === "foundation";
  const hard = level === "synthesis";
  const rule: SignalRule = hard ? { double: true, add: 1 } : { double: false, add: draw(easy ? 2 : 3, easy ? 4 : 7) };
  const start = draw(easy ? 1 : hard ? 2 : 5, easy ? 4 : hard ? 6 : 12);
  const passes = hard ? draw(3, 4) : draw(easy ? 3 : 4, easy ? 5 : 7);
  const trail = [start];
  for (let index = 0; index < passes; index++) trail.push(pulse(trail[index], rule));
  const answer = trail[passes];
  const bits = start.toString(2);
  // Two pulls show the rule at work. The rest has to be predicted.
  const interaction = { ...base, mode: "loop", plates: easy, lamps: trail[2].toString(2).length, start, rule, pulls: 2 } as const;
  if (hard) return compose(level, {
    interaction, answer,
    prompt: `The signal tower starts at binary ${bits}. Each turn of the loop doubles the reading, then adds 1. What ordinary number does it show after ${passes} turns?`,
    hint: "Convert the first reading. Double before you add on every turn. You can also watch what happens to the lamps.",
    working: `${bits} is ${start}. The loop gives ${trail.join(" → ")}.`,
    check: `in binary each turn puts another 1 on the right. ${bits} becomes ${answer.toString(2)}, which is ${answer}.`,
    slips: [
      [start * 2 ** passes, "That doubles each time but leaves out the 1."],
      [start * 2 ** passes + 1, "The loop adds 1 on every turn as well as doubling."],
      [trail[passes - 1], "That is one turn too early."],
      [pulse(answer, rule), "That is one turn too many."],
    ],
  });
  const shown = easy ? String(start) : `binary ${bits}`;
  return compose(level, {
    interaction, answer,
    prompt: `The signal tower starts at ${shown}. A loop adds ${rule.add} and runs ${passes} times. What ordinary number does the tower show at the end?`,
    hint: easy ? "Pull the crank and watch one turn. How much do all the turns add together?"
      : "Convert the starting reading first. Then find how much all the turns add.",
    working: `${easy ? "" : `${bits} is ${start}. `}${passes} × ${rule.add} = ${passes * rule.add}, and ${start} + ${passes * rule.add} = ${answer}.`,
    check: `follow each turn. ${trail.join(" → ")}.`,
    slips: [
      [passes * rule.add, `That is what the loop adds. The tower started at ${start}.`],
      [trail[1], `That is one turn. The loop runs ${passes} times.`],
      [trail[passes - 1], "That is one turn too early."],
      [answer + rule.add, "That is one turn too many."],
      [(start + rule.add) * passes, `That adds the starting number ${passes} times. The loop only repeats the ${rule.add}.`],
    ],
  });
}

/** Read a flash, answer it, then predict the loop that keeps the tower turning. */
export function signalLamps(stage: number, level: Difficulty, draw: Draw): InstrumentQuestion {
  if (stage === 0) return read(level, draw);
  if (stage === 2) return loop(level, draw);
  return draw(1, 3) === 1 ? patterns(level, draw) : send(level, draw);
}
