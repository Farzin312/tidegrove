import { many, task, type RealmLocks } from "./realm-locks-kit";

/** Binary digits needed to write a whole number. */
const bits = (value: number) => value.toString(2).length;
const power = (base: number, exponent: number, clock: number) => {
  let hand = 1;
  for (let i = 0; i < exponent; i++) hand = hand * base % clock;
  return hand;
};

/** Realms of switches, programs, messages and minds. */
export const COMPUTING_LOCKS: Record<string, RealmLocks> = {
  "Silicon & logic": {
    fourth({ a, b, c, easy, hard }) {
      const home = a * b;
      const outer = home + c;
      const inner = home + a;
      if (easy) return task(`Pip’s hive door has an outer and an inner sensor. A bee counts as home only when both flicker. The outer one flickered ${outer} times, and ${c} of those were leaves that never reached the inner one. How many bees came home?`,
        home, "Keep only the flickers where both sensors said yes.", `${outer} − ${c} = ${home} bees passed both sensors. An AND gate says yes only when both inputs do.`);
      return task(`A bee is home when the outer and inner sensors at Pip’s hive both flicker. The outer one flickered for ${outer} visitors and the inner one for ${inner}. ${hard ? `Exactly one of the two flickered for ${a + c} visitors` : `At least one of the two flickered for ${home + a + c} visitors`}. How many bees came home?`,
        home, "Add the two sensor counts. Which visitors have you counted twice?",
        hard ? `${outer} + ${inner} = ${outer + inner} counts each bee twice and each lone flicker once. Take away ${a + c}, then halve ${2 * home} to get ${home} bees.`
          : `${outer} + ${inner} = ${outer + inner} counts every bee twice. Take away the ${home + a + c} visitors to leave ${home} bees.`);
    },
    fifth({ b, c, rise, easy, hard }, m) {
      if (rise) {
        const [twos, fours] = [Math.floor(m / 2), Math.floor(m / 4)];
        const rule = "The ones switch flips for every bee. Each other switch flips whenever the one before it goes from on to off.";
        if (easy) return task(`The hive counts in binary, starting with every switch off. ${rule} How many times has the twos switch flipped after ${m} bees?`,
          twos, "Try the first four bees and watch when the ones switch goes off.", `The ones switch goes off once every 2 bees. ${m} bees contain ${twos} whole pairs, so the twos switch flips ${twos} times.`);
        return task(`The hive counts in binary, starting with every switch off. ${rule} The switches are worth 1, 2 and 4, with larger ones after them. After ${m} bees, how many times ${hard ? "have the first three switches flipped altogether?" : "has the fours switch flipped?"}`,
          hard ? m + twos + fours : fours, "How many bees pass between two flips of the switch worth 4?",
          hard ? `The ones switch flips ${m} times, the twos switch ${twos} and the fours switch ${fours}. Together that is ${m + twos + fours}. Every flip uses a little power.`
            : `The fours switch flips once every 4 bees. ${m} bees contain ${fours} whole fours, so it flips ${fours} times.`);
      }
      const crowd = easy ? m : m + 10 * c;
      const row = bits(crowd);
      return task(`Pip builds a fresh counter from a row of on/off switches. It must be able to show every number from 0 to ${crowd}${easy ? ", the bees now home" : `, which allows for the ${m} bees home and ${10 * c} more at dusk`}. ${hard ? `She uses as few switches as possible. Each one fades, so its value is written again ${b} times a second. How many rewrites is that each second for the whole row?` : "What is the smallest number of switches she can use?"}`,
        hard ? row * b : row, "Every extra switch doubles the number of patterns. Remember that 0 needs a pattern too.",
        `${row - 1} switches make only ${2 ** (row - 1)} patterns. ${row} switches make ${2 ** row}, enough for the ${crowd + 1} numbers from 0 to ${crowd}. ${hard ? `${row} × ${b} = ${row * b} rewrites a second keep the count from fading.` : "The whole hive fits in one short row."}`);
    },
  },
  "Computer architecture": {
    fourth({ a, b, c, easy, hard }) {
      const shared = b * c;
      if (easy) return task(`Planning the shawl starts with ${a} minutes of steps that must run alone. Then ${shared} minutes of work can be shared equally by ${c} cores at once. How many minutes does the plan take?`,
        a + b, "Only the second part gets faster with more cores.", `${shared} ÷ ${c} = ${b} minutes when shared. The lone steps still take ${a}, so the plan takes ${a + b}.`);
      const rows = hard ? b + 1 : b;
      return task(`Planning the shawl starts with ${a} minutes of steps that must run alone. Handing work to ${c} cores takes another minute for each core. Only then do all the cores start together on ${hard ? `${shared + 1} rows. A row takes one core one minute and cannot be split` : `${shared} minutes of work, shared equally`}. How many minutes does the plan take?`,
        a + c + rows, "Put the parts in order. More cores shorten only one of them.",
        `${a} alone, ${c} handing out work, then ${hard ? `${shared} rows in ${b} minutes and 1 more minute for the last row` : `${shared} ÷ ${c} = ${b} shared`}. ${a} + ${c} + ${rows} = ${a + c + rows} minutes.`);
    },
    fifth({ a, c, rise, easy, hard }, m) {
      const trips = (rise ? 60 : 480) * a;
      const fetch = trips * c / 60;
      const passes = hard ? 2 : 1;
      const order = rise ? "reads along each row, so it uses all 8" : "reads down each column, so it uses only 1 before the rest are dropped";
      const opening = `The plan needs ${m} minutes of sums${hard ? " in each of 2 passes" : ""}, plus time to fetch threads from slow memory, at ${c} seconds a fetch.`;
      const detail = easy ? `Reading ${rise ? "along the rows" : "down the columns"} takes ${trips} fetches.`
        : `Each fetch brings 8 neighbours from a row. The pattern has ${480 * a} threads, and the program ${order}.`;
      const second = !hard ? "" : rise ? " The second pass finds every thread still waiting in fast memory." : " The second pass has to fetch everything again.";
      const total = passes * m + fetch * (hard && !rise ? 2 : 1);
      return task(`${opening} ${detail}${second} How many minutes does the whole plan take?`,
        total, easy ? "Turn the fetching time into minutes before you add the sums." : "How many useful threads does each fetch bring?",
        `${easy ? "" : `${480 * a} threads need ${trips} fetches. `}${trips} × ${c} ÷ 60 = ${fetch} minutes of fetching${hard ? rise ? ", needed only once" : " in each of the two passes" : ""}. With ${passes * m} minutes of sums that makes ${total}. ${rise ? "The weaver spends the hours she saved at her loom." : "The lost hours were in the order of reading."}`);
    },
  },
  "Code and data": {
    fourth({ a, b, c, easy, hard }) {
      const shown = 256 - a * b;
      const wrap = "The fishmonger’s scale stores its count in one byte, from 0 to 255. One below zero wraps round to 255, and two below to 254.";
      if (easy) return task(`${wrap} Each count is 1 gram. The empty tray shows ${shown}. How many grams below zero is it really?`,
        a * b, "How far is it from the number shown up to 256, where the byte wraps to 0?", `256 − ${shown} = ${a * b} grams below zero. The byte had lost its minus sign.`);
      const grams = hard ? c * (a * b + 1) : a * b + c;
      return task(`${wrap} Each count is ${hard ? `${c} grams` : "1 gram"}. With a ${c}-gram ticket on the tray the scale shows ${shown}. How many grams below zero is the empty tray?`,
        grams, "Unwrap the number first. Taking the ticket off moves the scale further down.",
        `${shown} means 256 − ${shown} = ${a * b} counts below zero. ${hard ? `The ticket is 1 count, so the empty tray is ${a * b + 1} counts below, or ${a * b + 1} × ${c} = ${grams} grams.` : `Without the ${c}-gram ticket the tray sits at ${a * b} + ${c} = ${grams} below.`}`);
    },
    fifth({ a, b, c, rise, easy, hard }, m) {
      if (rise) {
        const read = 100 * b + 10 * c;
        if (easy) return task(`Every reading on the scale is ${m} grams too low. The fishmonger weighs ${b} parcels one at a time, and the readings add up to ${read} grams. What do the parcels really weigh together, in grams?`,
          read + b * m, "Every separate reading has the same mistake in it.", `${b} readings lose ${b} × ${m} = ${b * m} grams. The parcels weigh ${read} + ${b * m} = ${read + b * m} grams.`);
        const hake = hard ? 50 * a : 0;
        const truth = read + b * m + hake;
        return task(`Every reading on the scale is ${m} grams too low. Weighed one at a time, ${b} parcels gave readings that add up to ${read} grams. The fishmonger now puts all of them on the tray at once${hard ? `, along with a hake that truly weighs ${hake} grams` : ""}. What will the uncorrected scale show, in grams?`,
          truth - m, "How many times did the mistake happen before? How many times does it happen now?",
          `The parcels really weigh ${read} + ${b} × ${m} = ${read + b * m} grams.${hard ? ` The hake brings that to ${truth}.` : ""} One reading loses ${m} just once, so the scale shows ${truth - m}.`);
      }
      if (easy) return task(`The scale reads ${m} grams too low at every sale. The fishmonger makes ${c} sales. How many grams of fish does she give away?`,
        c * m, "The same slip happens at each sale.", `${c} × ${m} = ${c * m} grams. Small mistakes add up over a long market day.`);
      return task(`The scale reads ${m} grams too low at every sale. Fish costs ${a} coins for each 100 grams, and the fishmonger makes 100 sales a day. How many coins does she lose ${hard ? `over ${b} market days` : "in a day"}?`,
        a * m * (hard ? b : 1), "Find the fish lost over 100 sales before you think about coins.",
        `100 sales lose 100 × ${m} grams, which is ${m} lots of 100 grams. At ${a} coins each that is ${a * m} coins a day${hard ? `, or ${a * m * b} over ${b} days` : ""}. She can call her prices out loud again.`);
    },
  },
  "Systems & software": {
    fourth({ a, b, c, easy, hard }) {
      const jobs = `the choir’s recording (${a} minutes), the kitchen’s orders (${b} minutes) and the night school’s letter (${c} minutes)`;
      if (easy) return task(`The hall computer runs jobs one after another, in this order: ${jobs}. How many minutes pass before the kitchen’s orders are finished?`,
        a + b, "Which jobs have to finish before the kitchen’s does?", `The choir takes ${a} and the kitchen then takes ${b}, so the orders print after ${a + b} minutes. The night school is still waiting.`);
      const slice = hard ? 2 : 1;
      const turns = Math.ceil(b / slice);
      const choir = Math.min(a, turns * slice);
      const school = Math.min(c, (turns - 1) * slice);
      return task(`The hall computer takes turns in this order: ${jobs}. Each turn lasts ${hard ? "2 minutes, or less if the job finishes sooner" : "1 minute"}. Then the next unfinished job runs, round and round. How many minutes pass before the kitchen’s orders are finished?`,
        choir + b + school, "Write down the turns in order and stop at the kitchen’s last one.",
        `The kitchen finishes in its turn number ${turns}. By then the choir has had ${choir} ${choir === 1 ? "minute" : "minutes"}, the kitchen ${b} and the night school ${school}. ${choir} + ${b} + ${school} = ${choir + b + school} minutes.`);
    },
    fifth({ a, b, c, rise, easy, hard }, m) {
      const people = easy ? 2 : a;
      const rounds = hard ? c : 1;
      const start = `A clerk booked one dinner in each of the ${m} minutes before the kitchen’s orders printed, so the hall’s list says ${m}.`;
      if (rise) return task(`${start} Then ${people} volunteers read it at the same instant. Each adds ${b} dinners to the number they read and writes the answer back over the list. ${hard ? `When all have written, they read the new number together and do it again, ${c} times in all. ` : ""}What does the list say at the end?`,
        m + b * rounds, "Write down the number each volunteer has in mind. What happens to the first answer when the second is written?",
        `Every volunteer reads ${m} and writes ${m + b}, so ${people * b} bookings raise the list by only ${b}. ${hard ? `After ${c} rounds it says ${m} + ${c} × ${b} = ${m + b * c}. ` : `It says ${m + b}. `}Without a lock, somebody goes hungry.`);
      return task(`${start} Then ${people} volunteers arrive at once. Each must lock the list, read it, add ${b} dinners, write the answer back and unlock it before the next can begin. ${hard ? `Each of them does this ${c} times. ` : ""}What does the list say at the end?`,
        m + people * b * rounds, "The lock makes every volunteer start from the previous volunteer’s answer.",
        `No booking is overwritten. ${people} × ${b}${hard ? ` × ${c}` : ""} = ${people * b * rounds} dinners are added to ${m}, which makes ${m + people * b * rounds}. The name that used to vanish is there.`);
    },
  },
  "Intelligence & AI": {
    fourth({ a, b, c, easy, hard }) {
      const wood = hard ? 2 * c : c;
      const larch = 2 * a + b + 4 * wood;
      const turning = a + 3 * b + wood;
      const heard = `The helper gives weight to each word the boatbuilder says: ${a} for ‘keel’, ${b} for ‘boat’ and ${c} for ‘wood’.`;
      if (easy) return task(`${heard} The guess ‘larch’ matches them 2, 1 and 4 times as strongly. Multiply each weight by its match and add the results. What does ‘larch’ score?`,
        larch, "Work out the three products in order before you add.", `2 × ${a} + 1 × ${b} + 4 × ${c} = ${larch}. ‘Wood’ pulls hardest for its weight.`);
      return task(`${heard} Multiply each weight by its match and add to score a guess. ‘Larch’ matches the three words 2, 1 and 4. ‘Turning’ matches them 1, 3 and 1. ${hard ? "He said ‘wood’ twice, so it counts twice. " : ""}What is the higher of the two scores?`,
        Math.max(larch, turning), "Score both guesses. The same word can matter more to one than to the other.",
        `‘Larch’ scores 2 × ${a} + ${b} + 4 × ${wood} = ${larch}. ‘Turning’ scores ${a} + 3 × ${b} + ${wood} = ${turning}. The higher score is ${Math.max(larch, turning)}.`);
    },
    fifth({ a, b, c, rise, easy, hard }, m) {
      if (rise) {
        if (easy) return task(`The helper’s best guess scores ${m}. It loses 1 point for every second the boatbuilder spends thinking, so that he has time to find the word. After how many seconds is it down to ${c}?`,
          m - c, "How many points does it have to lose?", `${m} − ${c} = ${m - c} points, at one a second. He has ${m - c} seconds to find the word himself.`);
        const steps = Math.floor((m - c) / a) + 1;
        const wait = hard ? b : 0;
        return task(`The helper’s best guess scores ${m}. ${hard ? `It holds steady for ${b} seconds. Then at` : "At"} the end of each second of thinking it loses ${a} points, to give the boatbuilder time. The helper stays silent once the score is below ${c}. After how many ${hard ? "seconds in all" : "seconds"} does that first happen?`,
          steps + wait, `Reaching ${c} exactly is still high enough to speak.`,
          `After ${many(steps - 1, "loss", "losses")} the score is ${m - a * (steps - 1)}. The next loss takes it below ${c}. ${hard ? `${b} + ${steps} = ${steps + b} seconds. ` : `That is ${steps} seconds. `}‘Larch,’ he says.`);
      }
      const batches = Math.ceil(m / a);
      if (easy) return task(`The helper compares ${m} phrases, one for each point its best guess scored. Its graphics chip handles ${a} side by side in a batch. The last batch may be part empty. How many batches does it need?`,
        batches, "Any phrases left over still need a batch.", `${batches - 1} full batches would cover only ${a * (batches - 1)} phrases. It takes ${batches} to cover all ${m}.`);
      const time = batches * b;
      return task(`The helper compares ${m} phrases, one for each point its best guess scored. A graphics chip handles up to ${a} side by side, and every batch takes ${b} milliseconds even when part empty. ${hard ? `An older chip takes ${b} milliseconds for each phrase, one at a time. How many milliseconds does the graphics chip save?` : "How many milliseconds does it need?"}`,
        hard ? m * b - time : time, "Count whole batches before you count time.",
        `${m} phrases need ${batches} batches, which take ${batches} × ${b} = ${time} ms.${hard ? ` One at a time takes ${m} × ${b} = ${m * b} ms, so it saves ${m * b - time}.` : ""} It can afford to wait for him first.`);
    },
  },
  "Embedded machines": {
    fourth({ a, b, c, easy, hard }) {
      if (easy) return task(`The heater in the egg box gives ${2 * b * c} watts when it is on. The chip keeps it on for exactly half of every second. What is its average power, in watts?`,
        b * c, "It gives its full power for half the time and nothing for the rest.", `Half of ${2 * b * c} is ${b * c} watts. The eggs feel only the average.`);
      const cycle = a + b;
      return task(`The heater in the egg box gives ${c * cycle} watts when it is on. The chip switches it on for ${a} milliseconds, off for ${b}, and repeats. ${hard ? `A ${b}-watt lamp stays on all the time and warms the box as well. What is the average power of the two together, in watts?` : "What is its average power, in watts?"}`,
        a * c + (hard ? b : 0), "What fraction of each full cycle is the heater on?",
        `The heater is on for ${a} of every ${cycle} milliseconds. ${c * cycle} × ${a} ÷ ${cycle} = ${a * c} watts${hard ? `, and the lamp makes it ${a * c + b}` : ""}.`);
    },
    fifth({ a, b, c, rise, easy, hard }, m) {
      if (rise) {
        const byte = "The chip counts heat in one byte, adding 1 for every joule. After 255 the byte goes back to 0 and carries on.";
        if (easy) return task(`${byte} It shows ${m} now. How many more joules will bring it back to 0?`,
          256 - m, "Going from 255 to 0 takes one joule as well.", `The byte has 256 values, so it needs 256 − ${m} = ${256 - m} more.`);
        const start = hard ? a : 0;
        const seconds = hard ? 100 * c : 40 * c;
        const count = start + m * seconds;
        return task(`${byte} It starts at ${start}. The heater’s average of ${m} watts then adds ${m} joules every second for ${seconds} seconds. What does the byte show at the end?`,
          count % 256, "Find the true count first. Then take away every complete trip round the byte.",
          `The true count is ${start ? `${start} + ` : ""}${m} × ${seconds} = ${count}. That is ${many(Math.floor(count / 256), "full trip")} of 256, with ${count % 256} left over. The heat is fine. Only the counter jumped.`);
      }
      if (easy) return task(`The egg box needs ${m} joules every second. The chip freezes with the heater stuck on, giving ${3 * m} joules a second. A watchdog restarts it after ${b} seconds. How many more joules than it needed did the box receive?`,
        2 * m * b, "Find the extra heat in a single second.", `${3 * m} − ${m} = ${2 * m} extra joules a second. Over ${b} seconds that is ${2 * m * b}. The watchdog came in time.`);
      const extra = 2 * m * (b + c) - m * c;
      return task(`The egg box needs ${m} joules every second. The chip freezes with the heater stuck on, giving ${3 * m} joules a second for ${b + c} seconds. A watchdog then restarts the chip, and the heater is off for ${c} seconds. ${hard ? `The same thing happens ${a} times in the night. ` : ""}How many more joules than it needed did the box receive ${hard ? "altogether" : "over the whole time"}?`,
        extra * (hard ? a : 1), "Compare each part with what the box needed. One part gives too much and the other too little.",
        `Stuck on, the box gains ${2 * m} extra each second, or ${2 * m * (b + c)}. While off it misses ${m} × ${c} = ${m * c}. That leaves ${extra} extra${hard ? ` each time, or ${extra * a} over the night` : ""}.`);
    },
  },
  "Signals and networks": {
    fourth({ a, b, c, easy, hard }) {
      if (easy) return task(`The baby’s photograph crosses the water as ${a * b} pieces, set out in ${b} rows of ${a}. Each row gets one spare piece that can rebuild a lost one. How many pieces are sent in all?`,
        a * b + b, "How many spares does the whole picture need?", `${a * b} picture pieces and ${b} spares make ${a * b + b}. A missing piece can now be worked out from the rest of its row.`);
      const layer = a * b + a + b + (hard ? 1 : 0);
      return task(`The baby’s photograph crosses the water in ${c} colour layers. Each layer is a grid of ${b} rows with ${a} pieces in each. Every row gets a spare piece, and so does every column${hard ? ". One more spare in each layer checks the spares themselves" : ""}. How many pieces are sent in all?`,
        c * layer, "Finish one layer completely, with its spares, before you count the others.",
        `One layer has ${a * b} picture pieces, ${b} row spares and ${a} column spares${hard ? ", plus 1 more" : ""}, which makes ${layer}. ${c} layers make ${c * layer} pieces.`);
    },
    fifth({ a, b, c, rise, easy, hard }, m) {
      if (rise) {
        if (hard) {
          const groups = bits(m);
          return task(`The photograph needs ${m} pieces sent. On a crowded network the radio begins with a batch of 1 piece. Each time a reply comes back it doubles the batch, to 2, then 4, and so on. The last batch may be smaller. How many batches does the photograph take?`,
            groups, "Add the batches as you go. How does the running total compare with the next batch?",
            `${groups - 1} batches send only ${2 ** (groups - 1) - 1} pieces. ${groups} can send up to ${2 ** groups - 1}, which is enough for ${m}. The baby’s face fills in from the top.`);
        }
        const size = a + b;
        const groups = Math.ceil(m / size);
        return task(`The photograph needs ${m} pieces sent. The radio sends up to ${size} pieces in a batch, then waits for a reply before the next. ${easy ? "How many batches does it take?" : `Each batch and its reply take ${c} seconds together. How many seconds pass before the last reply?`}`,
          easy ? groups : groups * c, "The last batch does not have to be full.",
          `One batch fewer than ${groups} would carry at most ${size * (groups - 1)} pieces, so it takes ${groups}. ${easy ? "" : `${groups} × ${c} = ${groups * c} seconds. `}The baby’s face fills in from the top.`);
      }
      const [base, clock] = hard ? [5, 23] : [2, 11];
      const open = power(base, a, clock);
      if (easy) return task(`The postmistress hides the number ${m} in a message. To make her secret key she starts at 1, doubles it ${a} times, and keeps only the remainder after dividing by 11. She adds the key to ${m}. What number does she send?`,
        m + open, "Double first. Then take away 11 until you cannot.", `Doubling gives ${2 ** a}, which leaves ${open} after the elevens are removed. She sends ${m} + ${open} = ${m + open}.`);
      const key = power(open, b, clock);
      const times = hard ? c : 1;
      return task(`On this link, numbers wrap round. After every multiplication, keep only the remainder after dividing by ${clock}. The postmistress starts at 1, multiplies by ${base} a total of ${a} times and reads the result aloud. Her daughter starts at 1 and multiplies by that result a total of ${b} times. This gives their shared key. The postmistress hides ${m} by adding ${hard ? `${c} copies of the key` : "the key"}. What number does she send?`,
        m + times * key, "There are two stages. The number spoken aloud after the first one is what the daughter multiplies by.",
        `The number read aloud is ${open}. The daughter’s ${b} multiplications by ${open} wrap round to the key, ${key}. The message goes out as ${m} + ${hard ? `${c} × ${key}` : key} = ${m + times * key}. Real links use far larger numbers, and the radio club hears only noise.`);
    },
  },
  "Living & brain-like computers": {
    fourth({ a, b, c, easy, hard }) {
      const pulses = b * c + (hard ? c - 1 : 0);
      if (easy) return task(`The salesman’s chip copies a nerve. Each pulse adds ${a} units of charge. At ${a * b} units it fires a spike and drops to 0. It starts at 0. How many pulses make it fire ${c} spikes?`,
        pulses, "How many pulses does a single spike need?", `${a * b} ÷ ${a} = ${b} pulses for each spike. ${c} spikes take ${c} × ${b} = ${pulses}.`);
      return task(`The salesman’s chip copies a nerve. It starts at 0, and each pulse adds ${a + 1} units of charge. At ${a * b + 1} units or more it fires a spike and drops to 0. If it does not fire, 1 unit leaks away before the next pulse. ${hard ? "After each spike it needs a rest, so it ignores the next pulse. " : ""}Counting every pulse sent, which pulse sets off spike number ${c}?`,
        pulses, "Follow the charge up to the first spike. The pulse that fires it does not have time to leak.",
        `Each pulse gains ${a} after the leak, and the last one reaches ${a * (b - 1)} + ${a + 1} = ${a * b + 1}. A spike takes ${b} pulses, so ${c} take ${b * c}${hard ? `. Add the ${c - 1} ignored between spikes to get ${pulses}` : ""}.`);
    },
    fifth({ a, b, c, rise, easy, hard }, m) {
      if (rise) {
        const bases = 4 * m;
        if (easy) return task(`The grocer saves a note from her mother in DNA. It has ${m} letters, one for each pulse in the chip’s test. Each letter takes 8 bits, and one DNA base stores 2 bits. How many bases does the note need?`,
          bases, "Find how many bases hold a single letter.", `8 ÷ 2 = 4 bases for each letter, and 4 × ${m} = ${bases}. The bead has room to spare.`);
        const strands = Math.ceil(bases / 20);
        const length = bases + strands * a;
        return task(`The grocer saves a note of ${m} letters in DNA, one for each pulse in the chip’s test. Each letter takes 8 bits, and one base stores 2 bits. The message is cut into strands that hold up to 20 bases of it. Every strand also carries ${a} bases that say where it belongs. ${hard ? `She keeps ${b} complete copies. ` : ""}How many bases are made in all?`,
          length * (hard ? b : 1), "Count the bases in the message, then the strands, then the address on each strand.",
          `The message takes 4 × ${m} = ${bases} bases on ${strands} ${strands === 1 ? "strand" : "strands"}. Addresses add ${strands} × ${a} = ${strands * a}, which makes ${length}${hard ? `. ${b} copies need ${length * b}` : ""}. ‘More salt than you think’ is safe.`);
      }
      const spiking = m + b * c;
      if (easy) return task(`The salesman’s chip uses 1 unit of energy for each of ${m} pulses, and ${b} more for each of the ${c} spikes it fires. How many units does it use?`,
        spiking, "Keep the cost of listening separate from the cost of firing.", `${m} + ${c} × ${b} = ${spiking} units. Now the grocer has a number to compare.`);
      const rate = hard ? a + 1 : a;
      const saving = rate * m - spiking;
      return task(`The grocer tests the salesman’s promise. An ordinary chip uses ${rate} units of energy for each of ${m} pulses. His chip uses 1 for each pulse and ${b} more for each of the ${c} spikes it fires. How many units does his chip save ${hard ? `over ${b} identical tests` : "in this test"}?`,
        saving * (hard ? b : 1), "Work out the full cost of each chip before you compare them.",
        `The ordinary chip uses ${rate} × ${m} = ${rate * m}. His uses ${m} + ${c} × ${b} = ${spiking}. The saving is ${saving}${hard ? ` a test, or ${saving * b} over ${b}` : ""}. ${saving ? "That part of the marvel is real." : "For this job there is no marvel at all."}`);
    },
  },
  "Beyond silicon": {
    fourth({ a, b, c, easy, hard }) {
      const rule = "To find an answer’s strength, add its arrows and square the total.";
      if (easy) return task(`In the lamplighter’s daughter’s circuit, every route to an answer adds an arrow of +1 or −1. ${rule} The answer ‘storm’ has ${a} routes, and all of them are +1. What is its strength?`,
        a * a, "Add before you square.", `The arrows add up to ${a}, and ${a} × ${a} = ${a * a}. Routes that agree make an answer much stronger.`);
      if (hard) return task(`In the lamplighter’s daughter’s circuit, a route to the answer ‘storm’ has a first and a second step. There are ${a + b} first steps marked + and ${b} marked −. Any of them can lead to any of ${c + 1} second steps marked + and ${c} marked −. A route’s arrow is +1 if its two marks match and −1 if they differ. ${rule} What is the strength of ‘storm’?`,
        a * a, "Add up the arrows for all the routes through a single second step. Which second steps cancel each other?",
        `The first steps add up to ${a + b} − ${b} = ${a}, and the second to ${c + 1} − ${c} = 1. All the routes together give ${a} × 1 = ${a}. Its square is ${a * a}. Most of the routes cancelled like ripples meeting.`);
      const plus = a + b + c;
      return task(`In the lamplighter’s daughter’s circuit, every route to an answer adds an arrow of +1 or −1. ${rule} The answer ‘storm’ has ${plus} arrows of +1 and ${b} of −1. Then she finds ${c} more routes of −1 that she had missed. What is its strength?`,
        a * a, "Opposite arrows cancel before anything is squared.",
        `${plus} − ${b} − ${c} = ${a}, and ${a} × ${a} = ${a * a}. Like ripples, the routes cancelled where they met out of step.`);
    },
    fifth({ b, c, rise, easy, hard }, m) {
      if (rise) {
        const link = `Turning a message into light costs ${m} units of energy, one for each unit of strength in ‘storm’.`;
        if (easy) return task(`${link} Sending the light costs ${b} more for each kilometre of glass fibre. The school is ${c} km away. How many units does one message cost?`,
          m + b * c, "Pay for the conversion once and for the distance by the kilometre.", `${m} + ${b} × ${c} = ${m + b * c} units. The lighthouse says good morning.`);
        const fixed = hard ? 2 * m : m;
        const km = Math.floor(fixed / c) + 1;
        return task(`${link} ${hard ? "Turning it back at the other end costs the same again. " : ""}Glass fibre then costs ${b} units a kilometre. Copper needs no conversion, and costs ${b + c} a kilometre. What is the shortest whole number of kilometres at which fibre costs less than copper?`,
          km, "How much does fibre win back in each kilometre? A tie is not enough.",
          `Fibre saves ${b + c} − ${b} = ${c} a kilometre and has ${fixed} to win back. After ${km - 1} km it has saved ${c * (km - 1)}, which is not more than ${fixed}. At ${km} km it has saved ${c * km}.`);
      }
      const row = hard ? 2 * c + 1 : 3;
      if (easy) return task(`To protect a message of ${m} qubits, each one is spread over a row of 3. A check compares two neighbours in a row without reading the message. How many checks cover every neighbouring pair in all the rows?`,
        2 * m, "Draw one row of 3 and count the gaps.", `Each row of 3 has 2 neighbouring pairs, so ${m} rows need ${2 * m} checks.`);
      const each = row + row - 1;
      return task(`To protect a message of ${m} qubits, each one is spread over a row of ${hard ? `qubits. The row is just long enough for the unharmed ones to outnumber ${c} flipped ones` : "3"}. Each neighbouring pair in a row also needs a helper qubit, which compares the two without reading the message. How many qubits does the whole machine need?`,
        m * each, hard ? "Find the row length first. Then count the gaps between neighbours." : "Count the row and its helpers together.",
        `${hard ? `To outvote ${c} flips a row needs ${c + 1} others, so ${row} qubits. ` : ""}A row of ${row} has ${row - 1} neighbouring pairs, so it uses ${row} + ${row - 1} = ${each}. The message needs ${m} × ${each} = ${m * each}. ‘Not yet,’ she writes, and pins it above her desk.`);
    },
  },
};
