// Where the original task pointed at a control panel, give the traveller
// the conditions on paper. Keep the final prediction free of live readings.
const predictions = {
  "quantum-atom": "A single electron now orbits a nucleus with three protons. Predict the width for the lowest total energy.",
  "em-field": "In a medium with refractive index 2, match a wavelength of 12.5 cm. Predict the source frequency.",
  "silicon-band": "With a 1.42 eV band gap, predict the temperature where the gap is about 43.3 times the thermal energy.",
  "mosfet-channel": "The threshold drops to 0.30 V and the drain stays at 1.8 V. Set the gate for 0.50 V of overdrive.",
  "cmos-noise": "The supply now gives 0.80 V. Predict the input where the output voltage equals it.",
  "ram-cell": "The cell starts at 1.2 V with a time constant of 96 ms. Predict when the voltage will fall to half.",
  "attention-softmax": "The score gap is now 1.6. Make the top share about 2.72 times the next share.",
  "wafer-fab": "A 140 nm pad holds an 80 nm contact. Shift in either direction until the nearest edge margin is 5 nm.",
  "register-timing": "The clock edge is at 9 ns. Setup takes 1.5 ns. Predict an arrival with one full spare nanosecond before setup begins.",
  "memory-hierarchy": "The wire now has 240 fF of capacitance. With the cell at 1.10 V and the wire at 0.55 V, size the cell for a rise of 50 mV.",
};

const setups = {
  "energy-through-work": () => "A 4 N force pulls at an angle to the cart’s path. Use the component along the path.",
  "gravity-with-distance": () => "The sphere has radius 1,000 km and a field of 16 m/s² at its surface. Pull follows the inverse square of the distance from the centre.",
  "stellar-support": () => "The patch is 10 m deep. Balance its weight with the pressure difference across it.",
  "nuclear-binding-ledger": () => "The tray holds deuterium, helium-3, helium-4 and tritium in that order. Helium-3 has a mass gap of about 0.00829 u. Each u corresponds to 931.49 MeV.",
  "stellar-fusion": p => "The mass difference is " + p.d + " u. Use 931.5 MeV per u. Heat is the part the neutrinos leave behind.",
  "stellar-energy-transport": p => "The model density is 2 kg/m³ and opacity is " + p.kappa + " m²/kg. The direct fraction is exp(−density × opacity × thickness).",
  "stellar-lifetimes": () => "A star of 1.2 solar masses lasts 5 billion years. Lifetime scales as the inverse cube of mass here.",
  "supply-and-demand-feedback": () => "Quantity wanted is 100 − 2P. Compare it with the offer in each case.",
  "elasticity-and-who-pays": () => "Supply rises by two loaves per dollar. Split the tax so the rise in the buyer’s price times the demand response equals twice the loss per loaf for the seller.",
  "compound-interest-and-debt": () => "Start with $3,000. Each month add 2% interest to the balance, then take out a payment.",
  "banks-and-interest-rates": () => "Steps 0, 1 and 2 are before the loan, posting both entries and changing rates. Steps 3 to 6 are quarters 1 to 4. The gap starts at 4 points and stays there in quarter 1. Then subtract a quarter of the gap from two quarters back at each step.",
  "step-machine-memory": () => "The initial cells are 128 total = 41, 129 count = 7, 130 limit = 99, 133 lives = 3, 136 price = 30, 137 tax = 6, 140 src = 77 and 143 dst = 0. Other data cells start at zero.",
  "step-machine-flags": () => "Arithmetic wraps on an 8-bit wheel. LDI costs 2 cycles, ADDI 2, taken BNZ 3, untaken BNZ 2 and HLT 1.",
  "switch-path-truth": () => "Two upper switches connect the probe to the supply in parallel. Two lower ones connect it to ground in series. Each high pad closes its lower switch and each low pad closes its upper switch.",
  "instruction-to-bytes": () => "The high four bits choose a job. Code 1 means XOR the two registers and save the result. Code 2 is reserved and leaves OUT alone. The low four bits carry the route.",
  "score-and-mix": () => "The query is 1. Multiply it by each key to get the scores. Weight each point by exp(score) divided by the sum of both exponentials.",
  "hello-world-syscall": () => "The program sends “Hello, world” and a line feed through write(1, buf, 13). Each high data signal represents a 1 bit.",
  "cpu-decode": () => "The beats are fetch, decode, execute and write back. During decode the control wires select an operation while the registers keep their current values.",
  "fixed-fraction-stepper": () => "Apply each day’s percentage to the new total.",
  "three-store-prevention-stepper": () => "The initial flow ratio is R₀ times the susceptible fraction. Count immune and infectious shares separately.",
  "air-columns-and-pipes": () => "The fundamental in a pipe with one closed end has a wavelength of four pipe lengths.",
};

export function setupFor(sim, stage, index) {
  let prompt = stage.prompt ?? predictions[sim];
  if (!prompt) throw new Error("Missing conditions for " + sim);
  if (sim === "hello-world-syscall" && index === 1) prompt = "H is the byte 01001000. How many data signals are high?";
  const context = setups[sim]?.(stage.params) ?? stage.context;
  return { prompt, ...(context ? { context } : {}) };
}
