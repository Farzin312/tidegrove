import type { StarQuestion } from "./star-questions";

/** The first task changes something specific in the letter or destination. */
export function questProblem(id: string, seed: number): StarQuestion | undefined {
  const n = seed % 4 + 2;
  switch (id) {
    case "atlas:lesson-compound-interest-and-debt": {
      const start = n * 100, first = n * 110;
      return {
        prompt: `A crew borrows ${start} coins. The guild adds 10% of the current balance each winter. With no payments, how many coins does the crew owe after two winters?`,
        choices: [], answer: String(n * 121),
        hint: "Find the balance after the first winter. Take the second 10% from that new balance.",
        explanation: `After one winter the debt is ${start} + ${n * 10} = ${first} coins. The next charge is ${first} ÷ 10 = ${n * 11}. The crew owes ${n * 121} coins.`,
      };
    }
    case "atlas:lesson-sampled-symbols": {
      const gap = n + 2;
      return {
        prompt: `Rill records a lamp at seconds 0, ${gap}, ${gap * 2} and ${gap * 3}. It shines only from second 1 to second ${gap - 1} and from second ${gap + 1} to second ${gap * 2 + 1}. How many of those four readings show light?`,
        choices: [], answer: "1",
        hint: "Mark each reading on a line. Count only the marks inside a lit interval.",
        explanation: `The first flash fits between 0 and ${gap}. The second covers the reading at ${gap * 2} alone. Only one reading shows light, though the lamp flashed twice.`,
      };
    }
    case "atlas:lesson-averaging-beats-noise": {
      const noise = n * 6;
      return {
        prompt: `Pip aligns four independent photos of the same mark. Each has random noise with a standard deviation of ${noise} brightness units. What is the standard deviation of the noise in their average, in brightness units?`,
        choices: [], answer: String(noise / 2),
        hint: "Divide the noise in one picture by the square root of the number of pictures.",
        explanation: `The square root of 4 is 2. The noise drops to ${noise} ÷ 2 = ${noise / 2} brightness units. Averaging cannot recover a letter that left no trace.`,
      };
    }
    case "atlas:lesson-fourier-overtones-and-timbre": {
      const base = n * 100;
      return {
        prompt: `Both of Barnaby’s bells have a ${base} Hz fundamental. In his recording the third harmonic is missing from the supper bell. Which frequency should you restore, in Hz?`,
        choices: [], answer: String(base * 3), hint: "The fundamental is the first harmonic. Multiply it by the harmonic number.",
        explanation: `3 × ${base} = ${3 * base} Hz. The family recognises the colour of the bell even though the pitch stays the same.`,
      };
    }
    case "atlas:lesson-bridge-load-path": {
      const choices = ["Glasshouse bridge deck", "Vertical hangers", "Main cables", "Towers", "Tower foundations"];
      return {
        prompt: "Pip’s friend rolls to the middle of the suspension bridge. Trace the vertical load from the surface under the wheels down through a tower to the ground.",
        interaction: { kind: "order" }, choices, answer: JSON.stringify(choices),
        hint: "Which parts hang from the cables? Which parts hold them up?",
        explanation: "The deck bends, the hangers and cables pull, and the towers press on their foundations. Anchor blocks resist the sideways pull separately.",
      };
    }
    case "atlas:lesson-thin-lens-focus": {
      const focal = n * 5;
      return {
        prompt: `Bramble’s paper fox is ${2 * focal} cm in front of a thin converging lens with focal length ${focal} cm. How many cm behind the lens should the screen go for a sharp picture?`,
        choices: [], answer: String(2 * focal), hint: "Use 1 / image distance = 1 / focal length − 1 / object distance.",
        explanation: `1/${focal} − 1/${2 * focal} = 1/${2 * focal}. At ${2 * focal} cm the screen shows a sharp inverted fox as tall as the original.`,
      };
    }
    case "atlas:lesson-continuity-and-bernoulli":
      return {
        prompt: `The orchard’s closed water pipe narrows from ${n * 2} to 2 square metres. Water arrives at 3 m/s. At steady flow without leaks, what is its speed in the narrow section, in m/s?`,
        choices: [], answer: String(n * 3), hint: "The area times the speed must be the same on both sides.",
        explanation: `The flow stays at ${n * 6} cubic metres per second. Divide by 2 to get ${n * 3} m/s. A faster stream gives the villages no extra water.`,
      };
    case "atlas:lesson-garbage-collection": {
      const choices = ["Keep", "Reclaim"];
      const bottles = ["The cradle song", "The ferry whistle", "The rain", "The footsteps"];
      const labels = ["Keep", "Keep", "Reclaim", "Reclaim"];
      const order = bottles.map((_, i) => (i + n) % bottles.length);
      return {
        prompt: "The catalogue points only to the cradle song, which links to the ferry whistle. Rain and footsteps link only to each other. Trace from the catalogue. Which recordings can the archive still reach?",
        interaction: { kind: "classify", items: order.map(i => bottles[i]) }, choices,
        answer: JSON.stringify(order.map(i => labels[i])), hint: "Follow every link from the catalogue. A loop alone need not lead back to it.",
        explanation: "The song and whistle are reachable. The loop of rain and footsteps has no path from the catalogue, so both can be reclaimed.",
      };
    }
    case "atlas:lesson-scattering-and-blue-sky":
      return {
        prompt: "The town tests its artificial sun in clear air. With equal incident intensity, how many times as strongly do air molecules scatter 400 nm light as 800 nm light in the Rayleigh model?",
        choices: ["2", "4", "8", "16"], answer: "16",
        hint: "Scattering varies as the inverse fourth power of wavelength.",
        explanation: "The wavelength halves, so scattering increases by 2⁴ = 16. This models molecules in clear air. Droplets in the boats’ fog need a different model.",
      };
  }
}
