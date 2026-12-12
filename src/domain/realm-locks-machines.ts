import { many, task, type RealmLocks } from "./realm-locks-kit";

const lcm = (first: number, second: number) => {
  let shared = first;
  while (shared % second) shared += first;
  return shared;
};

/** Realms of fire, wheels, wings and wires. */
export const MACHINE_LOCKS: Record<string, RealmLocks> = {
  "Matter & light": {
    fourth({ a, b, c, easy, hard }) {
      if (easy) return task(`With its door shut, the potter’s kiln gains ${a} °C every minute. It must climb ${a * b * c} °C to turn from red to orange. Her grandson promises not to peek. How many minutes will the firing last?`,
        b * c, "How many equal one-minute gains fit into the whole climb?",
        `${a * b * c} ÷ ${a} = ${b * c} minutes. The bricks go from red to orange.`);
      const shut = b * c + a;
      const climb = a * shut - b * c;
      const hold = hard ? b : 0;
      return task(`The kiln gains ${a} °C in each minute its door is shut. On the way to orange the boy opens it ${c} times. Each peek takes one minute and loses ${b} °C. The kiln must end ${climb} °C hotter than it began${hard ? `, then hold that heat for ${hold} minutes` : ""}. How many minutes will the firing last?`,
        shut + c + hold, "The shut minutes have to win back everything the peeks lose. Remember that peeking takes time too.",
        `The peeks lose ${c} × ${b} = ${b * c} °C, so the shut kiln must gain ${climb} + ${b * c} = ${a * shut} °C. That takes ${a * shut} ÷ ${a} = ${shut} minutes. Add ${c} minutes of peeking${hard ? ` and ${hold} of holding` : ""} to get ${shut + c + hold}.`);
    },
    fifth({ b, c, rise, easy, hard }, m) {
      if (rise) {
        if (easy) return task(`The firing lasts ${m} minutes. The boy must turn the crank ${b} times a minute to keep the bulb glowing. How many turns will he make?`,
          m * b, "Each minute asks for the same number of turns.", `${m} × ${b} = ${m * b} turns. His grandmother sits with her eyes shut and listens to the crank.`);
        const useful = hard ? 5 : 10;
        return task(`The firing lasts ${m} minutes and the bulb uses ${b} joules every second. Each turn of the crank puts in 10 joules${hard ? ", but half of that warms the coil and never reaches the bulb" : ""}. How many turns keep the bulb lit throughout?`,
          m * 60 * b / useful, "Find the bulb’s energy for one minute first. Then ask how much one turn really delivers.",
          `One minute takes 60 × ${b} = ${60 * b} J, or ${60 * b / useful} turns at ${useful} useful joules each. Over ${m} minutes that is ${m * 60 * b / useful} turns.`);
      }
      if (easy) return task(`The firing lasts ${m} minutes. A magnet must spin past the coil ${10 * c} times a minute to light the bulb. How many spins is that altogether?`,
        10 * c * m, "Multiply the spins in one minute by the minutes.", `${10 * c} × ${m} = ${10 * c * m} spins. The boy can see the colour of the bricks.`);
      const spins = 10 * c;
      const geared = hard ? 5 : 1;
      return task(`A magnet spinning 10 times a minute makes 2 volts in the coil. Spin it faster and the voltage grows in step. The bulb needs ${2 * c} volts for the ${m}-minute firing. ${hard ? "One turn of the crank spins the magnet 5 times. How many crank turns are needed?" : "How many spins are needed?"}`,
        spins * m / geared, "How many times larger than 2 volts is the voltage you need? The speed must grow by the same factor.",
        `${2 * c} volts is ${c} times 2 volts, so the magnet needs ${spins} spins a minute. Over ${m} minutes that is ${spins * m} spins${hard ? `, or ${spins * m} ÷ 5 = ${spins * m / 5} crank turns` : ""}.`);
    },
  },
  "Motion and forces": {
    fourth({ a, b, c, easy, hard }) {
      if (easy) return task(`At a gentle pace the air pushes back on the baker’s daughter with ${a} newtons. Going twice as fast makes that push four times as strong. She doubles her speed. How many newtons does she ride against?`,
        4 * a, "Doubling the speed does more than double the push.", `4 × ${a} = ${4 * a} newtons. Saving a few minutes takes a lot out of her legs.`);
      const tyres = hard ? 2 * c : c;
      return task(`At a gentle pace the air pushes back on the baker’s daughter with ${a} newtons. That push grows with the square of her speed. Her tyres resist with ${c} newtons at any speed${hard ? ", and a full bread basket doubles the tyres’ share" : ""}. She rides ${b} times as fast${hard ? " with the basket full" : ""}. How many newtons does she ride against in all?`,
        a * b * b + tyres, "Only the air’s push depends on speed. Multiply it by the speed change twice.",
        `The air pushes with ${a} × ${b} × ${b} = ${a * b * b} N. The tyres add ${tyres} N, which makes ${a * b * b + tyres} N.`);
    },
    fifth({ c, rise, easy, hard }, m) {
      const road = 10 * c;
      if (rise) {
        if (easy) return task(`Riding against ${m} newtons costs the baker’s daughter ${m} joules for every metre. The last stretch to the headland is ${road} metres. How many joules does it cost her?`,
          m * road, "Energy is the push multiplied by the distance.", `${m} × ${road} = ${m * road} J. She shares a warm roll with you at the top.`);
        const extra = (m - 2) * road;
        return task(`Riding fast costs ${m} joules for every metre. Walking the bicycle costs 2. The last stretch to the headland is ${road} metres. ${hard ? "How many metres could she walk with the extra energy the fast ride uses?" : "How many extra joules does she spend to ride it fast?"}`,
          hard ? extra / 2 : extra, "Compare the cost of a single metre before you count the whole road.",
          `Each fast metre costs ${m - 2} J extra. Over ${road} metres that is ${extra} J${hard ? `, enough to walk ${extra} ÷ 2 = ${extra / 2} metres` : ""}. Those few saved minutes were expensive.`);
      }
      const [grip, turn, brake] = hard ? [13, 5, 12] : [5, 3, 4];
      return task(`Back at the chapel bend, the tyres slip if they push harder than ${grip * m} newtons, which is ${grip} times the ${m} newtons she rode against. Turning uses ${turn * m} newtons. Turning and braking act at right angles, so turning² + braking² can be at most grip². ${easy ? "A right triangle with sides 3, 4 and 5 has the same shape. " : ""}How many newtons can she brake with?`,
        brake * m, `Draw a right triangle with the grip as its longest side. Divide both lengths you know by ${m} to make it smaller.`,
        `In units of ${m} N, ${grip}² − ${turn}² = ${grip * grip - turn * turn} = ${brake}². She can brake with ${brake} × ${m} = ${brake * m} N, and leans through without a wobble.`);
    },
  },
  "Heat and engines": {
    fourth({ a, b, c, easy, hard }) {
      if (easy) return task(`The dairy engine fires once for every two turns of its crank. The crank turns ${2 * a * b} times. How many firings is that?`,
        a * b, "Pair up the turns.", `${2 * a * b} ÷ 2 = ${a * b} firings. The other turn clears the old smoke and draws a fresh breath.`);
      if (hard) return task(`The cheesemaker borrows an engine with ${b} cylinders. Each cylinder fires once for every two turns of the crank. The crank turns ${2 * a} times a second for ${c} seconds. How many firings is that altogether?`,
        a * b * c, "Follow a single cylinder for one second before you bring in the others.",
        `${2 * a} turns give each cylinder ${a} firings a second. ${b} cylinders make ${a * b}, and ${c} seconds make ${a * b * c} firings.`);
      return task(`The dairy engine fires once for every two turns of its crank. The crank turns ${2 * a * b} times a minute for ${c} minutes. How many firings is that?`,
        a * b * c, "Find the firings in one minute first.", `${2 * a * b} ÷ 2 = ${a * b} firings a minute. Over ${c} minutes that is ${a * b * c}.`);
    },
    fifth({ a, b, c, rise, easy, hard }, m) {
      const work = a * m;
      const share = rise ? 3 : 2;
      const leak = hard ? b * c : 0;
      const pump = easy ? "Each unit carries 2 units of heat out of the cold room, and 3 units arrive in the warm one."
        : rise ? "Each unit carries 2 units of heat out of the cold room, and the work itself ends up as heat in the warm room too."
          : "Each unit delivers 3 units of heat to the warm room. The pump cannot make heat from nothing, so part of it is the work and the rest comes from the cold room.";
      const wall = hard ? ` Meanwhile ${leak} units leak back through the shared wall.` : "";
      return task(`Each of the engine’s ${m} firings gives a heat pump ${a} units of work. ${pump}${wall} How many units of heat does the ${rise ? "warm drying room gain" : "cold ripening room lose"}${hard ? " overall" : ""}?`,
        share * work - leak, rise ? "The warm room receives the heat that was moved and the work that moved it." : "Heat from the cold room plus the work must equal the heat delivered.",
        `${m} × ${a} = ${work} units of work. ${rise ? "The warm room gets 2 + 1 = 3" : "The cold room gives up 3 − 1 = 2"} units for each, or ${share * work}${hard ? `. Take away the ${leak} that leaked back to get ${share * work - leak}` : ""}. The cheesemaker puts a palm on each side of the wall.`);
    },
  },
  "Drivetrain and chassis": {
    fourth({ a, b, c, easy, hard }) {
      if (easy) return task(`The egg van’s engine turns with ${a} units of twist. High gear passes that on unchanged. Low gear multiplies it by ${b}. How many units of twist reach the wheels in low gear?`,
        a * b, "The low gear turns the wheels slower and harder.", `${a} × ${b} = ${a * b} units. Low gear is the gentle choice on this hill.`);
      return task(`The egg van’s engine turns with ${a} units of twist. Low gear multiplies it by ${b}, and the axle gears multiply the result by ${c}. ${hard ? `Friction then uses up ${b} units. ` : ""}How many units of twist reach the wheels?`,
        a * b * c - (hard ? b : 0), "Each set of gears works on the twist handed over by the one before.",
        `${a} × ${b} × ${c} = ${a * b * c} units${hard ? `. Friction takes ${b}, which leaves ${a * b * c - b}` : ""}. The van stops stalling.`);
    },
    fifth({ b, c, rise, easy, hard }, m) {
      if (rise) {
        const push = 2 * m;
        const crates = Math.floor((push - b) / c);
        const radius = hard ? `The wheels have a radius of half a metre, and push equals twist divided by radius.`
          : easy ? `That gives ${push} units of uphill push.` : "Each unit of twist gives 2 units of uphill push.";
        return task(`The wheels turn with ${m} units of twist. ${radius} The empty van needs ${b} units of push to climb, and every crate of eggs needs ${c} more. What is the largest number of crates it can take up the hill?`,
          crates, hard ? "Dividing by a half doubles the number. Then set aside the push for the van itself." : "Set aside the push for the van itself. Only whole crates count.",
          `${push} − ${b} = ${push - b} units are left for eggs. At ${c} for each crate, that carries ${many(crates, "whole crate")} to the village.`);
      }
      const [brakes, parts] = easy ? ["two brakes share", 2] : hard ? ["two front brakes and two back brakes share", 6] : ["four brakes share", 4];
      const hill = (parts + 1) * m + parts * c;
      return task(`On the way down, the hill twists the wheels with ${hill} units. Low gear holds back ${m} of them. The ${brakes} the rest${hard ? ". Weight tips forward, so each front brake works twice as hard as a back one. How many units does each front brake hold?" : " equally. How many units does each brake hold?"}`,
        (hard ? 2 : 1) * (m + c), hard ? "Count each back brake as one share and each front brake as two." : "Take off what low gear holds before you share.",
        `${hill} − ${m} = ${hill - m} units for the brakes. ${hard ? `That is 1 + 1 + 2 + 2 = 6 shares of ${m + c}, so a front brake holds ${2 * (m + c)}` : `${hill - m} ÷ ${parts} = ${m + c} each`}. At home the driver laughs at how cool the wheels are.`);
    },
  },
  "Electric drive": {
    fourth({ a, b, c, easy, hard }) {
      const rest = 48 + b + c;
      if (easy) return task(`The netmender’s meter drops by 1 volt for every 5 amps her motor draws. On the hill it draws ${5 * a} amps and the meter reads ${rest - a} volts. What will it read once the scooter has rested?`,
        rest, "Work out how far the climb pulled the meter down.", `${5 * a} ÷ 5 = ${a} volts of drop. At rest the meter climbs back to ${rest - a} + ${a} = ${rest} volts.`);
      const near = hard ? 2 : 1;
      return task(`The harder the motor works, the lower the meter reads, by a steady amount for each amp. It shows ${rest - near * a} volts at ${10 * near} amps and ${rest - (near + 1) * a} volts at ${10 * (near + 1)} amps. What will it read at rest, when the motor draws nothing?`,
        rest, "Find the drop caused by 10 more amps, then step back to zero amps.",
        `Ten more amps take off ${a} volts. Going back ${10 * near} amps adds ${near * a}, so the battery rests at ${rest} volts.`);
    },
    fifth({ a, b, rise, easy, hard }, m) {
      const charge = 10 * (m - 40);
      const store = `The rested battery reads ${m} volts. It is empty at 40, and each volt above that stores 10 watt-hours.`;
      if (rise) {
        if (easy) return task(`${store} Her sister lives ${a} km up the hill, and each kilometre of climbing uses 20 watt-hours. How many watt-hours are left at her sister’s door?`,
          charge - 20 * a, "Turn the spare volts into watt-hours first.", `(${m} − 40) × 10 = ${charge}. The climb uses ${20 * a}, which leaves ${charge - 20 * a} watt-hours.`);
        const left = charge - 15 * a;
        return task(`${store} Each kilometre of climbing uses 20 watt-hours, and each kilometre rolling back down returns 5. She visits her sister ${a} km up the hill and rides home. ${hard ? "How many more whole kilometres of hill could she then climb and roll back down?" : "How many watt-hours are left?"}`,
          hard ? Math.floor(left / 15) : left, "Pair each kilometre up with the same kilometre down.",
          `The battery starts with ${charge} watt-hours. Each kilometre up and back costs 20 − 5 = 15, so ${a} km cost ${15 * a} and leave ${left}${hard ? `. That covers ${Math.floor(left / 15)} more whole kilometres at 15 each` : ""}.`);
      }
      const reserve = hard ? 5 * b : 0;
      const cost = easy ? 20 : 15;
      return task(`${store} The steep street runs down from her door. Rolling down ${easy ? "uses nothing" : "returns 5 watt-hours a kilometre"}, and climbing home uses 20 a kilometre. ${hard ? `She wants ${reserve} watt-hours left at the end. ` : ""}What is the greatest whole number of kilometres she can roll down and still climb home?`,
        Math.floor((charge - reserve) / cost), "Each kilometre down has to be climbed again. Find what the pair costs.",
        `She has ${charge} watt-hours${hard ? ` and can spend ${charge - reserve}` : ""}. Each kilometre costs ${easy ? "20" : "20 − 5 = 15"} there and back. ${Math.floor((charge - reserve) / cost)} whole kilometres fit.`);
    },
  },
  "Vehicle systems": {
    fourth({ a, b, c, easy, hard }) {
      const cooling = b + c;
      const over = a * cooling;
      if (easy) return task(`The school bus stops with its engine ${over} °C too hot. The fan cools it by ${a} °C every minute. How many minutes will the fan hum with nobody driving?`,
        cooling, "Share the extra heat into equal one-minute drops.", `${over} ÷ ${a} = ${cooling} minutes. No ghosts are needed.`);
      return task(`The school bus stops with its engine ${over} °C too hot. The fan could cool it by ${a + b} °C a minute, but hot metal deep inside warms it back up by ${b} °C a minute. ${hard ? `For the first ${b} minutes the metal gives back everything the fan removes. ` : ""}How many minutes will the fan hum?`,
        cooling + (hard ? b : 0), "Find how much cooler the engine really gets in a minute.",
        `The engine really cools by ${a + b} − ${b} = ${a} °C a minute, so ${over} °C takes ${cooling} minutes${hard ? `. Add the first ${b} minutes to get ${cooling + b}` : ""}.`);
    },
    fifth({ a, b, rise, easy, hard }, m) {
      if (rise) {
        const ticks = Math.floor(m / a) + 1;
        if (easy) return task(`The fan hums for ${m} minutes. A pipe ticks as it starts, then every ${a} minutes. How many ticks do the children hear, counting any tick as the fan stops?`,
          ticks, "The tick at the start counts as well.", `${m} minutes hold ${many(ticks - 1, "whole gap")} of ${a} minutes. With the tick at the start that makes ${ticks}.`);
        const both = lcm(a, b);
        const together = Math.floor(m / both) + 1;
        const rattles = Math.floor(m / b) + 1;
        return task(`The fan hums for ${m} minutes. A pipe ticks as it starts, then every ${a} minutes. A blind rattles as it starts, then every ${b} minutes. Count the first and last moments too. ${hard ? "At how many separate moments do the children hear a tick, a rattle or both?" : "At how many moments do the tick and the rattle come together?"}`,
          hard ? ticks + rattles - together : together, hard ? "Add the two sounds, then look for moments you have counted twice." : "Which minutes are in both counting patterns?",
          `They meet every ${both} minutes, at ${many(together, "moment")} counting the start. ${hard ? `There are ${ticks} ticks and ${rattles} rattles, so ${ticks} + ${rattles} − ${together} = ${ticks + rattles - together} separate moments. ` : ""}The smallest boy still says it is only cooling.`);
      }
      const fumes = 8 * a * m;
      if (easy) return task(`The fan cools the stopped bus for ${m} minutes. Leaving the engine running instead would give off ${8 * a} milligrams of fumes a minute. How many milligrams does switching off prevent?`,
        fumes, "Multiply the fumes from one minute by the minutes.", `${8 * a} × ${m} = ${fumes} milligrams never reach the school gate.`);
      return task(`A running bus engine would give off ${12 * a} milligrams of fumes a minute. The pipe that feeds exhaust back in cuts this by a third. The driver switches off and lets the fan run for ${m} minutes instead${hard ? `, every afternoon for ${b} afternoons` : ""}. How many milligrams does that prevent, compared with running the engine and its pipe?`,
        fumes * (hard ? b : 1), "The pipe has already removed a third. Find what would still come out each minute.",
        `Two thirds of ${12 * a} is ${8 * a} milligrams a minute. Over ${m} minutes that is ${fumes}${hard ? `, and over ${b} afternoons ${fumes * b}` : ""} milligrams.`);
    },
  },
  "Structures and loads": {
    fourth({ a, b, c, easy, hard }) {
      if (easy) return task(`The carpenter weighs ${b} times as much as the smallest girl. He sits ${c} hand-widths from the middle of the seesaw. How many hand-widths from the middle must she sit to balance him?`,
        b * c, "Weight multiplied by distance has to match on both sides.", `She has 1 share of weight to his ${b}, so she sits ${b} × ${c} = ${b * c} hand-widths out.`);
      const brother = hard ? 2 * a : a;
      return task(`The carpenter weighs ${b} times as much as the smallest girl and sits ${a + c} hand-widths from the middle of the seesaw. Her brother weighs ${hard ? "twice as much as she does" : "the same as she does"} and sits on her side, ${a} hand-widths out. How many hand-widths out must she sit to balance the plank?`,
        b * (a + c) - brother, "Use the girl’s weight as 1 unit. Her brother already balances part of the carpenter.",
        `The carpenter’s side turns with ${b} × ${a + c} = ${b * (a + c)}. Her brother provides ${hard ? `2 × ${a} = ${brother}` : brother}. She provides the other ${b * (a + c) - brother} with a weight of 1, so that is her distance.`);
    },
    fifth({ a, b, c, rise, easy, hard }, m) {
      if (rise) {
        const span = m + a;
        const load = c * span;
        return task(`The rope walk has a plank ${span} hand-widths long between two trees. A barrow weighing ${load} kg stops ${a} hand-widths from the left tree and ${m} from the right. ${easy ? `A tree holds more the closer the load stands to it. The left tree carries ${m}/${span} of the barrow.` : hard ? `The plank itself weighs ${2 * b} kg, spread evenly.` : "Treat the plank as weightless."} How many kg does the left tree hold up?`,
          c * m + (hard ? b : 0), "Imagine the plank pivoting at the right tree. The left tree’s share is the barrow’s distance from that pivot, out of the whole length.",
          `The left tree carries ${m}/${span} of ${load}, which is ${c * m} kg${hard ? `. Half the plank adds ${b} kg to make ${c * m + b}` : ""}. The children start to queue.`);
      }
      const bars = 3 + 2 * m;
      if (easy) return task(`A triangle of three bars holds its shape. The carpenter adds ${m} more corners to the treehouse frame, and pins each new corner with two bars. How many bars are in the whole frame?`,
        bars, "Start with the first triangle, then count the bars each corner brings.", `3 + 2 × ${m} = ${bars} bars. Lean on it and nothing folds.`);
      const links = hard ? 3 * (c - 1) : 0;
      return task(`A triangle of three bars holds its shape. To grow it, the carpenter adds ${m} corners and pins each with two bars. He builds ${c} of these frames${hard ? " and stands them in a row. Three extra bars lock each frame to the next" : ""}. How many bars does he need in all?`,
        c * bars + links, hard ? "Count the gaps between neighbouring frames as well as the frames." : "Work out a single frame completely first.",
        `One frame needs 3 + 2 × ${m} = ${bars} bars, so ${c} frames need ${c * bars}${hard ? `. The ${c - 1} joins add ${links}, which makes ${c * bars + links}` : ""}.`);
    },
  },
  "Fluids and flight": {
    fourth({ a, b, c, easy, hard }) {
      if (easy) return task(`For every 10 cm the village ferry sinks, the water it pushes aside holds up ${a * b} more crates. It may sink ${10 * c} cm safely. How many crates can it carry?`,
        a * b * c, "How many steps of 10 cm are there?", `${10 * c} cm is ${c} steps. ${c} × ${a * b} = ${a * b * c} crates, all held up by water.`);
      const own = hard ? b * c : 0;
      return task(`A ferry with straight sides has a flat bottom ${a} m by ${b} m. It may sink ${10 * c} cm into the lake. A cubic metre of water weighs as much as 10 crates, and the ferry floats when the water it pushes aside weighs as much as it does. ${hard ? `The empty ferry weighs as much as ${own} crates. ` : "Ignore the weight of the ferry itself. "}How many crates can it carry?`,
        a * b * c - own, "Find the volume of water pushed aside. 10 cm is a tenth of a metre.",
        `${a} × ${b} × ${c}/10 cubic metres, at 10 crates each, weighs ${a * b * c} crates${hard ? `. The ferry itself uses ${own}, which leaves ${a * b * c - own}` : ""}. Steel can float if it pushes aside enough lake.`);
    },
    fifth({ a, b, c, rise, easy, hard }, m) {
      if (rise) {
        const height = 10 * m;
        const ratio = 8 + a;
        const tale = `The post plane is ${height} metres up, 10 for each of the ferry’s ${m} crates.`;
        if (hard) return task(`${tale} Both engines stop. It sinks 2 metres a second while moving forward through the air at ${2 * ratio} metres a second. A headwind of ${c} metres a second pushes it back. How many metres over the ground does it glide?`,
          5 * m * (2 * ratio - c), "Find how long the plane stays in the air before thinking about distance.",
          `${height} ÷ 2 = ${5 * m} seconds in the air. Over the ground it makes ${2 * ratio} − ${c} = ${2 * ratio - c} m/s, so it glides ${5 * m * (2 * ratio - c)} metres.`);
        const turn = easy ? 0 : 20;
        return task(`${tale} Both engines stop. It glides ${ratio} metres forward for each metre it drops. ${easy ? "" : `First it uses ${turn} metres of height to turn towards the lake. `}How many metres forward can it then glide?`,
          (height - turn) * ratio, "Find the height it has for gliding, then use the glide rule.",
          `${height}${easy ? "" : ` − ${turn} = ${height - turn}`} metres of height, at ${ratio} forward for each, gives ${(height - turn) * ratio} metres. The innkeeper’s girl writes the number down and packs her bag.`);
      }
      const floor = easy ? 10 : hard ? 10 * (2 * c - 1) : 10 * b;
      const deep = floor / 10 + 1;
      const stop = hard ? 2 : 1;
      return task(`On the lake floor, ${floor} metres down, Barnaby’s lifting bag holds ${m} litres of air, 1 for each crate on the ferry. The air above the lake presses with 1 atmosphere, and every 10 metres of water adds 1 more. ${easy ? "Halve the pressure and air takes up twice the room." : "Air takes up more room in exact proportion as the pressure falls."} No air escapes. How many litres does the bag hold ${hard ? "when it has risen to 10 metres below the surface" : "at the surface"}?`,
        m * deep / stop, "Find the pressure in both places. Remember the air above the lake.",
        `The pressure falls from ${deep} atmospheres to ${stop}, so the air takes up ${deep / stop} times the room. ${m} × ${deep / stop} = ${m * deep / stop} litres. The same weight of water made the girl’s ears ache.`);
    },
  },
  "Power and grid": {
    fourth({ a, b, c, easy, hard }) {
      const steady = b * c;
      if (easy) return task(`The feast ovens need ${a + b} kilowatts for ${c} hours. The island can make ${a}. How many kilowatt-hours must the caretaker store beforehand?`,
        steady, "Find the shortage in a single hour.", `${a + b} − ${a} = ${b} kilowatts short. Over ${c} hours that is ${steady} kilowatt-hours.`);
      const last = 2 * b + (hard ? 1 : 0);
      return task(`The feast ovens need ${a + b} kilowatts for ${c} hours, then ${a + 2 * b} for one more hour while the puddings bake. The island makes ${a} kilowatts${hard ? `, but the wind drops and it makes only ${a - 1} in that last hour` : " throughout"}. How many kilowatt-hours must the caretaker store beforehand?`,
        steady + last, "Work out the shortage for each part of the evening separately.",
        `The first ${c} hours are ${b} kilowatts short, which takes ${steady} kilowatt-hours. The last hour is ${last} short. Together that is ${steady + last}.`);
    },
    fifth({ a, b, c, rise, easy, hard }, m) {
      if (rise) {
        const step = easy ? 2 : b;
        const ends = hard ? 2 : 0;
        return task(`Ovens in the uphill village need ${m} kilowatts, one for each kilowatt-hour in store. At low voltage the line would also waste ${a * step * step} kilowatts as heat. ${easy ? "Doubling the voltage halves the current and cuts that heat to a quarter." : `The caretaker makes the voltage ${step} times higher, so the same power needs ${step} times less current. Heat in the line depends on the current squared.`} ${hard ? "The transformer at each end wastes 1 kilowatt. " : ""}How many kilowatts must he send?`,
          m + a + ends, "Find the new heat loss. The line has to carry that on top of what the ovens need.",
          `The heat falls to ${a * step * step} ÷ ${step * step} = ${a} kilowatts. Send ${m} + ${a}${hard ? " + 2" : ""} = ${m + a + ends}. His mother starts to carve.`);
      }
      const wait = easy ? 0 : b;
      const covered = (minute: number) => a * minute + c * Math.max(0, minute - wait);
      let minute = 1;
      while (covered(minute) < m) minute++;
      const steam = Math.max(0, minute - wait);
      return task(`At six the island suddenly needs ${m} kilowatts more. The turbine adds ${a} kilowatts in each minute. The steam house adds ${c} in each minute${easy ? " too" : `, but only after it has spent ${b} minutes warming up`}. ${hard ? "Look at the first whole minute when the need is met. How many kilowatts are spare at that moment?" : "After how many whole minutes is the need first met?"}`,
        hard ? covered(minute) - m : minute, easy ? "Add what both can do in one minute." : "Follow the turbine alone while the steam house warms up, then let both work.",
        `After ${many(minute, "minute")} the turbine has added ${a * minute} and the steam house ${c * steam}, which makes ${covered(minute)}. ${minute > 1 ? `One minute earlier there was only ${covered(minute - 1)}. ` : ""}${hard ? `So ${covered(minute)} − ${m} = ${covered(minute) - m} to spare. ` : ""}The lights flicker once, then hold.`);
    },
  },
};
