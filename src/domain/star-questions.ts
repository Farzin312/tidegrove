import type { Difficulty, Interaction } from "@/contracts/starfall";

export interface StarQuestion {
  level?: Difficulty;
  interaction?: Interaction;
  prompt: string;
  choices: string[];
  answer: string;
  hint: string;
  explanation: string;
}

export function foundationQuestion(tier: number, seed: number, level: Difficulty = "intermediate"): StarQuestion {
  let state = seed >>> 0;
  const draw = (limit: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return 1 + Math.floor((state / 4294967296) * limit);
  };
  const easy = level === "foundation";
  const hard = level === "synthesis";
  const small = draw(easy ? 4 : 8) + 1;
  const count = draw(easy ? 4 : hard ? 15 : 10) + 1;
  const offset = draw(easy ? 5 : hard ? 20 : 14);
  const total = small * count;
  const variant = draw(3);
  const ask = (prompt: string, answer: number, hint: string, explanation: string): StarQuestion =>
    ({ prompt, answer: String(answer), choices: [], hint, explanation, level });

  switch (tier) {
    case 0:
      if (hard) return ask(`Barnaby needs ${total + offset} lanterns. He hangs ${total} and the wind puts out ${small}. How many still need lighting?`,
        offset + small, "Find how many stayed lit, then compare with the total needed.",
        `${total} − ${small} = ${total - small} still lit. Light ${total + offset} − ${total - small} = ${offset + small} more.`);
      if (variant === 1) return ask(`The pier needs ${count + offset} lights. ${count} are lit. How many are dark?`, offset,
        "Take the lit lanterns away from the total.", `${count + offset} − ${count} = ${offset} unlit lanterns.`);
      if (variant === 2) return ask(`${count} fireflies land, then ${small} more. How many glow together?`, count + small,
        "Combine both swarms.", `${count} + ${small} = ${count + small} fireflies.`);
      return ask(`${offset + small} − □ = ${small}. What is missing?`, offset,
        "Subtract what is left from what you had.", `${offset + small} − ${small} = ${offset}.`);
    case 1:
      if (hard) return ask(`Pip packs ${total} flowers into bunches of ${small}. Each bunch needs ${offset} bells. How many bells in all?`,
        count * offset, "Work out the number of bunches first.", `${total} ÷ ${small} = ${count} bunches. Use ${count} × ${offset} = ${count * offset} bells.`);
      if (variant === 1) return ask(`Split ${total} moonstones equally among ${count} boats. How many per boat?`, small,
        "Divide the stones by the number of boats.", `${total} ÷ ${count} = ${small} stones per boat.`);
      return ask(`There are ${count} arches, each with ${small} bells. How many bells?`, total,
        "Each arch adds the same number of bells.", `${count} × ${small} = ${total} bells.`);
    case 2: {
      const parts = draw(small - 1);
      if (hard) return ask(`The moths drank ${parts}/${small} of ${total} cups. How many cups remain?`, total - count * parts,
        "Find the fraction left before multiplying.", `Keep ${small - parts}/${small} of ${total}, or ${total - count * parts} cups.`);
      if (variant === 1) return ask(`${small} cups feed ${count} moths. How many cups feed ${count * 3} moths at the same rate?`, small * 3,
        "Find how many times larger the second flock is.", `${count * 3} ÷ ${count} = 3, so use 3 × ${small} = ${small * 3} cups.`);
      return ask(`What is ${parts}/${small} of ${total} petals?`, count * parts,
        "Divide into equal groups using the denominator, then take the numerator's share.",
        `${total} ÷ ${small} = ${count} in each part. Take ${parts} parts: ${count * parts}.`);
    }
    case 3:
      if (hard) return ask(`Balance the ford. ${small + 1}x + ${offset} = x + ${total + offset}. Find x.`, count,
        "Subtract x on each side.", `Remove x and ${offset} from both sides. ${small}x = ${total}, so x = ${count}.`);
      if (variant === 1) return ask(`${small}x − ${offset} = ${total - offset}. Find x.`, count,
        "Add back the constant before dividing.", `${small}x = ${total - offset} + ${offset} = ${total}. Divide by ${small}: x = ${count}.`);
      return ask(`${small}x + ${offset} = ${total + offset}. Find x.`, count,
        "Undo the addition, then the multiplication.", `Subtract ${offset} to get ${small}x = ${total}. Divide by ${small}: x = ${count}.`);
    case 4:
      if (hard) return ask(`The boat crosses ${total} metres at ${small} m/s. Its lantern draws ${offset} watts. How many joules does the crossing use?`,
        offset * count, "Find the crossing time, then multiply by power.", `${total} ÷ ${small} = ${count} seconds. ${offset} W × ${count} s = ${offset * count} J.`);
      if (variant === 1) return ask(`A skiff travels ${total} metres in ${count} seconds at constant speed. Speed in m/s?`, small,
        "Speed is distance divided by elapsed time.", `${total} m ÷ ${count} s = ${small} m/s.`);
      if (variant === 2) return ask(`A lantern uses ${small} watts for ${count} seconds. Energy used in joules?`, total,
        "One watt means one joule per second.", `Energy = power × time = ${small} × ${count} = ${total} J.`);
      return ask(`A wave moves at ${total} m/s with a frequency of ${small} Hz. Wavelength in metres?`, count,
        "One wavelength passes per cycle. Divide speed by cycles per second.", `${total} ÷ ${small} = ${count} metres per cycle.`);
    case 5: {
      if (hard) return ask(`The tower starts at binary ${offset.toString(2)}. Each of ${count} flashes adds ${small}. What is the final decimal reading?`,
        offset + total, "Convert the starting value before applying the loop.", `Binary ${offset.toString(2)} is ${offset}. Add ${count} × ${small} to get ${offset + total}.`);
      const bits = draw(easy ? 3 : 6) + 1;
      if (variant === 1) return ask(`How many distinct patterns can ${bits} independent on/off runes represent?`, 2 ** bits,
        "Each binary rune doubles the number of patterns.", `Two states per rune: 2^${bits} = ${2 ** bits} patterns, including all off.`);
      if (variant === 2) return ask(`Convert binary ${(total + offset).toString(2)} to decimal.`, total + offset,
        "From right to left the columns are worth 1, 2, 4, 8 and so on.",
        `Add the lit columns: ${[...(total + offset).toString(2)].reverse().flatMap((digit, index) => digit === "1" ? [2 ** index] : []).join(" + ")} = ${total + offset}.`);
      return ask(`Start at ${offset}. A loop adds ${small} exactly ${count} times. What is the final value?`, offset + total,
        "Multiply the increment by the iterations, then include the initial value.", `${offset} + ${small} × ${count} = ${offset + total}.`);
    }
    default: throw new RangeError("Unknown foundation tier.");
  }
}
