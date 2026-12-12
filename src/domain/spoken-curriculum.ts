/**
 * Audio-only spoken curriculum and task generators for all nine Starfall campaign skills.
 *
 * Every task is generated freshly here (never copied from live game turns, duels or Starfall saves),
 * stays brief and intelligible in pure audio without screens, and produces an integer answer in 0..100.
 */
import { randomBytes, randomInt } from "node:crypto";
import type { SpokenTopic } from "@/contracts/spoken-study";

export type SpokenKind =
  | "join" | "missing" | "blown"
  | "offer" | "total" | "reserved"
  | "bells_group" | "bells_share" | "bells_extra"
  | "wings_fraction" | "wings_left" | "wings_ratio"
  | "crown_add" | "crown_sub" | "crown_both"
  | "tides_speed" | "tides_energy" | "tides_wave"
  | "stars_binary" | "stars_patterns" | "stars_loop"
  | "gears_slow" | "gears_fast" | "gears_teeth"
  | "program_trace" | "program_clamp" | "program_wrap" | "program_reverse";

export interface SpokenTask {
  id: string;
  topic: SpokenTopic;
  kind: SpokenKind;
  prompt: string;
  hint: string;
  explain: string;
  answer: number;
}

export const SPOKEN_LESSONS: Readonly<Record<SpokenTopic, string>> = {
  pier: "Adding joins two groups. Six boats and three more make nine. Subtracting finds what is missing. "
    + "If ten lanterns belong on the pier and seven shine, ten take away seven leaves three to light. "
    + "Check by putting the parts back together. Seven plus three makes ten.",
  keeper: "Barnaby keeps one seat for Nell on every ferry. With twelve seats and eight travellers, "
    + "take away the eight travellers, then one more for Nell. That leaves three seats to offer. "
    + "Check backwards. Three plus one plus eight fills all twelve seats.",
  bells: "Pip reads Nell's seed orders by grouping. Four stems with three bellflowers each make four times three, which is twelve. "
    + "Sharing reverses that. Splitting twelve stems equally into three bundles puts four in each bundle. "
    + "Check division by multiplying back.",
  wings: "Pip mixes lily nectar for the moths using fractions and ratios. To find two thirds of twelve drops, "
    + "divide twelve into three equal parts to get four, then take two parts for eight. "
    + "For a steady ratio, doubling the moths means doubling the cups of nectar too.",
  crown: "Bramble keeps the ford level by treating each spell like a balance scale. If three equal white stones plus two pebbles balance fourteen, "
    + "take two off both sides so three stones balance twelve. Divide by three, and one stone weighs four. "
    + "Check by putting four back into the start.",
  tides: "Barnaby times the low-tide crossing with speed, energy and waves. Speed is distance divided by time, so twelve metres in four seconds is three metres per second. "
    + "Energy is watts times seconds. Wavelength is wave speed divided by waves each second.",
  stars: "Bramble reads the uphill lantern flashes using binary places and repeated loops. From right to left, four lamps are worth one, two, four and eight. "
    + "Each extra on-off switch doubles the number of signal patterns. "
    + "For a loop, multiply the step by the repeats, then add the starting value.",
  gears: "Pip repairs the old mill using gear ratios. Output speed equals input speed times driver teeth, divided by follower teeth. "
    + "When a twelve-tooth driver turns a twenty-four-tooth follower, the bigger follower turns half as fast. "
    + "A bigger driver speeds things up. A bigger follower slows the lens down.",
  program: "Bramble teaches the lighthouse tower to turn a reading into a light signal, one step at a time. "
    + "Each step feeds its result into the next. Starting with two, add one to get three, then multiply by three to get nine. "
    + "A floor rule like never below zero stops negative results, and a dial wraps back to zero.",
};

export const SPOKEN_TRICKY: Readonly<Record<SpokenKind, string>> = {
  join: "counting on from the bigger number",
  missing: "counting up to find what is missing",
  blown: "taking away the lanterns that went out",
  offer: "remembering Nell's seat",
  total: "adding every part back into the total",
  reserved: "taking away the seats kept for friends",
  bells_group: "multiplying equal groups of bellflowers",
  bells_share: "sharing a total into equal seed packets",
  bells_extra: "multiplying the bundles before adding loose stems",
  wings_fraction: "dividing into equal parts before taking the share",
  wings_left: "finding how many lilies are still closed",
  wings_ratio: "scaling both sides of a ratio by the same factor",
  crown_add: "taking off the loose pebbles before dividing",
  crown_sub: "adding back the lifted pebbles before dividing",
  crown_both: "removing one stone from both sides of the balance",
  tides_speed: "dividing distance by time to find speed",
  tides_energy: "multiplying watts by seconds to find energy",
  tides_wave: "dividing wave speed by waves per second",
  stars_binary: "adding the place values of the lit lamps",
  stars_patterns: "doubling the patterns for each switch",
  stars_loop: "multiplying the step by the flashes before adding the start",
  gears_slow: "slowing speed when the follower has more teeth",
  gears_fast: "speeding up when the driver has more teeth",
  gears_teeth: "matching the follower teeth to the slower lens speed",
  program_trace: "running each tower step in order",
  program_clamp: "checking whether the floor rule holds the output at zero",
  program_wrap: "wrapping around the tower's signal dial",
  program_reverse: "undoing the tower's steps in reverse order",
};

export const SPOKEN_KINDS: Readonly<Record<SpokenTopic, readonly SpokenKind[]>> = {
  pier: ["join", "missing", "blown"],
  keeper: ["offer", "total", "reserved"],
  bells: ["bells_group", "bells_share", "bells_extra"],
  wings: ["wings_fraction", "wings_left", "wings_ratio"],
  crown: ["crown_add", "crown_sub", "crown_both"],
  tides: ["tides_speed", "tides_energy", "tides_wave"],
  stars: ["stars_binary", "stars_patterns", "stars_loop"],
  gears: ["gears_slow", "gears_fast", "gears_teeth"],
  program: ["program_trace", "program_clamp", "program_wrap", "program_reverse"],
};

const between = (low: number, high: number) => randomInt(low, high + 1);
const pick = <T>(items: readonly T[]): T => items[randomInt(items.length)];

const FRACTIONS = [
  { num: 1, den: 3, word: "one third" },
  { num: 2, den: 3, word: "two thirds" },
  { num: 1, den: 4, word: "one quarter" },
  { num: 3, den: 4, word: "three quarters" },
  { num: 2, den: 5, word: "two fifths" },
  { num: 3, den: 5, word: "three fifths" },
  { num: 4, den: 5, word: "four fifths" },
] as const;

const SLOW_GEAR_PAIRS: ReadonlyArray<readonly [number, number, number, number, string]> = [
  [12, 24, 1, 2, "one half"],
  [12, 36, 1, 3, "one third"],
  [18, 36, 1, 2, "one half"],
  [24, 36, 2, 3, "two thirds"],
];

const FAST_GEAR_PAIRS: ReadonlyArray<readonly [number, number, number, number]> = [
  [24, 12, 2, 1],
  [36, 12, 3, 1],
  [36, 18, 2, 1],
  [36, 24, 3, 2],
];

const BINARY_VALUES = [3, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15] as const;

function chooseKind(topic: SpokenTopic, index: number, recentKinds: readonly SpokenKind[]): SpokenKind {
  const kinds = SPOKEN_KINDS[topic];
  const last = recentKinds.at(-1);
  const unseen = kinds.filter((k) => !recentKinds.includes(k));
  if (unseen.length > 0) return pick(unseen);
  const nonRepeat = kinds.filter((k) => k !== last);
  if (nonRepeat.length > 0) return pick(nonRepeat);
  return kinds[index % kinds.length];
}

export function makeSpokenTask(topic: SpokenTopic, index: number, recentKinds: readonly SpokenKind[] = []): SpokenTask {
  const kind = chooseKind(topic, index, recentKinds);
  const id = "spk_" + randomBytes(6).toString("hex");
  const base = { id, topic, kind };

  switch (kind) {
    // 1. Lantern Pier
    case "join": {
      const a = between(3, 12), b = between(2, 9), sum = a + b;
      return {
        ...base, answer: sum,
        prompt: `${a} boats are home and ${b} more come in. How many boats are home now?`,
        hint: `Start at ${a} and count on ${b} more.`,
        explain: `${a} plus ${b} makes ${sum}. Check it backwards. ${sum} take away ${b} is ${a}.`,
      };
    }
    case "missing": {
      const total = between(6, 15), lit = between(2, total - 1), gap = total - lit;
      return {
        ...base, answer: gap,
        prompt: `Barnaby needs ${total} lanterns lit. ${lit} are already shining. How many more need lighting?`,
        hint: `Start at ${lit} and count up until you reach ${total}.`,
        explain: `${total} take away ${lit} is ${gap}. Check it. ${lit} plus ${gap} makes ${total}.`,
      };
    }
    case "blown": {
      const total = between(7, 16), out = between(2, total - 2), left = total - out;
      return {
        ...base, answer: left,
        prompt: `${total} lanterns hang on the pier. The wind blows out ${out}. How many are still shining?`,
        hint: `Start at ${total} and count back ${out}.`,
        explain: `${total} take away ${out} leaves ${left}. Check it. ${left} plus ${out} makes ${total}.`,
      };
    }

    // 2. Bellkeeper
    case "offer": {
      const seats = between(6, 14), riders = between(2, seats - 2), free = seats - riders - 1;
      return {
        ...base, answer: free,
        prompt: `The ferry has ${seats} seats. ${riders} travellers sit down, and one seat is kept for Nell. How many seats are left to offer?`,
        hint: `Take away the ${riders} travellers first. Then take away one more for Nell.`,
        explain: `${seats} take away ${riders} is ${seats - riders}. One more for Nell leaves ${free}. Check it. ${free} plus 1 plus ${riders} fills all ${seats} seats.`,
      };
    }
    case "total": {
      const riders = between(2, 9), empty = between(1, 5), seats = riders + 1 + empty;
      return {
        ...base, answer: seats,
        prompt: `${riders} travellers are sitting, one seat is kept for Nell, and ${empty === 1 ? "1 seat is empty" : empty + " seats are empty"}. How many seats does the ferry have in all?`,
        hint: "Add the travellers, Nell's seat and the empty seats together.",
        explain: `${riders} plus 1 plus ${empty} makes ${seats}. Check it. ${seats} take away ${riders} take away 1 leaves ${empty} empty.`,
      };
    }
    case "reserved": {
      const seats = between(9, 16), kept = between(2, 3), riders = between(2, seats - kept - 1), free = seats - kept - riders;
      return {
        ...base, answer: free,
        prompt: `The ferry has ${seats} seats. ${kept} are kept for friends running late, and ${riders} travellers sit down. How many seats are still free?`,
        hint: `Take away the ${kept} kept seats, then the ${riders} travellers.`,
        explain: `${seats} take away ${kept} is ${seats - kept}, and take away ${riders} leaves ${free}. Check it. ${free} plus ${kept} plus ${riders} makes ${seats}.`,
      };
    }

    // 3. Under the Bellflowers (Pip)
    case "bells_group": {
      const stems = between(3, 9), bells = between(2, 8), total = stems * bells;
      return {
        ...base, answer: total,
        prompt: `Nell ordered ${stems} bellflower stems from Pip, with ${bells} bells on each stem. How many bells is that in all?`,
        hint: `Multiply ${stems} stems by ${bells} bells on each.`,
        explain: `${stems} times ${bells} makes ${total}. Check it. ${total} divided by ${stems} is ${bells} bells on each stem.`,
      };
    }
    case "bells_share": {
      const packets = between(2, 8), each = between(3, 9), total = packets * each;
      return {
        ...base, answer: each,
        prompt: `Pip shares ${total} pressed white flowers equally into ${packets} seed packets for the greenhouse. How many flowers go in each packet?`,
        hint: `Think what number times ${packets} makes ${total}.`,
        explain: `${total} divided by ${packets} is ${each}. Check it. ${packets} packets times ${each} flowers makes ${total}.`,
      };
    }
    case "bells_extra": {
      const bundles = between(2, 7), per = between(3, 8), loose = between(1, 6), total = bundles * per + loose;
      return {
        ...base, answer: total,
        prompt: `Pip ties ${bundles} bundles with ${per} bellflower stems each, and finds ${loose} loose ${loose === 1 ? "stem" : "stems"} in the paper wrapping. How many stems in all?`,
        hint: `Multiply ${bundles} by ${per} for the bundles first, then add the ${loose} loose ${loose === 1 ? "stem" : "stems"}.`,
        explain: `${bundles} times ${per} is ${bundles * per}, plus ${loose} makes ${total}. Check it. ${total} take away ${loose} is ${bundles * per}, which makes ${bundles} bundles of ${per}.`,
      };
    }

    // 4. A Garden in Exile (Pip & Nectar Moths)
    case "wings_fraction": {
      const frac = pick(FRACTIONS);
      const unit = between(2, 8), total = frac.den * unit, share = frac.num * unit;
      return {
        ...base, answer: share,
        prompt: `Pip mixes ${total} drops of lily nectar, and the moths drink ${frac.word} of it. How many drops did they drink?`,
        hint: `Divide ${total} into ${frac.den} equal parts first.${frac.num > 1 ? ` Then take ${frac.num} of those parts.` : ""}`,
        explain: `${total} divided by ${frac.den} is ${unit} per part.${frac.num > 1 ? ` Taking ${frac.num} parts gives ${share}.` : ""} Check it. ${frac.den} parts of ${unit} makes ${total} drops.`,
      };
    }
    case "wings_left": {
      const frac = pick(FRACTIONS);
      const unit = between(2, 7), total = frac.den * unit, opened = frac.num * unit, closed = total - opened;
      return {
        ...base, answer: closed,
        prompt: `Pip sets ${total} far-shore lilies in the glasshouse. By sunrise, ${frac.word} of them have opened. How many lilies are still closed?`,
        hint: `Find ${frac.word} of ${total} by dividing by ${frac.den}${frac.num > 1 ? ` and multiplying by ${frac.num}` : ""}, then take that away from ${total}.`,
        explain: `${frac.word} of ${total} is ${opened} open lilies. ${total} take away ${opened} leaves ${closed} still closed. Check it. ${opened} plus ${closed} makes all ${total} lilies.`,
      };
    }
    case "wings_ratio": {
      const cups = between(2, 6);
      let moths = between(2, 7);
      if (moths === cups) moths = cups === 7 ? 5 : cups + 1;
      const scale = between(2, 5), needed = cups * scale;
      return {
        ...base, answer: needed,
        prompt: `In the glasshouse, ${cups} cups of nectar feed ${moths} moths. At the same rate, how many cups does Pip need for ${moths * scale} moths?`,
        hint: `Find how many times larger ${moths * scale} is than ${moths}, then multiply ${cups} by that same number.`,
        explain: `${moths * scale} divided by ${moths} is ${scale}, so multiply ${cups} by ${scale} to get ${needed} cups. Check it. ${needed} divided by ${scale} returns to ${cups} cups for ${moths} moths.`,
      };
    }

    // 5. The Keeper of the Ford (Bramble & Crown Stag)
    case "crown_add": {
      const a = between(2, 5), x = between(2, 12), b = between(2, 12), total = a * x + b;
      return {
        ...base, answer: x,
        prompt: `At the ford, ${a} equal white stones plus ${b} loose pebbles balance ${total}. How much does one white stone weigh?`,
        hint: `Take the ${b} pebbles off both sides first, then divide by ${a}.`,
        explain: `${total} take away ${b} leaves ${a * x} for ${a} stones. Divide by ${a} to get ${x}. Check it. ${a} times ${x} plus ${b} balances ${total}.`,
      };
    }
    case "crown_sub": {
      const a = between(2, 5), x = between(3, 12), b = between(2, Math.min(10, a * x - 2)), target = a * x - b;
      return {
        ...base, answer: x,
        prompt: `Bramble places ${a} equal stones on the ford scale, then lifts off ${b} pebbles so it balances ${target}. What is the weight of one stone?`,
        hint: `Add the ${b} lifted pebbles back to ${target} first, then divide by ${a}.`,
        explain: `${target} plus ${b} is ${a * x} for ${a} stones. Divide by ${a} to get ${x}. Check it. ${a} times ${x} take away ${b} is ${target}.`,
      };
    }
    case "crown_both": {
      const a = between(2, 5), x = between(2, 11), diff = a * x;
      return {
        ...base, answer: x,
        prompt: `The Crown Stag balances ${a + 1} equal white stones on one bank against one stone plus ${diff} pebbles on the other. How much does one stone weigh?`,
        hint: `Take one stone away from both banks, then divide ${diff} by the stones left.`,
        explain: `Taking one stone off both banks leaves ${a} stones balancing ${diff}. ${diff} divided by ${a} is ${x}. Check it. ${a + 1} times ${x} is ${(a + 1) * x}, and ${x} plus ${diff} is also ${(a + 1) * x}.`,
      };
    }

    // 6. The Crossing That Failed (Barnaby & Ripple Moth)
    case "tides_speed": {
      const speed = between(2, 10), time = between(2, 8), dist = speed * time;
      return {
        ...base, answer: speed,
        prompt: `During the quiet low tide, Barnaby's skiff crosses ${dist} metres in ${time} seconds. What is its speed in metres per second?`,
        hint: `Speed is distance divided by time. Divide ${dist} by ${time}.`,
        explain: `${dist} metres divided by ${time} seconds is ${speed} metres per second. Check it. ${speed} times ${time} covers ${dist} metres.`,
      };
    }
    case "tides_energy": {
      const watts = between(2, 9), secs = between(3, 10), energy = watts * secs;
      return {
        ...base, answer: energy,
        prompt: `Barnaby's bow lantern draws ${watts} watts for ${secs} seconds across the channel. How many joules of energy does it use?`,
        hint: `Energy in joules is power in watts times time in seconds.`,
        explain: `${watts} watts times ${secs} seconds uses ${energy} joules. Check it. ${energy} divided by ${secs} seconds is ${watts} watts.`,
      };
    }
    case "tides_wave": {
      const length = between(2, 10), freq = between(2, 6), waveSpeed = length * freq;
      return {
        ...base, answer: length,
        prompt: `A ripple moves across the lake at ${waveSpeed} metres per second, and ${freq} waves pass the pier wall each second. How many metres long is one wave?`,
        hint: `Wavelength is wave speed divided by waves each second. Divide ${waveSpeed} by ${freq}.`,
        explain: `${waveSpeed} divided by ${freq} gives ${length} metres per wave. Check it. ${freq} waves of ${length} metres travel ${waveSpeed} metres each second.`,
      };
    }

    // 7. What the Keeper Erased (Bramble & Astral Stag)
    case "stars_binary": {
      const value = pick(BINARY_VALUES);
      const places = value >= 8 ? [8, 4, 2, 1] : [4, 2, 1];
      const states = places.map((place) => ((value & place) !== 0 ? "lit" : "dark"));
      const litValues = places.filter((place) => (value & place) !== 0);
      const placeWords = places.length === 4 ? "eight, four, two and one" : "four, two and one";
      return {
        ...base, answer: value,
        prompt: `From left to right, the uphill lamps are ${states.join(", ")}. With places ${placeWords}, what number is that signal?`,
        hint: `Add only the lit place values from ${placeWords}.`,
        explain: `The lit places are ${litValues.join(" plus ")}, which makes ${value}. Check it. Reading ${placeWords} gives ${states.join(", ")} for ${value}.`,
      };
    }
    case "stars_patterns": {
      const bits = between(2, 6), patterns = 2 ** bits;
      return {
        ...base, answer: patterns,
        prompt: `Bramble wires ${bits} lantern switches on the ridge, each either on or off. How many different signal patterns can they make, including all off?`,
        hint: `Start at one and double it ${bits} times, once for each switch.`,
        explain: `Start with one pattern. Doubling it ${bits} times gives ${patterns} patterns. Check it. Half of ${patterns} is ${patterns / 2} with the first switch off, and ${patterns / 2} with it on.`,
      };
    }
    case "stars_loop": {
      const start = between(3, 18), step = between(2, 7), reps = between(2, 6), total = start + step * reps;
      return {
        ...base, answer: total,
        prompt: `Bramble's chart tally starts at ${start}. A steady loop adds ${step} for each of ${reps} flashes from the hill. What is the final tally?`,
        hint: `Multiply ${step} by ${reps} flashes first, then add the starting ${start}.`,
        explain: `${reps} flashes of ${step} add ${step * reps}, and ${start} plus ${step * reps} makes ${total}. Check it. ${total} take away ${start} is ${step * reps}, which is ${reps} groups of ${step}.`,
      };
    }

    // 8. The Mill That Runs Backwards (Pip & Clockwork Stag)
    case "gears_slow": {
      const [driver, follower, num, den, fractionWord] = pick(SLOW_GEAR_PAIRS);
      const unit = between(3, 12), rpm = unit * den, output = unit * num;
      return {
        ...base, answer: output,
        prompt: `Pip's mill shaft turns at ${rpm} turns per minute. A ${driver}-tooth driver turns a ${follower}-tooth follower. How many turns per minute does the lens shaft make?`,
        hint: `The follower has more teeth, so it slows down. Multiply ${rpm} by ${driver}, then divide by ${follower}.`,
        explain: `${driver} over ${follower} reduces speed to ${fractionWord}. ${rpm} times ${driver} divided by ${follower} is ${output} turns per minute. Check it. ${output} times ${follower} equals ${rpm} times ${driver}, both ${output * follower}.`,
      };
    }
    case "gears_fast": {
      const [driver, follower, num, den] = pick(FAST_GEAR_PAIRS);
      const unit = between(2, 10), rpm = unit * den, output = unit * num;
      return {
        ...base, answer: output,
        prompt: `The old waterwheel turns at ${rpm} turns per minute. A ${driver}-tooth driver turns a smaller ${follower}-tooth follower. How many turns per minute does the follower make?`,
        hint: `The driver has more teeth, so the follower speeds up. Multiply ${rpm} by ${driver}, then divide by ${follower}.`,
        explain: `${rpm} times ${driver} divided by ${follower} gives ${output} turns per minute. Check it. ${output} times ${follower} equals ${rpm} times ${driver}, both ${output * follower}.`,
      };
    }
    case "gears_teeth": {
      const [driver, mult] = pick([[12, 2], [12, 3], [12, 4], [18, 2]] as const);
      const target = between(4, 12), rpm = target * mult, follower = driver * mult;
      return {
        ...base, answer: follower,
        prompt: `The mill turns at ${rpm} turns per minute, and Pip wants to slow the lens down to ${target} turns per minute. With a ${driver}-tooth driver, how many teeth does the follower need?`,
        hint: `Find how many times slower ${target} is than ${rpm}, then make the follower that many times bigger than ${driver}.`,
        explain: `${rpm} divided by ${target} is ${mult}, so the follower needs ${mult} times ${driver}, which is ${follower} teeth. Check it. ${rpm} times ${driver} divided by ${follower} slows the lens to ${target}.`,
      };
    }

    // 9. A Letter Made of Light (Bramble & Cipher Stag)
    case "program_trace": {
      if (randomInt(2) === 0) {
        const input = between(2, 12), factor = between(2, 4), offset = between(1, 9);
        const mid = input * factor, output = mid + offset;
        return {
          ...base, answer: output,
          prompt: `The lighthouse sensor reads ${input}. Bramble's rule multiplies by ${factor}, then adds ${offset}. What number does the tower send out?`,
          hint: `Run the steps in order. Multiply ${input} by ${factor} first, then add ${offset}.`,
          explain: `${input} times ${factor} is ${mid}, then plus ${offset} gives ${output}. Check it. ${output} take away ${offset} is ${mid}, and ${mid} divided by ${factor} returns to ${input}.`,
        };
      }
      const input = between(2, 10), offset = between(1, 7), factor = between(2, 4);
      const mid = input + offset, output = mid * factor;
      return {
        ...base, answer: output,
        prompt: `The lighthouse sensor reads ${input}. Bramble's rule adds ${offset}, then multiplies the result by ${factor}. What number does the tower send out?`,
        hint: `Finish step one first: add ${offset} to ${input}, then multiply that total by ${factor}.`,
        explain: `${input} plus ${offset} is ${mid}, then times ${factor} gives ${output}. Check it. ${output} divided by ${factor} is ${mid}, and ${mid} take away ${offset} returns to ${input}.`,
      };
    }
    case "program_clamp": {
      const bias = between(4, 12);
      const drop = randomInt(2) === 0;
      const input = drop ? between(1, bias - 1) : between(bias + 1, bias + 14);
      const output = Math.max(0, input - bias);
      return {
        ...base, answer: output,
        prompt: `The tower sensor reads ${input}. Bramble's relay subtracts ${bias}, and never sends a number below zero. What number does the tower send out?`,
        hint: `Subtract ${bias} from ${input}. If that drops below zero, hold it at zero.`,
        explain: drop
          ? `${input} take away ${bias} drops below zero, so the floor rule holds it at 0. Check it. Since ${input} is smaller than ${bias}, the tower sends 0.`
          : `${input} take away ${bias} is ${output}, which stays above zero. Check it. ${output} plus ${bias} returns to ${input}.`,
      };
    }
    case "program_wrap": {
      const dial = between(5, 9), start = between(1, dial - 1);
      const step = between(Math.max(3, dial - start), dial + 5);
      const rawSum = start + step, landed = rawSum % dial, fullTurns = Math.floor(rawSum / dial);
      return {
        ...base, answer: landed,
        prompt: `The tower dial runs from zero to ${dial - 1}, wrapping back to zero after ${dial - 1}. Start at ${start} and advance ${step} steps. What number does it land on?`,
        hint: `Add ${start} and ${step}, then take the remainder after dividing by ${dial}.`,
        explain: `${start} plus ${step} is ${rawSum}. Dividing by ${dial} leaves a remainder of ${landed}. Check it. ${fullTurns * dial} steps return to zero, plus ${landed} lands on ${landed}.`,
      };
    }
    case "program_reverse": {
      const x = between(2, 12), factor = between(2, 4), offset = between(1, 9), output = x * factor + offset;
      return {
        ...base, answer: x,
        prompt: `Bramble's cipher multiplies a sensor reading by ${factor}, then adds ${offset}. The tower sent out ${output}. What reading went in?`,
        hint: `Work backwards from ${output}. Undo the plus ${offset} first, then divide by ${factor}.`,
        explain: `${output} take away ${offset} is ${x * factor}. Divide by ${factor} to get ${x}. Check it. ${x} times ${factor} plus ${offset} sends out ${output}.`,
      };
    }
  }
}
