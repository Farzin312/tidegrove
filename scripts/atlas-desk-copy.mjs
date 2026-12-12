// Some source cards use the complete model answer again as their summary.
// Use the lesson's reviewed takeaway there. These shorter versions cover
// long or multi-topic insights that would obscure the learner's own work.
const takeaways = {
  "bootloader-and-firmware-update": "A device needs a reliable way to start again even when an update is interrupted.",
  "memory-map-and-linker-script": "A variable with an initial value can use space twice, once for its saved value and once for its working copy.",
  "reset-to-main": "Startup code prepares the memory layout that a C program expects when main begins.",
  "button-debounce": "Several readings can come from one press. Check how much time the run of matching samples actually spans.",
  "adc-volts-to-counts": "With N bits there are 2ᴺ possible codes. The first is zero, so the highest is one less than the count.",
  "adc-sampling-and-aliasing": "Different waves can produce the same samples. Once that happens the samples alone cannot tell the waves apart.",
  "interrupt-latency-and-priority": "Trace the whole wait from the event to the handler, including any work that prevents the handler from running.",
  "watchdog-and-brownout": "One reset mechanism responds to missed progress. The other responds to a supply voltage that falls too low.",
  "debug-probe-scope-analyser": "Choose the tool for the question. A stopped program, a sequence of logic states and an analog waveform provide different evidence.",
  "spiking-neurons-and-neuromorphic-chips": "Count the cost of moving data as well as the cost of updating a model. Sparse activity and local memory affect both.",
  "memristors-and-analog-synapses": "The ideal weighted sum describes what happens in the array. Real measurements also depend on the readout circuit.",
  "neurons-on-chip-microelectrode-arrays": "An electrode is an interface between two ways of carrying charge. A measured signal depends on the interface as well as the source.",
  "organoid-intelligence-and-closed-loop-learning": "A performance measure answers a specific question. Check what the experiment actually measured before drawing a broader conclusion.",
  "dna-data-storage-archiving": "A theoretical storage density and the amount of data that can be read back reliably are different measures.",
  "molecular-and-dna-strand-computing": "When comparing two ways to compute, include where the inputs come from and what supplies the energy.",
};

const measurements = {
  "orbital-fall-numeric-1": "Circular speed is √(μ/r). Dividing first gives 2.56 × 10⁶ m²/s², whose square root is 1,600 m/s.",
  "orbital-fall-numeric-3": "One orbit covers 2π × 500 km. At 1 km/s the trip takes 1,000π s, about 3,141.59 s.",
  "orbital-fall-numeric-4": "Rearrange v² = μ/r to get r = μ/v². Dividing 6.75 × 10¹² by 1,500² gives 3 × 10⁶ m.",
  "ideal-rocket-budget-numeric-1": "The ideal speed gain is the ejection speed times the natural log of the mass ratio. Here 12 × ln(2) ≈ 8.318 m/s.",
  "ideal-rocket-budget-numeric-2": "The mass ratio is 9/4. Multiplying its natural log by the relative ejection speed gives 4 × ln(9/4) ≈ 3.244 m/s.",
  "orbit-energy-numeric-1": "For a circular orbit v² = μ/r. The kinetic term is half the size of the negative potential term. Their sum is −μ/(2r) = −3 × 10⁶ J/kg.",
  "satellite-range-numeric-4": "Five microseconds is 5 × 10⁻⁶ s. Using the exact speed of light gives 299,792,458 × 0.000005 = 1,498.96229 m.",
  "receiver-clock-rate-numeric-4": "Divide the potential difference by c₀². The units cancel, leaving (9 × 10⁶) / (9 × 10¹⁶) = +10⁻¹⁰.",
};

const prompts = {
  "i2c-open-drain-bus-written-2": "A pull-up resistor meets the calculated rise-time limit, but the assembled board still fails. Which two measurements can distinguish a slow rise from a failure to pull the signal low?",
  "orbital-fall-numeric-3": "An object moves in a circular orbit of radius 500 km at a speed of 1 km/s. How long does one orbit take in seconds?",
  "ideal-rocket-budget-numeric-1": "A bead cart has an initial-to-final mass ratio of 2. It ejects beads at 12 m/s relative to the cart. Find its ideal speed gain.",
  "ideal-rocket-budget-numeric-2": "A bead cart starts at 9 kg and ends at 4 kg. It ejects beads at 4 m/s relative to the cart. Find its ideal speed gain.",
  "satellite-range-numeric-4": "How far does a signal travel in 5 µs in vacuum? Use the exact speed of light, 299,792,458 m/s.",
  "gravity-with-distance-multi-step-1": "A probe is 10⁶ m from the center of a small moon. The moon’s gravitational parameter is μ = 7 × 10¹² m³/s².",
  "stellar-support-multi-step-1": "A layer 25 m thick has density 12 kg/m³ and surface area 3 m². The pressure at its upper face is 4,000 Pa. Gravity is 6 m/s² and the layer is at rest.",
  "stellar-support-multi-step-2": "A sphere of uniform density has a gravitational field of 8 m/s² at its surface. Consider a point halfway from its center to the surface.",
  "stellar-lifetimes-multi-step-1": "A star can release 6 × 10⁴³ J of energy. Its average power output is 3 × 10²⁶ W.",
  "stellar-lifetimes-multi-step-2": "Star A is 1.25 times as massive as star B. Each has the same fraction of its mass available as fuel. Luminosity scales as the fourth power of mass.",
  "stellar-lifetimes-multi-step-3": "Four stars formed together. Two have left the main sequence after lifetimes of 0.8 and 1.2 billion years. Two are still on it, with lifetimes of 1.7 and 2.6 billion years. Use Gyr for billions of years.",
  "ideal-rocket-budget-multi-step-1": "A cart ejects beads during two successive intervals. Its initial-to-final mass ratios are 2 in the first interval and 1.5 in the second.",
  "receiver-clock-rate-multi-step-2": "A satellite clock starts synchronized and gains 38 µs per day for two days. For the range conversion use c₀ = 300 m/µs.",
  "receiver-clock-rate-multi-step-3": "Two clock models start synchronized and predict rates differing by 0.6 µs per day. For the range conversion use c₀ = 300 m/µs.",
  "four-clock-fix-multi-step-3": "Two independent range readings each have a standard deviation of 3 m. Their difference changes by 2k metres for each metre of horizontal motion, where k = 0.3.",
  "traveling-wave-basics-multi-step-2": "A wire is 8 m long and has mass 0.032 kg. A pulse travels along it at 90 m/s.",
};

const stepPrompts = {
  "gravity-with-distance-multi-step-1": [
    "What is the strength of the gravitational field at the probe?",
    "What is the magnitude of the inward force on a 3 kg probe?",
  ],
  "stellar-support-multi-step-1": [
    "What is the pressure at the lower face?",
    "What net outward force do the two pressures exert on the layer?",
  ],
  "stellar-support-multi-step-2": [
    "What fraction of the sphere’s mass lies inside half its radius?",
    "What is the strength of gravity at that radius?",
  ],
  "stellar-lifetimes-multi-step-1": [
    "How long can the star sustain this power output?",
    "How long would the same energy supply last at twice the power?",
  ],
  "stellar-lifetimes-multi-step-2": [
    "What is the luminosity of star A divided by that of star B?",
    "What is the lifetime of star A divided by that of star B?",
  ],
  "stellar-lifetimes-multi-step-3": [
    "What is the strongest lower bound on the cluster’s age?",
    "What is the strongest upper bound on its age?",
    "How wide is the interval of possible ages?",
  ],
};

// Work the arithmetic where the old step just repeated its reference or the
// card's closing note. The keys, conversion factors and carry rules are untouched.
const workedSteps = {
  "nuclear-binding-ledger-multi-step-1": [
    "Share the 24 MeV across four nucleons. Each contributes 24 / 4 = 6 MeV on average.",
    "There are eight nucleons in the two nuclei. Undoing all the binding takes 8 × 6 = 48 MeV.",
  ],
  "nuclear-binding-ledger-multi-step-2": [
    "Subtract the final mass from the initial mass. The difference is 5.012 − 5.009 = 0.003 u.",
    "Multiply the lost mass by its energy equivalent. The units of u cancel, giving 0.003 × 931.5 = 2.7945 MeV.",
  ],
  "gravity-with-distance-multi-step-1": [
    "Divide μ by the square of the distance from the center. The field is (7 × 10¹²) / (10⁶)² = 7 m/s².",
    "Multiply the mass by the field strength. The force is 3 × 7 = 21 N toward the center.",
  ],
  "gravity-with-distance-multi-step-2": [
    "Use metres for both radii. The increase in potential is 8,000 × (1/2,000 − 1/4,000) = 2 J/kg.",
    "Each kilogram gains 2 J. For a mass of 2 kg, the external work is 2 × 2 = 4 J.",
  ],
  "stellar-support-multi-step-1": [
    "Add the pressure from the layer’s weight to the upper pressure. The lower pressure is 4,000 + 12 × 6 × 25 = 5,800 Pa.",
    "Only the difference acts outward. Multiply by the area to get (5,800 − 4,000) × 3 = 5,400 N.",
  ],
  "stellar-support-multi-step-2": [
    "At uniform density, mass scales with volume. Halving the radius leaves (1/2)³ = 1/8 = 0.125 of the mass inside.",
    "The field scales as enclosed mass divided by radius squared. Relative to the surface this gives 8 × (1/8) / (1/2)² = 4 m/s².",
  ],
  "stellar-support-multi-step-3": [
    "The weight per square metre adds 30 × 4 = 120 N/m², or 120 Pa.",
    "Multiply the extra pressure by the area it acts on. The increase is 120 × 0.5 = 60 N.",
  ],
  "stellar-fusion-multi-step-1": [
    "The neutrinos take 2% of the total. That is 0.02 × 100 = 2 J.",
    "The remaining energy stays in the star. Subtracting the escape energy gives 100 − 2 = 98 J.",
  ],
  "stellar-fusion-multi-step-2": [
    "Convert the mass difference into energy. Multiplication gives 0.022 × 931.5 = 20.493 MeV.",
    "Subtract the escaping energy from the total. That leaves 20.493 − 0.63 = 19.863 MeV.",
  ],
  "stellar-fusion-multi-step-3": [
    "In steady state the 80 J emitted as light each second must be replaced. At 4 J per batch that takes 80 / 4 = 20 batches/s.",
    "Each batch also releases 1 J in neutrinos, so they carry 20 × 1 = 20 W.",
    "The gross power includes both channels. Adding 80 W of light and 20 W in neutrinos gives 100 W.",
  ],
  "stellar-energy-transport-multi-step-1": [
    "Optical depths add. The sum is ln(3) + ln(4) = ln(12) ≈ 2.48491.",
    "The direct fraction is exp(−τ). Using τ = ln(12) gives 1/12 ≈ 0.08333.",
  ],
  "stellar-energy-transport-multi-step-2": [
    "The typical displacement grows with the square root of the step count. Solve 3√N = 15 to get N = 25.",
    "Every step contributes to path length. The total is 25 × 3 = 75 m, even though the displacement is much smaller.",
  ],
  "stellar-energy-transport-multi-step-3": [
    "The second layer receives the fraction that passed the first. Both together transmit 0.70 × 0.45 = 0.315.",
    "The fraction lost is 1 − 0.315 = 0.685. This removes 200 × 0.685 = 137 counts/s from the direct beam.",
  ],
  "stellar-lifetimes-multi-step-1": [
    "Power is energy per second. Dividing 6 × 10⁴³ J by 3 × 10²⁶ W gives 2 × 10¹⁷ s.",
    "Doubling power halves the lifetime. The same energy now lasts 1 × 10¹⁷ s.",
  ],
  "stellar-lifetimes-multi-step-2": [
    "Raise the mass ratio to the fourth power. The luminosity ratio is 1.25⁴ = 2.44140625.",
    "The fuel ratio is 1.25, so the lifetime ratio is 1.25 / 2.44140625 = 0.512.",
  ],
  "stellar-lifetimes-multi-step-3": [
    "Both departed stars have finished. The longer of their two lifetimes sets the lower bound at 1.2 Gyr.",
    "Both remaining stars are still burning. The shorter of their lifetimes limits the age to less than 1.7 Gyr.",
    "Subtract the bounds. The interval spans 1.7 − 1.2 = 0.5 Gyr.",
  ],
};


const finalSteps = {
  "momentum-exchange-multi-step-1": "Since p = mv, the second cart moves at −10 / 5 = −2 m/s. The minus sign means it goes the other way.",
  "momentum-exchange-multi-step-2": "The impulse leaves the cart with 12 kg·m/s of momentum. Its final velocity is 12 / 6 = +2 m/s.",
  "orbital-fall-multi-step-1": "The new circumference is four times as large and the speed is half as large. The period ratio is 4 / 0.5 = 8.",
  "orbital-fall-multi-step-2": "Use the same gravitational parameter at the larger radius. The speed is √(20,000 / 3,200) = 2.5 m/s.",
  "orbital-fall-multi-step-3": "Keep both square roots unrounded when subtracting. The difference √(10⁶ / 1,000) − √(10⁶ / 1,020) is about +0.3116 m/s.",
  "ideal-rocket-budget-multi-step-1": "With a combined mass ratio of 3, the speed gain is 10 × ln(3) ≈ 10.986 m/s.",
  "ideal-rocket-budget-multi-step-2": "The cart is moving forward at 1 m/s. In the track frame the packet moves at 1 − 8 = −7 m/s.",
  "orbit-energy-multi-step-1": "Add the negative potential term to the kinetic term. The sum is 500,000 − 4,000,000 = −3,500,000 J/kg.",
  "orbit-energy-multi-step-2": "The velocity is transverse, so the magnitude is 25 × 3 = 75 m²/s.",
  "orbit-energy-multi-step-3": "The smallest possible closest distance is 5.8 m. Its clearance is 5.8 − 6 = −0.2 m, which allows an intersection with the surface.",
  "satellite-range-multi-step-1": "The extra 2 µs add 600 m, or 0.6 km. The apparent range is 21,000 + 0.6 = 21,000.6 km.",
  "satellite-range-multi-step-2": "The receiver is behind the transmitter by 2 µs. The range error is −2 × 300 = −600 m.",
  "receiver-clock-rate-multi-step-1": "At +18 µs per day the clock accumulates 3 × 18 = +54 µs in three days.",
  "receiver-clock-rate-multi-step-2": "Light travels 0.3 km each microsecond. The size of the range error is 76 × 0.3 = 22.8 km.",
  "receiver-clock-rate-multi-step-3": "The 3 µs disagreement corresponds to 3 × 300 = 900 m of travel.",
  "four-clock-fix-multi-step-1": "The common clock error adds 50 m to each reading. The actual distance from the left is 450 − 50 = 400 m.",
  "four-clock-fix-multi-step-2": "The apparent range includes the 120 m clock contribution. The geometric distance is 20,000,170 − 120 = 20,000,050 m.",
  "four-clock-fix-multi-step-3": "The difference changes by 0.6 m per metre of motion. Divide its standard deviation by this factor to get √18 / 0.6 ≈ 7.071 m.",
  "traveling-wave-basics-multi-step-1": "In a second 100 crests pass, each 1.8 m from the next. The wave speed is 100 × 1.8 = 180 m/s.",
  "traveling-wave-basics-multi-step-2": "Using tension = mass per length × speed squared gives 0.004 × 90² = 32.4 N.",
  "superposition-and-beats-multi-step-1": "The beat rate is the difference between the frequencies. The higher tone has frequency 220 + 2.5 = 222.5 Hz.",
  "superposition-and-beats-multi-step-2": "For sources in phase, the first cancellation occurs at a path difference of 0.42 / 2 = 0.21 m.",
  "standing-waves-on-a-string-multi-step-1": "Multiply frequency by wavelength to get 160 × 1.5 = 240 m/s.",
  "standing-waves-on-a-string-multi-step-2": "Two node spacings make one wavelength. The frequency is 180 / (2 × 0.15) = 600 Hz.",
  "standing-waves-on-a-string-multi-step-3": "Fret 24 leaves one quarter of the original length vibrating. Its distance from the nut is 600 − 150 = 450 mm.",
  "fourier-overtones-and-timbre-multi-step-1": "The fifth harmonic of a square wave has 1/5 = 0.2 of the fundamental’s amplitude.",
  "fourier-overtones-and-timbre-multi-step-2": "The relative pressure is 0.2. The corresponding intensity fraction is 0.2² = 0.04, or 4%.",
  "fourier-overtones-and-timbre-multi-step-3": "Both factors are negative, so this contribution is positive. It equals (−0.375) × (−0.5) = 0.1875.",
  "air-columns-and-pipes-multi-step-1": "The fundamental frequency is 330 / 1.2 = 275 Hz.",
  "air-columns-and-pipes-multi-step-2": "A pipe closed at one end skips the second harmonic. The next note is 3 × 344 / (4 × 0.415) ≈ 621.69 Hz.",
  "resonance-and-damping-multi-step-1": "For this lightly damped mode the amplitude decay time is 40 / (π × 240) ≈ 0.05305 s.",
  "resonance-and-damping-multi-step-2": "A decay time of 0.5 s and frequency of 8 Hz give Q = π × 8 × 0.5 ≈ 12.57.",
  "resonance-and-damping-multi-step-3": "The width is the center frequency divided by the quality factor. Here it is 160 / 40 = 4 Hz.",
  "decibels-and-loudness-multi-step-1": "Use the 50 dB source as the baseline. The combined intensity is 11 times as large, so the level is 50 + 10 log₁₀(11) ≈ 60.41 dB.",
  "decibels-and-loudness-multi-step-2": "Relative to the reference intensity, the new ratio is 0.00025 / 10⁻¹². Its level is 10 log₁₀(2.5 × 10⁸) ≈ 83.98 dB.",
  "doppler-shift-of-sound-multi-step-1": "At a fixed ear the waves pass at the sound speed. Dividing 336 m/s by 0.8 m gives 420 Hz.",
  "doppler-shift-of-sound-multi-step-2": "The approaching source compresses the wavelength. Undo that shift to recover 550 × (330 − 33) / 330 = 495 Hz.",
};

function studyCopy(item, lesson) {
  const { id } = item;
  const prompt = prompts[id] ?? item.prompt;
  const summary = item.explanation.trim();
  if (item.kind === "written" && (summary === item.modelAnswer.trim() || item.rubric.some(row => row.label.trim() === summary))) {
    return { ...item, prompt, explanation: takeaways[lesson.id.replace(/^lesson-/, "")] ?? lesson.insight };
  }
  if (item.kind === "multi_step" && (workedSteps[id] || finalSteps[id])) {
    const parts = item.parts.map((step, i) => ({
      ...step, prompt: stepPrompts[id]?.[i] ?? step.prompt,
      explanation: workedSteps[id]?.[i] ?? (i === item.parts.length - 1 ? finalSteps[id] : step.explanation),
    }));
    return { ...item, prompt, parts };
  }
  if (item.kind === "numeric" && measurements[id]) return { ...item, prompt, explanation: measurements[id] };
  return item;
}

export function deskLessons(bridges) {
  return bridges.map(lesson => ({
    ...lesson, practiceBank: lesson.practiceBank?.map(item => studyCopy(item, lesson)),
  }));
}
