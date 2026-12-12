import { many, task, type RealmLocks } from "./realm-locks-kit";

/** Realms of living things, sky, sea, stone and the choices people share. */
export const NATURE_LOCKS: Record<string, RealmLocks> = {
  "Chemistry & materials": {
    fourth({ a, b, c, easy, hard }) {
      const iron = 2 * a * b;
      const rust = "One unit of rust joins 2 iron atoms to 3 oxygen atoms.";
      if (easy) return task(`${rust} A flake from the cook’s pan holds ${iron} iron atoms, and there is plenty of oxygen. How many units of rust can form?`,
        a * b, "Share the iron into pairs.", `${iron} ÷ 2 = ${a * b} units. The wet salt only sped up what iron does anyway.`);
      const pairs = hard ? 3 * b * c : 0;
      const oxygen = hard ? 2 * pairs : 3 * b * c;
      const byOxygen = oxygen / 3;
      const units = Math.min(a * b, byOxygen);
      return task(`${rust} Under the cook’s pan, ${iron} iron atoms meet ${hard ? `${pairs} oxygen molecules. Each molecule is a pair of oxygen atoms` : `${oxygen} oxygen atoms`}. How many complete units of rust can form before one ingredient runs out?`,
        units, "Find how many units each ingredient could make by itself.",
        `${hard ? `${pairs} molecules hold ${oxygen} oxygen atoms. ` : ""}Iron could make ${iron} ÷ 2 = ${a * b} units and oxygen ${oxygen} ÷ 3 = ${byOxygen}. ${units === a * b && units === byOxygen ? "They run out together" : "The smaller number sets the limit"}, so ${units} form.`);
    },
    fifth({ a, b, c, rise, easy, hard }, m) {
      if (rise) {
        if (easy) return task(`Lemon juice cleans the pan. Each unit of rust takes 6 acid particles to dissolve, and the flake has ${m} units. How many acid particles are used?`,
          6 * m, "Every unit of rust needs the same amount.", `6 × ${m} = ${6 * m} acid particles. The pan shines where the lemon sat.`);
        const crust = hard ? 2 * a * b : 0;
        const acid = 6 * m + crust;
        return task(`Lemon juice cleans the cook’s pan. Each unit of rust takes 6 acid particles to dissolve, and there are ${m} units. ${hard ? `The kettle has ${a * b} units of chalky crust, which take 2 each. ` : ""}A tiny droplet carries ${c} acid particles. How many whole droplets does she need ${hard ? "for both" : "for the pan"}?`,
          Math.ceil(acid / c), "Count the acid particles first. Any shortage means one more droplet.",
          `${hard ? `6 × ${m} + 2 × ${a * b}` : `6 × ${m}`} = ${acid} particles. ${Math.ceil(acid / c)} droplets bring ${c * Math.ceil(acid / c)}, and one fewer would not be enough.`);
      }
      if (easy) return task(`Each unit of rust holds 2 iron atoms and 3 oxygen atoms. The flake has ${m} units of rust. How many oxygen atoms did the pan take from the air and water?`,
        3 * m, "The iron was there already.", `3 × ${m} = ${3 * m} oxygen atoms. Rust is the pan with something added.`);
      return task(`Each unit of rust holds 2 iron atoms and 3 oxygen atoms. An iron atom weighs 56 on the atomic scale and an oxygen atom 16. The cook’s flake has ${m} units of rust. ${hard ? "What does all the rust weigh on that scale?" : "How much heavier did the iron become by rusting?"}`,
        (hard ? 160 : 48) * m, hard ? "Weigh one complete unit first." : "Only one of the two ingredients was added to the iron.",
        `${hard ? "2 × 56 + 3 × 16 = 160" : "The added oxygen weighs 3 × 16 = 48"} for each unit, and ${hard ? 160 : 48} × ${m} = ${(hard ? 160 : 48) * m}. A rusty pan is heavier than the iron it was made from.`);
    },
  },
  "Stars and telescopes": {
    fourth({ a, b, c, easy, hard }) {
      const target = easy ? 2 : 4;
      const factor = target * b;
      const clear = factor * factor;
      const lost = easy ? 0 : 4 * (a + c);
      const photos = (hard ? 2 * clear : clear) + lost;
      return task(`In one photograph the camera’s crackle is ${b} times as strong as grandfather’s star. Stacking photographs makes the star stand out, but slowly. 4 photos make it 2 times clearer, 9 make it 3 times clearer, and so on. The granddaughter wants the star ${target} times as strong as the crackle. ${easy ? "" : `Wind ruins her first ${4 * c} photos and a passing lamp ruins ${4 * a} more. `}${hard ? "After that, cloud spoils every second one. " : ""}How many photos must she take in all?`,
        photos, "How many times clearer must the star become? Compare 4 with 2, and 9 with 3.",
        `The star must go from 1/${b} of the crackle to ${target} times it, which is ${factor} times clearer. That takes ${factor} × ${factor} = ${clear} good photos${easy ? "" : `. ${hard ? `With half of them spoiled she needs ${2 * clear}. ` : ""}Add the ${lost} lost at the start to get ${photos}`}.`);
    },
    fifth({ a, b, c, rise, easy, hard }, m) {
      if (rise) {
        const needed = m / 4;
        if (easy) return task(`The small telescope would need ${m} photos. The school’s larger mirror gathers 4 times as much light, so each of its photos does the work of 4. How many photos will the granddaughter need with it?`,
          needed, "Group the old photos into fours.", `${m} ÷ 4 = ${needed} photos. A wider mirror buys back part of the night.`);
        const minutes = needed * a;
        return task(`The small telescope would need ${m} photos. The school’s mirror is twice as wide and twice as tall, so it gathers more light and each photo does the work of several. Each photo takes ${a} minutes. ${hard ? `The sky stays dark and clear for ${b} hours a night. How many nights will the granddaughter need?` : "How many minutes of photographs will the granddaughter need with it?"}`,
          hard ? Math.ceil(minutes / (60 * b)) : minutes, "Draw a square, then one twice as wide and twice as tall. How many small squares fit inside?",
          `The mirror has 2 × 2 = 4 times the area, so ${m} ÷ 4 = ${needed} photos will do. They take ${needed} × ${a} = ${minutes} minutes${hard ? `. At ${60 * b} minutes a night that takes ${many(Math.ceil(minutes / (60 * b)), "night")}` : ""}.`);
      }
      const lines = easy ? c : b + c;
      const stray = hard ? a : 0;
      if (easy) return task(`Iron in the star swallows a little light of one colour. Each photo is missing ${c} specks of light in that dark line. How many are missing across ${m} good photos?`,
        c * m, "Each photo adds the same small clue.", `${c} × ${m} = ${c * m} specks. The line of iron rises out of the noise.`);
      return task(`Iron in the star swallows light in two narrow lines. In each photo the bright colours on either side show ${20 + stray} specks of light${hard ? `, but ${stray} of those are stray moonlight` : ""}. One dark line shows ${20 + stray - b} and the other ${20 + stray - c}${hard ? ", with the same stray moonlight in them" : ""}. How many specks of starlight has the iron swallowed across ${m} good photos?`,
        lines * m, "Compare each dark line with the colours beside it.",
        `${hard ? "The moonlight is in both numbers, so it cancels when you subtract. " : ""}The lines are missing ${b} and ${c}, or ${lines} a photo. Across ${m} photos that is ${lines * m}. Our Sun shows iron lines too.`);
    },
  },
  "Cells & energy": {
    fourth({ a, b, c, easy, hard }) {
      const light = 8 + b;
      if (easy) return task(`In each of ${light} daylight hours the boy’s bean makes ${2 * a} sugars. Overnight it burns ${c} to stay alive. How many sugars does it have to spare after a full day and night?`,
        2 * a * light - c, "Count everything the leaves make before you take off what the plant uses.", `${light} × ${2 * a} = ${2 * a * light} made, and ${2 * a * light} − ${c} = ${2 * a * light - c} to spare.`);
      const made = hard ? 2 * a * 8 + a * b : 2 * a * light;
      const spare = made - 24 - c;
      return task(`The boy’s bean makes ${2 * a} sugars in each hour of sunshine. The window gets ${light} hours of daylight${hard ? `, but for ${b} of them a passing cloud halves what the leaves can make` : " and all of it is sunny"}. The bean burns 1 sugar every hour, day and night, and its growing tip takes ${c} more a day. How many sugars does it have to spare after 24 hours?`,
        spare, "Plants use sugar in the light as well as in the dark.",
        `The leaves make ${hard ? `8 × ${2 * a} + ${b} × ${a}` : `${light} × ${2 * a}`} = ${made}. The bean burns 24 in a whole day and its tip takes ${c}, which leaves ${spare}.`);
    },
    fifth({ b, c, rise, easy, hard }, m) {
      if (rise) {
        if (easy) return task(`The bean spends one day’s spare sugar, ${m}, to grow a new leaf. The leaf then adds ${b} sugars to every day. How many sugars does the bean save in the next 2 days?`,
          2 * (m + b), "Each of those days brings the old amount and the leaf’s extra.", `Each day now saves ${m} + ${b} = ${m + b}. Two days save ${2 * (m + b)}.`);
        const days = Math.ceil(m / b);
        if (hard) return task(`A new leaf costs the bean ${m} sugars, one day’s savings. Every day after that the leaf makes ${b + c} sugars and uses ${c} of them itself. How many sugars better off is the bean, after paying for the leaf, once it has worked for 90 days?`,
          90 * b - m, "Find what the leaf really adds in one day. Its price is paid once.", `The leaf adds ${b + c} − ${c} = ${b} a day, or ${90 * b} in 90 days. Take away its price to get ${90 * b - m}. Leaves are slow, good bargains.`);
        return task(`A new leaf costs the bean ${m} sugars, one day’s savings. Every day after that the leaf adds ${b} sugars. How many whole days must it work before it has made at least what it cost?`,
          days, "The last day may take it past the price.", `After ${many(days - 1, "day")} it has made ${b * (days - 1)}, which is less than ${m}. After ${days} days it has made ${b * days}. Then it starts to pay.`);
      }
      if (easy) return task(`The roots burn ${m} sugars. Each sugar lets a cell make 30 tokens of energy. A tiny rotor makes 3 tokens with each full turn. How many turns do the rotors make?`,
        10 * m, "How many turns does one sugar pay for?", `30 ÷ 3 = 10 turns for each sugar, and ${m} sugars give ${10 * m}. The smallest motors in the kitchen are in the beans.`);
      const tokens = (hard ? 27 : 30) * m;
      return task(`The roots burn ${m} sugars. Each sugar gives 30 tokens of energy. ${hard ? "The cells keep a tenth of the tokens for repairs. " : ""}Pulling one grain of mineral in from the soil costs ${c} tokens. How many whole grains can the roots pull in?`,
        Math.floor(tokens / c), "Find the tokens available first. Part of a grain does not count.",
        `${hard ? `${30 * m} tokens less a tenth leaves ${tokens}` : `${m} × 30 = ${tokens} tokens`}. At ${c} each, they pay for ${Math.floor(tokens / c)} whole grains.`);
    },
  },
  "Orbits and navigation": {
    fourth({ a, b, c, easy, hard }) {
      const [west, east] = [a * b, b * c];
      const place = `Barnaby’s boat is on the straight line between the west and east piers, which are ${west + east} chart marks apart.`;
      if (easy) return task(`${place} A signal from the east pier crosses 1 mark each microsecond and takes ${east} to reach him. How many marks is he from the west pier?`,
        west, "Turn the delay into a distance from the pier that sent it.", `${east} microseconds is ${east} marks from the east pier. ${west + east} − ${east} = ${west} marks from the west.`);
      if (hard) return task(`${place} Signals cross 1 mark each microsecond. His receiver’s clock is wrong, and adds the same unknown error to every delay. The west pier’s signal seems to take ${west + c} microseconds and the east pier’s ${east + c}. How many marks is he really from the west pier?`,
        west, "The two true delays must add up to the distance between the piers.",
        `The delays add up to ${west + east + 2 * c}, which is ${2 * c} too many, so each has an error of ${c}. The west pier is ${west + c} − ${c} = ${west} marks away. Barnaby’s receiver does this with satellites.`);
      return task(`A signal crosses 1 chart mark each microsecond. The west pier’s signal seems to take ${west + c} microseconds to reach Barnaby’s boat, but his receiver’s clock runs ${c} microseconds ahead of the pier’s. How many marks is he from the west pier?`,
        west, "If your clock is ahead, does a message seem to arrive earlier or later than it did?",
        `A clock that is ahead makes the signal look ${c} microseconds too late. ${west + c} − ${c} = ${west}, so he is ${west} marks away.`);
    },
    fifth({ a, b, c, rise, easy, hard }, m) {
      if (rise) {
        if (easy) return task(`Barnaby sits still, ${m} marks from the west pier. A satellite’s clock gains 38 microseconds a day, and each one adds a mark to his reading. With no correction, how many marks would the receiver show after ${c} days?`,
          m + 38 * c, "Find the error after all the days, then add it to the true place.", `The error grows to 38 × ${c} = ${38 * c}. The receiver would show ${m} + ${38 * c} = ${m + 38 * c} while the boat never moved.`);
        const drift = 8 - b;
        const days = Math.floor(m / drift) + 1;
        return task(`Barnaby sits still, ${m} marks from the west pier. A satellite’s clock gains 38 microseconds a day, and each uncorrected one adds a mark to his reading. An old receiver corrects only ${30 + b} of the 38. ${hard ? "After how many whole days is the error first greater than his true distance?" : `What distance does it show after ${c} days?`}`,
          hard ? days : m + drift * c, "Find how much error slips through in one day.",
          `Each day 38 − ${30 + b} = ${drift} marks slip through. ${hard ? `After ${many(days - 1, "day")} the error is ${drift * (days - 1)}, no more than ${m}. After ${many(days, "day")} it is ${drift * days}.` : `After ${c} days the receiver shows ${m} + ${drift * c} = ${m + drift * c}.`} The makers are right to correct all of it.`);
      }
      // The extra 10 marks always take more than one spell.
      const stroke = a + c;
      const far = m + 10;
      const trip = `Barnaby is ${m} marks from the west pier, and the drowned bakery lies 10 marks beyond it. He rows straight there with his painted float.`;
      if (easy) return task(`${trip} The water is still. He covers ${stroke} marks in each spell of rowing, and the last spell may be shorter. How many spells does he need?`,
        Math.ceil(far / stroke), "Find the whole distance first. Any part left over needs one more spell.",
        `He has ${m} + 10 = ${far} marks to row. One spell fewer than ${Math.ceil(far / stroke)} covers only ${stroke * (Math.ceil(far / stroke) - 1)}, so he needs ${Math.ceil(far / stroke)}.`);
      const spells = Math.ceil((far - stroke) / a) + 1;
      const before = a * (spells - 1);
      const rowed = far + c * (spells - 1);
      return task(`${trip} In each spell he gains up to ${stroke} marks. Then he rests, and the current carries him back ${c}. He drops the float the moment he arrives. ${hard ? "How many marks does he row in all, counting the ones he has to row again?" : "In which spell of rowing does he arrive?"}`,
        hard ? rowed : spells, "He does not drift back after he arrives, so treat the last spell differently.",
        `The bakery is ${m} + 10 = ${far} marks away. A full spell and rest gain ${stroke} − ${c} = ${a}. After ${spells - 1} of them he has ${far - before} marks to go, so he arrives in spell ${spells}. ${hard ? `The current cost him ${spells - 1} × ${c} = ${c * (spells - 1)} marks, so he rows ${far} + ${c * (spells - 1)} = ${rowed}.` : "The float remembers the cinnamon rolls."}`);
    },
  },
  "Code of life": {
    fourth({ a, b, c, easy, hard }) {
      const parts = a * b;
      const letters = 3 * parts;
      if (easy) return task(`A cell reads its message in words of 3 letters, and each word adds one part to a chain. A harbour kitten’s message has ${letters} letters. How many parts does the chain have?`,
        parts, "Split the letters into words.", `${letters} ÷ 3 = ${parts} parts. Four kinds of letter are enough to spell a whole cat.`);
      const cut = hard ? 2 * a + 1 : 0;
      const total = letters + 3 + c + cut;
      return task(`A cell reads its message in words of 3 letters. It skips the first ${c} letters, until it meets the start word. Every word from there adds one part to a chain, except the last, which says stop. A harbour kitten’s message has ${total} letters in all. ${hard ? `Before reading it, the cell cuts out a stretch of ${cut} letters from the middle. ` : ""}How many parts does the chain have?`,
        parts, "Set aside the letters that add no part before you make words.",
        `Take away ${c} skipped letters, ${hard ? `${cut} cut out, ` : ""}and 3 for the stop word. ${total} − ${c + cut + 3} = ${letters} letters add parts, and ${letters} ÷ 3 = ${parts}.`);
    },
    fifth({ a, b, c, rise, easy, hard }, m) {
      if (rise) {
        if (hard) {
          const last = Math.min(c + 2, m);
          return task(`A message spells a chain of ${m} parts in words of 3 letters. A copying slip drops one letter from word 2, one from word 3 and one from word ${last}. The cell still reads in threes. How many of the ${m} parts are certain to be what was planned?`,
            m - last + 1, "How many letters have to go missing before the later words line up again?",
            `The first loss shifts every later word. After the third, in word ${last}, a whole word’s worth is missing and the rest line up again. Words 2 to ${last} may be wrong, which leaves ${m} − ${last - 1} = ${m - last + 1} certain.`);
        }
        return task(`A message spells a chain of ${m} parts in words of 3 letters. A copying slip drops one letter from word ${b}. ${easy ? "Every later letter moves up one place, so that word and all the words after it may be wrong." : "The cell still reads in threes."} How many of the ${m} planned parts may be wrong?`,
          m - b + 1, easy ? "Count the damaged word as well." : "Write out three short words, rub out a letter from the first and read in threes again.",
          `The ${b - 1} ${b === 2 ? "word" : "words"} before the slip ${b === 2 ? "is" : "are"} safe. ${m} − ${b - 1} = ${m - b + 1} may be wrong. One changed letter is usually kinder than one lost letter.`);
      }
      const queue = m + (b - 1) * a;
      if (easy) return task(`A ribosome adds one part to a chain every second. Each chain has ${m} parts. One ribosome builds ${b} chains, one after another. How many seconds does it take?`,
        b * m, "It finishes each chain before it starts the next.", `${b} × ${m} = ${b * m} seconds. A busy cell would not wait that long.`);
      return task(`A ribosome adds one part every second, and each chain has ${m} parts. ${b} ribosomes follow one another along the same message. Each starts ${a} seconds after the one before and builds one chain. ${hard ? `How many seconds do they save, compared with one ribosome building ${b} chains in turn?` : "How many seconds pass from the first start until the last chain is finished?"}`,
        hard ? b * m - queue : queue, "When does the last ribosome start?",
        `The last one starts after ${b - 1} × ${a} = ${(b - 1) * a} seconds and works for ${m}, so all are done at ${queue}. ${hard ? `In turn they would take ${b * m}, so the queue saves ${b * m - queue}.` : "Cells really do queue their ribosomes like this."}`);
    },
  },
  "Nerves & body": {
    fourth({ a, b, c, easy, hard }) {
      const time = 2 * a + b;
      if (easy) return task(`A touch on the baby’s hand sends a signal to her spine. It crawls along ${a} mm of bare nerve, taking 2 milliseconds for each, then makes ${b} leaps along the wrapped part at 1 millisecond each. How many milliseconds does it take?`,
        time, "Time the bare part and the wrapped part separately.", `2 × ${a} + ${b} = ${time} milliseconds. The wrapping lets the signal leap.`);
      return task(`A touch on the baby’s hand sends a signal to her spine. It covers ${2 * a * c} mm of bare nerve at ${c} mm per millisecond, then ${10 * b * c} mm of wrapped nerve ten times as fast. ${hard ? `On the way it crosses ${c} tiny gaps, each taking 1 millisecond. ` : ""}How many milliseconds does it take?`,
        time + (hard ? c : 0), "Find the speed in the wrapped part, then the time for each part.",
        `The bare part takes ${2 * a * c} ÷ ${c} = ${2 * a} ms. The wrapped part takes ${10 * b * c} ÷ ${10 * c} = ${b} ms${hard ? `. The gaps add ${c}` : ""}. The touch arrives after ${time + (hard ? c : 0)} ms.`);
    },
    fifth({ a, b, c, rise, easy, hard }, m) {
      if (rise) {
        if (easy) return task(`The baby’s hand moves ${c} mm every millisecond. Feeling the toy takes ${m} milliseconds to reach her spine, and her hand keeps going until then. How many mm does it travel past the toy?`,
          c * m, "Her hand does not slow down until the signal arrives.", `${c} × ${m} = ${c * m} mm. Her aim is fine. The message is late.`);
        const speed = hard ? c + 1 : c;
        return task(`The baby’s hand moves ${c} mm every millisecond and keeps going until a touch signal arrives. That used to take ${m} milliseconds. New wrapping on her nerves has saved ${a} of them${hard ? ", and her hand now moves 1 mm faster every millisecond" : ""}. How many mm does her hand travel past the toy now?`,
          speed * (m - a), "Use the new delay. What is her hand doing during it?",
          `The signal now takes ${m} − ${a} = ${m - a} ms. At ${speed} mm each, her hand goes ${speed * (m - a)} mm past. A few weeks ago, at ${c} mm each, it was ${c * m}.`);
      }
      if (easy) return task(`A muscle fibre works like a ratchet. Each step shortens one of its links by ${a} nanometres. One link takes ${m} steps, one for each millisecond the signal took. By how many nanometres does it shorten?`,
        a * m, "Every step pulls the same distance.", `${a} × ${m} = ${a * m} nanometres. Millions of links pull together when she grips a finger.`);
      const steps = hard ? m - 2 : m;
      return task(`A muscle thread has ${b} links joined end to end. Every working step shortens every link by ${a} nanometres. ${c} of these threads lie side by side and pull together for ${m} milliseconds, with one step each millisecond${hard ? " after the first 2, which are spent letting go of the last grip" : ""}. By how many nanometres does the bundle shorten?`,
        a * b * steps, "Threads side by side make the pull stronger. Do they make it longer?",
        `There are ${steps} working steps, so a thread shortens by ${b} × ${a} × ${steps} = ${a * b * steps} nanometres. The others shorten beside it. They add strength, and the distance stays the same.`);
    },
  },
  "Cosmic history": {
    fourth({ a, b, c, easy, hard }) {
      const near = 10 * a;
      if (easy) return task(`From opposite ends of the year, a star twice as far away shifts only half as much. A star ${near} light-years away shifts ${2 * b} dots between the two photographs. The daughter’s star shifts ${b} dots. How many light-years away is it?`,
        2 * near, "Compare the two shifts.", `${b} is half of ${2 * b}, so her star is twice as far. 2 × ${near} = ${2 * near} light-years.`);
      const tilt = hard ? a : 0;
      return task(`Seen from opposite ends of the year, nearby stars shift more and distant stars less, in exact proportion. A star ${near} light-years away shifts ${b * c + tilt} dots between the photographs, and the daughter’s star shifts ${b + tilt} the same way. ${hard ? `A galaxy too distant to shift seems to move ${tilt} dots that way too, because one camera was tilted. ` : ""}How many light-years away is her star?`,
        near * c, hard ? "Take the camera’s tilt out of both shifts before you compare them." : "How many times smaller is her star’s shift?",
        `${hard ? `Without the tilt the shifts are ${b * c} and ${b}. ` : ""}${b * c} ÷ ${b} = ${c}, so her star is ${c} times as far. ${c} × ${near} = ${near * c} light-years. She writes it on the back of her father’s hand.`);
    },
    fifth({ a, b, c, rise, easy, hard }, m) {
      if (rise) {
        const times = easy ? 2 : b;
        return task(`The daughter’s star is ${m} light-years away. ${hard ? "Another star truly shines 4 times as brightly" : "Another star truly shines just as brightly"}, yet from here it looks only 1/${times * times} as bright as hers. Light thins out with the square of distance${easy ? ", so a star twice as far looks a quarter as bright" : ""}. How many light-years away is the other star?`,
          (hard ? 2 : 1) * times * m, "Which number, multiplied by itself, gives the dimming?",
          `${hard ? `Its extra light means it has really been dimmed 4 × ${times * times} = ${4 * times * times} times` : `${times} × ${times} = ${times * times}`}, so it is ${(hard ? 2 : 1) * times} times as far. ${(hard ? 2 : 1) * times} × ${m} = ${(hard ? 2 : 1) * times * m} light-years.`);
      }
      const later = m + b * c;
      const model = `On the daughter’s map of the stretching sky, a galaxy ${m} squares away moves ${b} squares further off each age.`;
      if (easy) return task(`${model} It keeps that speed. How many squares away is it after ${c} ages?`,
        later, "Find how far it moves, then add where it began.", `${m} + ${b} × ${c} = ${later} squares. On her map everything distant is leaving.`);
      return task(`${model} A second galaxy in the same direction is ${a} times as far away. The further a galaxy is, the faster it goes, in exact proportion, and each keeps its own speed. After ${c} ages, how many squares ${hard ? "lie between the two galaxies" : "away is the second galaxy"}?`,
        (hard ? a - 1 : a) * later, "The second galaxy starts further away and also moves faster.",
        `The first reaches ${m} + ${b * c} = ${later}. The second begins at ${a * m} and moves ${a * b} an age, so it reaches ${a * later}. ${hard ? `The gap is ${a * later} − ${later} = ${(a - 1) * later}.` : `It is still ${a} times as far.`} Run it backward and they meet.`);
    },
  },
  "Living Math": {
    fourth({ a, b, c, easy, hard }) {
      if (hard) return task(`The teacher compares birthdays between the fair’s ${a} helpers, ${b} musicians and ${c} bakers. Each group has already checked its own members, so she compares only people from different groups. How many pairs does she have to check?`,
        a * b + b * c + a * c, "Take two groups at a time.", `${a} × ${b} + ${b} × ${c} + ${a} × ${c} = ${a * b + b * c + a * c} pairs. That is many more chances than there are people.`);
      const people = easy ? a + b : a + b + c;
      return task(`The teacher’s tent holds ${easy ? `${a} helpers and ${b} musicians` : `${a} helpers, ${b} musicians and ${c} bakers`}. She compares every person’s birthday with every other person’s, and checks each pair once. How many pairs does she check?`,
        people * (people - 1) / 2, "Each person meets everyone except themselves. Who has been counted twice?",
        `There are ${people} people, and each has ${people - 1} others to compare with. ${people} × ${people - 1} counts each pair twice, so she checks ${people * (people - 1) / 2}.`);
    },
    fifth({ a, b, c, rise, easy, hard }, m) {
      if (rise) {
        const tents = 365 * c * (hard ? a : 1);
        return task(`Any one pair of people shares a birthday with a chance of 1 in 365. Picture ${tents} tents like the teacher’s, each with ${m} pairs. ${hard ? `Every matching pair draws one card from ${a}, and one of the cards is a star. How many stars would you expect on average?` : easy ? "How many matching pairs would you expect on average?" : `Every matching pair wins ${b} tokens. How many tokens should she expect to give out on average?`}`,
          c * m * (easy || hard ? 1 : b), "How many pairs are there in all the tents? One in every 365 should match.",
          `${tents} × ${m} pairs ÷ 365 = ${tents / 365 * m} matches on average. ${hard ? `One in ${a} draws the star, which makes ${c * m}.` : easy ? "Any single tent may surprise her." : `At ${b} tokens each that is ${c * m * b}.`}`);
      }
      if (easy) return task(`The fair pond has ${m} duckweed leaves this morning, one for each pair the teacher checked. The number doubles every day. How many leaves will there be in ${a} days?`,
        m * 2 ** a, "Double once for each day.", `Doubling ${a} times is the same as multiplying by ${2 ** a}. ${m} × ${2 ** a} = ${m * 2 ** a} leaves.`);
      if (hard) return task(`The fair pond starts with ${2 * m} duckweed leaves. Each day the number doubles, and each evening the teacher scoops out ${m}. How many leaves are left after ${a} evenings?`,
        m * (2 ** a + 1), "Follow the first two days. How far above the scoop does the pond end each evening?",
        `The pond keeps ${m} leaves in balance with the scoop, and the other ${m} double every day. After ${a} evenings that is ${m} + ${m} × ${2 ** a} = ${m * (2 ** a + 1)}.`);
      const full = m * 2 ** (a + 2);
      return task(`The fair pond has ${m} duckweed leaves this morning, one for each pair the teacher checked. The number doubles every day, and ${full} leaves would cover the pond. In how many days will it be exactly a quarter covered?`,
        a, "Step back from a full pond, one day at a time.", `A quarter of ${full} is ${full / 4}. ${full / 4} ÷ ${m} = ${2 ** a}, which is ${a} doublings. Two days later the pond is full.`);
    },
  },
  "Waves, sound, and light": {
    fourth({ a, b, c, easy, hard }) {
      const steady = 100 * a;
      if (easy) return task(`Two strings that almost agree make the air throb. The throbs in each second equal the difference between their pitches in hertz. One string sounds at ${steady} Hz. The old fiddler’s string is lower, and she hears ${b} throbs a second. What is her string’s pitch, in hertz?`,
        steady - b, "The throbs tell you the size of the gap.", `${steady} − ${b} = ${steady - b} Hz. She can hear the gap close as she tunes.`);
      return task(`Two strings make the air throb once a second for each hertz between them. One sounds at ${steady} Hz. With the old fiddler’s string beside it, Pip counts ${b * c} throbs in ${c} seconds. ${hard ? `She raises her string by ${b + 1} Hz, and now there is just 1 throb a second` : "When she tightens her string a little, which raises its pitch, the throbbing slows"}. What was her string’s pitch before she touched it, in hertz?`,
        steady - b, "The throbs give the size of the gap. What happened next tells you which side of the other string she was on.",
        `${b * c} ÷ ${c} = ${b} throbs a second, so she was ${b} Hz above or below. ${hard ? `From above she would now be ${2 * b + 1} Hz away. From below she passes the other string and ends 1 Hz above it` : "Raising her string brought the two closer, so it was below"}. ${steady} − ${b} = ${steady - b} Hz.`);
    },
    fifth({ a, c, rise, easy, hard }, m) {
      if (rise) {
        if (easy) return task(`The fiddler’s open string sounds at ${m} Hz. Half the length of string sounds twice as high. She presses it down exactly in the middle. What pitch does she play, in hertz?`,
          2 * m, "The part that is free to move is shorter now.", `Half the string vibrates twice as fast, and 2 × ${m} = ${2 * m} Hz. It is the same note, one octave up.`);
        return task(`The fiddler’s open string sounds at ${m} Hz. If she shortens it, the pitch rises in exact proportion, so half the length sounds twice as high. She leaves 1/${c} of the string free to move. ${hard ? "She has also tightened it to 4 times the pull, and pitch grows with the square root of the pull. " : ""}What pitch does she play, in hertz?`,
          (hard ? 2 : 1) * c * m, hard ? "Find what each change does by itself, then use both." : "How many of these short lengths fit into the whole string?",
          `1/${c} of the length vibrates ${c} times as fast${hard ? ", and 4 times the pull doubles that" : ""}. ${hard ? `2 × ` : ""}${c} × ${m} = ${(hard ? 2 : 1) * c * m} Hz. Her stiff fingers can reach it.`);
      }
      const overtone = easy ? 2 : 3;
      // Keep the second string on a whole number of hertz.
      const gap = easy || (3 * m - c) % 2 === 0 ? c : c + 1;
      const other = easy ? 2 * m - gap : (3 * m - gap) / 2;
      return task(`A string also sings faintly at 2, 3 and 4 times its own pitch. The fiddler’s string sounds at ${m} Hz and the next one at ${other} Hz. Tones that almost agree throb once a second for each hertz between them. ${easy ? "Her string’s 2nd tone almost meets the other string itself." : "Her string’s 3rd tone almost meets the other string’s 2nd."} How many throbs do those two make ${hard ? `in ${a} seconds` : "each second"}?`,
        gap * (hard ? a : 1), easy ? "Work out her string’s faint tone first." : "Work out both faint tones first, then compare them.",
        `${overtone} × ${m} = ${overtone * m} Hz, and the other is ${easy ? "" : `2 × ${other} = `}${overtone * m - gap} Hz. They differ by ${gap}${hard ? `, so ${a} seconds hold ${gap * a} throbs` : ""}. She listens for that slow beat to tune the pair.`);
    },
  },
  "Air, oceans and climate": {
    fourth({ a, b, c, easy, hard }) {
      if (easy) return task(`Cloud forms where rising air has cooled to its dew point. Every 125 metres of height closes that gap by 1 °C. At the old woman’s gate, level with the sea, the air is ${10 + a} °C and the dew point is 10 °C. How many metres up are the flat bottoms of the clouds?`,
        125 * a, "How many degrees apart are the two temperatures?", `The gap is ${a} °C, and ${a} × 125 = ${125 * a} metres. Every cloud across that air starts at the same height.`);
      const house = 50 * c;
      return task(`${hard ? "For each 1000 metres that air rises, it cools by 10 °C while its dew point falls by 2 °C." : "Every 125 metres that air rises closes the gap to its dew point by 1 °C."} Cloud forms where the two meet. The weather-keeper’s house stands ${house} metres above the sea. There the air is ${10 + a + b} °C and the dew point ${10 + b} °C. How many metres above the sea is the cloud base?`,
        125 * a + house, hard ? "Both temperatures fall. How quickly does the gap between them close?" : "Find the height above the house first.",
        `${hard ? "The gap closes by 10 − 2 = 8 °C in 1000 metres, or 1 °C in 125. " : ""}The gap is ${a} °C, so the base is ${125 * a} metres above the house and ${125 * a} + ${house} = ${125 * a + house} above the sea.`);
    },
    fifth({ a, b, c, rise, easy, hard }, m) {
      if (rise) {
        const base = `In the old diary the cloud base is ${m} metres above the sea. Each extra degree between the air and its dew point lifts it by 125 metres.`;
        if (easy) return task(`${base} Today that gap is ${b} °C wider. How many metres above the sea is the cloud base?`,
          m + 125 * b, "Find how far the extra degrees lift the cloud.", `${b} × 125 = ${125 * b}, and ${m} + ${125 * b} = ${m + 125 * b} metres.`);
        const wider = hard ? b : b - 1;
        const [air, dew] = hard ? [a + b, a] : [b, 1];
        const top = m + 125 * wider;
        return task(`${base} Today the air is ${air} °C warmer than it was then, and damper, so the dew point is ${dew} °C higher too. ${hard ? "A balloon leaves the beach and climbs 5 metres a second. After how many seconds does it reach the cloud?" : "How many metres above the sea is the cloud base?"}`,
          hard ? top / 5 : top, "Warmer air widens the gap. Damper air closes part of it again.",
          `The gap grows by ${air} − ${dew} = ${wider} °C, which lifts the base to ${m} + ${125 * wider} = ${top} metres. ${hard ? `The balloon takes ${top} ÷ 5 = ${top / 5} seconds. ` : ""}Her great-nephew writes it down in his own hand.`);
      }
      const opening = `The tide is high ${m} minutes after midnight, by chance the same number as the cloud base. High tides come 745 minutes apart.`;
      if (easy) return task(`${opening} How many minutes after that same midnight is the next high tide?`,
        m + 745, "Count on from the first tide.", `${m} + 745 = ${m + 745} minutes. The Earth needs a little extra time to catch up with the moving Moon.`);
      const wet = hard ? 60 : 0;
      const total = m + 745 * c + wet;
      const days = Math.floor(total / 1440);
      return task(`${opening} A day has 1440 minutes. ${hard ? `The weather-keeper’s lowest step stays wet for 60 minutes after each high tide. After the high tide that comes ${c} tides later, how many minutes past the latest midnight does the step come clear?` : `How many minutes past the latest midnight is the high tide that comes ${c} tides later?`}`,
        total % 1440, "Count every minute from the first midnight, then take away the whole days.",
        `${m} + ${c} × 745${hard ? " + 60" : ""} = ${total} minutes. Take away ${days} × 1440 for the whole ${days === 1 ? "day" : "days"} to leave ${total % 1440}. Tomorrow’s line in the diary is ready.`);
    },
  },
  "Deep Earth and deep time": {
    fourth({ a, b, c, easy, hard }) {
      const half = 10 * a;
      const halvings = easy ? 2 : c;
      const made = b * (2 ** halvings - 1);
      const early = hard ? b : 0;
      return task(`Inside the mason’s stone, half of the ticking atoms turn into quiet ones every ${half} million years. A crystal now holds ${b} ticking atoms and ${made + early} quiet ones. ${hard ? `${early} of the quiet atoms were already there when the stone cooled.` : "It had no quiet atoms when the stone cooled."} How many million years ago was that?`,
        half * halvings, "Every quiet atom that formed inside was once a ticking one. How many ticking atoms were there at first?",
        `It began with ${b} + ${made} = ${b + made} ticking atoms. Halving ${b + made} down to ${b} takes ${halvings} steps, and ${halvings} × ${half} = ${half * halvings} million years.`);
    },
    fifth({ b, rise, easy, hard }, m) {
      if (rise) {
        const sides = easy ? 1 : 2;
        const moving = hard ? m - 10 : m;
        return task(`The seafloor beyond the harbour began to split when the stone cooled, ${m} million years ago. ${easy ? "Our side moves" : "The two sides move apart, and each travels"} ${b} millimetres a year, which is ${b} kilometres in a million years. ${hard ? "It stopped moving 10 million years ago. " : ""}How many kilometres ${easy ? "has our side travelled" : "now lie between two rocks that began side by side"}?`,
          sides * b * moving, easy ? "Use the distance covered in a million years." : "Both sides are moving. Add up how fast the gap grows.",
          `${hard ? `It moved for ${m} − 10 = ${moving} million years. ` : ""}${easy ? "" : `The gap grows 2 × ${b} = ${2 * b} km in a million years. `}${sides * b} × ${moving} = ${sides * b * moving} km. Fingernails grow faster than that.`);
      }
      const slow = hard ? 4 : 3;
      const each = hard ? 12 : 6;
      return task(`An earthquake sends out two waves together. The fast one travels 6 km a second and the slow one ${slow}. The mason’s recorder feels the slow wave ${m} seconds after the fast one, by chance the stone’s age in millions of years. ${easy ? "Every 6 km of distance puts them 1 second further apart. " : "Assume both waves go straight and keep their speed. "}How many km away was the earthquake?`,
        each * m, easy ? "Each second of delay stands for the same distance." : `How far behind is the slow wave after the first ${each} km?`,
        `Over ${each} km the fast wave takes ${each / 6} s and the slow one ${each / slow} s, so each second of delay means ${each} km. ${each} × ${m} = ${each * m} km away.`);
    },
  },
  "Markets and choices": {
    fourth({ a, b, c, easy, hard }) {
      const first = 2 * a;
      const sold = first + b * c;
      if (easy) return task(`At 1 coin a loaf, the bakers will bring ${first} loaves to market. Each extra coin on the price brings ${b} more. Bread settles at ${1 + c} coins, and every loaf sells. How many loaves are sold?`,
        sold, "Count how many coins the price has risen above 1.", `The price is ${c} coins above 1, so ${c} × ${b} = ${b * c} more loaves come. ${first} + ${b * c} = ${sold}.`);
      const tax = hard ? 2 : 0;
      const wanted = first + (a + b) * c + a * tax;
      return task(`At 1 coin a loaf, shoppers want ${wanted} loaves and the bakers will bring ${first}. Each extra coin shoppers pay puts off ${a} loaves. Each extra coin the bakers receive brings ${b} more. ${hard ? "Out of every loaf’s price, 2 coins now go to the flour tax, and the bakers receive the rest. " : ""}How many loaves are sold when shoppers want exactly as many as the bakers bring?`,
        sold, hard ? "Let the bakers receive 1 coin, so shoppers pay 3. How large is the gap now?" : "How much does the gap between wanted and brought shrink for each extra coin?",
        `${hard ? `If the bakers receive 1 coin, shoppers pay 3 and want ${wanted - 2 * a}. ` : ""}The gap is ${(a + b) * c} loaves and each coin closes ${a} + ${b} = ${a + b}, so ${hard ? "the bakers’" : "the"} price rises by ${c}. They bring ${first} + ${c} × ${b} = ${sold}.${hard ? " Both sides carry part of the tax." : ""}`);
    },
    fifth({ c, rise, easy, hard }, m) {
      if (rise) {
        const bay = `The north bay holds ${m} crates of fish, as many as the loaves sold at market. Left alone, the fish double each season.`;
        if (easy) return task(`${bay} Both families rest the bay for 2 seasons. How many crates does it hold then?`,
          4 * m, "Double once for each season.", `${m} × 2 × 2 = ${4 * m} crates. Waiting is doing some of the work.`);
        const left = hard ? 4 * m - 6 * c : 4 * m - 2 * c;
        return task(`${bay} Two families agree to rest the bay for 2 seasons${hard ? `, but one cheats and takes ${c} crates at the start of each season, before the fish double` : `, and then each takes ${c} crates`}. How many crates are ${hard ? "in the bay after the 2 seasons" : "left in the bay"}?`,
          left, hard ? "Follow one season at a time. A fish taken early cannot double." : "Let the bay recover before anyone fishes.",
          hard ? `(${m} − ${c}) × 2 = ${2 * (m - c)}. Then (${2 * (m - c)} − ${c}) × 2 = ${left}. Taking ${2 * c} crates early cost the bay ${6 * c}.`
            : `${m} × 2 × 2 = ${4 * m}. Both families take ${2 * c} together, which leaves ${left}. They nail the pact to the pier.`);
      }
      const price = 100 * m;
      if (easy) return task(`The youngest fisherman buys a net for ${price} coins on a card, 100 for each of the ${m} loaves sold at market. After a year the card adds 10% interest. He has paid nothing yet. How many coins does he owe?`,
        110 * m, "Ten percent is one tenth.", `A tenth of ${price} is ${10 * m}, so he owes ${price} + ${10 * m} = ${110 * m}.`);
      return task(`The youngest fisherman buys a net for ${price} coins on a card, 100 for each of the ${m} loaves sold at market. At the end of each year the card adds 10% of everything he owes. ${hard ? `Straight after the first year’s interest he pays back ${10 * m} coins.` : "He pays nothing back."} How many coins does he owe after 2 years?`,
        (hard ? 110 : 121) * m, "The second year’s interest is worked out on a new amount.",
        `After one year he owes ${110 * m}${hard ? `, and his payment brings it down to ${price}` : ""}. The second year adds ${(hard ? 10 : 11) * m}, which makes ${(hard ? 110 : 121) * m}. ${hard ? "He paid only the interest, so the net itself is still unpaid." : "Interest was charged on interest."}`);
    },
  },
  "Imaging and medicine": {
    fourth({ a, b, c, easy, hard }) {
      const hidden = a * c;
      const box = "The nurse brings her mother a practice box with four wax blocks inside, two above and two below.";
      if (easy) return task(`${box} A beam through the top row casts a shadow of ${hidden + a}, the sum of the two blocks it crosses. The top right block alone would cast ${a}. What shadow would the top left block cast?`,
        hidden, "The beam’s shadow is the two blocks added together.", `${hidden + a} − ${a} = ${hidden}. She has found a block without opening the box.`);
      const [row, column] = [hidden + a, hidden + b];
      if (hard) {
        const diagonal = hidden + c;
        const whole = hidden + a + b + c;
        return task(`${box} Each beam’s shadow is the sum of the blocks it crosses. The top row casts ${row}, the left column ${column}, and the diagonal from top left to bottom right ${diagonal}. All four blocks together cast ${whole}. What shadow would the top left block cast by itself?`,
          hidden, "All three beams cross one block. Add them up and compare with the whole box.",
          `${row} + ${column} + ${diagonal} = ${row + column + diagonal} counts the top left block three times and the others once. Take away ${whole} to leave two of it, ${2 * hidden}. The block casts ${hidden}.`);
      }
      return task(`${box} Each beam’s shadow is the sum of the two blocks it crosses. The top row casts ${row}, the left column ${column}, and the diagonal from top right to bottom left ${a + b}. What shadow would the top left block cast by itself?`,
        hidden, "Two of the beams cross the block you want. The third crosses the other two blocks they met.",
        `${row} + ${column} = ${row + column} counts the top left block twice, plus the two blocks on the diagonal. Take away ${a + b} to leave ${2 * hidden}, then halve it to get ${hidden}.`);
    },
    fifth({ a, c, rise, easy, hard }, m) {
      if (rise) {
        if (easy) return task(`Every wax layer stops half of the light that reaches it. After ${a} layers, ${m} specks of light come out of the practice box. How many went in?`,
          m * 2 ** a, "Work backward through the layers. What was there before the last one?", `Going backward, each layer doubles the light. ${m} × ${2 ** a} = ${m * 2 ** a} specks went in.`);
        const gain = 2 ** a * (hard ? 4 : 1);
        return task(`Every soft layer in the practice box lets half of the light through${hard ? ", and a chalk layer lets only a quarter through" : ""}. Behind the thickest part, ${m} specks of light arrive. The path beside it has ${a} fewer soft layers${hard ? " and 1 fewer chalk layer" : ""}. How many specks arrive there?`,
          m * gain, "Take the layers away one at a time. Each one was holding light back.",
          `${a} soft layers were hiding a factor of ${2 ** a}${hard ? ", and the chalk another 4" : ""}. ${m} × ${gain} = ${m * gain} specks. Less in the way makes a darker patch on the picture.`);
      }
      const square = m * m;
      if (easy) return task(`The scanner draws a slice of the practice box as a square picture, ${m} dots wide and ${m} dots tall. How many dots are in one slice?`,
        square, "Count the dots in one row, then the rows.", `${m} × ${m} = ${square} dots. Each one was worked out from many shadows.`);
      const slices = hard ? 2 * c : c;
      return task(`The scanner draws the practice box as ${c} slices, each ${m} dots wide and ${m} dots tall. The nurse asks for sharper pictures of the same box. The dots become half as wide and half as tall${hard ? ", and the slices half as thick" : ""}. How many dots are in the whole new scan?`,
        4 * square * slices, `How many new dots fit in the space of one old one?${hard ? " Remember the thinner slices." : ""}`,
        `Each slice is now ${2 * m} by ${2 * m}, or ${4 * square} dots. ${slices} slices hold ${4 * square * slices}, which is ${hard ? 8 : 4} times as many as before. Sharper pictures take more work.`);
    },
  },
};
