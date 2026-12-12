import type { FordBalance, Pan, TideBoard } from "@/contracts/instruments";
import type { Difficulty } from "@/contracts/starfall";
import { compose, many, pick, type Draw, type InstrumentQuestion } from "./instrument-kit";

const pan = (pouches: number, stones: number): Pan => ({ pouches, stones });
const scale = (left: Pan, right: Pan, rest: Partial<FordBalance> = {}): FordBalance =>
  ({ kind: "instrument", type: "crown", left, right, pouch: null, proof: null, ...rest });
const pouches = (amount: number) => many(amount, "pouch", "pouches");
const stones = (amount: number) => many(amount, "stone");

/** Undo a load, level an uneven beam, then meet a lift with its opposite. */
export function fordBalance(stage: number, level: Difficulty, draw: Draw): InstrumentQuestion {
  const easy = level === "foundation";
  const hard = level === "synthesis";
  const each = draw(easy ? 2 : 3, easy ? 6 : 9);
  const more = draw(2, easy ? 3 : 5);
  const shared = hard ? draw(1, 3) : 0;
  const loose = draw(easy ? 1 : 4, easy ? 5 : 12);
  const all = more * each;

  if (stage === 1) {
    const other = easy ? 0 : draw(1, more - 1);
    const heavy = (more - other) * each + loose;
    const small = draw(1, Math.min(heavy - 1, 12));
    const gap = heavy - small;
    const left = pan(more, loose);
    const right = pan(other, small);
    const loads = `The left antler holds ${pouches(more)} and ${stones(loose)}. The right holds ${other ? pouches(other) + " and " : ""}${stones(small)}.`;
    const proof = hard ? pan(draw(2, 4), 0) : null;
    if (proof) proof.stones = proof.pouches * each;
    const known = proof
      ? `Bramble finds that ${pouches(proof.pouches)} weigh the same as ${proof.stones} stones. ${loads}`
      : `Every pouch weighs as much as ${stones(each)}. ${loads}`;
    const extra = more - other;
    return compose(level, {
      interaction: scale(left, right, { pouch: proof ? null : each, proof }), answer: gap,
      prompt: known + " How many stones must you add on the right to calm the stag?",
      hint: proof ? `Use the first weighing to find one pouch. Then compare the two sides.`
        : "Take the same weight from both sides. The beam keeps its tilt, and the difference gets easier to see.",
      working: `${proof ? `${proof.stones} ÷ ${proof.pouches} = ${each} stones per pouch. ` : ""}${other ? `Set aside ${pouches(other)} from each side. ` : ""}The left has ${extra} × ${each} + ${loose} = ${heavy} against ${small}. Add ${heavy} − ${small} = ${gap}.`,
      check: `${small} + ${gap} = ${heavy}, the same as the left.`,
      slips: [
        [heavy, `The right antler already holds ${stones(small)}. How many more does it need?`],
        [extra * each - small, `That misses the ${stones(loose)} beside the pouches.`],
        ...(other ? [[more * each + loose - small, `That misses the ${pouches(other)} on the right.`] as [number, string]] : []),
        [more + loose - other - small, `That counts a pouch as one stone. Each weighs ${each}.`],
      ],
    });
  }

  const lift = stage === 2;
  // Enough stones stay on the right for the lilies to be worth undoing.
  const b = lift ? Math.min(loose, all - 1) : loose;
  const c = lift ? all - b : all + b;
  const left = pan(more + shared, lift ? -b : b);
  const right = pan(shared, c);
  const rightLoad = `${shared ? pouches(shared) + " and " : ""}${stones(c)}`;
  const strip = shared ? `Take ${pouches(shared)} from each side, leaving ${more} on the left. ` : "";
  const total = `${more} pouches balance ${all} stones, and ${all} ÷ ${more} = ${each}.`;
  if (lift) return compose(level, {
    interaction: scale(left, right), answer: each,
    prompt: `${pouches(more + shared)} hang from the stag’s left antler beside ${many(b, "floating lily", "floating lilies")}. Each lily lifts one stone’s weight. They balance ${rightLoad} on the right. How many stones balance one pouch?`,
    hint: "A stone on the left cancels one lily. What must you do on the right to keep the stag level?",
    working: `${strip}Add ${stones(b)} to each side to cancel the lilies. ${total}`,
    check: `${more + shared} × ${each} − ${b} = ${(more + shared) * each - b}${shared ? `, and ${shared} × ${each} + ${c} = ${shared * each + c}` : ", which matches the right"}.`,
    slips: [
      [all, `That is all ${more} pouches together. Share it between them.`],
      [(c - b) / more, "You took the lilies’ weight off the right. Cancelling a lift means adding to both sides."],
      [c / more, "The lilies are still pulling. Cancel them before you share the stones."],
      [(c + b) / (more + shared * 2), "Pouches on opposite sides cancel. Take them from both sides."],
    ],
  });
  return compose(level, {
    interaction: scale(left, right), answer: each,
    prompt: `${pouches(more + shared)} and ${stones(b)} on the stag’s left antler balance ${rightLoad} on the right. Every pouch weighs the same. How many stones balance one pouch?`,
    hint: shared ? "Both antlers hold pouches. Take the same number from each side first." : "Take the loose stones off the left. Do the same on the right, or the ford will tip.",
    working: `${strip}Take ${stones(b)} from each side. ${total}`,
    check: `${more + shared} × ${each} + ${b} = ${(more + shared) * each + b}${shared ? `, and ${shared} × ${each} + ${c} = ${shared * each + c}` : ", which matches the right"}.`,
    slips: [
      [all, `That is all ${more} pouches together. Share it between them.`],
      [(c + b) / more, `You added the ${stones(b)} to the right. Take them from both sides instead.`],
      [c / more, `The ${stones(b)} on the left ${b === 1 ? "is" : "are"} still in the way. Remove ${b === 1 ? "it" : "them"} from both sides before sharing.`],
      [(c - b) / (more + shared * 2), "Pouches on opposite sides cancel. Take them from both sides."],
    ],
  });
}

const tide = (mode: TideBoard["mode"], parts: Partial<TideBoard>): TideBoard =>
  ({ kind: "instrument", type: "tides", mode, pace: null, current: 0, distance: null, watts: null, stored: null, spacing: null, clear: 2, ...parts });

/** Whole-second crest trains where the wavelength is not simply the wave speed. */
const swells = [3, 4, 5, 6, 8].flatMap(spacing => [2, 3, 4, 5, 6].flatMap(pace =>
  [2, 3, 4, 5, 6].map(crests => ({ spacing, pace, crests, seconds: spacing * crests / pace }))))
  .filter(item => Number.isInteger(item.seconds) && item.seconds >= 4 && item.seconds <= 15 && item.spacing !== item.pace);

/** Time the crossing, budget the lantern, then read the waves that turned Barnaby back. */
export function tideBoard(stage: number, level: Difficulty, draw: Draw): InstrumentQuestion {
  const easy = level === "foundation";
  const hard = level === "synthesis";
  const pace = draw(2, easy ? 5 : 6);
  const time = draw(easy ? 3 : 4, easy ? 6 : 9);

  if (stage === 0) {
    if (easy) return compose(level, {
      interaction: tide("crossing", { distance: pace * time, clear: time - 1 }), answer: pace,
      prompt: `Barnaby’s skiff crosses ${pace * time} metres in ${time} seconds at a steady pace. How many metres does it cover each second?`,
      hint: `Try a pace and watch the skiff. Would it reach the landing on second ${time}?`,
      working: `${pace * time} m ÷ ${time} s = ${pace} m/s.`,
      check: `${pace} metres every second for ${time} seconds is ${pace * time} metres.`,
      slips: [
        [pace * time - time, "Subtracting mixes metres with seconds. Share the metres equally between the seconds."],
        [pace * time * time, "That is much further than the landing. Divide the distance by the time."],
        [time, `That is the number of seconds. How many of the ${pace * time} metres fit into each one?`],
      ],
    });
    if (hard) {
      const current = draw(1, 4);
      const ground = draw(2, 4);
      const distance = ground * time;
      return compose(level, {
        interaction: tide("crossing", { distance, pace: ground + current, current }), answer: time,
        prompt: `On the night of the storm Barnaby rowed at ${ground + current} m/s through the water. The current pushed straight back at ${current} m/s. How many seconds would he need to cross ${distance} metres?`,
        hint: "Rowing moves the skiff forward and the current takes some of that away. How far does it really get in one second?",
        working: `${ground + current} − ${current} = ${ground} m/s over the lake bed. ${distance} ÷ ${ground} = ${time} s.`,
        check: `in ${time} s he rows ${(ground + current) * time} m and drifts back ${current * time} m. That leaves ${distance} m.`,
        slips: [
          [distance / (ground + current), "That would be right in still water. The current takes away some of each second’s progress."],
          [distance / (ground + current * 2), "You added the current. It pushes against the skiff."],
          [ground + current, "That is his rowing speed. Take off the current, then find the time."],
          [ground, "That is his real speed in m/s. How many seconds do the metres take at that speed?"],
        ],
      });
    }
    const spare = draw(2, 9);
    return compose(level, {
      interaction: tide("crossing", { distance: pace * time, pace }), answer: spare,
      prompt: `The water will stay quiet for ${time + spare} seconds. Barnaby must cross ${pace * time} metres at ${pace} m/s. How many quiet seconds will be left when he lands?`,
      hint: "Find how long the crossing takes. Then compare it with the quiet water.",
      working: `${pace * time} m ÷ ${pace} m/s = ${time} s. ${time + spare} − ${time} = ${spare} s to spare.`,
      check: `${time} s rowing + ${spare} s spare = ${time + spare} s of quiet water.`,
      slips: [
        [time, "That is the crossing time. How much quiet water is left after it?"],
        [time + spare + time, "That adds the crossing to the quiet time. He crosses while the water is quiet."],
      ],
    });
  }

  if (stage === 1) {
    const watts = draw(2, easy ? 6 : 8);
    if (easy) return compose(level, {
      interaction: tide("lantern", { watts, clear: Math.min(3, time - 1) }), answer: watts * time,
      prompt: `Barnaby’s lantern uses ${watts} watts. That means ${watts} joules of energy every second. How many joules does it use in ${time} seconds?`,
      hint: "Each spark on the water is one joule. How many new sparks land each second?",
      working: `${watts} W × ${time} s = ${watts * time} J.`,
      check: `${watts * time} J shared over ${time} s is ${watts} J every second.`,
      slips: [
        [watts + time, "Adding mixes watts with seconds. The lantern uses the same energy again every second."],
        [watts * (time - 1), `That covers ${time - 1} seconds. One more second of light is missing.`],
        [watts * (time + 1), "That is one second too many."],
      ],
    });
    if (hard) return compose(level, {
      interaction: tide("lantern", { watts, pace, distance: pace * time }), answer: watts * time,
      prompt: `Barnaby must row ${pace * time} metres at ${pace} m/s. His lantern uses ${watts} watts all the way. How many joules of lamp energy does he need?`,
      hint: "The lantern counts seconds, so find the crossing time first.",
      working: `${pace * time} m ÷ ${pace} m/s = ${time} s. ${watts} W × ${time} s = ${watts * time} J.`,
      check: `${watts * time} J ÷ ${watts} W = ${time} s of light. At ${pace} m/s that reaches ${pace * time} m.`,
      slips: [
        [watts * pace * time, "That multiplies watts by metres. The lantern uses energy by the second."],
        [time, `That is the crossing time. The lantern uses ${watts} joules in each of those seconds.`],
        [watts * pace, "That multiplies power by speed. Find how many seconds the crossing takes."],
      ],
    });
    return compose(level, {
      interaction: tide("lantern", { watts, stored: watts * time }), answer: time,
      prompt: `Barnaby’s lamp holds ${watts * time} joules. The lantern uses ${watts} watts. How many seconds of light does he have for the crossing?`,
      hint: "One watt is one joule every second. How many seconds can the stored joules feed?",
      working: `${watts * time} J ÷ ${watts} W = ${time} s.`,
      check: `${watts} J each second for ${time} s uses ${watts * time} J.`,
      slips: [
        [watts * time - watts, "That is the energy left after one second. How many seconds until none is left?"],
        [watts * time * watts, "Multiplying gives more than the lamp holds. Divide the stored energy by the energy used each second."],
      ],
    });
  }

  if (easy) {
    const spacing = draw(2, 5);
    const crests = draw(2, 4);
    const run = spacing * crests;
    return compose(level, {
      interaction: tide("wave", { pace: run }), answer: spacing,
      prompt: `Waves travel ${run} metres every second. ${crests} crests hit the harbour wall each second. How many metres lie between one crest and the next?`,
      hint: `Let one second of waves roll in. Space the crests so that ${crests} of them reach the wall.`,
      working: `${run} m/s ÷ ${crests} crests per second = ${spacing} m between crests.`,
      check: `${crests} gaps of ${spacing} m make ${run} m, one second of water.`,
      slips: [
        [run - crests, `Subtracting mixes metres with crests. Share ${run} metres between ${crests} crests.`],
        [run * crests, `That is longer than all the water that arrives in a second. Divide by ${crests}.`],
        [crests, "That is how many crests arrive. How far apart are they?"],
      ],
    });
  }
  if (hard) {
    const { spacing, pace: speed, crests, seconds } = pick(draw, swells);
    return compose(level, {
      interaction: tide("wave", { pace: speed }), answer: spacing,
      prompt: `Barnaby counts ${crests} crests passing the wall in ${seconds} seconds. The waves travel at ${speed} m/s. How many metres lie between one crest and the next?`,
      hint: `How much water passes the wall in ${seconds} seconds? The crests divide that into equal lengths.`,
      working: `${speed} m/s × ${seconds} s = ${speed * seconds} m of water. ${speed * seconds} ÷ ${crests} crests = ${spacing} m.`,
      check: `${crests} gaps of ${spacing} m make ${crests * spacing} m. At ${speed} m/s that takes ${seconds} s to pass.`,
      slips: [
        [speed * seconds, `That is all the water that passes. It holds ${crests} crests.`],
        [seconds / crests, "That is the number of seconds between crests. How far does the water move in that time?"],
        [speed * crests, `That multiplies speed by crests. Start with the ${seconds} seconds of moving water.`],
      ],
    });
  }
  const spacing = draw(2, 5);
  const rate = draw(2, 4);
  const speed = spacing * rate;
  return compose(level, {
    interaction: tide("wave", { pace: speed, spacing }), answer: rate * time,
    prompt: `The waves travel at ${speed} m/s with ${spacing} metres between crests. Barnaby must wait ${time} seconds. How many crests reach the wall while he waits?`,
    hint: "Count the crests that arrive in one second. The same number arrives every second.",
    working: `${speed} ÷ ${spacing} = ${rate} crests each second. ${rate} × ${time} = ${rate * time} crests.`,
    check: `${time} s brings ${speed * time} m of water, and ${speed * time} ÷ ${spacing} = ${rate * time}.`,
    slips: [
      [rate, `That is one second of waves. Barnaby waits ${time}.`],
      [speed * time, `That is the metres of water. A crest comes every ${spacing} metres.`],
      [time, "That is one crest each second. How many fit in the water that arrives in a second?"],
    ],
  });
}
