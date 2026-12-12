import type { AtlasQuest } from "./atlas-quests";

/** Micro-stories for Motion and forces, Heat and engines, Drivetrain and chassis, Electric drive, Vehicle systems, Chemistry & materials, Embedded machines, Structures and loads, and Fluids and flight. */
export const MACHINE_QUESTS: Record<string, AtlasQuest> = {
  // Motion and forces (5) — The baker’s daughter & the sunrise bread run
  "atlas:tire-grip-budget": {
    task: "Split the baker’s daughter’s wet-road tyre grip between braking and turning before the chapel bend throws her off again.",
    outcome: "She brakes in a straight line before the cobbles and rounds the headland upright with every sourdough boule dry in her basket.",
  },
  "atlas:speed-and-road-load": {
    task: "Why did sprinting round the headland leave the baker’s daughter worn out while barely beating her usual time home?",
    outcome: "Riding just a hair slower saves her knees on the headland wind and costs barely three minutes at the bakery door.",
  },
  "atlas:lesson-energy-through-work": {
    task: "Measure how pushing the heavy flour handcart farther up the lane adds more kinetic energy than one fierce shove.",
    outcome: "Her younger brother stops slamming into the cart at the gate and leans into a smooth, steady push all the way to the ramp.",
  },
  "atlas:lesson-gravity-with-distance": {
    task: "Show how the pull dropping a stray roll from her coat weakens with distance yet still reaches the moon above the headland.",
    outcome: "Waiting for the lighthouse door to open, she traces the pale crescent in the sky and smiles at the invisible tether.",
  },
  "atlas:lesson-momentum-exchange": {
    task: "Work out why the baker’s daughter slid back slower than her brother when they pushed off on the frozen cove pond.",
    outcome: "When she unbuttons her coat to reveal six warm loaves tucked inside, her brother laughs so hard he sits down on the ice.",
  },

  // Heat and engines (6) — The cheesemaker’s dairy & shared wall
  "atlas:four-stroke-clock": {
    task: "Follow crank and cam phase through the cheesemaker’s dairy engine to see why it spins twice for every power stroke.",
    outcome: "She chalks intake, squeeze, fire, and exhaust on the flywheel guard and stops worrying that half her engine is loafing.",
  },
  "atlas:fire-in-a-cylinder": {
    task: "Trace how squeezing the fuel charge before lighting it lets the hot gas shove the dairy piston down with real muscle.",
    outcome: "Fixing the leaky intake seal restores crisp compression, and the churn belt stops slipping in thick morning cream.",
  },
  "atlas:lesson-gas-pressure-work": {
    task: "Squeezing warm dairy gas pushes back harder than cool gas, so how much net work does one closed pressure loop yield?",
    outcome: "Barnaby sketches the closed loop on her slate, and she finally sees where the churn’s steady turning is born.",
  },
  "atlas:lesson-phase-change-heat": {
    task: "Account for the hidden boiling heat soaking up firewood while the cheesemaker’s whey kettle stays glued to one hundred degrees.",
    outcome: "Lowering the damper to a quiet simmer keeps the vat just as hot and leaves half a stack of alder logs dry for winter.",
  },
  "atlas:lesson-heat-pump-ledger": {
    task: "Balance the heat pump’s ledger across the wall separating the cheesemaker’s cool ripening cellar from her warm drying room.",
    outcome: "Moving heat from cellar to racks delivers three units of warmth per unit of power, letting the loud old engine sleep.",
  },
  "atlas:lesson-vapor-compression-loop": {
    task: "Trace pressure and phase around the four parts of the dairy chiller’s pipes to see how one fluid cools inside and warms outside.",
    outcome: "She lays one hand on the cool stone wall and one on the warm drying shelf, delighted that the same pipe feeds both.",
  },

  // Drivetrain and chassis (4) — The Friday egg van on the hill road
  "atlas:gear-wheel-force": {
    task: "Prove why dropping the egg van into a lower gear multiplies wheel force on the steep climb, just like Pip’s slow mill wheel.",
    outcome: "The driver shifts down early with a grin, and the van crests the steepest pitch without a single shuddering stall.",
  },
  "atlas:two-wheel-paths": {
    task: "Find how much farther the outside rear tyre travels around the hill-road hairpin so the differential can let both wheels agree.",
    outcome: "Greasing the binding axle gear stops the inside tyre from scrubbing on gravel, sparing six cartons of brown eggs.",
  },
  "atlas:settling-after-a-bump": {
    task: "Tune the damping on the egg van’s stiff leaf springs so the cobbles stop tossing the crates into a second bounce.",
    outcome: "After fresh dampers go on, the rear springs settle in one soft dip and the driver stops lining every crate with hay.",
  },
  "atlas:heat-in-a-disc": {
    task: "Riding the pedal downhill turns the egg van’s height into disc heat, so how hot do its iron rotors climb by the foot?",
    outcome: "Keeping a low gear down the slope leaves the wheel hubs cool at the porch, and not a single speckled shell cracks.",
  },

  // Electric drive (4) — The netmender’s scooter on the steep street
  "atlas:charge-in-a-cell": {
    task: "Measure how internal cell resistance turns part of the netmender’s rushed lunchtime fast-charge straight into battery heat.",
    outcome: "Dropping the charger a notch keeps the pack cool under her seat and stretches the years before she needs new cells.",
  },
  "atlas:motor-speed-headroom": {
    task: "See why the netmender’s electric motor delivers its strongest tug at zero speed and loses headroom as back voltage rises.",
    outcome: "She stops taking a nervous running start on the cobbles and pulls away smoothly from the steepest doorway on the lane.",
  },
  "atlas:inverter-energy-return": {
    task: "Follow the inverter switches running backward down the harbour hill so braking pushes charge straight back into her battery.",
    outcome: "Coasting down to her sister’s gate refills two bars on the meter, making the hated steep street finally pay rent.",
  },
  "atlas:lesson-reversible-cell-voltage": {
    task: "The netmender’s meter sags right after a steep climb, so what sets her scooter battery’s honest rested voltage?",
    outcome: "While she buys a loaf, the rested gauge climbs back to honest green, leaving plenty for a bag of plums and the trip home.",
  },

  // Vehicle systems (2) — The school bus that kept breathing
  "atlas:lambda-feedback": {
    task: "Show the school bus driver why the exhaust sensor adjusts fuel drop by drop before he rips out a pipe he thinks is botched.",
    outcome: "He puts his spanner back in the box once he sees cleaner air trailing past the children waiting at the hedge.",
  },
  "atlas:heat-to-air": {
    task: "Model how the hot school bus block sheds stored warmth after the key turns off, explaining the fan that keeps humming alone.",
    outcome: "The smallest boy solemnises ‘still cooling’ at the gate each afternoon, trading a ghost story for proud mechanical truth.",
  },

  // Chemistry & materials (26) — The inn cook reopening her flooded kitchen
  "atlas:lesson-shell-seats": {
    task: "Count outer-shell electrons to show the inn cook why her salvaged copper pot shares family traits with her silver ladle.",
    outcome: "She polishes both hanging hooks side by side, amused that her shelf of utensils follows the same seating chart as atoms.",
  },
  "atlas:lesson-shared-electron-bond": {
    task: "Find the spacing where two bonded atoms sit in their deepest energy well, holding the cook’s iron skillet together.",
    outcome: "Pip sketches the narrow dip in chalk, and the cook sees why pulling or crushing solid metal fights back so fiercely.",
  },
  "atlas:lesson-reaction-energy-ledger": {
    task: "Tally broken and newly formed bonds in the inn stove flame to explain why rearranging the same atoms warms the soup pot.",
    outcome: "Adjusting the burner air shutter turns a lazy yellow tongue into crisp blue heat that halves the morning stock wait.",
  },
  "atlas:lesson-reaction-barrier": {
    task: "Explain why dry kindling waits calmly in the inn hearth until a single match clears its activation hill and lights the grate.",
    outcome: "The cook grins as the birch catches cleanly, grateful that her firewood never decides to light itself overnight.",
  },
  "atlas:lesson-redox-paths": {
    task: "Trace why electrons take the wire while ions cross the bath inside the cook’s salvaged lemon-and-copper cellar lamp cell.",
    outcome: "Cleaning the salty bridge brings a steady dim glow back to the pantry stairs while the electricians finish the lane.",
  },
  "atlas:lesson-elastic-strain": {
    task: "A light kettle lets the inn’s salvaged spring scale snap back, so where does elastic stretch give way to permanent bend?",
    outcome: "She hangs a polite ten-pound chalk sign beside the hook, saving the brass coil from ever stretching limp again.",
  },
  "atlas:lesson-heat-through-a-wall": {
    task: "Why does the iron skillet handle scorch the inn cook’s palm so much faster than an ashwood spoon from the same broth?",
    outcome: "Turning ash sleeves for every rescued skillet lets her lift a boiling pan bare-handed through the Friday dinner rush.",
  },
  "atlas:lesson-crystal-packing": {
    task: "Count how tightly copper atoms pack inside a cubic crystal to match the weighty heft of the cook’s dented stockpot.",
    outcome: "Weighing the empty pot against her ledger confirms it is honest solid copper, worth every hour of scrubbing away flood silt.",
  },
  "atlas:lesson-dislocation-glide": {
    task: "Follow how crystal defects let the inn’s metal colander bend cleanly back into round without snapping in two.",
    outcome: "With a wooden mallet and patience she coaxes the rim smooth again, laughing that a few tiny flaws make metal forgiving.",
  },
  "atlas:lesson-free-energy-direction": {
    task: "Weigh enthalpy against entropy to see why ice in the inn’s cellar chest melts right at zero degrees and holds steady below.",
    outcome: "Packing straw around the icebox lid keeps the cream firm through Sunday lunch even when the dining room turns warm.",
  },
  "atlas:lesson-obstacle-hardening": {
    task: "Trace how dissolved carbon obstacles lock crystal planes so the cook’s steel chef knife keeps an edge an iron nail never could.",
    outcome: "After ten strokes on the whetstone the blade slices tomatoes paper-thin, earning a quiet cheer from the scullery boy.",
  },
  "atlas:lesson-vapor-pressure-and-boiling": {
    task: "Pasta stays stubbornly tough when the inn cook feeds the uphill village, so how much does thinner air lower the boil?",
    outcome: "Lending them her weighted pressure pot cuts their supper wait in half and ends a week of crunchy macaroni.",
  },
  "atlas:lesson-crack-tip-toughness": {
    task: "See why a microscopic scratch sent the cook’s dropped glass bowl flying into shards while her steel pan took only a dent.",
    outcome: "She retires the chipped glass jugs from the wet sink shelf and lines the wash station with sturdy enamel pitchers.",
  },
  "atlas:lesson-polar-bond-dipole": {
    task: "Find how bent oxygen-hydrogen dipoles glue water molecules tightly enough to stay liquid on the inn’s stove at room air.",
    outcome: "The cook shakes her head in wonder that a tiny angle keeps her broth in the pot instead of drifting away as gas.",
  },
  "atlas:lesson-hydrogen-bond-network": {
    task: "A boy at the inn table watches ice bob in his water jug, so why does frozen water float instead of sinking?",
    outcome: "The cook sits down beside him on opening night and sketches open crystal cages on a napkin until his eyes shine.",
  },
  "atlas:lesson-polymer-chain-entropy": {
    task: "Measure how tangled rubber chains tug back from entropy and warm slightly when the cook stretches a jar-sealing ring.",
    outcome: "Testing each flood-soaked ring against her lip spots the brittle ones before she seals fifty jars of autumn plums.",
  },
  "atlas:lesson-composite-load-sharing": {
    task: "Check why the cook’s woven-fibre serving tray stays stiff along its ribs yet flexes gently when loaded across the grain.",
    outcome: "Turning the long boards lengthwise lets one waiter carry six chowder bowls out to the porch without a single wobble.",
  },
  "atlas:lesson-phase-boundary-map": {
    task: "Read water’s pressure-temperature phase map to test whether a winter skater really melts the pond ice beneath a thin blade.",
    outcome: "The scullery boy loses a cocoa bet to Pip and happily sweeps the pantry floor while learning what friction does instead.",
  },
  "atlas:lesson-corrosion-cell": {
    task: "Salty flood mud chews fastest at the inn’s iron wash trough, so trace the galvanic rust cell and size a sacrificial zinc guard.",
    outcome: "Rinsing out the brine and bolting a zinc bar to the rim stops the orange creeping well before opening week.",
  },
  "atlas:lesson-equilibrium-constant": {
    task: "See why the inn’s vinegar-making crock slows to a dynamic balance rather than converting every last drop at once.",
    outcome: "Drawing off clear vinegar and feeding fresh cider nudges the crock back to work in time for pickled herring.",
  },
  "atlas:lesson-electrolysis-driven-backward": {
    task: "Count the voltage needed to drive water-splitting uphill while the cook tests a salvaged cellar descaler bath.",
    outcome: "Seeing the real power cost stops her buying a dubious silver-cleaning gadget from the harbour pedlar.",
  },
  "atlas:lesson-le-chatelier-shift": {
    task: "Follow dissolved gas escaping when a bottle of the inn’s ginger beer sits unstoppered in the warm kitchen air.",
    outcome: "Keeping the stoneware flagons chilled and tight-corked until pouring preserves every crisp bubble for the first toast.",
  },
  "atlas:lesson-proton-trade-and-ph": {
    task: "Plain water leaves chalky flood streaks across the inn’s sink, so what puts the sour proton punch in lemon juice?",
    outcome: "Two tart halves brighten the dull brass spigot to mirror gold, scenting the whole reopened kitchen with citrus.",
  },
  "atlas:lesson-weak-acid-buffer": {
    task: "Check how a weak acid and its partner hold pH steady in sourdough brine and living blood when sudden acid spills in.",
    outcome: "Her starter survives a wild chilly draft overnight and rises tall enough to fill every bread basket on the long table.",
  },
  "atlas:lesson-dissolving-as-trade": {
    task: "Weigh water’s electrical shielding against crystal attraction to see where a spoon of sea salt goes in the inn’s soup pot.",
    outcome: "The cook seasons the broth with a wink, telling the apprentice the salt is still right there, wearing coats of water.",
  },
  "atlas:lesson-solubility-limit": {
    task: "Find when hard-water minerals cross their solubility product and crust the inside of the inn’s big copper tea kettle.",
    outcome: "A warm lemon soak strips the white shell clean, and the kettle whistles a clear note for the first evening guests.",
  },

  // Embedded machines (27) — The schoolchildren’s twenty-one-day egg incubator
  "atlas:microcontroller-on-one-chip": {
    task: "Compare the tiny egg-box microcontroller’s two kilobytes of RAM against a school desktop before writing the hatcher code.",
    outcome: "Trimming fancy tables down to lean byte counters fits the whole twenty-one-day keeper comfortably onto one chip.",
  },
  "atlas:memory-mapped-register": {
    task: "Set the exact output register bit that turns on the egg box’s heater lamp without disturbing the fan or bell pins beside it.",
    outcome: "One masked write clicks the warm bulb alive while the gentle air fan keeps humming smoothly over the twelve eggs.",
  },
  "atlas:gpio-pin-drive-and-read": {
    task: "Size the series resistor for the incubator’s green heartbeat LED so one output pin lights it cleanly without overheating.",
    outcome: "A soft emerald pulse blinks once every second on the wooden lid, calming the class before they walk home in the rain.",
  },
  "atlas:timer-counter-and-prescaler": {
    task: "Pick the prescaler and roll-over count that turn the chip’s swift crystal into a steady one-second tick for the brood box.",
    outcome: "The little board starts marking true seconds on its own, ticking alongside the wall clock above the blackboard.",
  },
  "atlas:pwm-duty-and-average": {
    task: "Set the on-off duty ratio on the heater pin so a simple digital switch holds the incubator’s warmth halfway without scorching.",
    outcome: "Switching fast lets the ceramic bulb glow gently like a brooding hen instead of swinging between chilly and too hot.",
  },
  "atlas:lesson-uart-bits-on-a-wire": {
    task: "Two chips on the schoolchildren’s egg box share no clock wire, so frame start, data, and stop bits cleanly at matching baud.",
    outcome: "Crisp numbers march onto the bench slate instead of jagged question marks, letting the class copy the morning log.",
  },
  "atlas:lesson-spi-clocked-shift": {
    task: "Shift bits across two facing registers on one shared clock to read the incubator’s precision digital thermometer chip.",
    outcome: "Tenths of a degree march cleanly off the probe, matching the glass mercury tube tucked beside the straw nest.",
  },
  "atlas:lesson-i2c-open-drain-bus": {
    task: "Check the pull-up resistor on the shared two-wire bus so both humidity and temperature probes talk without wrestling.",
    outcome: "Each tiny sensor takes its turn politely on the two copper threads, keeping the straw nest from drying out.",
  },
  "atlas:lesson-bootloader-and-firmware-update": {
    task: "Time a safe in-field firmware update over the serial cable so the teacher can patch the hatcher without unsealing the lid.",
    outcome: "Fresh code lands in seconds while the eggs stay tucked under flannel, losing barely half a degree of warmth.",
  },
  "atlas:memory-map-and-linker-script": {
    task: "Budget flash and SRAM in the linker map so the incubator’s twenty-one-day temperature log never collides with the stack.",
    outcome: "Every section settles cleanly inside its fence, leaving generous breathing room for the final hatch-week readings.",
  },
  "atlas:reset-to-main": {
    task: "Trace how the chip copies starting values and zeroes scratch memory in the first thousand cycles after a brief power blink.",
    outcome: "When a storm flickers the school lamps, the hatcher wakes straight into warm-hold mode with no stale garbage values.",
  },
  "atlas:button-debounce": {
    task: "Pick a polling run length that filters mechanical bounce so one child’s check-egg button press stops counting as five.",
    outcome: "Each careful press advances the day display by exactly one, ending a heated playground argument over who bumped it.",
  },
  "atlas:lesson-adc-volts-to-counts": {
    task: "How does a smooth thermometer voltage turn into clean ten-bit counts the class can chart beside their brooding eggs?",
    outcome: "Every tiny step on the converter maps cleanly to tenths of a degree, and the class paints a bright green band on the chart.",
  },
  "atlas:adc-sampling-and-aliasing": {
    task: "Spot why sampling the incubator probe at fifty-eight hertz turned classroom mains hum into a fake two-hertz temperature wobble.",
    outcome: "Adding a gentle RC filter and raising the sample rate flattens the phantom wave, stopping a worried tear before recess.",
  },
  "atlas:lesson-interrupt-latency-and-priority": {
    task: "Measure interrupt latency and set priorities so the over-temperature alarm always cuts ahead of the classroom display refresh.",
    outcome: "Even mid-redraw, a sudden sunbeam on the box trips the safety vent within microseconds and keeps the shells safe.",
  },
  "atlas:lesson-shared-data-critical-section": {
    task: "Protect the two-byte temperature counter against torn reads so a rollover stops making the box reading jump by two hundred fifty-six.",
    outcome: "The sudden midnight alarm vanishes for good, and the child who cried over the phantom spike draws a tiny sun on the log.",
  },
  "atlas:lesson-clock-tree-on-a-chip": {
    task: "The egg box’s heartbeat light blinks four times too lazily, so trace the crystal, multiplier, and dividers down its clock tree.",
    outcome: "Fixing a missed divide-by-four turns sluggish blinking into an honest one-second pulse across the whole classroom.",
  },
  "atlas:lesson-sleep-modes-and-energy": {
    task: "Budget sleep currents against brief awake bursts so the backup coin cell can keep the egg-day clock ticking through a blackout.",
    outcome: "With the backup chip napping ninety-nine percent of the time, the tiny silver cell holds the hatch calendar for months.",
  },
  "atlas:lesson-cycle-counting-exact": {
    task: "Count exact core cycles through two sensor-read loops to prove the tighter routine finishes well inside its microsecond slot.",
    outcome: "Shaving wasted setup cycles leaves room for a second egg-turner chime without disturbing the thermometer cadence.",
  },
  "atlas:lesson-fixed-point-arithmetic": {
    task: "Scale fractional degrees into signed fixed-point integers so the tiny incubator chip can smooth readings without slow float code.",
    outcome: "Quarter-degree averages run in a flash, keeping the brass needle on the class dial rock-steady through windy nights.",
  },
  "atlas:lesson-deadline-wcet-jitter": {
    task: "Check worst-case execution times and periods across heater, logger, and display tasks to make sure none ever misses a beat.",
    outcome: "Every short-period job finishes with slack to spare, even when all three wake on the very same millisecond.",
  },
  "atlas:lesson-sense-compute-actuate-loop": {
    task: "Tune the proportional loop gain so the incubator corrects a cold classroom draft smoothly without overshooting into a bake.",
    outcome: "When the hallway door swings wide, the heater breathes gently up and settles right back on brooding warmth.",
  },
  "atlas:lesson-control-loop-timing-budget": {
    task: "Add up sensor conversion, interrupt overhead, and math cycles to verify the full control loop beats its update period every time.",
    outcome: "Pip nods over the tidy microsecond budget, satisfied that no late reading can sneak past before hatching day.",
  },
  "atlas:lesson-superloop-vs-rtos": {
    task: "Decide when the hatcher’s slow fifteen-millisecond log write outgrows a simple superloop and needs preemptive tasks.",
    outcome: "Giving the urgent heater check its own high-priority task keeps warmth steady even while a long log card saves.",
  },
  "atlas:lesson-priority-inversion": {
    task: "Fix the shared bus lock with priority inheritance so a chatty medium display task can never stall the urgent heater check.",
    outcome: "The low logger finishes its quick handover unimpeded, and the heater loop reclaims the bus before a single shell cools.",
  },
  "atlas:lesson-watchdog-and-brownout": {
    task: "Size the independent watchdog timeout and place its reload safely so a frozen night-nineteen log write can never stick the heater on.",
    outcome: "On the twenty-first morning a wet beak taps from inside a shell while the green light blinks steadily beside the quiet class.",
  },
  "atlas:lesson-debug-probe-scope-analyser": {
    task: "Pick sample rates on the scope and logic analyser to catch a hidden timing glitch inside the screenless hatcher chip.",
    outcome: "Watching a single toggled test pin exposes a stray delay in minutes, turning guesswork into a grin around the bench.",
  },

  // Structures and loads (6) — The orchard carpenter’s treehouse & Pip’s glasshouse bridge
  "atlas:lesson-force-balance-and-moments": {
    task: "Find where the smallest child should sit on the orchard seesaw so her light weight balances the heavy carpenter like an equation.",
    outcome: "Sitting right at the tip, she lifts the laughing carpenter clean off the grass and holds him aloft as long as she pleases.",
  },
  "atlas:lesson-truss-tension-and-compression": {
    task: "Trace pull and push through the treehouse’s triangular roof rafters so the carpenter knows which boards stretch and which press.",
    outcome: "Adding one level tie bar turns a wobbly square frame rigid enough for the whole lane’s muddy boots.",
  },
  "atlas:lesson-beam-bending-stress": {
    task: "Compare stiffness flat versus on edge before the carpenter lays the orchard treehouse floor joists across the two boughs.",
    outcome: "Setting every pine joist upright cuts the sag to a whisper, letting eleven children jump without rattling the cider mugs.",
  },
  "atlas:lesson-column-buckling": {
    task: "Tall slender porch posts bow sideways long before wood crushes, so how much weight can the treehouse stilts safely hold?",
    outcome: "Halving their unbraced height with a mid-rail quadruples their poise, and the carpenter pockets his worried frown.",
  },
  "atlas:lesson-arch-and-cable-thrust": {
    task: "Calculate the outward sideways push at the feet of the old mortarless orchard arch and the new rope walk between the apple trees.",
    outcome: "Anchoring the heavy twin buttress trunks lets the rope bridge carry every child on the lane at once without sagging low.",
  },
  "atlas:lesson-bridge-load-path": {
    task: "Trace vertical weight from deck through hangers, cables, and towers so Pip can widen the glasshouse bridge for her friend’s wheels.",
    outcome: "At dawn two crisp wheel tracks shine in the dew, and a carved wooden swallow waits on the bench with a quiet note.",
  },

  // Fluids and flight (8) — The innkeeper’s girl & Pip’s orchard aqueduct
  "atlas:lesson-pressure-with-depth": {
    task: "The innkeeper’s girl came up from her pebble dive holding her ears, so how quickly does lake weight build with depth?",
    outcome: "Knowing the ache is plain water weight with a clear limit eases her shoulders, and she toes the lake edge again at sunset.",
  },
  "atlas:lesson-buoyant-force": {
    task: "Compare displaced water weight for a hollow steel hull and a solid steel bolt while the girl watches boats rock by the pier.",
    outcome: "She drops a bolt, then floats a tin cake pan beside it, surprised to find herself grinning at the water for the first time.",
  },
  "atlas:lesson-stability-and-metacenter": {
    task: "Find why a low centre of gravity rights a wide skiff while standing up in a narrow canoe flips it over in a heartbeat.",
    outcome: "She sits low amidships with Barnaby and laughs aloud when the skiff rocks gently back upright after every wave.",
  },
  "atlas:lesson-continuity-and-bernoulli": {
    task: "Follow water speeding through the pinched throat of Pip’s stone aqueduct so both pear orchards see what narrowing truly changes.",
    outcome: "Faster water in the pinch adds no extra gallons, giving both villages an honest number before they share the season’s fruit.",
  },
  "atlas:lesson-viscosity-and-boundary-layer": {
    task: "See how a thin sticky boundary layer clings to moving surfaces and how narrowing a pipe steeply raises resistance to flow.",
    outcome: "Clearing a thin rim of lake silt from the inn’s intake pipe restores a lively stream to the washhouse pump.",
  },
  "atlas:lesson-drag-and-reynolds-number": {
    task: "Compare coasting whales with tiny pond swimmers to show the innkeeper’s girl why big hulls glide while dust stops dead.",
    outcome: "Watching her paper boat coast across the calm cove, she realizes the lake obeys the same calm rules at every size.",
  },
  "atlas:lesson-lift-from-turning-air": {
    task: "Explain how wings deflecting a river of air downward hold up the heavy autumn post plane bound for the mainland school.",
    outcome: "She grips her lake pebble a little less tightly once she pictures the broad invisible stream resting under both wings.",
  },
  "atlas:lesson-glide-ratio-and-drag-polar": {
    task: "Before boarding the autumn post plane, the innkeeper’s girl asks how far an unpowered wing can still glide in calm air.",
    outcome: "The generous glide distance settles her nerves, and from the mainland she mails a postcard saying the lake looks small.",
  },
};
