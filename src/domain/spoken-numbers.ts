/**
 * Spoken English number parser (0 to 100) for privacy-preserving audio practice.
 *
 * Raw transcripts are converted to an integer here and never persisted. Unclear phrases,
 * extra clauses or values outside 0..100 return null so nothing ambiguous is scored or stored.
 */

const ONES: Record<string, number> = {
  zero: 0, none: 0, nothing: 0, oh: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};

const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

const LEAD = /^(?:um+|uh+|er+|erm|so|okay|ok|well|i think|i guess|maybe|it's|its|it is|that's|thats|that is|the answer is|answer|is|equals|makes)\s+/;

const TAIL = new RegExp(
  "\\s+(?:"
    + "metres?\\s+per\\s+second|meters?\\s+per\\s+second|turns?\\s+per\\s+minute|m\\s*/\\s*s|"
    + "lanterns?|lamps?|seats?|boats?|places?|people|travell?ers?|tickets?|"
    + "bells?|bellflowers?|flowers?|stems?|bundles?|packets?|"
    + "drops?|cups?|moths?|lilies|lily|buds?|petals?|"
    + "stones?|weights?|pebbles?|"
    + "metres?|meters?|seconds?|watts?|joules?|waves?|"
    + "patterns?|signals?|flashes?|switches?|"
    + "rpm|turns?|teeth|tooth|readings?|steps?|pulses?|"
    + "left|more|remaining|in\\s+all|altogether|total|out|output"
    + ")$",
);

/** Parses a short spoken number (digits or English words, 0 to 100). Returns null when unclear. */
export function parseSpokenNumber(raw: string): number | null {
  const lowered = raw.toLowerCase().replace(/[’‘']/g, "'").trim();
  if (!lowered) return null;
  if (/(?:^|\s)(?:minus|negative)\b|(?:^|\s)[-−–—]\s*\d|\d\.\d/.test(lowered)) return null;

  let text = lowered
    .replace(/([a-z])[-–—]([a-z])/g, "$1 $2")
    .replace(/[.,!?]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  for (let pass = 0; pass < 4; pass++) {
    text = text.replace(LEAD, "").replace(TAIL, "").trim();
  }

  if (/^\d{1,3}$/.test(text)) {
    const value = Number(text);
    return value <= 100 ? value : null;
  }

  const words = text.split(" ").filter((word) => word && word !== "and");
  if (!words.length || words.length > 3) return null;

  if (words.some(word => !Object.hasOwn(ONES, word) && !Object.hasOwn(TENS, word) && word !== "a" && word !== "hundred")) return null;

  const joined = words.join(" ");
  if (joined === "a hundred" || joined === "one hundred" || joined === "hundred") return 100;
  if (words.length === 1) return ONES[words[0]] ?? TENS[words[0]] ?? null;
  if (
    words.length === 2
    && TENS[words[0]] !== undefined
    && ONES[words[1]] !== undefined
    && ONES[words[1]] > 0
    && ONES[words[1]] < 10
  ) {
    return TENS[words[0]] + ONES[words[1]];
  }
  return null;
}
