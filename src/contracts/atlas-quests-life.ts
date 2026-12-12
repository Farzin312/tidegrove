import type { AtlasQuest } from "./atlas-quests";

/** Micro-stories for Cells & energy, Code of life, Nerves & body, Living Math, Living & brain-like computers, Markets and choices, Beyond silicon, and Imaging and medicine. */
export const LIFE_QUESTS: Record<string, AtlasQuest> = {
  // Cells & energy (9) — The boy growing beans on his kitchen windowsill
  "atlas:lesson-enzymes-lowering-activation-energy": {
    task: "Show the boy why enzymes let his windowsill bean shoots race through chemistry at room warmth without ever getting hot.",
    outcome: "He touches a cool green leaf beside the humming kettle and smiles that a tiny folded pocket beats a stove burner.",
  },
  "atlas:lesson-atp-free-energy-currency": {
    task: "Calculate how much usable work one cellular ATP coin pays for as the boy’s bean sprouts push fresh roots through potting grit.",
    outcome: "Knowing each sprout spends small steady coins instead of one grand explosion stops him drowning the pots in extra fertiliser.",
  },
  "atlas:lesson-chemiosmosis-proton-turbine": {
    task: "Measure the proton push spinning the tiny molecular rotors inside every growing bean root cell at dawn.",
    outcome: "At market day he tells a fascinated buyer all about the spinning turbines hidden inside her pot, and she buys a second bean.",
  },
  "atlas:lesson-cellular-respiration-energy-ledger": {
    task: "Balance the full sugar-to-ATP ledger so the boy sees where the last two coins go when his sprouts burn fuel overnight.",
    outcome: "He moves the pots away from the chilly windowpane at dusk, happy that his beans keep quietly budgeting in the dark.",
  },
  "atlas:lesson-photosynthesis-photon-capture": {
    task: "Calculate how much punch a bright morning blue photon sheds as gentle warmth once a bean leaf’s pigment catches it.",
    outcome: "Turning the trays toward soft morning sun makes sense at last, even if the boy grumbles that blue light wastes its extra kick.",
  },
  "atlas:lesson-photosynthesis-vs-solar-cell": {
    task: "Why does the harbour’s glass solar panel capture more sunshine than a windowsill bean leaf, and what does the bean do instead?",
    outcome: "He calls the leaf’s tiny share unfair until Sproutling reminds him a solar panel has never once grown a pod you can eat.",
  },
  "atlas:lesson-homeostasis-and-metabolic-feedback": {
    task: "Check the cell’s adenylate energy charge to see how a bean shoot senses dipped reserves and speeds up fuel production in time.",
    outcome: "Even after three grey overcast days, the seedlings pace themselves cleanly and keep every leaf perked toward the glass.",
  },
  "atlas:cell-membrane-hydrophobic-barrier": {
    task: "Measure how a thin oily bilayer lets a wet bean cell hold an electric voltage without leaking away into the sap.",
    outcome: "Water droplets bead on a waxy leaf while he pictures an even finer oily skin guarding the charge inside every single cell.",
  },
  "atlas:diffusion-and-boltzmann-gradient": {
    task: "Compare diffusion time across one tiny bean cell against a full hand-high stem to see why tall plants need real veins.",
    outcome: "Watching coloured water climb a cut stem in a jar proves his twelve market beans have built their own plumbing just in time.",
  },

  // Code of life (7) — The harbour kittens with extra thumbs
  "atlas:dna-base-pairing-hydrogen-bonds": {
    task: "Count the hydrogen-bonded rungs holding a harbour kitten’s DNA ladder firm while still letting a cell unzip it to copy.",
    outcome: "The fishermen’s children trace matching paper rungs on the quay stones, amazed that weak bonds together stay so faithful.",
  },
  "atlas:dna-replication-error-correction": {
    task: "Multiply initial copying errors by proofreading checks to see why billions of cat letters copy almost cleanly, yet ‘almost’ slips through.",
    outcome: "Sproutling points out that one rare uncaught letter in an old tabby’s paw line is right where this spring’s mystery began.",
  },
  "atlas:genetic-code-lookup-table": {
    task: "Count how four RNA letters grouped in threes name twenty amino acids plus stop marks inside every growing harbour kitten.",
    outcome: "A curious girl chalks three-letter codons beside the pier bollard and cheers when she sees several words spell the same part.",
  },
  "atlas:transcription-and-ribosome-assembly": {
    task: "Calculate the speed and energy cost as a ribosome stitches an RNA recipe into a fresh paw protein link by link.",
    outcome: "Watching a tabby curl asleep on warm hemp rope, the boys whisper that millions of tiny looms are still humming inside her.",
  },
  "atlas:protein-folding-energy-funnel": {
    task: "Weigh the energy drop guiding a loose amino-acid string down its funnel into one dependable folded paw-signal shape.",
    outcome: "One altered letter nudged a tiny regulator’s switch, giving half the harbour’s litter an extra mitten thumb without hurting a whisker.",
  },
  "atlas:gene-regulation-molecular-switches": {
    task: "Trace how molecular switches let a kitten’s paw cell and eye cell read completely different pages from the very same DNA book.",
    outcome: "The children stop worrying that extra toes might sprout on a nose once they see how tightly each page stays tabbed.",
  },
  "atlas:evolution-as-optimization-algorithm": {
    task: "Track how even a small gripping edge shifts inherited frequencies across harbour generations without anyone drawing up a plan.",
    outcome: "A boy stops counting toes past sixty and chalks the tabby’s family tree on the seawall, drawing a tiny thumb on every branch.",
  },

  // Nerves & body (9) — The rope-maker’s three-week-old daughter
  "atlas:lesson-nernst-equilibrium-potential": {
    task: "Calculate the tiny resting battery voltage set up by potassium ions across a membrane inside the rope-maker’s newborn daughter.",
    outcome: "Learning every nerve cell already hums like a steady salty battery calms the anxious father’s pacing beside her cradle.",
  },
  "atlas:membrane-rc-passive-cable": {
    task: "Measure how swiftly a bare unboosted voltage pulse fades along a microscopic nerve fibre in the baby’s waving arm.",
    outcome: "He sees why nature never leaves long nerves passive and stops expecting his three-week-old’s hand to move like his own.",
  },
  "atlas:action-potential-ion-channels": {
    task: "Trigger a clean threshold spike to see how voltage-gated ion channels fire an all-or-nothing nerve message one way down the arm.",
    outcome: "Sproutling shows him that every crisp twitch of her tiny fist is a fresh electric relay working right on schedule.",
  },
  "atlas:myelin-and-conduction-speed": {
    task: "Compare bare and fatty-wrapped axons to show why her reaching still wanders while her nerves grow their fast myelin insulation.",
    outcome: "He stops fretting at every aimless wave at the ceiling and smiles, realizing his little girl is simply practising her wires.",
  },
  "atlas:chemical-synapse-signal-handover": {
    task: "Why do growing nerves break the wire at a tiny chemical gap instead of splicing straight from spine to tiny finger?",
    outcome: "Weeks later she steadies her gaze on the warm lamp and locks onto her father’s thumb, drawing a quiet laugh from his chest.",
  },
  "atlas:lesson-eye-photoreceptors-photon-detectors": {
    task: "Compare single-photon sensitivity against warm dark noise in retinal rods as the baby locks onto the bedside oil lamp.",
    outcome: "Seeing how finely her eyes gather dim dusk light lets the rope-maker turn the wick low without worrying she’ll miss his face.",
  },
  "atlas:lesson-ear-cochlea-frequency-analyzer": {
    task: "Map where low and high pitches land along the coiled inner ear so he sees why she turns to his hum and away from gulls.",
    outcome: "He hums an old sea-shanty bass line while coiling hemp, and her wide eyes swing straight to his shoulder every time.",
  },
  "atlas:lesson-muscle-myosin-molecular-motor": {
    task: "Measure the force-velocity pull of trillions of ratcheting myosin arms strengthening the baby’s neck and gripping fingers each week.",
    outcome: "When she hoists her own chin clear of his collar for three whole seconds, the rope-maker laughs louder than the harbour bell.",
  },
  "atlas:lesson-adaptive-immune-pattern-recognition": {
    task: "Count the shuffled gene segments letting the baby’s young immune system recognize germs neither she nor her father has ever met.",
    outcome: "At last he puts away his pocket watch and sleeps through the night instead of counting every tiny rise of her blanket.",
  },

  // Living Math (21) — The school teacher’s honest summer fair
  "atlas:lesson-counting-chances": {
    task: "Twenty-three neighbours crowd into the teacher’s summer-fair tea tent, so how likely is it that two of them share one birthday?",
    outcome: "Sure enough, someone matches the teacher’s own birthday during the shower, and the whole crowded tent sings badly to them both.",
  },
  "atlas:lesson-conditional-probability": {
    task: "Update the odds after the fair host opens an empty painted door so the teacher can prove fairly whether switching wins more prizes.",
    outcome: "She chalks all three paths on the booth shutter, and the village baker grins as he switches doors and wins a jar of jam.",
  },
  "atlas:lesson-bayes-screening-trap": {
    task: "Weigh rare-condition prevalence against false positives so the fair’s demonstration screening booth never scares a healthy visitor.",
    outcome: "Showing how a second check narrows the odds turns a spooky magic trick into the clearest science table on the green.",
  },
  "atlas:lesson-spread-and-variance": {
    task: "One wild guess on the fair’s sponge cake misses badly, so how much tighter does the average of a hundred tickets settle?",
    outcome: "The crowd’s mean lands within half an ounce of the true weight, earning the teacher a delighted bow from Bramble.",
  },
  "atlas:lesson-central-limit-bell": {
    task: "Predict the bell pile formed by independent bounces down the fair’s wooden pin board, and spot when linked pins skew it.",
    outcome: "Inside the spare rain tent, silver balls chime into a neat central bell while children cheer every stray bounce to the rim.",
  },
  "atlas:lesson-averaging-beats-noise": {
    task: "Calculate how many dark exposures the fair’s lantern-camera stall must average to lift a faint drawing clear of sensor grain.",
    outcome: "Stacking sixteen quiet snaps pulls the hidden silhouette of the old lighthouse right out of the speckled darkness.",
  },
  "atlas:lesson-log-scale-ruler": {
    task: "Map equal ratios onto equal steps so the teacher’s meadow banner fits a pond microbe, a child, and a galaxy on one neat yardstick.",
    outcome: "Children walk the chalked powers-of-ten ribbon between the stalls, thrilled to step from raindrops to stars in ten paces.",
  },
  "atlas:lesson-slope-at-a-point": {
    task: "Shrink the timing gap around the downhill soapbox cart’s chalk marks to catch its true instantaneous speed at the finish tape.",
    outcome: "No two older boys can argue over the ribbon photo once the shrinking-interval slope settles the fair’s fastest heat.",
  },
  "atlas:lesson-linear-approximation": {
    task: "Test how closely a straight tangent line predicts the small swing of the schoolhouse pendulum clock ticking beside the prize tent.",
    outcome: "Keeping the bob’s arc narrow lets the teacher’s antique clock keep honest fairground time from ribbon-cutting to dusk.",
  },
  "atlas:lesson-area-under-a-rate": {
    task: "Sum signed velocity slices to show why tiny speed-sensor slips drift a hiker’s pocket tracker off the fairground path.",
    outcome: "Checking the accumulated drift against mileposts stops the treasure-hunt team from wandering straight into the duck pond.",
  },
  "atlas:lesson-exponential-change": {
    task: "Duckweed doubles across the fair pond every morning until it fills the banks, so when was half the water still open?",
    outcome: "Seeing it went from half to full in a single night sends the older pupils out with rakes a week early next summer.",
  },
  "atlas:lesson-logistic-limit": {
    task: "Find the halfway crowding point where the fair’s prize-bean patch grows fastest before space and soil rein it back.",
    outcome: "Harvesting runners right near peak daily growth fills twice as many charity baskets before the fair gates swing open.",
  },
  "atlas:lesson-epidemic-threshold-r0": {
    task: "Check when the spring school cough turns downward while plenty of healthy children remain, so the teacher knows whether to hold the fair.",
    outcome: "Seeing the replacement drop safely below one lets her hang the bunting honestly instead of guessing in the dark.",
  },
  "atlas:lesson-arrow-components-and-dot": {
    task: "Combine two rope-pull vectors at an angle so the volunteers know how much sideways tug helps hoist the heavy rain marquee.",
    outcome: "Stepping closer to the line of pull raises the ridgepole cleanly in one heave instead of fighting each other across the grass.",
  },
  "atlas:lesson-matrix-as-a-machine": {
    task: "Trace how a four-number grid rotates and stretches the school’s painted fairground emblem onto the wooden entrance arch.",
    outcome: "Fixing one sign flips the skewed stag right back upright before the varnish dries on opening morning.",
  },
  "atlas:lesson-unknowns-by-elimination": {
    task: "Eliminate unknowns line by line across four booth-ticket totals so the teacher reconciles the fair’s raffle tin without guessing.",
    outcome: "Every copper penny matches the torn stubs, freeing her to hand the whole surplus to the winter book fund.",
  },
  "atlas:lesson-eigenvectors-and-modes": {
    task: "Find the stubborn directions that stay on their own line under a stretch so the banner’s woven stripes won’t buckle in the gale.",
    outcome: "Cutting the canvas along its natural mode keeps the fair’s welcome pennant rippling straight above the orchard hedge.",
  },
  "atlas:lesson-feedback-loop-gain": {
    task: "Lower the loop gain below one when the village-fair announcer’s microphone breaks into an ear-splitting feedback howl.",
    outcome: "Turning the horn two clicks down silences the shriek, letting the children finally hear who won the marmalade ribbon.",
  },
  "atlas:lesson-logistic-map-route-to-chaos": {
    task: "Watch one simple feedback rule slip from calm settling into never-repeating chaos as the teacher nudges its growth dial upward.",
    outcome: "The older students gather round the chalk plot, startled that wild unpredictability can sprout from one tiny equation.",
  },
  "atlas:lesson-lyapunov-divergence": {
    task: "How quickly do two twin weather starts wander apart when tiny forecast errors double across each passing cycle?",
    outcome: "Seeing two nearly identical mornings drift into strangers convinces the fair committee to stop demanding exact sunshine six weeks out.",
  },
  "atlas:lesson-weather-forecast-horizon": {
    task: "The teacher wants next month’s fair forecast on a poster, so where does error growth draw the honest horizon line?",
    outcome: "Afternoon drizzle arrives right on cue, and the standby canvas goes up briskly before a single ribbon gets damp.",
  },

  // Living & brain-like computers (6) — The morning boat salesman & the grocer’s glass bead
  "atlas:spiking-neurons-and-neuromorphic-chips": {
    task: "Test how the salesman’s neuromorphic chip integrates inputs into timed spikes without burning power on an idle global clock.",
    outcome: "Bramble admits the event-driven trick is real, though the grocer still asks what a quiet corner shop needs with silent spikes.",
  },
  "atlas:memristors-and-analog-synapses": {
    task: "Compute the crossbar dot product through resistive cells that remember past current right where their weights live.",
    outcome: "The grocer nods at the neat trick of merging storehouse and counter, then folds her arms and waits to see the price tag.",
  },
  "atlas:neurons-on-chip-microelectrode-arrays": {
    task: "Check the charge-injection safety limit on a tiny platinum microelectrode talking across salty fluid to living cells.",
    outcome: "Seeing how delicate the tissue interface stays makes the grocer raise an eyebrow at the salesman’s claim of a ten-year shop box.",
  },
  "atlas:organoid-intelligence-and-closed-loop-learning": {
    task: "Audit full wall-plug incubator power against bare tissue watts to separate real closed-loop learning from hope in a lab coat.",
    outcome: "The salesman packs his sample case for the evening ferry, cleanly outmatched by one honest ledger and Bramble’s polite frown.",
  },
  "atlas:dna-data-storage-archiving": {
    task: "Calculate the century-long archival density of constrained DNA strands to see if her mother’s whole recipe book fits in one glass bead.",
    outcome: "She slips the tiny bead on a linen cord at her throat, keeping her mother’s ‘More salt than you think’ safe past a hundred winters.",
  },
  "atlas:molecular-and-dna-strand-computing": {
    task: "Time a toehold DNA strand-displacement gate colliding in a tiny droplet to judge where chemical logic shines and where silicon wins.",
    outcome: "Knowing strand gates run slowly in wet tubes satisfies the grocer’s curiosity while keeping her plain brass till right on the counter.",
  },

  // Markets and choices (9) — The baker’s loaf, the fisherman’s net, & the shared lake
  "atlas:lesson-supply-and-demand-feedback": {
    task: "Angry shoppers blame the baker for dearer loaves, so how do supply and demand settle on a clearing price when nobody dictates it?",
    outcome: "Seeing supply and demand balance on Barnaby’s slate cools the market row, and two critics quietly buy warm rye anyway.",
  },
  "atlas:lesson-elasticity-and-who-pays": {
    task: "Use price elasticity to work out how much of the new flour tax really lands on buyers and how much on the baker.",
    outcome: "Both sides discover they share the sting unevenly, turning a shouting match into a calm petition at the council steps.",
  },
  "atlas:lesson-compound-interest-and-debt": {
    task: "Trace monthly compounding on the youngest fisherman’s net card to show how repeated multiplication stretches a debt past four years.",
    outcome: "Paying twenty coins above the minimum slices years off the balance, letting him keep more of next spring’s catch for himself.",
  },
  "atlas:lesson-inflation-and-real-value": {
    task: "Deflate twenty years of climbing bread prices so the fisherman separates card interest from the shrinking buying power of a coin.",
    outcome: "He stops feeling foolish beside his father’s old pay stub once real purchasing power lays both decades side by side.",
  },
  "atlas:lesson-banks-and-interest-rates": {
    task: "Discount a safe ten-year promise at two rates to see how central-bank interest moves ripple straight into boat-loan terms.",
    outcome: "Timing the village cooperative’s new smokehouse loan after the rate dip saves a whole winter’s timber bill.",
  },
  "atlas:lesson-network-effects-and-tipping": {
    task: "Count how two-way connections explode as a harbour message board grows tenfold, explaining why every boat tips onto one channel.",
    outcome: "Even the stubbornest skipper joins the single tide-alert board once he sees every neighbour’s weather note landing there.",
  },
  "atlas:lesson-prisoners-dilemma-payoffs": {
    task: "Compare one-shot defection against repeated cooperation for the two fishing families fearing the other will raid the cove first.",
    outcome: "Seeing repeated seasons reward mutual restraint softens both captains enough to lay their oars down at the same table.",
  },
  "atlas:lesson-commons-and-public-goods": {
    task: "Find the sustainable fish harvest limit for the shared lake so neither family empties the waters trying to stay ahead of the other.",
    outcome: "Both families sign a two-season rest for the north bay, and by the third spring one crew shouts for the other to help haul a brimming net.",
  },
  "atlas:lesson-when-models-meet-people": {
    task: "Examine how crowd reactions break calm textbook market formulas whenever everyone rushes for the same narrow exit at once.",
    outcome: "The village credit union keeps an honest rainy-day reserve instead of trusting a fair-weather chart to guard winter savings.",
  },

  // Beyond silicon (5) — The lamplighter’s daughter in the old lighthouse
  "atlas:lesson-qubits-superposition-and-bloch-sphere": {
    task: "Read the tilted Bloch-sphere probabilities behind the lamplighter’s daughter’s notebook before the island council asks what a qubit does.",
    outcome: "She explains cleanly why two readout lamps hide a whole sphere of states, winning a respectful hush from the harbour elders.",
  },
  "atlas:lesson-entanglement-and-quantum-interference": {
    task: "Contrast a genuine entangled state against an ordinary classical mixture to see how her circuit makes wrong paths cancel like ripples.",
    outcome: "Sproutling watches two chalked waves erase each other cleanly, finally grasping why interference does the real work.",
  },
  "atlas:lesson-decoherence-and-quantum-error-correction": {
    task: "Budget a surface-code patch checking parity syndromes so the student can spot qubit damage without reading and spoiling the message.",
    outcome: "Even the sceptical ferry treasurer admits that catching faults without peeking is clever, though he still asks what it cools at.",
  },
  "atlas:lesson-photonic-interconnects-and-optical-compute": {
    task: "Budget optical carriers and conversion losses to see whether glass fibre beats copper wire between the headland lighthouse and school.",
    outcome: "Light in glass wins handily over the cliff span, and by midsummer the school reads lighthouse gusts the instant they blow.",
  },
  "atlas:lesson-choosing-the-right-substrate-for-computation": {
    task: "Audit full wall-plug energy, cooling, and latency across substrates to test whether a quantum box fits the island’s weather job today.",
    outcome: "She is quiet for an hour, then pins ‘Not yet’ beside her sphere sketch, grateful the council still gave her the lighthouse desk.",
  },

  // Imaging and medicine (12) — The island nurse & her stubborn mother
  "atlas:lesson-dose-response-curve": {
    task: "Plot receptor occupancy against dose so the island nurse’s mother sees why taking two forgotten tablets never doubles the relief.",
    outcome: "Watching the curve flatten while side-effects climb makes the old woman grumble, then push the spare pill back into its blister.",
  },
  "atlas:lesson-drug-clearance-half-life": {
    task: "Track first-order half-life clearance across eight-hour doses to show why steady spacing keeps medicine inside its safe window.",
    outcome: "Barnaby sets a cheerful wind-up kitchen timer beside her teacup, and for the first time all month she takes one pill on the hour.",
  },
  "atlas:lesson-vaccine-immune-memory": {
    task: "Compare attack rates in a real trial endpoint to show sceptical harbour elders how a vaccine trains memory before a germ arrives.",
    outcome: "Seeing the stark case count side by side brings three stubborn skippers into the clinic queue before the winter ferries roll.",
  },
  "atlas:lesson-antibiotic-resistance-selection": {
    task: "Model how rare resistant bacteria take over when treatment stops early, explaining why the nurse insists on finishing the whole course.",
    outcome: "The mother stops stashing leftover capsules in her biscuit tin for ‘next winter’ and finishes Thursday’s final dose cleanly.",
  },
  "atlas:lesson-randomized-trial-evidence": {
    task: "Audit absolute risk differences in a randomized trial so the nurse separates genuine cures from patients who would have rallied anyway.",
    outcome: "Her mother tosses out a glossy harbour-tonic leaflet once she sees how easily a relative-risk headline dresses up a tiny change.",
  },
  "atlas:lesson-xray-attenuation": {
    task: "Compare X-ray beam stopping power through bone and soft tissue after the nurse’s mother slips on the wet quay steps.",
    outcome: "Clear bright shadows show her hip bone wholly intact, turning a scary ferry ride into tea and a mild scolding about rubber soles.",
  },
  "atlas:lesson-ct-backprojection": {
    task: "Turn angled X-ray shadow sums into water-referenced CT numbers so the mother sees how the mainland scanner builds a crisp hip slice.",
    outcome: "Holding the grey cross-section up to the clinic window, she marvels that shadows from every side can look straight inside a bruise.",
  },
  "atlas:lesson-ultrasound-echo-ranging": {
    task: "Convert a microsecond sound echo in soft tissue into depth so the nurse shows an expectant harbour couple their baby’s heartbeat.",
    outcome: "A crisp pale curve pulses on the quiet screen, and the young fisherman squeezes his wife’s hand without saying a word.",
  },
  "atlas:lesson-doppler-blood-flow": {
    task: "Calculate the ultrasonic Doppler shift and watch for pulsed aliasing as the clinic checks steady blood flow through an injured ankle.",
    outcome: "Catching the wrapped velocity band confirms healthy circulation, sparing a worried deckhand an unnecessary trip to the city.",
  },
  "atlas:lesson-spin-precession-larmor": {
    task: "Compute the proton precession frequency inside a strong clinic magnet to explain the loud knocking tube to a nervous patient.",
    outcome: "Knowing the magnet simply coaxes harmless water spins into humming in step lets the nurse’s mother stay calm through the scan.",
  },
  "atlas:lesson-gradient-encoding-k-space": {
    task: "How does a gentle magnetic field slope isolate one crisp tissue slice and tag every point by phase inside the mainland scanner?",
    outcome: "Sharp soft-tissue layers emerge with zero X-ray beam, giving the mainland doctor every millimetre needed to plan gentle care.",
  },
  "atlas:lesson-pet-and-tracers": {
    task: "Track tracer decay and true coincidence pairs on the mother’s final post-treatment scan showing where cells burn sugar fastest.",
    outcome: "Nothing glows that shouldn’t, so the nurse folds the clear report into her pocket, calls it ‘boring,’ and puts the kettle on.",
  },
};
