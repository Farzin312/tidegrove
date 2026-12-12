// The final dial hides its readout. Give enough information to predict a
// setting on paper. Never copy a solution, a success band or a gauge into it.
const sequence = {
  "tokens-and-tree": "Start at 0 with source text. Then scan tokens, group the product, form the sum, attach the assignment and finally compare a regrouped expression. Each action advances one step.",
  "tree-to-instructions": "The program starts at step 0. Its instructions in order are LDI, LD, SHL, SHL, LD, ADD, ST and HLT. Each instruction occupies one step.",
  "optimizer-as-if": "The versions start at 0. Compare the original, dead-store removal, loop unrolling, constant folding, a device write and an empty delay loop, in that order.",
  "call-and-return": "Step 0 is the starting point in main. The next steps show the call to f, arithmetic in f, a nested call to g, completion of the inner call and completion of the outer call.",
  "branch-prediction": "Starting at 0, compare reset, a one-bit loop predictor, a two-bit loop predictor, sorted data, random data, a repeating four-outcome pattern and finally a filter with a different instruction.",
  "laser-stimulated-emission": "Starting at 0, the snapshots show relaxed emitters, pumping, filling of the upper level, interaction with an incoming photon and then feedback from the cavity.",
  "prisoners-dilemma-payoffs": "Step 0 shows the payoff table. Then consider a reply to cooperation, a reply to defection, the one-round equilibrium, an uncertain future and a fixed end date.",
  "vaccine-immune-memory": "Starting at 0, the record covers first exposure, recall, group case counts, the proportion with cases and then the population-level outlook.",
  "randomized-trial-evidence": "Step 0 assigns the groups. Then the record shows comparison outcomes, treatment outcomes, the difference between groups and finally the uncertainty in that difference.",
  "ct-backprojection": "At step 0 measure the top row of a two-by-two grid. Then add the bottom row, both column totals and finally the diagonal. Check when the equations become independent.",
  "pet-and-tracers": "The record starts at 0 with a positron. The next snapshots show annihilation, one detector coincidence and then several coincidences from different directions.",
};

// These are the model's stated inputs, in the units of the corresponding
// dial. Use each stage's own fixture, including the changed final conditions.
const carModels = {
  "tire-grip-budget": p => "The tire carries " + p.load.toLocaleString("en-US") + " N. Multiply by the grip coefficient " + p.mu + " to find the total force limit. Sideways and forward forces form the two legs of a right triangle with that limit as the hypotenuse.",
  "speed-and-road-load": p => "At speed v in m/s, air resistance is ½ × " + p.air + " × " + p.dragArea + " × v² N. Add " + (p.mass * p.rolling * 9.81).toFixed(2) + " N of rolling resistance. Multiply by v for watts and divide by 1,000 for kW.",
  "four-stroke-clock": p => "The crank radius is " + p.radius * 1000 + " mm and the rod is " + p.rod * 1000 + " mm. At 0° the piston is at the top. It moves down two crank radii in half a turn and returns to the top in the next half.",
  "fire-in-a-cylinder": p => "Use an ideal Otto cycle with heat-capacity ratio γ = " + p.gamma + ". At compression ratio r the efficiency is 100 × (1 − r^(1 − γ)) percent.",
  "gear-wheel-force": p => "At " + p.speed + " m/s with wheel radius " + p.radius + " m, reduction r gives engine speed ω = " + p.speed + "r / " + p.radius + " rad/s. Torque is 180 − 0.2 × |ω − 280| N·m. Multiply torque by " + p.eff + "r and divide by wheel radius to get the push in N.",
  "two-wheel-paths": p => "The axle center travels at " + p.speed + " m/s. The wheels are " + p.track + " m apart and each has radius " + p.radius + " m. Divide center speed by turn radius, then multiply by wheel spacing divided by wheel radius.",
  "settling-after-a-bump": p => "At " + p.duration + " s after a bump, the limit in millimetres is " + p.amplitude + " × exp(−c × " + p.duration + " / (2 × " + p.mass + ")). Here c is damping and " + p.mass + " kg is the supported mass.",
  "heat-in-a-disc": p => "The car has mass " + p.mass + " kg. One disc absorbs " + p.share * 100 + "% of the initial kinetic energy ½mv². Divide that heat by the disc’s heat capacity of " + p.discMass * p.specificHeat + " J/K.",
  "charge-in-a-cell": p => "At current I, heating power in watts is I² times the resistance of " + p.resistance + " Ω. Both directions of current produce heat.",
  "motor-speed-headroom": p => "At speed ω, available voltage is " + p.volts + " − " + p.k + "ω volts. Divide by " + p.resistance + " Ω and limit the current to between 0 and " + p.limit + " A. Torque is " + p.k + " N·m per ampere.",
  "inverter-energy-return": p => "Each ampere requests " + (1.5 * p.modulation * p.bus / 2000).toFixed(2) + " kW. Divide a positive request by " + p.eff + " or multiply a negative one by " + p.eff + ". The pack accepts at most " + p.accept + " kW of returned power.",
  "lambda-feedback": p => "Fuel flow starts at " + p.initial + " g/s. Each correction closes half the remaining gap to 1 g/s. Divide that target flow by the new flow to get the excess-air ratio.",
  "heat-to-air": p => "A body starts at " + p.start + " °C in air at " + p.ambient + " °C. Its time constant τ is heat capacity " + p.capacity + " J/K divided by conductance " + p.conductance + " W/K. At time t the initial temperature gap has fallen to a fraction exp(−t/τ).",
};

// A short rule or a missing calibration belongs before the attempt. Each
// rule is scoped to one model. The final cases still withhold the readings.
const models = {
  "why-electrons-dont-collapse": "For this one-electron model, divide hydrogen’s lowest-energy width of 0.529 Å by the number of protons.",
  "accelerating-charge-to-em-wave": "For frequency in GHz and wavelength in cm, multiply the two readings and the medium’s refractive index. The product is about 30.",
  "photon-energy": "Add the work function to the maximum kinetic energy to get the photon energy. The product of photon energy and wavelength is about 1,240 eV·nm.",
  "thermal-glow": "For a gray surface the peak wavelength in µm times the temperature in kelvins is about 2,898 µm·K. Emissivity changes the brightness.",
  "changing-flux": "Measure the angle from maximum flux. Flux varies with cos θ and the induced voltage is the peak voltage times sin θ.",
  "crystal-level-splitting": "The width between the outermost levels is 4g × cos(π / (N + 1)) for N sites with coupling g. Use radians.",
  "silicon-crystal-energy-bands": "At temperature T in kelvins, thermal energy is 0.00008617 × T eV. Compare the gap with 43.3 times this energy.",
  "cmos-logic-noise-margin-rc": "The inverter is symmetric. Its switching point lies midway between ground and the supply.",
  "ram-dram-capacitor-sram-latch": "Cell voltage decays exponentially. The time for it to fall by half is the time constant times ln(2).",
  "ram-dimm-banks-and-cache": "The cell starts at 1.10 V and the wire at 0.55 V. The wire gains 550 mV times the cell capacitance divided by the combined capacitance.",
  "overflow-and-carry": "Add two 8-bit patterns. Carry means the unsigned sum exceeds 255. Overflow means the signed sum falls outside −128 to 127.",
  "float-three-fields": "For a normal binary32 number, start with 1 + f / 2²³. Multiply by 2^(E − 127) and change the sign if s is 1.",
  "float-gaps-and-rounding": "At a positive power of two, the next larger normal binary32 value is 2⁻²³ of that power higher.",
  "boltzmann-to-softmax-attention": "Divide the score gap by the temperature. Raising e to that power gives the largest share divided by the next share.",
  "brain-vs-silicon-energy-budget": "One multiply and accumulate (MAC) costs 4.6 pJ before memory access. A local SRAM fetch costs 5 pJ. Weight local and DRAM costs by the fraction of fetches going to each.",
  "landauer-limit-and-biophysical-efficiency": "The minimum energy per erased bit is 0.01380649 × T × ln(2) zJ, with T in kelvins. Use independent, equally likely bits.",
  "gas-pressure-work": "Subtract return pressure from outward pressure. Multiply the difference in kPa by swept volume in litres to get joules per cycle.",
  "crystal-packing": "Divide the molar mass by 6.022 × 10²³ to get grams per atom. Multiply by the number of atoms per cell, then divide by the cell’s volume. Convert grams to kilograms and nm to m.",
  "obstacle-hardening": "Yield stress in MPa is the starting stress σ₀ plus k divided by √d. Convert the grain size d from µm to metres first.",
  "crack-tip-toughness": "Divide toughness by Y × √(πa) to find fracture stress in MPa. Express crack size a in metres.",
  "polymer-chain-entropy": "For strand density n per cubic metre and temperature T in kelvins, the shear modulus in pascals is n × 1.380649 × 10⁻²³ × T.",
  "counting-starlight": "For one frame, add the source, sky and dark counts to the squared read noise. Divide the source count by the square root of that sum. Combining n independent frames improves the ratio by √n.",
  "enzymes-lowering-activation-energy": "In this rate model, a barrier reduction of d kJ/mol multiplies the starting rate by exp(d / 2.577).",
  "atp-free-energy-currency": "For exponent x, use a ratio of 10ˣ. Express phosphate as a number in mol/L. The model gives available work of 30.5 − 2.577 × ln(phosphate / 10ˣ) kJ/mol.",
  "chemiosmosis-proton-turbine": "The driving potential P in this model equals the outside-minus-matrix voltage plus 61.5 mV for each pH unit by which the matrix is higher.",
  "photosynthesis-photon-capture": "When the incoming wavelength is shorter than the reference wavelength on the card, divide the incoming wavelength by the reference to get the fraction of energy retained.",
  "photosynthesis-vs-solar-cell": "Sunlight delivers 1,000 W/m² to the panel. Multiply by the panel efficiency and then by the fraction of electricity retained in the fuel.",
  "homeostasis-and-metabolic-feedback": "The three starting amounts are ATP, ADP and AMP, in that order. Convert ATP to the same amount of ADP. Energy charge is (ATP + ADP/2) / (ATP + ADP + AMP).",
  "uart-bits-on-a-wire": "Divide the clock rate in Hz by 16 times the baud rate, subtract one and round to the nearest whole number.",
  "i2c-open-drain-bus": "The rise from 30% to 70% takes ln(7/3) × R × C. With R in ohms and C in pF, divide by 1,000 to report nanoseconds.",
  "ideal-rocket-budget": "For a cart that releases beads, q is the initial mass divided by the remaining mass. Multiply ln(q) by the bead speed u relative to the cart.",
  "orbit-energy": "At fixed total speed, the model’s closest radius is the starting radius times 1 − √(1 − f²). Ignore contact with the surface.",
  "receiver-clock-rate": "The model gives a gravity gain of 57.6H / (1 + H) and a motion cost of 28.8 / (1 + H), both in µs/day. Subtract the cost from the gain.",
  "four-clock-fix": "The difference of two independent ranges has noise √2 × σ. A sideways move of 1 m changes that difference by 2k metres. Divide the noise by 2k.",
  "dna-base-pairing-hydrogen-bonds": "This toy curve starts at half paired at 50 °C. Every increase of 5 °C doubles the ratio of unpaired to paired counts.",
  "dna-replication-error-correction": "Each trial starts with a mean of 600 errors per batch. Each decade of rejection divides the expected number left by ten.",
  "genetic-code-lookup-table": "Each position in a word can use any of four letters. Repeats are allowed, so each extra position multiplies the number of possible words by four.",
  "transcription-and-ribosome-assembly": "The counter starts at zero. This simplified clock counts five new residues per second at a constant rate.",
  "protein-folding-energy-funnel": "Call the signed gap in units of RT x. The model assigns a fraction 1 / (1 + exp(x)) to the folded state.",
  "gene-regulation-molecular-switches": "In this idealized curve the fraction of occupied sites is x² / (100 + x²), where x is the reading in nM.",
  "evolution-as-optimization-algorithm": "Start with 100 copies. Each marked copy contributes two tickets and each plain copy contributes one. Compare marked tickets with the total.",
  "nernst-equilibrium-potential": "At 310 K, use 26.71 mV × ln[(K + 145a + 9b) / (140 + 12a + 110b)]. Here K is outside potassium in mM and a and b are the relative sodium and chloride permeabilities.",
  "membrane-rc-passive-cable": "With the model’s internal resistivity of 100 Ω·cm, the length constant in mm is √(a × R / 20). Use radius a in µm and membrane resistance R in kΩ·cm².",
  "chemical-synapse-signal-handover": "Average the three reversal voltages using their conductances as weights. The leak is 10 nS at −70 mV and excitation is at 0 mV. Use the stated inhibitory voltage.",
  "myelin-and-conduction-speed": "For diameter D in µm, speed in m/s is 6D × √(2e) × g × √(−ln g). Divide path length by speed and compare the time with the deadline before rounding.",
  "horizon-scale": "Use the rounded model scale of 3 km of Schwarzschild radius for every reference mass.",
  "arch-and-cable-thrust": "For load w in kN per metre, span L and rise h in metres, the sideways force at each end is wL² / (8h) kN.",
  "bridge-load-path": "For the pair of cables, the horizontal and vertical forces at one end are wL² / (8h) and wL / 2. Use load per metre w, span L and sag h. Combine the forces as a right triangle, then divide by two for one cable.",
  "eye-photoreceptors-photon-detectors": "Divide 1,239.84 eV·nm by the wavelength in nm to get photon energy. Use thermal energy of 0.0000861733 × T eV at temperature T in kelvins.",
  "ear-cochlea-frequency-analyzer": "Measure x in millimetres from the apex. Multiply the scale A by (10^(2.1x / 35) − 0.88) to get frequency in Hz.",
  "muscle-myosin-molecular-motor": "Call the load fraction x. In this model the speed is the maximum speed times c × (1 − x) / (x + c).",
  "last-scattering": "In these reference units, multiply hydrogen density by the free-electron fraction. The reciprocal of that product gives the mean free path.",
  "relic-radiation": "At redshift z the radiation temperature is the present temperature times (1 + z).",
  "counting-chances": "Two fair dice give 36 equally likely ordered pairs. Each red face covers one row and each blue face covers one column. Count the squares where they overlap.",
  "conditional-probability": "One prize is equally likely behind any door. After your first choice, the host opens only losing doors. You switch at random to one of the remaining alternatives.",
  "spread-and-variance": "Independent readings fall equally often a distance d above or below the center. A single reading has variance d². Divide by the number of readings for the variance of their average.",
  "central-limit-bell": "Each row makes an independent choice. For n rows and a right-turn probability p, the number of right turns has standard deviation √(np(1 − p)).",
  "slope-at-a-point": "A cart’s position in metres is 5t² at time t in seconds. From the stated time to the next flash, divide the change in position by the time gap.",
  "linear-approximation": "Estimate the square root at a nearby input. Starting at x, a step h gives the tangent estimate √x + h / (2√x).",
  "area-under-a-rate": "Velocity is 3t² m/s from time 0 to T seconds. Using n equal trapezoids, the estimated distance in metres is T³ × (1 + 1 / (2n²)).",
  "logistic-limit": "If a stock is a fraction f of capacity, its initial rate per unit is r × (1 − f). A stock above capacity has a negative rate.",
  "feedback-loop-gain": "If the returning share is r, the settled output equals the input plus r times the settled output. A negative share subtracts from the input.",
  "logistic-map-route-to-chaos": "Each step replaces x with r × x × (1 − x). At the positive fixed point, x = 1 − 1/r and the slope is 2 − r.",
  "spiking-neurons-and-neuromorphic-chips": "The chip uses 40 µW at rest. For this model, multiply scene activity in percentage points by energy per spike in pJ to get the additional power in µW.",
  "memristors-and-analog-synapses": "The three conductances start at 20, G₂ and 15 µS. Multiply each by its row voltage, add the three currents in µA and multiply the sum by the remaining fraction after drift.",
  "stability-and-metacenter": "For this rectangular hull the metacenter height is half the draft plus beam² / (12 × draft). Subtract the center of gravity height to get the stability margin.",
  "lift-from-turning-air": "In this thin-section model, lift per metre is ½ × density × speed² × chord × 2π × angle. Convert the angle to radians.",
  "glide-ratio-and-drag-polar": "At minimum drag, the two drag terms are equal. Set Q = ½ × ρ × speed² × 525 m². Compare Q × 0.0185 with W² / (Q × π × 0.85 × 8), using W in newtons.",
  "polarized-light": "Unpolarized light first passes through a filter at 0°, leaving half its intensity. Each further filter transmits a fraction cos² θ, where θ is the angle from the previous filter.",
  "scattering-and-blue-sky": "For wavelength λ in nm, optical depth is 0.22 × airScale × m × (450/λ)⁴. Transmission is exp(−optical depth).",
  "humidity-and-dew-point": "For temperature T in °C, saturation pressure in hPa is 6.112 × exp(17.62T / (243.12 + T)). At the dew point it equals the actual vapor pressure.",
  "carbon-ledger-air-and-sea": "Subtract ocean and land uptake from emissions. Each 2.13 GtC left in the atmosphere raises the concentration by 1 ppm.",
  "clock-arithmetic": "Start at 0 and count forward. A full turn takes one step per slot and leaves the position unchanged.",
  "one-way-hash-commitment": "For input x, find x² + 3x + 1. The digest label is the remainder after division by 32.",
  "commons-and-public-goods": "For a stock of N tonnes, annual regrowth in tonnes is 0.4 × N × (1 − N / 10,000). At equilibrium, regrowth replaces the harvest.",
  "isochron-cross-check": "For age t in billions of years, the slope is exp(0.013972t) − 1. Multiply it by the parent ratio and add the initial daughter ratio.",
  "mantle-convection-and-plates": "At 1,000 km thickness and reference viscosity 10²¹ Pa·s, the Rayleigh number is 2 million. It scales with thickness cubed and inversely with viscosity.",
  "earthquake-energy-scale": "Each increase of one in moment magnitude adds 1.5 to the base-ten exponent of seismic moment in N·m.",
  "qubits-superposition-and-bloch-sphere": "At tilt θ the probability of the excited state is (1 − cos θ) / 2. Changing longitude leaves this probability unchanged.",
  "entanglement-and-quantum-interference": "For visibility V and phase θ the bright exit has probability (1 + V × cos θ) / 2. The remaining clicks go to the other exit.",
  "decoherence-and-quantum-error-correction": "Divide physical error by the threshold of 1%. Raise the ratio to the power (distance + 1) / 2, then multiply by 0.1 × 1,000,000 to get failures per million cycles.",
  "dose-response-curve": "In the fictional model the unshifted half-effect point is 4 µM. A blocker multiplies that point by the stated shift. Slope changes the shape of the curve.",
  "drug-clearance-half-life": "In this fictional model each input adds 10 mg/L to the amount left from the previous interval. Start at zero and compare the peaks immediately after each input.",
  "antibiotic-resistance-selection": "The toy tray starts with 20% striped tiles and 80% plain. At every step double the striped count and multiply the plain count by its retention factor.",
  "ultrasound-echo-ranging": "The echo makes a round trip. Multiply the delay in seconds by the wave speed, then divide by two for depth in metres.",
  "doppler-blood-flow": "For sound speed 1,540 m/s the frequency shift in Hz is 2 × frequency × velocity × cos θ / 1,540. Use frequency in Hz and positive velocity toward the probe.",
  "gradient-encoding-k-space": "Multiply the signed gradient in mT/m by the position in mm to get the field offset in µT. Each µT shifts the frequency by 42.577478 Hz.",
};

const finalPrompts = {
  "why-electrons-dont-collapse": "A one-electron ion has three protons. Predict the electron cloud width that gives the lowest total energy.",
  "cmos-logic-noise-margin-rc": "A symmetric inverter runs on a 0.80 V supply. Predict the input voltage at which the output equals the input.",
  "shared-electron-bond": "A different pair has an equilibrium separation 20% longer than the earlier pair’s 0.150 nm. Predict the separation where the force is zero and the energy is lowest.",
  "dna-base-pairing-hydrogen-bonds": "This toy curve starts at half paired at 50 °C. Every increase of 5 °C doubles the ratio of unpaired to paired counts.",
  "dna-replication-error-correction": "Each trial starts with a mean of 600 errors per batch. Each decade of rejection divides the expected number left by ten.",
  "genetic-code-lookup-table": "Each position in a word can use any of four letters. Repeats are allowed, so each extra position multiplies the number of possible words by four.",
  "transcription-and-ribosome-assembly": "The counter starts at zero. This simplified clock counts five new residues per second at a constant rate.",
  "protein-folding-energy-funnel": "Call the signed gap in units of RT x. The model assigns a fraction 1 / (1 + exp(x)) to the folded state.",
  "gene-regulation-molecular-switches": "In this idealized curve the fraction of occupied sites is x² / (100 + x²), where x is the reading in nM.",
  "evolution-as-optimization-algorithm": "Start with 100 copies. Each marked copy contributes two tickets and each plain copy contributes one. Compare marked tickets with the total.",
  "nernst-equilibrium-potential": "At 310 K, use 26.71 mV × ln[(K + 145a + 9b) / (140 + 12a + 110b)]. Here K is outside potassium in mM and a and b are the relative sodium and chloride permeabilities.",
  "membrane-rc-passive-cable": "With the model’s internal resistivity of 100 Ω·cm, the length constant in mm is √(a × R / 20). Use radius a in µm and membrane resistance R in kΩ·cm².",
  "chemical-synapse-signal-handover": "Average the three reversal voltages using their conductances as weights. The leak is 10 nS at −70 mV and excitation is at 0 mV. Use the stated inhibitory voltage.",
  "myelin-and-conduction-speed": "A signal travels 1.8 m along a healthy fiber with g = 0.60. What is the smallest outer diameter, in steps of 0.5 µm, that gives a travel time of at most 20.0 ms?",
};

const variants = {
  "held-out-acceptor-rich": {
    prompt: "A sample has N_D⁺ = 1.0 nᵢ and N_A⁻ = 2.5 nᵢ, with nᵢ = 10¹⁰ cm⁻³. What is its electron density n?",
    context: "Let u = n/nᵢ and v = p/nᵢ. The charge balance gives u − v = 1.0 − 2.5. The product uv is 1.",
  },
  "cycle-decode-operands": {
    feedback: {
      "zero-always": "Forcing a register to zero would require a write. Decode selects the operation while the register keeps its old value.",
      "dram-lost": "Leakage would make a stored voltage drift over time. Both input values are still available during decode.",
      "wait-clock": "The processor must compute the result before it can store it on a later clock edge.",
    },
  },
  "load-use-hazard": {
    context: "Without a wait, ADD would execute during tick 4. LOAD finishes at the end of tick 4. Forwarding passes its result directly to the next execution stage.",
    feedback: {
      "zero-bubble": "During tick 4, ADD would need the number before LOAD had finished fetching it.",
      "three-bubble": "Three waits delay ADD until tick 7. Forwarding makes the load result available as soon as tick 5 starts.",
    },
  },
  "lga-contact-path": {
    context: "The die sits on a package substrate. A land grid array has flat contacts on the underside of the package.",
    feedback: {
      "pin-on-cpu": "The springs are in the socket. They press against the flat pads on this package.",
      "wireless": "The lid carries heat away from the die. The electrical connections to the board run through the substrate below it.",
    },
  },
  "connect-byte-rails": {
    explanation: "Count from bit 0 on the right. Bits 6 and 3 are high, so the byte represents 64 + 8 = 72.",
    feedback: {
      "four-rails": "Four high signals would require four ones. Count just the ones in 01001000.",
      "eight-rails": "Eight high signals would represent the byte 11111111.",
      "two-rails": "Each 1 represents one high signal.",
    },
  },
  "raise-value-two": {
    prompt: "The scores are both zero. The first point has height 2 and the second has height 4. What is the weighted average height?",
  },
};

function choiceCopy(stage) {
  const revision = variants[stage.id];
  if (!revision) return stage;
  const { feedback, ...copy } = revision;
  return {
    ...stage, ...copy,
    options: stage.options.map(option => ({ ...option, feedback: feedback?.[option.id] ?? option.feedback })),
  };
}


// Preserve the measured target and tolerance verbatim. The model context
// above describes what changed between runs.
const carQuestions = {
  "tire-grip-budget": "What sideways force leaves a forward force of ",
  "speed-and-road-load": "What cruise speed requires wheel power of ",
  "four-stroke-clock": "At what crank angle has the piston moved down ",
  "fire-in-a-cylinder": "What compression ratio gives an ideal efficiency of ",
  "gear-wheel-force": "What reduction ratio gives a wheel force before road load of ",
  "two-wheel-paths": "What turn radius gives a rear wheel speed difference of ",
  "settling-after-a-bump": "What damping coefficient limits the bounce to ",
  "heat-in-a-disc": "What starting speed raises the disc’s average temperature by ",
  "charge-in-a-cell": "What current produces resistive heating of ",
  "motor-speed-headroom": "What rotor speed gives a shaft torque of ",
  "inverter-energy-return": "What peak current request gives a pack power of ",
  "lambda-feedback": "How many corrections bring the excess-air ratio to ",
  "heat-to-air": "How long does it take for the average temperature to reach ",
};

const observations = {
  "tire-grip-budget": "Turning uses some of the available grip. Squaring the two force components and adding them gives the square of the grip limit.",
  "speed-and-road-load": "Air resistance rises with speed squared. Multiplying force by speed means the power needed to overcome air resistance rises with speed cubed.",
  "four-stroke-clock": "The piston repeats its motion after one full turn of the crank. The four-stroke cycle takes two turns.",
  "fire-in-a-cylinder": "Greater compression raises efficiency in this ideal cycle. Each extra unit of compression adds a smaller gain.",
  "gear-wheel-force": "Reduction multiplies torque at the wheel. It also changes the engine speed and therefore the torque available to multiply.",
  "two-wheel-paths": "The outer wheel takes a longer path in the same time. A tighter turn increases the difference between the two wheel speeds.",
  "settling-after-a-bump": "Greater damping makes the envelope of the bounce shrink faster. More supported mass slows that decay.",
  "heat-in-a-disc": "Warming is proportional to kinetic energy. Doubling the starting speed puts four times as much heat into the disc.",
  "charge-in-a-cell": "The square in I²R means reversing current preserves the heating rate, while doubling current produces four times the heat.",
  "motor-speed-headroom": "At low speed the current limit caps torque. At high speed the motor’s own voltage leaves less voltage to drive current.",
  "inverter-energy-return": "Positive pack power drains the battery. Negative power charges it, up to the rate the pack can accept.",
  "lambda-feedback": "Each update halves the error in fuel flow. That brings the air ratio closer to one.",
  "heat-to-air": "After each time constant the remaining temperature gap is about 37% of what it was one time constant earlier.",
  "one-way-hash-commitment": "Removing whole groups of 32 leaves a label from 0 to 31. Five bits can represent every one of those labels.",
  "xray-attenuation": "The transmitted fraction shrinks by the same factor for every extra centimetre of a uniform material.",
  "ultrasound-echo-ranging": "Half the measured delay belongs to the outward trip and half to the return. Using the full time for one leg would double the depth.",
  "doppler-blood-flow": "Only the velocity along the beam changes the frequency. A 60° angle halves that component.",
  "spin-precession-larmor": "At a fixed field, a larger frequency per tesla means faster precession. For one species the frequency is proportional to field strength.",
  "gradient-encoding-k-space": "With a positive gradient, positive positions have higher frequencies than the center. Reversing the gradient reverses that ordering.",
};

function dialCopy(id, stage, final) {
  const copy = { ...stage };
  if (models[id]) copy.context = models[id];
  if (final && sequence[id]) copy.context = sequence[id];
  if (final && finalPrompts[id]) copy.prompt = finalPrompts[id];
  if (!final && observations[id]) copy.successNote = observations[id];

  if (carModels[id]) {
    const target = stage.prompt.match(/: ([^:]+ ± [^:]+)\.$/);
    if (!target || !carQuestions[id]) throw new Error("Review vehicle reading for " + id);
    copy.prompt = carQuestions[id] + target[1] + "?";
    copy.context = carModels[id](stage.params);
  }
  if (id === "landauer-limit-and-biophysical-efficiency") {
    const count = stage.params.bitsErased;
    const energy = { 1: "2.871", 8: "23.733", 2: "1.531" }[count];
    if (!energy) throw new Error("Review erasure target for " + id);
    copy.prompt = "At what temperature does erasing " + count + (count === 1 ? " bit" : " bits") +
      " require a minimum of " + energy + " zJ?";
  }
  if (id === "solubility-limit") {
    copy.prompt = stage.prompt.replace(/ \(kspE10 = [\d.]+\)/, "");
  }
  if (id === "when-models-meet-people") {
    copy.prompt = stage.prompt.replace("waitDecade", "the base-ten logarithm of the wait in years");
    if (!final) {
      copy.hintLow = "The exponent is too small. Add the base-ten logarithm of the leading number to the power of ten.";
      copy.hintHigh = "The exponent is too large. A leading number between 1 and 10 adds less than one to the exponent.";
    }
  }
  if (id === "cellular-respiration-energy-ledger") {
    copy.context = "The model counts " + stage.params.n + " pairs worth 2.5 ATP each and " + stage.params.q +
      " worth 1.5 each. Keep the fraction that avoids the bypass, then add the 4 ATP produced separately.";
  }
  if (id === "column-buckling") {
    copy.context = "The strip has pinned ends and stiffness Y = " + stage.params.Y +
      " GPa. In millimetres, use I = width × thickness³ / 12. Buckling begins at π² × 1,000 × Y × I / length² newtons.";
  }
  if (id === "beam-bending-stress") {
    copy.context = "For central load P in N, span L in m, width b and depth d in mm, " +
      (stage.id === "stage-b" ? "sag in mm is 250,000 × P × L³ / (10 × b × d³) with a stiffness of 10 GPa."
        : "surface stress in MPa is 1,500 × P × L / (b × d²).");
  }
  if (id === "xray-attenuation") {
    const mu = Number(stage.params.mu.toFixed(6));
    copy.context = "For thickness x in cm, multiply 100% by exp(−" + mu + " × x) to get the surviving percentage. The coefficient depends on material and photon energy.";
  }
  if (id === "boltzmann-to-softmax-attention" && !final) {
    copy.hintLow = "The largest share is more than 2.72 times the next share. Raise the temperature to bring them closer.";
    copy.hintHigh = "The two shares are too close. Lower the temperature to increase their ratio.";
  }
  if (id === "neurons-on-chip-microelectrode-arrays" && stage.successNote?.endsWith("bias, and.")) {
    copy.successNote = "The two pulses have equal charge in this model. Equal charge alone cannot establish the same response or safety in living tissue.";
  }
  if (id === "one-way-hash-commitment") {
    copy.prompt = "What label does input x = " + stage.params.x + " produce in this toy digest?";
  }
  if (copy.context && /\b(?:undefined|NaN|Infinity)\b/.test(copy.context)) {
    throw new Error("Check lesson inputs for " + id);
  }
  return copy;
}

export function labLessons(bridges) {
  return bridges.map(lesson => {
    const id = lesson.id.replace(/^lesson-/, "");
    const q = lesson.practice;
    const practice = q.kind === "visual_target" ? {
      ...q,
      stages: q.stages.map(stage => dialCopy(id, stage, false)),
      heldOutCase: dialCopy(id, q.heldOutCase, true),
    } : { ...q, variants: q.variants.map(choiceCopy) };
    return { ...lesson, practice };
  });
}
