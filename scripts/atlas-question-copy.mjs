// Only display text changes here. Eligibility, stable position, difficulty,
// choices and the answer still come from the reviewed item.
const orders = {
  "clock-arithmetic": [
    "How can you evaluate a large power on a modular clock using repeated squaring? Arrange the calculation in order.",
    "Each binary digit selects a power of two. Squaring builds those powers, and multiplying the selected values adds their exponents.",
  ],
  "one-way-hash-commitment": [
    "Two players agree to reveal their moves later. Order the steps for committing to a move and checking it after the reveal.",
    "The early digest fixes the commitment. Revealing the message and nonce lets the other player recompute it and check that the move stayed the same.",
  ],
  "shared-secret-over-open-wire": [
    "Two people want the same secret without sending their private numbers. Order the steps in this toy key exchange.",
    "Each public share depends on one private exponent. Applying the other exponent gives both people the same product of exponents.",
  ],
  "rsa-keys-and-signatures": [
    "Arrange the calculations that produce a matching pair of keys in a small textbook RSA example.",
    "The primes determine the modulus and the totient. A public exponent coprime to the totient has the modular inverse needed for the private exponent.",
  ],
  "padlock-handshake": [
    "A browser opens a new encrypted connection. Order the messages and checks in a full TLS 1.3 handshake.",
    "The two key shares allow the peers to protect the rest of the handshake. The browser checks the server’s identity before sending its own Finished message.",
  ],
  "xray-attenuation": [
    "A uniform slab weakens an X-ray beam. Order the steps for estimating its thickness from photon counts.",
    "Dividing by the initial count gives the transmitted fraction. Its negative logarithm is optical depth, which equals the attenuation coefficient times thickness.",
  ],
  "ct-backprojection": [
    "Order the steps that turn one X-ray measurement into an equation for a CT image grid.",
    "Attenuation multiplies along the ray. Taking the negative logarithm converts the transmission into a sum of contributions from the cells it crosses.",
  ],
  "ultrasound-echo-ranging": [
    "Order the events that turn an ultrasound pulse into a depth measurement in a test block.",
    "The probe times a round trip. Multiplying the delay by the sound speed gives twice the distance to the reflecting surface.",
  ],
  "doppler-blood-flow": [
    "Order the events in measuring motion with a pulse of Doppler ultrasound.",
    "A moving reflector shifts the wave on both legs of the trip. Comparing successive echoes reveals the change in phase caused by that motion.",
  ],
  "spin-precession-larmor": [
    "Order the events that turn a small imbalance in spin populations into a voltage in a receiver coil.",
    "The pulse tips the net magnetization. The rotating transverse component then changes the magnetic flux through the coil and induces a voltage.",
  ],
  "gradient-encoding-k-space": [
    "A scanner must distinguish signals from tubes at different positions. Order the steps in frequency encoding.",
    "The gradient makes precession frequency depend on position. The coil measures a mixture, and the Fourier transform separates its frequencies.",
  ],
  "pet-and-tracers": [
    "Order the events between a positron emission and a recorded pair of PET detector hits.",
    "Annihilation produces two photons traveling in nearly opposite directions. Detecting them close together in time identifies a possible line through the source.",
  ],
};

const rewritten = {
  "one-way-hash-commitment-numeric-1": [
    "A toy digest uses the remainder of x² + 3x + 1 after division by 32. What label does input x = 7 produce?",
    "Substitute 7 to get 49 + 21 + 1 = 71. Two groups of 32 leave a remainder of 7.",
  ],
  "atom-valley-marker": [
    "Hydrogen’s electron cloud narrows from 1.00 Å to 0.53 Å and then to 0.25 Å. How does its total energy change at each step?",
    "The energy reaches its minimum near 0.53 Å. Below that width the extra kinetic energy outweighs the gain from electric attraction.",
  ],
  "pipe-long-window": [
    "A processor waits 320 clock ticks for a LOAD from main memory. The screen shows just the first eight ticks. LOAD is still in the Memory stage. Why can’t you see its Save stage?",
    "The eight ticks end while the memory request is still in progress. The processor can save the value only after it arrives.",
  ],
  "entropy-counts-arrangements-estimate-1": [
    "Each of 30 particles independently lands on the left or right with equal probability. Estimate the base-10 logarithm of the probability that all land on the left. Use 2¹⁰ ≈ 10³.",
    "The probability is (1/2)³⁰. Since 2³⁰ is about 10⁹, its reciprocal is about 10⁻⁹. The logarithm is roughly −9.",
  ],
  "horizon-scale-numeric-1": [
    "For a nonrotating black hole, the Schwarzschild radius is 2GM/c². Use G = 6.67 × 10⁻¹¹ m³/(kg·s²), M = 2 × 10³⁰ kg and c = 3 × 10⁸ m/s. Find the radius in metres to 2 decimal places.",
    "Square the speed of light first. The radius is (2 × 6.67 × 10⁻¹¹ × 2 × 10³⁰) ÷ (9 × 10¹⁶) ≈ 2964.44 m.",
  ],
  "parallax-baseline-numeric-4": [
    "A star’s parallax is 1.00 ± 0.40 milliarcseconds. For the largest distance in this interval, use its smallest parallax. Distance in parsecs equals 1,000 divided by parallax in milliarcseconds. Give the result to 2 decimal places.",
    "The lower end is 1.00 − 0.40 = 0.60 milliarcseconds. Dividing 1,000 by 0.60 gives 1666.67 pc. A drop in parallax increases the inferred distance.",
  ],
  "nernst-equilibrium-potential-numeric-3": [
    "At 310 K the thermal voltage is 26.714 mV. Calcium ions have charge number +2, with concentrations of 1.50 mM outside and 0.0001 mM inside. Find the equilibrium voltage in mV, inside minus outside, to 1 decimal place.",
    "Use the natural log of the outside-to-inside concentration ratio. The voltage is (26.714 / 2) × ln(1.50 / 0.0001) ≈ +128.4 mV.",
  ],
  "cell-membrane-hydrophobic-barrier-numeric-2": [
    "A membrane has capacitance per area 0.90 µF/cm² and relative permittivity 2.5. Use ε₀ = 8.854 × 10⁻¹² F/m and C/A = ε₀εᵣ/d. What is the effective thickness in nm to 2 decimal places?",
    "Convert 0.90 µF/cm² to 0.009 F/m². Divide 8.854 × 10⁻¹² × 2.5 by 0.009 to get the thickness in metres. Multiplying by 10⁹ gives 2.46 nm.",
  ],
  "cell-membrane-hydrophobic-barrier-numeric-4": [
    "A transistor has a 2.0 nm silicon dioxide layer with relative permittivity 3.9. With ε₀ = 8.854 × 10⁻¹² F/m, find its capacitance per area in µF/cm² to 3 decimal places.",
    "Divide ε₀ × 3.9 by 2.0 × 10⁻⁹ m to get 0.0172653 F/m². Each F/m² equals 100 µF/cm², so the result is 1.727 µF/cm².",
  ],
  "myelin-and-conduction-speed-numeric-3": [
    "In the model v = 6D × √(2e) × g × √(−ln g), D is the outer diameter in µm and g is the ratio of inner to outer diameter. For D = 15.0 and g = 0.90, calculate v in m/s to 1 decimal place.",
    "The natural log of 0.90 is negative, so −ln(0.90) is positive. Evaluating 90 × √(2e) × 0.90 × √(−ln 0.90) gives 61.3 m/s.",
  ],
  "membrane-rc-passive-cable-numeric-4": [
    "A resting voltage difference falls by half in 17.33 ms after the current stops. The half-time is τ × ln(2). With specific capacitance 1.00 µF/cm², find the specific resistance in kΩ·cm² to the nearest whole number.",
    "Divide 17.33 ms by ln(2) to obtain a time constant of about 25 ms. Since τ = RC, dividing by 1.00 µF/cm² gives 25 kΩ·cm².",
  ],
  "organoid-intelligence-and-closed-loop-learning-numeric-2": [
    "A power model assigns 20 W across 86 billion neurons in proportion to their count. Compare a 25 W electrical supply with the modeled share of 2 million neurons. What is the ratio of electrical power to that share?",
    "The modeled share is 20 × (2 million / 86 billion) W. Keep the fraction intact when dividing 25 W by it. The ratio is 53,750.",
  ],
  "organoid-intelligence-and-closed-loop-learning-numeric-5": [
    "A simplified power model assigns 20 W per 86 billion neurons. A separate power supply uses 20 W. How many billion neurons would account for 10% of the combined power? Round to 2 decimal places.",
    "The 20 W supply accounts for the other 90%. The modeled share must be one ninth of 20 W, or one ninth of 86 billion neurons. That is 9.56 billion.",
  ],
};

// The source used fragments as captions next to a diagram. A checked answer
// needs both the operation and what its sign, scale or direction means.
const explanations = {
  "momentum-exchange-estimate-1": "Impulse is the area under the force-time curve. A constant push gives a rectangle of area 8 × 0.5 = 4 N·s.",
  "momentum-exchange-estimate-2": "The first rider gains 60 × 0.2 = 12 kg·m/s east. With no external horizontal impulse the other side gains the opposite amount, −12 kg·m/s.",
  "momentum-exchange-diagnose-1": "In the frame moving with the riders, both start at rest. In the rink frame both are already moving, so their initial momenta add.",
  "momentum-exchange-diagnose-2": "The spring’s stored energy becomes kinetic energy. The carts gain equal and opposite momenta, so total momentum stays zero.",
  "momentum-exchange-numeric-1": "Momentum changes by mass times velocity change. Here 3.5 × (+4) = +14 kg·m/s.",
  "momentum-exchange-numeric-2": "Impulse equals the change in momentum. Divide by the cart’s mass to get −10 / 8 = −1.25 m/s.",
  "momentum-exchange-numeric-3": "Multiply the signed force by the time it acts. The impulse is −7 × 0.4 = −2.8 N·s.",
  "momentum-exchange-numeric-4": "The two final momenta must still add to +9 kg·m/s. The missing momentum is 9 − 13 = −4 kg·m/s.",
  "orbital-fall-estimate-1": "At fixed central mass, circular speed falls as the inverse square root of orbital radius. Divide 6 by √9 to get 2 km/s.",
  "orbital-fall-estimate-2": "The orbital period scales as radius to the power 3/2. A radius four times as large gives 4 × √4 = 8 times the period, or 16 days.",
  "orbital-fall-numeric-2": "The inward acceleration is speed squared divided by radius. That gives 1,200² / (3 × 10⁶) = 0.48 m/s².",
  "orbital-fall-numeric-5": "Measure from the center. Adding 900 km and 300 km gives 1.2 × 10⁶ m. Circular speed is √(μ/r) = √(10⁶) = 1,000 m/s.",
  "ideal-rocket-budget-estimate-1": "Multiply the relative speed by the natural log of the mass ratio. Here 3 × ln(2.7) is about 3 m/s.",
  "ideal-rocket-budget-estimate-2": "The cart keeps 99% of its mass. Its gain is 4 × ln(1/0.99), about 0.04 m/s.",
  "ideal-rocket-budget-diagnose-2": "A speed change of a given size can point in different directions. Initial height, initial velocity and the direction of release all affect the height reached.",
  "ideal-rocket-budget-numeric-3": "From Δv = u × ln(q), divide both sides by ln(3). The logarithms cancel, leaving u = 5 m/s.",
  "ideal-rocket-budget-numeric-4": "The log of the mass ratio is Δv/u = ln(4). The starting mass is four times the final mass, so 12 / 4 = 3 kg.",
  "orbit-energy-estimate-1": "Escape requires zero total energy per unit mass. Set v²/2 = 18 J/kg and take the positive root, √36 = 6 m/s.",
  "orbit-energy-estimate-2": "The specific energy is v²/2 − μ/r = 100²/2 − 10 = 4,990 J/kg. This is about 5,000 J/kg.",
  "orbit-energy-diagnose-1": "A bound path can still intersect the surface. Compare its closest distance from the center with the body’s radius to check clearance.",
  "orbit-energy-diagnose-2": "The kinetic term vanishes at rest. With zero potential at infinity, the remaining term is −μ/r, which is negative at a finite radius.",
  "orbit-energy-diagnose-3": "Within the stated uncertainty the closest point could lie on either side of the surface. The measurements allow both a collision and a clear pass.",
  "orbit-energy-numeric-2": "Only transverse motion contributes. The magnitude is radius times the absolute transverse velocity, 12 × 2.5 = 30 m²/s.",
  "orbit-energy-numeric-3": "Combine kinetic and potential energy per unit mass. The sum is 4²/2 − 50 = −42 J/kg, indicating a bound orbit.",
  "orbit-energy-numeric-4": "At the nearest point the orbital radius is h² / [μ(1 + e)]. Substitution gives 144 / (24 × 1.5) = 4 m.",
  "orbit-energy-numeric-5": "Far away, the potential approaches zero. The remaining kinetic energy per unit mass is v²/2 = 8 J/kg, so v approaches 4 m/s.",
  "satellite-range-estimate-1": "Ten nanoseconds is 10⁻⁸ s. At 3 × 10⁸ m/s, light travels about 3 m in that time.",
  "satellite-range-estimate-2": "Divide the one-way distance by light speed. The delay is 150,000 / (3 × 10⁸) = 0.0005 s, or 0.5 ms.",
  "satellite-range-numeric-1": "A receiver clock that runs ahead makes the trip appear longer. One microsecond adds (3 × 10⁸) × 10⁻⁶ = 300 m.",
  "satellite-range-numeric-2": "Multiply the one-way delay by the signal speed. In kilometres, 300,000 × 0.081 = 24,300 km.",
  "satellite-range-numeric-3": "The signal travels 300 m per microsecond. The offset is −240 / 300 = −0.8 µs, so the receiver clock is behind.",
  "receiver-clock-rate-estimate-1": "Multiply the fractional rate by elapsed time. The clock gains 10⁻¹⁰ × 100,000 = 10⁻⁵ s, or 10 µs.",
  "receiver-clock-rate-estimate-2": "At 2 µs per day the clock gains 1 µs in half a day. Light travels 300 m in that time.",
  "receiver-clock-rate-numeric-1": "Add the signed contributions. The slower effect offsets part of the faster one, leaving 45 − 7 = +38 µs/day.",
  "receiver-clock-rate-numeric-2": "A constant rate spreads the gain evenly over the three days. Dividing 12 µs by 3 days gives +4 µs/day.",
  "receiver-clock-rate-numeric-3": "Multiply by the elapsed time. The offset is −2 × 10⁻¹⁰ × 50,000 = −10⁻⁵ s, or −10 µs.",
  "receiver-clock-rate-numeric-5": "Subtracting a transmit time that is ahead shortens the apparent trip. At 300 m per microsecond the contribution is −0.7 × 300 = −210 m.",
  "four-clock-fix-estimate-1": "The positioning factor scales the range uncertainty. A factor of 3 turns 2 m of range noise into about 6 m of position error.",
  "four-clock-fix-estimate-2": "Light travels 0.3 m per nanosecond. A 30 m clock-length error therefore corresponds to 30 / 0.3 = 100 ns.",
  "four-clock-fix-diagnose-1": "All ranges use the same receiver clock. A jump in its reading adds the same distance error to each one.",
  "four-clock-fix-diagnose-2": "Nearly parallel rays change by almost the same amount under sideways motion. Small range errors can then produce a large shift in the estimated position.",
  "four-clock-fix-diagnose-3": "There are three unknowns and only three independent readings. The fit can absorb a small bias by adjusting the two coordinates and the clock term.",
  "four-clock-fix-numeric-1": "Two position coordinates and one clock term make three unknowns. Each independent row gives one constraint, so at least three are needed.",
  "four-clock-fix-numeric-2": "The left range is 45 m. Add the shared clock bias to get 45 + (−8) = 37 m.",
  "four-clock-fix-numeric-3": "Subtracting the rows cancels the clock term. Since the two horizontal slopes differ by 2k, the correction is 3 / (2 × 0.25) = +6 m east.",
  "four-clock-fix-numeric-5": "The clock-length deviation is 2.5 × 1.2 = 3 m. At 0.3 m per nanosecond that equals 10 ns.",
};

const prompts = {
  "momentum-exchange-estimate-2": "Two riders push apart on frictionless boards. The first rider and board have a combined mass of 60 kg and gain 0.2 m/s east. Taking east as positive, estimate the other rider and board’s momentum change in kg·m/s.",
  "momentum-exchange-diagnose-1": "Two riders drift side by side at the same nonzero velocity. A student reports zero total momentum relative to the rink. What could explain that result?",
  "ideal-rocket-budget-estimate-1": "A cart ejects beads backward at a speed u = 3 m/s relative to the cart. Its initial mass is 2.7 times its final mass. Estimate the ideal speed gain using ln(2.7) ≈ 1.",
  "ideal-rocket-budget-estimate-2": "A cart ejects 1% of its mass as beads moving backward at 4 m/s relative to the cart. Estimate the cart’s ideal speed gain in m/s.",
  "ideal-rocket-budget-numeric-3": "An ideal bead cart gains speed Δv = u × ln(q), where q is the initial mass divided by the final mass. With q = 3 and Δv = 5 ln(3) m/s, what is the relative ejection speed u?",
  "ideal-rocket-budget-numeric-4": "A 12 kg bead cart gains 2 ln(4) m/s by ejecting beads at 2 m/s relative to the cart. The gain equals that relative speed times the natural log of the initial-to-final mass ratio. Find the final mass in kg.",
  "orbit-energy-estimate-2": "A distant marker moves at 100 m/s where μ/r is only 10 J/kg. Estimate its total mechanical energy per unit mass in J/kg.",
  "orbit-energy-numeric-2": "A marker is 12 m from the center of attraction and its transverse velocity is −2.5 m/s. Find the magnitude of its angular momentum per unit mass in m²/s.",
  "orbit-energy-numeric-3": "At a point where μ/r = 50 J/kg, a marker travels at 4 m/s. Find its signed mechanical energy per unit mass in J/kg.",
  "orbit-energy-numeric-4": "An elliptical orbit has specific angular momentum h = 12 m²/s, gravitational parameter μ = 24 m³/s² and eccentricity e = 0.5. Find the nearest distance to the center in metres.",
  "satellite-range-estimate-1": "A radio signal travels at about 3 × 10⁸ m/s. What distance in metres corresponds to a timing error of 10 ns?",
  "satellite-range-estimate-2": "A radio signal travels 150 km in vacuum at 3 × 10⁸ m/s. Estimate the one-way delay in ms.",
  "satellite-range-numeric-1": "A receiver clock is 1 µs ahead of a synchronized transmitter. At 3 × 10⁸ m/s, how many metres does this add to the apparent range?",
  "satellite-range-numeric-2": "Synchronized clocks measure a one-way signal delay of 0.081 s. Find the distance in km using a signal speed of 3 × 10⁸ m/s.",
  "satellite-range-numeric-3": "A receiver reports every range as 240 m too short. With corrected transmitters and signal speed 3 × 10⁸ m/s, what is the signed receiver clock offset in µs? Use a positive sign for a clock that runs ahead.",
  "receiver-clock-rate-estimate-2": "A clock gains 2 µs per day. Over half a day, how many metres of one-way range error does this produce at 3 × 10⁸ m/s?",
  "receiver-clock-rate-numeric-5": "A transmitter’s clock runs 0.7 µs ahead. The receiver clock is correct. With a signal speed of 3 × 10⁸ m/s, find the signed error in apparent range in metres.",
  "four-clock-fix-numeric-3": "Two range corrections obey d₁ = B + kδx and d₂ = B − kδx, with east positive. If k = 0.25 and d₁ − d₂ = +3 m, what is the eastward position correction δx in metres?",
};


const hints = {
  "ideal-rocket-budget-choice-1": "Identify the two objects that push directly on each other during the release.",
  "horizon-scale-numeric-1": "Group the powers of ten separately. Squaring the speed squares both its coefficient and its power of ten.",
  "nernst-equilibrium-potential-numeric-3": "Use the same concentration unit on both sides. Divide the thermal voltage by the charge number before multiplying by the logarithm.",
  "parallax-baseline-numeric-4": "The distance varies inversely with the angle. Start at the low end of the angle interval.",
  "atom-valley-marker": "Think about which energy grows faster as the width shrinks. Confinement grows with the inverse square of width.",
  "atom-helium-ion-electric-energy": "The electric energy of attraction has a negative sign. Use the proton count and the ratio of widths.",
};

// Present these prompts only after the original grade has been assigned.
// In particular, adding a worked approximation must never move a card to a
// different exercise bank or change its tolerance.
export function questionCopy(item, original) {
  const { id } = item;
  const order = item.kind === "order" && orders[id.replace(/-order-1$/, "")];
  const pair = order || rewritten[id];
  let prompt = pair?.[0] ?? prompts[id] ?? original.prompt;
  const explanation = pair?.[1] ?? explanations[id] ?? original.explanation;
  if (item.kind === "diagnose" && !prompt.includes("?") && !/\b(?:find|identify|spot) the\b/i.test(prompt)) {
    prompt += " Which explanation best fits?";
  }
  const hint = original.hint.endsWith("plus any higher- or.")
    ? "Trace the time spent waiting for interrupts to be enabled and for earlier handlers to finish. Add the hardware entry time."
    : hints[id] ?? original.hint;
  return { prompt, explanation, hint };
}
