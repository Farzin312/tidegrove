import type { BellBench, NectarGlass } from "@/contracts/instruments";
import type { Difficulty } from "@/contracts/starfall";
import { compose, many, pick, type Draw, type InstrumentQuestion } from "./instrument-kit";

const bench = (parts: Partial<BellBench>): BellBench =>
  ({ kind: "instrument", type: "bells", basket: null, bells: null, fern: false, room: 0, ...parts });

/** Build the order, share out a basket, then recover a smudged number. */
export function bellOrder(stage: number, level: Difficulty, draw: Draw): InstrumentQuestion {
  const easy = level === "foundation";
  const hard = level === "synthesis";
  const bells = draw(2, easy ? 5 : 4);
  const stems = draw(easy ? 2 : 3, easy ? 6 : 5);
  const bundles = draw(3, 5);
  const flower = many(bells, "bell");

  if (stage === 0) {
    if (easy) return compose(level, {
      interaction: bench({ bells }), answer: stems * bells,
      prompt: `Nell’s seed order asks for ${stems} stems with ${flower} on each. How many bells should Pip pick?`,
      hint: "Wire one stem and count its bells. Each new stem brings the same number again.",
      working: `${stems} stems × ${flower} = ${stems * bells} bells.`,
      check: `share ${stems * bells} bells among ${stems} stems and each gets ${bells}.`,
      slips: [
        [stems + bells, `${stems} + ${bells} adds stems to bells. Each of the ${stems} stems carries its own ${flower}.`],
        [(stems - 1) * bells, `That covers ${many(stems - 1, "stem")}. One more still needs its ${flower}.`],
        [(stems + 1) * bells, `That covers ${stems + 1} stems. Nell asked for ${stems}.`],
      ],
    });
    if (hard) return compose(level, {
      interaction: bench({ bells, fern: true, room: 1 }), answer: bundles * (stems - 1) * bells,
      prompt: `Nell wants ${bundles} bundles of ${stems} stems. In every bundle one stem is fern. The others carry ${flower} each. How many bells is that?`,
      hint: "Make one bundle on the bench, fern and all. Count its bells, then think about the rest of the order.",
      working: `A bundle has ${stems - 1} flowering stems, so ${stems - 1} × ${bells} = ${(stems - 1) * bells} bells. ${bundles} bundles need ${bundles * (stems - 1) * bells}.`,
      check: `with no fern there would be ${bundles * stems * bells}. Fern replaces ${bundles} × ${bells} = ${bundles * bells} of them.`,
      slips: [
        [bundles * stems * bells, "That puts bells on the fern. One stem in every bundle has none."],
        [bundles * stems * bells - bells, "That leaves out one fern in the whole order. There is one in every bundle."],
        [(stems - 1) * bells, `That is one bundle. Nell wants ${bundles}.`],
      ],
    });
    return compose(level, {
      interaction: bench({ bells, room: 1 }), answer: bundles * stems * bells,
      prompt: `${flower} to a stem, ${stems} stems to a bundle. Nell wants ${bundles} bundles. How many bells should Pip pick?`,
      hint: "The bench holds one bundle. Find its bells first, then repeat it for the whole order.",
      working: `One bundle has ${stems} × ${bells} = ${stems * bells} bells. ${bundles} bundles have ${bundles} × ${stems * bells} = ${bundles * stems * bells}.`,
      check: `count the stems first. ${bundles} × ${stems} = ${bundles * stems} stems, and ${bundles * stems} × ${bells} gives ${bundles * stems * bells} too.`,
      slips: [
        [stems * bells, `That is one bundle. Nell wants ${bundles}.`],
        [bundles * stems, `That counts stems. Each stem still carries ${flower}.`],
        [bundles + stems + bells, "Adding mixes bundles, stems and bells. Each bundle repeats the same group of bells."],
      ],
    });
  }

  if (stage === 1) {
    if (easy) return compose(level, {
      interaction: bench({ basket: stems * bells, bells }), answer: stems,
      prompt: `Pip has ${stems * bells} bells in a basket. Each stem takes ${bells}. How many stems can they wire?`,
      hint: `Every stem takes ${bells} bells out of the basket. How many times can you do that?`,
      working: `${stems * bells} ÷ ${bells} = ${stems} stems.`,
      check: `${stems} stems × ${flower} uses all ${stems * bells}.`,
      slips: [
        [stems * bells - bells, `That is the basket after one stem. Keep taking ${bells} until it is empty.`],
        [stems * bells * bells, "Multiplying gives more bells than the basket holds. Split the basket into stems instead."],
        [stems - 1, `${many(stems - 1, "stem")} leaves ${flower} in the basket. That is enough for one more.`],
      ],
    });
    const bundle = stems * bells;
    if (hard) {
      const left = draw(1, bundle - 1);
      const basket = bundle * bundles + left;
      return compose(level, {
        interaction: bench({ basket, bells, room: 2 }), answer: bundle - left,
        prompt: `Pip has ${basket} bells. It’s ${flower} to a stem and ${stems} stems to a bundle. Pip ties as many full bundles as they can, then starts one more. How many extra bells would finish it?`,
        hint: "Find the bells in one bundle. Take out as many whole bundles as you can, then look at what is left.",
        working: `A bundle takes ${bundle} bells. ${bundles} bundles use ${bundles * bundle}, which leaves ${left}. The last one needs ${bundle} − ${left} = ${bundle - left} more.`,
        check: `${basket} + ${bundle - left} = ${basket + bundle - left}, exactly ${bundles + 1} bundles of ${bundle}.`,
        slips: [
          [left, "Those are the bells left over. How many are missing from the last bundle?"],
          [bundles, "That counts the full bundles. The question asks about the unfinished one."],
          [bundle, `That would start another bundle from nothing. ${left === 1 ? "One bell is" : `${left} bells are`} already in it.`],
        ],
      });
    }
    return compose(level, {
      interaction: bench({ basket: bundle * bundles, bells, room: 2 }), answer: bundles,
      prompt: `There are ${bundle * bundles} bells in Pip’s basket. It’s ${flower} to a stem and ${stems} stems to a bundle. How many full bundles can Pip tie?`,
      hint: "Work out how many bells one bundle takes. Then see how many of those groups fit in the basket.",
      working: `One bundle takes ${stems} × ${bells} = ${bundle} bells. ${bundle * bundles} ÷ ${bundle} = ${bundles} bundles.`,
      check: `${bundles} × ${stems} × ${bells} = ${bundle * bundles}.`,
      slips: [
        [bundles * stems, `That counts stems. Group them by ${stems} to make bundles.`],
        [bundles * bells, `That puts one bell on each stem. Each stem takes ${bells}.`],
        [bundle, "That is the number of bells in one bundle. How many of those fit in the basket?"],
      ],
    });
  }

  if (easy) return compose(level, {
    interaction: bench({ basket: stems * bells }), answer: bells,
    prompt: `A number on Nell’s order is smudged. ${stems} matching stems use ${stems * bells} bells in all. How many bells go on each stem?`,
    hint: `Choose a number for every stem and wire ${stems} of them. Does the basket come out empty?`,
    working: `${stems * bells} shared among ${stems} stems is ${stems * bells} ÷ ${stems} = ${bells} each.`,
    check: `${stems} × ${bells} = ${stems * bells}.`,
    slips: [
      [stems * bells - stems, `Taking away ${stems} gives each stem one bell. Keep dealing until the basket is empty.`],
      [stems * bells * stems, "That is more bells than the whole order. Share them out instead."],
      [stems, `That is the number of stems. Share the ${stems * bells} bells between them.`],
    ],
  });
  if (hard) {
    const singles = draw(2, 7);
    const tied = bundles * stems * bells;
    const basket = tied + singles * bells;
    return compose(level, {
      interaction: bench({ basket, bells, room: 2 }), answer: singles,
      prompt: `Nell’s order uses ${basket} bells, with ${bells} on every stem. There are ${bundles} bundles of ${stems} stems. The rest are single stems, but the ink has run. How many single stems are there?`,
      hint: "Take the bundled bells out of the total. Then share what remains between single stems.",
      working: `The bundles use ${bundles} × ${stems} × ${bells} = ${tied} bells. ${basket} − ${tied} = ${singles * bells}, and ${singles * bells} ÷ ${bells} = ${singles} single stems.`,
      check: `${bundles * stems} tied stems + ${singles} single = ${bundles * stems + singles}. ${bundles * stems + singles} × ${bells} = ${basket}.`,
      slips: [
        [singles * bells, `That is the number of bells left. Each single stem takes ${bells}.`],
        [bundles * stems + singles, "That counts every stem, including the ones already in bundles."],
      ],
    });
  }
  const total = bundles * stems * bells;
  return compose(level, {
    interaction: bench({ basket: total, bells, room: 2 }), answer: stems,
    prompt: `Rain has smudged Nell’s order. It says ${bundles} equal bundles, ${flower} to a stem, ${total} bells in all. How many stems are in each bundle?`,
    hint: `Share the bells between the ${bundles} bundles first. Then turn one share into stems.`,
    working: `${total} ÷ ${bundles} = ${stems * bells} bells per bundle. ${stems * bells} ÷ ${bells} = ${stems} stems.`,
    check: `${bundles} × ${stems} × ${bells} = ${total}.`,
    slips: [
      [stems * bells, `That is the number of bells in a bundle. Each stem carries ${bells}.`],
      [bundles * stems, `That counts every stem in the order. Share them between ${bundles} bundles.`],
    ],
  });
}

const vial = (whole: number | null, marks: boolean, part: number | null = null): NectarGlass =>
  ({ kind: "instrument", type: "wings", mode: "vial", whole, part, marks });

/** Pour a part, scale a recipe, then reason back from what is left. */
export function nectarGlass(stage: number, level: Difficulty, draw: Draw): InstrumentQuestion {
  const easy = level === "foundation";
  const hard = level === "synthesis";

  if (stage === 1 || (stage === 2 && hard)) {
    const [honey, dew] = pick<[number, number]>(draw, easy
      ? [[1, 2], [1, 3], [2, 1], [2, 3], [3, 1], [3, 2]]
      : [[2, 3], [3, 2], [2, 5], [3, 4], [4, 3], [5, 2]]);
    const batches = draw(3, easy ? 5 : 6);
    const interaction: NectarGlass = { kind: "instrument", type: "wings", mode: "saucer", honey, dew, cup: 2 * (honey + dew) };
    const recipe = `${many(honey, "spoon")} of honey to ${many(dew, "spoon")} of dew`;
    const needed = honey * batches;
    if (stage === 2) {
      const poured = draw(1, needed - 1);
      return compose(level, {
        interaction, answer: needed - poured,
        prompt: `The moths drink ${recipe}. Pip’s jar already has ${many(poured, "spoon")} of honey and ${dew * batches} of dew. How much more honey will make it taste right?`,
        hint: "Leave the dew alone. How much honey should go with that much dew?",
        working: `${dew * batches} of dew is ${batches} batches, which need ${batches} × ${honey} = ${needed} of honey. ${needed} − ${poured} = ${needed - poured} more.`,
        check: `${needed} honey to ${dew * batches} dew. Divide both by ${batches} and you’re back at ${honey} to ${dew}.`,
        slips: [
          [needed, `That is all the honey the jar needs. It already has ${poured}.`],
          [dew * batches - poured, "That makes honey equal to dew. The recipe isn’t half and half."],
        ],
      });
    }
    if (hard) return compose(level, {
      interaction, answer: needed,
      prompt: `The moths drink ${recipe}. Pip wants ${(honey + dew) * batches} spoons of nectar altogether. How much of that is honey?`,
      hint: "Count all the spoons in one small batch, honey and dew together. How many batches fill the jar?",
      working: `One batch is ${honey} + ${dew} = ${honey + dew} spoons. ${(honey + dew) * batches} ÷ ${honey + dew} = ${batches} batches, so ${batches} × ${honey} = ${needed} spoons are honey.`,
      check: `${needed} honey + ${dew * batches} dew = ${(honey + dew) * batches} spoons.`,
      slips: [
        [dew * batches, "That is the dew. The question asks for honey."],
        [batches, `That is the number of batches. Each has ${many(honey, "spoon")} of honey.`],
        [(honey + dew) * batches / 2, "That splits the jar in half. Honey and dew aren’t equal in this recipe."],
      ],
    });
    return compose(level, {
      interaction, answer: needed,
      prompt: `The moths drink ${recipe}. Pip pours ${dew * batches} spoons of dew. How many spoons of honey keep the taste the same?`,
      hint: "Mix a small saucer that suits the moths. Mix it again at twice the size. What happens to both amounts?",
      working: `${dew * batches} ÷ ${dew} = ${batches} batches of dew. ${batches} × ${honey} = ${needed} spoons of honey.`,
      check: `divide ${needed} and ${dew * batches} by ${batches}. That gives ${honey} to ${dew} again.`,
      slips: [
        [honey + dew * batches - dew, `You added ${dew * batches - dew} to both. That changes the taste. Multiply both by the same number instead.`],
        [batches, `That is the number of batches. Each has ${many(honey, "spoon")} of honey.`],
        [dew * batches, "That matches honey to dew spoon for spoon. Check the recipe again."],
      ],
    });
  }

  const pieces = draw(easy ? 2 : 3, easy ? 4 : 6);
  const parts = draw(easy ? 1 : 2, pieces - 1);
  const each = draw(2, easy ? 4 : 7);
  const whole = pieces * each;
  const taken = parts * each;

  if (stage === 2 && !easy) return compose(level, {
    interaction: vial(null, false, taken), answer: whole,
    prompt: `Tiny handprints ring a jar on the far shore. It is ${parts}/${pieces} full and holds ${taken} spoons of nectar. How many spoons does the full jar hold?`,
    hint: `The ${taken} spoons sit in ${parts} equal bands. Find one band before you find the whole jar.`,
    working: `${taken} ÷ ${parts} = ${each} spoons in each band. The jar has ${pieces} bands, so ${pieces} × ${each} = ${whole}.`,
    check: `${parts}/${pieces} of ${whole} is ${whole} ÷ ${pieces} × ${parts} = ${taken}.`,
    slips: [
      [each, `That is one band. The whole jar has ${pieces}.`],
      [taken * pieces, `The ${taken} spoons fill ${parts} bands. Divide by ${parts} before multiplying.`],
      [taken * parts / pieces, `That takes ${parts}/${pieces} of the nectar. ${taken} spoons is already the ${parts}/${pieces}.`],
    ],
  });

  if (hard) {
    const first = draw(3, 5);
    const second = draw(2, 4);
    const drunk = draw(1, second - 1);
    const unit = draw(1, 2);
    const jar = first * second * unit;
    const after = jar - jar / first;
    const left = after - after / second * drunk;
    return compose(level, {
      interaction: vial(jar, false), answer: left,
      prompt: `Pip leaves out ${jar} spoons of nectar. The first moths drink 1/${first}. The next flight drinks ${drunk}/${second} of what’s left. How many spoons remain for the children?`,
      hint: "Work in the order the moths came. The second fraction starts from the smaller amount.",
      working: `The first moths drink ${jar / first} and leave ${after}. The next drink ${drunk}/${second} of ${after}, which is ${after - left}. ${left} remain.`,
      check: `${jar / first} + ${after - left} + ${left} = ${jar}.`,
      slips: [
        [after, "That is what the first moths left. Another flight drank after them."],
        [after - left, "That is what the second flight drank. How much is still in the jar?"],
        [jar - jar / first - jar * drunk / second, `The second flight drank ${drunk}/${second} of what was left. You used the full jar.`],
      ],
    });
  }

  if (stage === 2) return compose(level, {
    interaction: vial(whole, true), answer: whole - taken,
    prompt: `Pip’s vial held ${whole} spoons of nectar. The moths drank ${parts}/${pieces} of it. How many spoons are left?`,
    hint: `Split the vial into ${pieces} equal bands. Fill the part the moths drank and look at the rest.`,
    working: `Each band holds ${whole} ÷ ${pieces} = ${each} spoons. ${pieces - parts} of the ${pieces} bands ${pieces - parts === 1 ? "is" : "are"} left, so ${whole - taken} spoons.`,
    check: `${taken} drunk + ${whole - taken} left = ${whole}.`,
    slips: [
      [taken, "That is what the moths drank. How much did they leave?"],
      [each, `That is one band. ${pieces - parts} are left.`],
      [whole - parts, `Taking away ${parts} treats a fraction as whole spoons. Split the vial into ${pieces} bands first.`],
    ],
  });
  return compose(level, {
    interaction: vial(whole, easy), answer: taken,
    prompt: `The lily on the far shore holds ${whole} spoons. These moths only drink when it is ${parts}/${pieces} full. How many spoons of nectar should you pour?`,
    hint: `The ${pieces} in ${parts}/${pieces} tells you how many equal bands to make. The ${parts} tells you how many to fill.`,
    working: `${whole} ÷ ${pieces} = ${each} spoons in each band. Fill ${parts}: ${parts} × ${each} = ${taken}.`,
    check: `${taken} poured + ${whole - taken} empty = ${whole}, and ${pieces - parts} of the ${pieces} bands ${pieces - parts === 1 ? "is" : "are"} empty.`,
    slips: [
      [each, `That is one band. The moths want ${parts}.`],
      [whole - taken, "That is the empty part of the lily."],
      [whole / parts, `Dividing by ${parts} makes the wrong number of bands. The bottom number says to make ${pieces}.`],
    ],
  });
}
