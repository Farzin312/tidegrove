import type { AtlasQuest } from "./atlas-quests";

/** Micro-stories for Stars and telescopes, Orbits and navigation, Cosmic history, Waves, sound, and light, Air, oceans and climate, Deep Earth and deep time, Power and grid, and Signals and networks. */
export const COSMOS_QUESTS: Record<string, AtlasQuest> = {
  // Stars and telescopes (6) — The sailmaker’s granddaughter & her grandfather’s star
  "atlas:lesson-stellar-support": {
    task: "Balance inward weight against outward pressure inside the sailmaker’s granddaughter’s favourite star to see what keeps it round.",
    outcome: "She traces a neat circle over her grandfather’s tide-book sketch, comforted that the star is holding itself up cleanly.",
  },
  "atlas:lesson-stellar-fusion": {
    task: "Tally the tiny mass lost when hydrogen fuses into helium so she sees what feeds the star’s steady glow night after night.",
    outcome: "Bramble shows her how little fuel a single second takes on that ledger, and her worried brow softens.",
  },
  "atlas:lesson-stellar-energy-transport": {
    task: "Trace how thick stellar gas scatters deep light until only the outer skin shines cleanly down into the school yard.",
    outcome: "She realizes the starlight brushing her notebook left its surface minutes or centuries ago after a long climb from the core.",
  },
  "atlas:lesson-stellar-lifetimes": {
    task: "Heavy stars burn brightest and spend their fuel quickest, so how many lifetimes remain in the star the girl’s grandfather drew?",
    outcome: "Counting the long tail of zeros steadies her voice, and she slips the folded tide book safely back into her coat.",
  },
  "atlas:lesson-counting-starlight": {
    task: "Plan a school-telescope exposure long enough for the faint star’s photons to rise cleanly above dark current and read crackle.",
    outcome: "Out of the salt-and-pepper snow a steady silver pinprick sharpens, right where her grandfather’s arrow points.",
  },
  "atlas:lesson-stellar-abundance": {
    task: "Measure the dark iron absorption dips in the star’s spectrum and screen out blends to test whether it burns like our Sun.",
    outcome: "Crisp iron lines climb clear of the noise, and she copies every tiny notch beside her grandfather’s ink drawing.",
  },

  // Orbits and navigation (6) — Barnaby’s floats over the flooded homes
  "atlas:lesson-orbital-fall": {
    task: "Barnaby’s coat receiver listens to satellites constantly falling yet missing the sea, so what sideways speed keeps them aloft?",
    outcome: "He pats the little receiver in his wool coat, amazed that the silent helpers overhead stay aloft simply by missing the horizon.",
  },
  "atlas:lesson-ideal-rocket-budget": {
    task: "Budget the shed exhaust mass a rocket spent to climb out of air and place those overhead beacons on their quiet tracks.",
    outcome: "Even on a calm harbour morning, Barnaby tips his cap to the fuel burnt long ago just to help a rowing boat find one door.",
  },
  "atlas:lesson-orbit-energy": {
    task: "Compare reaching high altitude against holding enough orbital energy to stay circling clear above the flooded coast.",
    outcome: "Seeing why height alone falls straight back makes him respect every steady overhead pass his pocket screen logs.",
  },
  "atlas:lesson-satellite-range": {
    task: "Separate true signal travel time from Barnaby’s slightly fast pocket clock when the first satellite beacon reaches his skiff.",
    outcome: "He stops trusting a lone noisy range and waits patiently for the full sky group before promising anyone their old doorstep.",
  },
  "atlas:lesson-receiver-clock-rate": {
    task: "Weigh the tiny gravity and motion clock drifts corrected aloft so satellite ticks don’t drift Barnaby miles off the old bakery.",
    outcome: "Knowing relativistic timekeeping guards every oar stroke, he rows out with fresh respect for those distant ticking hands.",
  },
  "atlas:lesson-four-clock-fix": {
    task: "Solve for both boat position and clock bias from four late satellite signals over the flat featureless floodwater.",
    outcome: "Barnaby lowers a painted float over the drowned bakery and rests his oars, quietly telling the water about Saturday’s cinnamon rolls.",
  },

  // Cosmic history (8) — The mechanic’s daughter & her father across the water
  "atlas:lesson-horizon-scale": {
    task: "Calculate the event-horizon radius of a heavy compact remnant to answer the mechanic’s daughter before her father’s ship sails.",
    outcome: "She draws a tiny coin-sized dot on his wrench roll so he remembers how small an immense mass can fold itself.",
  },
  "atlas:lesson-black-hole-shadow": {
    task: "Turn an Earth-wide array’s bright emission ring angle into a physical size to see what a dark centre reveals from afar.",
    outcome: "Linking telescopes across oceans reminds her that two people far apart can still make one sharp eye together.",
  },
  "atlas:lesson-parallax-baseline": {
    task: "Her summer snapshot and her father’s winter snapshot across Earth’s orbit shift one star by a hair, so how far away does it sit?",
    outcome: "By spring she inks the calculated light-years onto his wrist, teasing that he is forbidden to wash it before supper.",
  },
  "atlas:lesson-standard-candle-ladder": {
    task: "Parallax runs out past our own neighbourhood, so step from a calibrated pulsing star out to a distant galaxy’s distance.",
    outcome: "One anchored rung opens up whole island universes, and her father pins her fresh chart beside the workshop calendar.",
  },
  "atlas:lesson-wavelength-shift": {
    task: "Measure how far familiar hydrogen fingerprint lines slide toward red along the wavelength ruler for a distant galaxy.",
    outcome: "Matching both Balmer lines confirms the shift is real, sending her running to copy the fraction onto a postcard for him.",
  },
  "atlas:lesson-expansion-inference": {
    task: "Pair independent galaxy distances with their corrected redshifts to read the steady cosmic expansion rate from the slope.",
    outcome: "Every far galaxy drifts faster the farther out it sits, proving the whole sky stretches evenly without playing favourites.",
  },
  "atlas:lesson-last-scattering": {
    task: "Check how free electrons once fogged the hot early universe until cooling cleared the mist and let light travel freely.",
    outcome: "She compares it to harbour fog lifting at noon, thrilled that the entire sky once snapped from opaque to glass-clear.",
  },
  "atlas:lesson-relic-radiation": {
    task: "Trace how stretched ancient glow now arrives as cold microwaves from every direction on both shores of the water.",
    outcome: "That evening she writes to her father that the oldest light in the sky is falling on his cap and her windowsill together.",
  },

  // Waves, sound, and light (18) — The old fiddler’s wedding, Barnaby’s bells, Bramble’s shadow play, & the fjord’s second sun
  "atlas:lesson-traveling-wave-basics": {
    task: "Find how string tension and thickness set the wave speed down the old neighbour’s flood-slackened fiddle strings before tuning.",
    outcome: "Tightening the rescued gut gently by ear brings the first clean singing note back into her damp cottage.",
  },
  "atlas:lesson-superposition-and-beats": {
    task: "Two flood-slackened fiddle strings nearly match and make the cottage air pulse, so how does that slow throb guide the tuning peg?",
    outcome: "The throb slows, stretches, and vanishes into one warm hum, making the old fiddler grin like a girl.",
  },
  "atlas:lesson-standing-waves-on-a-string": {
    task: "Work out where shorter vibrating string lengths land so the fiddler’s stiffened fingers can still reach her granddaughter’s reel.",
    outcome: "Marking a gentle higher fingering lets her sore knuckles glide easily through every lively turn of the wedding dance.",
  },
  "atlas:lesson-fourier-overtones-and-timbre": {
    task: "Find which missing overtone separates Barnaby’s ferry bell from his father’s supper bell even though both share one pitch.",
    outcome: "When the higher harmonic shivers back above the low ring, Barnaby starts his father’s old supper call and pauses with a full heart.",
  },
  "atlas:lesson-air-columns-and-pipes": {
    task: "Size the chapel’s damaged wedding reed pipe so its capped air column matches the fiddler’s clear tuning note.",
    outcome: "One neat wooden plug slides the pipe straight into tune, uniting fiddle and chapel bench in one bright chord.",
  },
  "atlas:lesson-resonance-and-damping": {
    task: "Check the sharp resonance width of the fiddler’s spruce soundbox and why one thin wedding goblet buzzes at the wrong note.",
    outcome: "Sliding a linen napkin under the trembling glass quiets the rattle before the bride’s uncle can drop his toast.",
  },
  "atlas:lesson-decibels-and-loudness": {
    task: "See why inviting a second village fiddle to the riverbank adds only a gentle decibel lift rather than doubling the roar.",
    outcome: "Both musicians play side by side under the willow, filling the meadow warmly without drowning out a single laughing aunt.",
  },
  "atlas:lesson-doppler-shift-of-sound": {
    task: "Why does the flower-decked wedding barge’s brass horn drop a full step in pitch the instant it glides past the guests?",
    outcome: "Pip mimics the falling moo of the brass horn, making the flower girls giggle straight through the nervous wait.",
  },
  "atlas:lesson-refraction-and-snell": {
    task: "Wedding pennies tossed into clear river water fool every child’s reach, so how sharply does light bend at the surface?",
    outcome: "Aiming steeper beneath the shimmering bend, the bride’s little cousin fishes up a bright penny on his very first dip.",
  },
  "atlas:lesson-two-slit-interference": {
    task: "Predict the bright and dark fringe spacing when narrow lantern slits cross on the wedding pavilion’s white canvas wall.",
    outcome: "Two overlapping lantern beams paint crisp dark bands where light cancels light, turning the canvas into an impromptu wonder.",
  },
  "atlas:lesson-grating-spectrum": {
    task: "Find the diffraction angle that turns a scratched silver keepsake disc hanging in the willow into spinning wedding rainbows.",
    outcome: "Every breeze sweeps neat violet-to-red ribbons across the cake table, delighting the toddlers at the linen hem.",
  },
  "atlas:lesson-thin-lens-focus": {
    task: "Place the shadow-play screen at the exact image distance behind Bramble’s lens so his mother sees cleanly from the last row.",
    outcome: "When the paper fox’s whiskers snap sharp, his mother calls out that his sleeve is showing, and Bramble bows low to hide his tears.",
  },
  "atlas:lesson-eye-and-camera-focus": {
    task: "Check the eye’s focusing power and lens prescription so the old fiddler reads her handwritten wedding reel without squinting.",
    outcome: "Borrowed reading spectacles sharpen every faded ink triplet, letting her keep one eye on the music and one on the dancers.",
  },
  "atlas:lesson-thin-film-color": {
    task: "Calculate the optical round trip through a thinning soap bubble wall to see why the children’s wedding bubbles flash black right before popping.",
    outcome: "Pip catches one silver-dark sphere on a reed just before it vanishes, earning an impressed hush from three small cousins.",
  },
  "atlas:lesson-dispersion-and-rainbow": {
    task: "Trace sunlight bending and bouncing inside weir spray to find the forty-two-degree bow hanging behind the bride and groom.",
    outcome: "The fiddler finishes the last joyful bar first, then tilts her glasses up to admire the crisp red-rimmed arc above the river.",
  },
  "atlas:lesson-polarized-light": {
    task: "Orient a polarizing filter to block the horizontal glare off the wedding river so the old fiddler can see her granddaughter’s face.",
    outcome: "In borrowed dark glasses she watches every smile through the first dance, lifting them only afterward to catch the weir’s rainbow.",
  },
  "atlas:lesson-laser-stimulated-emission": {
    task: "Compare an ordinary wedding lantern with a tight coherent optical cavity to see why stimulated light marches strictly in step.",
    outcome: "Bramble’s pocket alignment pointer draws one pin-sharp dot across the river to hang the bunting straight from bank to bank.",
  },
  "atlas:lesson-scattering-and-blue-sky": {
    task: "Calculate how strongly clear air scatters short blue waves over long red ones while Barnaby’s fjord town weighs its artificial sun.",
    outcome: "Dimming the glare lets the deep night return, and a girl lying on the cold pier boards picks a bright star to name after a boat.",
  },

  // Air, oceans and climate (18) — The old weather-keeper’s sixty-year diary & her great-nephew
  "atlas:lesson-air-pressure-with-height": {
    task: "The weather-keeper’s great-nephew feels his ears pop carrying her brass barometer uphill, so how fast does air thin with height?",
    outcome: "Adjusting her brass dial to sea-level pressure keeps the new entries honest beside sixty years of her steady hand.",
  },
  "atlas:lesson-rising-air-cools": {
    task: "Compare a rising puff’s cooling rate against the morning sky profile to judge whether calm mist stays flat or towers into rain.",
    outcome: "Spotting a stable lid overhead lets the boy warn the haymakers that the valley haze will lift dry by noon.",
  },
  "atlas:lesson-humidity-and-dew-point": {
    task: "Find the dew point from the porch thermometer so the great-nephew knows when damp evening air will bead on the glass.",
    outcome: "He brings his great-aunt’s inkwells inside before dusk, sparing her linen diary cover from curled damp edges.",
  },
  "atlas:lesson-cloud-base-and-latent-heat": {
    task: "Why do summer harbour clouds wear crisp flat bottoms while their bright tops boil unevenly above the weather-keeper’s lane?",
    outcome: "The boy sights along the level condensation deck and writes his first confident cloud-base line in the old diary.",
  },
  "atlas:lesson-raindrop-growth-and-fall": {
    task: "Compare tiny cloud droplets against heavy falling drops to see when rising harbour updrafts finally lose their grip on rain.",
    outcome: "He stops racing inside at every pale veil and waits for dark heavy bellies before latching the porch shutters.",
  },
  "atlas:lesson-planet-energy-balance": {
    task: "Balance incoming sunshine, reflected albedo, and outgoing infrared glow to check the baseline temperature of the island’s world.",
    outcome: "Seeing how cold a bare airless rock would sit explains why the blanket of sky matters so deeply in his aunt’s ledger.",
  },
  "atlas:lesson-greenhouse-absorption-bands": {
    task: "Inspect why trace carbon dioxide bends right in the infrared band where Earth tries to cool, while nitrogen stays clear.",
    outcome: "The boy taps the tidy sixty-year summer column and tells his great-aunt her pencil marks were watching molecules at work.",
  },
  "atlas:lesson-emission-height-and-forcing": {
    task: "Trace how extra trace gas pushes Earth’s cooling layer higher into colder air, forcing the surface below to warm until balance returns.",
    outcome: "Bramble confirms the quiet upward creep in the diary is real, and the old woman nods as if an old friend just spoke.",
  },
  "atlas:lesson-climate-feedback-gain": {
    task: "Add water-vapour and ice feedbacks onto direct warming so the great-nephew sees why one quiet degree multiplies over decades.",
    outcome: "He underlines the rising August dew points in pencil, seeing the warm air quietly helping itself hold more heat.",
  },
  "atlas:lesson-carbon-ledger-air-and-sea": {
    task: "Track where burned carbon divides among sky, forests, and ocean water across a full year’s global ledger.",
    outcome: "Learning the sea quietly absorbs a quarter of the load makes him watch the cove tide with slower, gentler eyes.",
  },
  "atlas:lesson-pressure-gradient-wind": {
    task: "Calculate the sideways push between close isobars on the weather-keeper’s chart to predict when harbour gusts will rattle her shutters.",
    outcome: "Seeing four millibars squeezed into one short stretch sends him down to double-tie the garden gate before supper.",
  },
  "atlas:lesson-coriolis-on-a-turning-earth": {
    task: "Check the Rossby number for an island storm versus a kitchen basin so the boy stops blaming Earth’s spin for his soapy sink.",
    outcome: "His great-aunt laughs till her spectacles slip, admitting she used to tell visitors the drain spun backward just to tease them.",
  },
  "atlas:lesson-geostrophic-balance": {
    task: "Why does steady wind sweep along the diary’s mapped pressure lines instead of blowing straight from high to low?",
    outcome: "Standing with the west wind at his back, he points straight to the low centre out at sea, earning a proud nod from her porch chair.",
  },
  "atlas:lesson-global-circulation-cells": {
    task: "Trace how rising tropical air and Earth’s rotation carve wet rain belts and dry thirty-degree horse latitudes across the globe.",
    outcome: "The boy pastes a small world wind sketch inside the diary’s cover to show how distant deserts send dry breath to their coast.",
  },
  "atlas:lesson-hurricane-heat-engine": {
    task: "Estimate the vast latent heat powering a warm-ocean cyclone and why crossing cold coastal water or dry land starves its swirl.",
    outcome: "Watching the autumn storm lose its punch over the cool northern bay lets the whole lane sleep through the night.",
  },
  "atlas:lesson-ocean-gyres-and-ekman": {
    task: "Follow wind-driven surface drift curving right of the breeze to explain why floating glass floats gather in mid-ocean gyres.",
    outcome: "When a green Japanese fishing buoy washes onto their shingle, the great-nephew maps the great turning loop that carried it home.",
  },
  "atlas:lesson-tidal-stretch": {
    task: "Explain the two daily high tides on the weather-keeper’s stone steps from lunar gravity pulling near water and leaving far water behind.",
    outcome: "He chalks both daily high-water marks on the bottom riser, marveling that the Moon tugs their porch twice every turn.",
  },
  "atlas:lesson-tide-as-forced-wave": {
    task: "Nell’s village and the pier share one Moon yet rise by different heights, so how does basin shape amplify a forced tidal wave?",
    outcome: "The boy enters his first full west-wind and high-water line in his own hand while his great-aunt quietly closes her inkwell.",
  },

  // Deep Earth and deep time (6) — The mason’s flood memorial stone
  "atlas:lesson-radioactive-clock": {
    task: "Read the uranium-to-lead ratio trapped inside a zircon crystal from Barnaby’s grey cellar stone before the mason lifts her chisel.",
    outcome: "The crystal’s quiet tick reveals a stone older than the harbour cliffs, worthy of holding every lost neighbour’s name.",
  },
  "atlas:lesson-isochron-cross-check": {
    task: "Could ancient heat have scrambled Barnaby’s cellar stone, or do two separate isotope clocks cross-check to the same age?",
    outcome: "Both mineral clocks match within a sliver of deep time, and the mason runs her thumb over the grey face like a promise kept.",
  },
  "atlas:lesson-mantle-convection-and-plates": {
    task: "Check the Rayleigh balance showing how hot solid rock creeps slower than a fingernail deep beneath the quiet island.",
    outcome: "Barnaby finds an odd steadiness in knowing even the bedrock under his cellar floor is slowly turning over.",
  },
  "atlas:lesson-seafloor-magnetic-tape": {
    task: "Measure the spreading speed from symmetric magnetic stripes frozen on the ocean floor beyond the harbour mouth.",
    outcome: "The stripes match the satellite drift rate to the millimetre, proving new sea crust is still quietly opening out past the fog.",
  },
  "atlas:lesson-seismic-waves-inside-earth": {
    task: "Trace pressure and shear earthquake waves through Earth’s interior to read the shadow zone marking the liquid outer core.",
    outcome: "The mason sketches the dark shear-wave shadow on her shed door, amazed that distant tremors x-ray the ground beneath her boots.",
  },
  "atlas:lesson-earthquake-energy-scale": {
    task: "Calculate how much more energy a magnitude seven quake unleashes than a six so the mason builds her memorial to stand.",
    outcome: "She sets the ancient carved stone on a loose gravel bed that sways instead of snapping, built to outlast every living witness.",
  },

  // Power and grid (6) — The caretaker’s lights for the winter feast
  "atlas:lesson-solar-junction": {
    task: "Find the maximum-power voltage point on the school roof’s winter solar array so pale December sun charges the feast batteries well.",
    outcome: "Tuning the tracker squeezes an extra bright hour of wattage from low afternoon light before the frost settles in.",
  },
  "atlas:lesson-wind-to-shaft": {
    task: "Show the caretaker why his headland wind turbine must let some air keep moving through rather than stopping the gale dead.",
    outcome: "Pitching the blades right near the Betz sweet spot keeps the tower humming smoothly without choking the gust behind it.",
  },
  "atlas:lesson-steam-cycle": {
    task: "Why does the caretaker’s shore steam plant rely on icy seawater just as much as furnace coal to turn its winter generator?",
    outcome: "Clearing barnacles from the cold seawater intake drops the back pressure and gives the old flywheel crisp winter torque.",
  },
  "atlas:lesson-transformer-ratio": {
    task: "Match primary and secondary coil turns in the harbour transformer box to lift voltage cleanly for the long climb to the uphill village.",
    outcome: "Two quiet humming coils step the line right up while keeping total power honest on both sides of the iron core.",
  },
  "atlas:lesson-line-loss": {
    task: "Compare ohmic heat wasted along the uphill copper wire at low versus high voltage before winter feast ovens draw heavy load.",
    outcome: "Stepping the line voltage up slashes lost wire heat so the caretaker’s mother gets bright lamps instead of a dim orange glow.",
  },
  "atlas:lesson-grid-balance": {
    task: "Calculate spinning inertia and battery backup needed when every island oven clicks on at six o’clock for the winter feast.",
    outcome: "The lamps dip once at six and hold steady, and the caretaker’s mother phones down from upstairs with the gravy sizzling behind her.",
  },

  // Signals and networks (13) — The postmistress’s baby photograph across the water
  "atlas:lesson-bits-of-surprise": {
    task: "Measure how rare symbols carry more bits of surprise than common ones as the mainland radio packs the baby’s first portrait.",
    outcome: "Trimming common pale background patches cuts the crossing time in half while keeping every wrinkle on the newborn’s forehead.",
  },
  "atlas:lesson-sampled-symbols": {
    task: "Check sampling rate and quantization steps turning her daughter’s crackling voice and photo scan into crisp numbers for the link.",
    outcome: "Sampling cleanly keeps the newborn’s tiny hiccup audible over the radio set without turning it into jagged hiss.",
  },
  "atlas:lesson-radio-antenna": {
    task: "Align the post office’s rooftop dipole with the arriving mainland radio wave so the weak field projects maximum voltage.",
    outcome: "Turning the brass rod a quarter twist lifts the needle clean out of static, and the postmistress beams from the attic hatch.",
  },
  "atlas:lesson-carrier-modulation": {
    task: "Count how many bits each distinct amplitude-and-phase symbol packs onto the post office’s narrow harbour radio carrier.",
    outcome: "Stepping up the symbol map cleanly speeds the photograph across the strait without spilling into the lifeboat channel.",
  },
  "atlas:lesson-guided-light": {
    task: "Find the critical angle keeping light pulses trapped inside the mainland pier’s bent glass fibre before they reach the radio mast.",
    outcome: "Every sharp corner along the quay wall reflects the pulse cleanly onward, bringing the coastal relay straight to the dish.",
  },
  "atlas:lesson-packet-forwarding": {
    task: "Calculate transmission and travel times as the baby’s photograph splits into numbered packets hopping across the harbour relays.",
    outcome: "Small packets slip past short weather bulletins instead of forcing the whole island to wait behind one giant file.",
  },
  "atlas:lesson-wifi-airtime": {
    task: "Account for shared airtime and control overhead slowing the postmistress’s link whenever the harbour café fills with rain-soaked hikers.",
    outcome: "Moving the slow café chatter onto a separate slot frees the airwaves, and the baby’s knitted bonnet finally finishes loading.",
  },
  "atlas:lesson-end-to-end-photo": {
    task: "Trace sequence acknowledgements rebuilding missing photograph pieces from spare sums when a gull crosses the dish beam.",
    outcome: "Row by row the newborn’s scrunched sleeping face fills in from the top, and the postmistress wipes her glasses with her apron.",
  },
  "atlas:lesson-clock-arithmetic": {
    task: "Run fast modular powers around a clock-like wheel so the postmistress trusts the wrapping arithmetic behind her private message.",
    outcome: "She chuckles that a plain twelve-hour clock face can hide a grandmother’s secret better than any brass padlock.",
  },
  "atlas:lesson-one-way-hash-commitment": {
    task: "Check how a one-way digest verifies her daughter’s login phrase without ever writing the real password on the mainland server.",
    outcome: "The postmistress stops keeping sticky notes under her blotter, relieved that the desk checks her phrase without remembering it.",
  },
  "atlas:lesson-shared-secret-over-open-wire": {
    task: "Everyone on the island listens to the radio link, so how can mother and daughter agree on one secret key in plain hearing?",
    outcome: "The eavesdropping radio club hears only public remainders, shrugs over its cups, and leaves the two women a private channel.",
  },
  "atlas:lesson-rsa-keys-and-signatures": {
    task: "Verify how a public key locks a private note that only her daughter’s matching secret key can open across the strait.",
    outcome: "Her scribbled blessing goes out as pure noise, and on the mainland her daughter laughs and cries over words nobody else can read.",
  },
  "atlas:lesson-padlock-handshake": {
    task: "Count the round trips and site-name checks packed into the half second before the green padlock snaps shut on the post office screen.",
    outcome: "Seeing the verified mainland address and key exchange settle gives the postmistress the quietest, proudest smile all winter.",
  },
};
