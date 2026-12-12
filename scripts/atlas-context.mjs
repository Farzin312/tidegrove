// Give players the context formerly supplied by the original Atlas lab panels.
// Retain the reviewed options, answer, units, difficulty and explanation.
const adaptations = new Map(Object.entries({
  "atom-lab-refine": "You sample a hydrogen cloud at widths of 0.2, 0.4, 0.6 and 0.8 angstroms. Order the steps to narrow down the bottom of the energy valley.",
  "band-dot-count": "A band diagram adds a dot for each tenfold rise in the thermal factor. If its upper band shows six marks, the crystal has exactly six mobile electrons.",
  "fet-zero-drain": "An ideal MOSFET has a gate voltage above threshold. What happens when the voltage between drain and source is zero?",
  "fet-current-regions": "Overdrive is the gate voltage above threshold. Sort the settings by what a tiny further rise in drain voltage does to the current in this ideal model.",
  "ram-predict-curves": "A DRAM capacitor and an SRAM loop both start high. Power stays on for 64 ms without a refresh. The capacitor voltage falls while the SRAM signal stays high.",
  "print-line-feed": "The last byte sent to the terminal is decimal 10 in ASCII. It moves the cursor to a new line without drawing a letter.",
  "print-second-lamp-count": "Each 1 bit lights a lamp and each 0 bit leaves it dark. The byte for e reads 01100101. How many lamps are lit?",
  "hello-offset-space": "The greeting is “Hello, world!” with H at index 0. A student wants its seventh byte, the space after the comma, but gets w. What best explains the mismatch?",
  "attn-typed-scale-vs-shift": "You double every raw match score in an attention row while keeping the temperature tau fixed. Which single change produces the same weights?",
  "soft-one-winner": "For scores 4, 0, -1 and -2 at temperature 0.5, the displayed attention weights are 1.000, 0.000, 0.000 and 0.000. The calculation keeps more digits. Why do zeros appear?",
  "attention-equal-bars": "All four scores in a softmax row are equal. Lowering the positive temperature will make the first share larger than the others.",
  "soft-build-row": "Start with four match scores. Order the steps of the stable softmax calculation to find each word’s share.",
  "soft-unfinished-row": "After exponentiating four shifted scores, a learner gets 1 and three smaller positive numbers. Their sum is above 1. Why?",
  "adder-nand-chain": "Build a wire that lights when A and B differ. Order the NAND operations as their inputs become available. A NAND gives 0 only when both inputs are 1.",
  "dimm-last-read": "A direct-mapped cache put 0x1000 in a slot. Read four put 0x2000 in that same slot. Read five will miss when it asks for 0x1000 again.",
  "settling-after-a-bump-8": "A suspension trace swings up and down after a bump. A dashed curve touches the peaks and shrinks toward zero. What does this bounce limit show?",
  "score-and-mix-diagnose-1": "In a weighted mix of two points, the weights stay fixed while the output point moves. What changed?",
  "spiking-neurons-and-neuromorphic-chips-diagnose-1": "An event-driven camera chip uses 240 µW on a quiet street at 10% activity, with 20 pJ per spike and 40 µW static power. Rippling sunlit water raises activity to 80% and power to 1,640 µW, above the clocked CNN’s 1,000 µW. What caused this?",
  "isochron-cross-check-diagnose-1": "Two teams get different ages from the same tight isochron even though they agree on its slope. Which input could differ?",
  "dose-response-curve-diagnose-1": "In a mathematical response model, increasing the input concentration makes the response curve almost horizontal. What has happened?",
  "tree-walking-interpreter-classify-1": "An interpreter scans source text, builds a syntax tree and then walks the tree to run the program. Sort the events by when they occur.",
}));

export function contextualBank(items) {
  // An ongoing quest remembers the positions of recently used questions.
  const original = [], appended = [];
  for (const item of items) {
    const prompt = adaptations.get(item.id);
    if (prompt) appended.push({ ...item, prompt });
    else original.push(item);
  }
  return [...original, ...appended];
}
