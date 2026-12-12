// A worked step has four separate reading surfaces. Some Atlas examples
// reuse a complete paragraph on each of them, or use the rule as the result.
// Keep the same example and show one calculation at a time.
function step(title, formula, substitution, result, explanation) {
  return { title, formula, substitution, result, explanation };
}

const worked = {
  "photon-energy": [
    step("Find the photon energy", "Eγ = hc/λ", "1,240 eV·nm / 248 nm", "5 eV",
      "The wavelength cancels the nanometres in hc. This is the energy available from one photon."),
    step("Pay the energy cost of escape", "Kₘₐₓ = Eγ − Φ", "5 eV − 3.4 eV", "1.6 eV",
      "The work function is the energy needed to leave the plate. The fastest electrons carry the remainder as kinetic energy."),
  ],
  "energy-through-work": [
    step("Find the net work", "W = (pull − drag) × distance", "(8 N − 2 N) × 3.5 m", "21 J",
      "The drag acts against the motion. Its work reduces the energy delivered by the pull."),
    step("Find the final speed", "v = √(2K/m)", "√(2 × (4 + 21) / 2)", "5 m/s",
      "The cart starts with ½ × 2 × 2² = 4 J of kinetic energy. Adding the work brings it to 25 J."),
  ],
  "gravity-with-distance": [
    step("Compare the two distances", "g₂/g₁ = (r₁/r₂)²", "(2,000 / 3,000)²", "4/9",
      "The factor is smaller than one because gravity weakens as the probe moves out."),
    step("Scale the field strength", "g₂ = g₁ × (r₁/r₂)²", "18 × 4/9", "8 m/s²",
      "Both distances were measured from the center in the same units. Their ratio has no units, so the answer keeps the field unit."),
  ],
  "gas-pressure-work": [
    step("Find the work on the outward stroke", "Work = pressure × volume change", "160 kPa × 0.75 L", "+120 J",
      "Each kilopascal times one litre gives one joule. The gas expands, so the work it does is positive."),
    step("Include the return stroke", "Net work = outward work − return cost", "120 J − 80 kPa × 0.75 L", "+60 J",
      "Compression costs only 60 J because it takes place at the lower pressure. The area enclosed by the cycle gives the net work."),
  ],
  "stellar-support": [
    step("Find the mass over each square metre", "Mass per area = density × depth", "15 kg/m³ × 8 m", "120 kg/m²",
      "Taking one square metre of the layer lets us compare its weight directly with the pressure difference."),
    step("Balance the weight", "ΔP = (mass per area) × g", "120 kg/m² × 4 m/s²", "480 Pa",
      "The lower face must supply an extra 480 N for each square metre to hold up the layer."),
  ],
  "stellar-energy-transport": [
    step("Find optical depth", "τ = κρd", "0.5 × 1.5 × 2", "1.5",
      "Opacity times density measures the interaction rate per metre. Multiplying by thickness removes the unit of length."),
    step("Find the direct fraction", "T = exp(−τ)", "exp(−1.5)", "0.22313",
      "About 22.31% of the original light passes straight through. Scattered light can still escape in other directions."),
  ],
  "stellar-lifetimes": [
    step("Divide fuel energy by power", "Lifetime = available energy / mean power", "(3 × 10⁴³ J) / (2 × 10²⁶ W)", "1.5 × 10¹⁷ s",
      "One watt is one joule per second. A larger power output would use up the same fuel sooner."),
    step("Convert to billions of years", "Time in Gyr = seconds / seconds per Gyr", "(1.5 × 10¹⁷) / (31,557,600 × 10⁹)", "4.75 Gyr",
      "A Julian year is 365.25 days. One billion of those years makes one Gyr."),
  ],
  "counting-starlight": [
    step("Count the source electrons", "S = quantum efficiency × incident photons", "0.6 × 1,000", "600 electrons",
      "The detector converts only a fraction of the incoming photons to measured charge."),
    step("Compare signal with noise", "SNR = S / √(S + sky + dark + read noise²)", "600 / √(600 + 240 + 60 + 10²)", "SNR ≈ 18.97",
      "The independent variances add. Read noise is already a standard deviation, so square it before adding it to the three count terms."),
  ],
  "stellar-abundance": [
    step("Find the missing fraction", "Deficit = 1 − normalized flux", "1 − 0.8", "0.2",
      "The line removes 20% of the light across its width in this rectangular model."),
    step("Find the equivalent width", "Equivalent width = deficit × line width", "0.2 × 0.5 nm", "0.1 nm = 100 pm",
      "A completely dark line 100 pm wide would remove the same total amount of light."),
  ],
  "last-scattering": [
    step("Find the mean free path", "ℓ = 1 / (nₑ σₜ)", "1 / [(2 × 10⁸) × (6.65246 × 10⁻²⁹)]", "ℓ ≈ 7.516 × 10¹⁹ m",
      "More free electrons per cubic metre shorten the typical distance a photon travels before scattering."),
    step("Find the fraction traveling straight through", "T = exp(−distance / ℓ)", "exp[−(10 × 3.08568 × 10¹⁹) / (7.516 × 10¹⁹)]", "T ≈ 0.01648",
      "The path is about 4.11 mean free paths long. About 1.65% of photons pass through without scattering."),
  ],
  "relic-radiation": [
    step("Recover the earlier temperature", "T = T₀(1 + z)", "2.7255 K × (1 + 1,100)", "3,000.7755 K",
      "Expansion stretches wavelengths by a factor of 1,101. The earlier temperature was higher by the same factor."),
    step("Compare the two peaks", "Peak wavelength = b / T", "2,897.77 µm·K / 3,000.7755 K and 2,897.77 µm·K / 2.7255 K", "0.966 µm then, 1.063 mm now",
      "The peak moves from near-infrared light to microwaves as the radiation cools."),
  ],
  "horizon-scale": [
    step("Calculate the Schwarzschild radius", "rₛ = 2GM/c²", "2 × (1.3271244 × 10²⁰) / 299,792,458²", "2,953.25 m ≈ 2.953 km",
      "This is the radius of a nonrotating black hole with the Sun’s mass."),
    step("Compare with the Sun", "Radius ratio = rₛ / R☉", "2.953 km / 695,700 km", "About 4.25 × 10⁻⁶",
      "The Sun’s surface lies far outside that radius. Its mass would have to fit inside a much smaller sphere to form a black hole."),
  ],
  "black-hole-shadow": [
    step("Measure the baseline in wavelengths", "u = B / λ", "(1.07 × 10⁷ m) / (1.3 × 10⁻³ m)", "8.23 billion wavelengths",
      "A larger separation between the telescopes lets the pair distinguish finer angular detail."),
    step("Find the angular scale", "θ = λ / B", "(1.3 × 10⁻³) / (1.07 × 10⁷)", "1.215 × 10⁻¹⁰ rad ≈ 25.06 µas",
      "One radian is about 2.063 × 10¹¹ microarcseconds. This scale is smaller than the diameter of a 42 µas ring."),
  ],
  "parallax-baseline": [
    step("Turn parallax into distance", "Distance in parsecs ≈ 1 / parallax in arcseconds", "1 / 0.76807", "1.302 pc ≈ 4.246 light-years",
      "The uncertainty is small compared with the measured angle, so taking its reciprocal gives a good distance estimate."),
    step("Recover the full angular swing", "Full swing = 2 × parallax", "2 × 0.76807 arcseconds", "1.53614 arcseconds",
      "Parallax measures half the full swing along the major axis after removing the star’s steady drift."),
  ],
  "standard-candle-ladder": [
    step("Compare the corrected fluxes", "Flux ratio = F₁ / F₂", "(2.5 × 10⁻¹¹) / (1.0 × 10⁻¹⁶)", "250,000",
      "The nearby star appears much brighter. The matched stars are assumed to emit the same power."),
    step("Recover the distance", "d₂ = d₁ × √(F₁/F₂)", "2.0 kpc × √250,000", "1,000 kpc = 1.00 Mpc",
      "Flux falls with the square of distance, so a factor of 250,000 in brightness means a factor of 500 in distance."),
  ],
  "wavelength-shift": [
    step("Compare fractional shifts", "z = (observed wavelength − rest wavelength) / rest wavelength", "(496.00 − 486.27) / 486.27 and (669.59 − 656.46) / 656.46", "0.02001 and 0.02000",
      "The changes in nanometres differ, but the fractional shifts agree to about 2%."),
    step("Estimate the radial speed", "v ≈ cz for a low-speed Doppler shift", "299,792.458 km/s × 0.0200", "About 5,996 km/s",
      "The positive shift indicates recession under this interpretation. The linear speed approximation is useful only at small shifts."),
  ],
  "expansion-inference": [
    step("Infer an expansion rate", "H = corrected recession speed / distance", "2,100 km/s / 30 Mpc", "70 km/s/Mpc",
      "The ratio gives the inferred speed per unit distance in this example."),
    step("Test a change of calibration", "Revised rate = original rate / distance factor", "70 / 1.05", "66.67 km/s/Mpc",
      "Increasing the distance scale by 5% while keeping the speed fixed lowers the inferred rate by about 4.76%."),
  ],
};

const scenarios = {
  "nuclear-binding-ledger": "A hydrogen atom has mass 1.00782503223 u, a neutron 1.00866491606 u and a deuterium atom 2.01410177812 u. Find the binding energy using 931.49410372 MeV per u.",
  "stellar-fusion": "Forming a helium-4 atom from four hydrogen atoms reduces the total mass by 0.028696875 u. Use 931.49410372 MeV per u. How much heat remains if two neutrinos each take away 0.2668 MeV?",
  "momentum-exchange": "A 5 kg cart starts at rest. What is its final velocity after a forward impulse of +15 N·s?",
  "orbital-fall": "A body with gravitational parameter μ = 9 × 10¹² m³/s² has a satellite in a circular orbit of radius 10⁶ m. Find its speed and period.",
  "orbit-energy": "A marker moves at 2 m/s at a radius of 20 m. The central body has gravitational parameter μ = 100 m³/s². Is the orbit bound?",
  "four-clock-fix": "A receiver is 70 m from the left end of a 200 m corridor. Its clock adds 6 m to both measured ranges. What does each reading show?",
  "xray-attenuation": "At 60 keV, water has attenuation coefficient 0.2059 cm⁻¹ and cortical bone 0.604416 cm⁻¹. How does replacing 2 cm of a 20 cm water path with bone affect transmission?",
  "spin-precession-larmor": "For protons at 1.5 T and 310 K, use 42.577478 MHz/T. Estimate the excess fraction of spins in the lower level using h = 6.62607 × 10⁻³⁴ J·s and k = 1.380649 × 10⁻²³ J/K.",
  "pet-and-tracers": "A sealed sample starts at 370 MBq with a half-life of 109.77 min. How much activity remains after 219.54 min?",
  "photon-energy": "A photon of wavelength 248 nm hits a plate with work function 3.4 eV. Use hc ≈ 1,240 eV·nm to find the maximum kinetic energy of an emitted electron.",
  "energy-through-work": "A 2 kg cart starts at 2 m/s. It travels 3.5 m under an 8 N forward pull and a 2 N opposing drag. Find its final speed.",
  "gravity-with-distance": "A probe measures a gravitational field of 18 m/s² at 2,000 km from the center of a sphere. Find the field at 3,000 km.",
  "gas-pressure-work": "A gas expands by 0.75 L at 160 kPa, then returns to its original volume at 80 kPa. Find the net work it does in a cycle.",
  "stellar-support": "A layer of density 15 kg/m³ is 8 m thick. Gravity is 4 m/s². How much greater must the pressure be at the bottom to hold the layer still?",
  "stellar-energy-transport": "Light crosses a 2 m layer with opacity 0.5 m²/kg and density 1.5 kg/m³. What fraction passes through without interacting?",
  "stellar-lifetimes": "A model star has 3 × 10⁴³ J of usable energy and mean luminosity 2 × 10²⁶ W. Estimate its lifetime in billions of years.",
  "ideal-rocket-budget": "A cart ejects beads backward at 6 m/s relative to the cart. Its mass falls from 3 kg to 2 kg. Find the ideal gain in speed.",
  "satellite-range": "A signal takes 0.060 s to reach a receiver whose clock reads 4 µs ahead. The transmitter clock is corrected. Use c₀ = 300 m/µs to find the apparent range.",
  "receiver-clock-rate": "An illustrative satellite clock gains 45.9 µs/day from gravity and loses 7.2 µs/day from motion. Compare this rounded budget with the separate factory correction of −4.4647 × 10⁻¹⁰.",
  "counting-starlight": "A detector receives 1,000 photons from a star and converts 60% into electrons. The background adds 240 electrons from the sky and 60 from dark current. The read noise is 10 electrons RMS. Find the signal-to-noise ratio.",
  "stellar-abundance": "A rectangular absorption line is 0.5 nm wide. The light across the line has 80% of the surrounding brightness. Find its equivalent width.",
  "last-scattering": "A photon crosses 10 kiloparsecs of uniform gas with 2 × 10⁸ free electrons per m³. Use a scattering cross section of 6.65246 × 10⁻²⁹ m² and 1 kpc = 3.08568 × 10¹⁹ m.",
  "relic-radiation": "The radiation has a temperature of 2.7255 K today. Find its temperature and peak wavelength at redshift 1,100. Use Wien’s constant b = 2,897.77 µm·K.",
  "counting-chances": "Roll a fair die four times. What is the probability of getting at least one six?",
  "conditional-probability": "Draw a card from a standard deck. How likely is a king if you learn the card is a face card?",
  "bayes-screening-trap": "In a group of 10,000 people, 1% have a condition. A screening test detects 90% of those cases and flags 9% of everyone else. What share of positive results are true positives?",
  "spread-and-variance": "A fair die shows one through six pips with equal probability. Find the mean and the spread of the outcomes.",
  "central-limit-bell": "Flip a fair coin 100 times independently. Find the expected count of heads and its standard deviation.",
  "averaging-beats-noise": "A camera averages 64 equal exposures. Each has the same signal and independent noise with zero mean. How much does the signal-to-noise ratio improve?",
  "traveling-wave-basics": "A 0.648 m string fixed at both ends rings at 329.63 Hz in its lowest mode. How fast do waves travel along it?",
  "superposition-and-beats": "Two tuning forks sound together at 443 Hz and 440 Hz. How often do you hear a loud peak?",
  "standing-waves-on-a-string": "A string is 648 mm long and sounds at 82.41 Hz when open. Find the first fret position and the pitches at frets 5 and 12 in equal temperament.",
  "fourier-overtones-and-timbre": "Compare the first and third harmonics of a symmetric square wave that alternates between +1 and −1.",
  "air-columns-and-pipes": "A pipe has one closed end and effective length 0.195 m. At sound speed 343 m/s, compare the fundamental frequency with one end closed and with both ends open.",
  "resonance-and-damping": "A resonator peaks at 440 Hz and has a full half-power width of 2.2 Hz. A steady push would deflect it by 0.01 mm. What happens when that force oscillates at resonance?",
  "decibels-and-loudness": "A point source radiates 1 W equally in all directions. Find the sound intensity level at 10 m in free space. Use reference intensity 10⁻¹² W/m².",
  "doppler-shift-of-sound": "A 700 Hz source passes a stationary listener at 30 m/s. Compare the approaching and receding frequencies in air where sound travels at 343 m/s.",
  "organoid-intelligence-and-closed-loop-learning": "Compare a 30 W electrical supply with a simple metabolic power estimate. Scale 20 W per 86 billion neurons to 800,000 neurons, then to 200,000. Treat the scaling as an illustration.",
};

const misconceptions = {
  "qubits-superposition-and-bloch-sphere": "Changing the energy gap alone turns one X state into the opposite X state.",
  "entanglement-and-quantum-interference": "A search algorithm amplifies a marked outcome by making a second copy of the register.",
  "decoherence-and-quantum-error-correction": "The number of auxiliary qubits in an error-correction patch determines the Ramsey decay of an isolated qubit.",
  "photonic-interconnects-and-optical-compute": "A quieter optical link uses less energy per bit because light travels faster when traffic falls.",
  "choosing-the-right-substrate-for-computation": "The size of a storage alphabet is enough to predict the mass of a working archive.",
};

const firstExplanations = {
  "momentum-exchange": "Impulse measures how much momentum a force transfers. One newton-second equals one kilogram-metre per second.",
  "orbital-fall": "For a circular orbit, gravity alone supplies the inward acceleration. That makes speed squared equal to the gravitational parameter divided by radius.",
  "ideal-rocket-budget": "Divide the starting mass by the remaining mass. The units cancel, giving a ratio that can go inside a logarithm.",
  "orbit-energy": "The potential energy per kilogram is zero infinitely far away. At this finite radius it is negative because escaping requires work.",
  "satellite-range": "Convert the speed to metres per second to match the travel time. This distance excludes any timing error in the receiver.",
  "receiver-clock-rate": "A clock higher in the field gains time, while motion costs time. The larger gravity term makes the combined effect positive.",
  "four-clock-fix": "A clock that runs ahead makes the apparent trip longer. Add its 6 m bias to the true distance from the left end.",
  "nuclear-binding-ledger": "The separated constituents have a slightly greater mass than the bound atom. The difference measures the energy released in binding.",
  "stellar-fusion": "Using neutral masses already accounts for the electrons. Multiply the mass difference by the energy equivalent per atomic mass unit once.",
  "counting-chances": "Five of the six faces miss the target. The rolls are independent, so multiply the four miss probabilities.",
  "conditional-probability": "Learning that the card has a face leaves only the kings, queens and jacks in the pool of possibilities.",
  "bayes-screening-trap": "Apply each rate to its own group. Even a modest false-positive rate can flag many people when the group without the condition is large.",
  "spread-and-variance": "Each outcome is equally likely. Their mean gives the center from which we measure deviations.",
  "central-limit-bell": "Each flip contributes half a head on average. Add these contributions across the 100 flips.",
  "averaging-beats-noise": "Averaging leaves the signal unchanged and divides the noise standard deviation by the square root of the number of exposures.",
  "traveling-wave-basics": "In the lowest mode the two fixed ends are consecutive nodes. The distance between them is half a wavelength.",
  "superposition-and-beats": "The faster fork gains three complete cycles on the slower fork each second. The sound peaks each time the waves line up again.",
  "standing-waves-on-a-string": "A semitone raises frequency by a factor of 2 to the power 1/12. The vibrating length shrinks by the reciprocal factor.",
  "fourier-overtones-and-timbre": "Both harmonics have odd indices. The common factor 4/π cancels when we divide their amplitudes.",
  "air-columns-and-pipes": "The capped end is a displacement node and the open end is an antinode. The shortest pattern spans a quarter wavelength.",
  "resonance-and-damping": "The quality factor counts how many bandwidths fit into the center frequency. A narrow peak gives a large value.",
  "decibels-and-loudness": "At a radius of 10 m the same watt spreads over a sphere of area 400π m².",
  "doppler-shift-of-sound": "The source moves toward the previous crest as it emits the next one. The crests get closer and the listener hears a higher pitch.",
};

const secondExplanations = {
  "stellar-fusion": "The two neutrinos carry off 0.5336 MeV together, about 2% of the released energy. The rest heats the star.",
  "momentum-exchange": "The cart starts at rest, so all of its final momentum comes from the impulse. The positive sign gives its direction.",
  "orbital-fall": "One trip covers a circumference of 2πr. Dividing by the constant speed gives the travel time.",
  "ideal-rocket-budget": "The beads carry momentum backward. The positive speed gain describes the cart moving forward.",
  "orbit-energy": "The kinetic term is smaller than the magnitude of the potential term. Negative total energy per kilogram means the trajectory is bound.",
  "satellite-range": "A receiver that runs ahead overestimates the signal’s travel time. The apparent range is 1,200 m longer than the true distance.",
  "receiver-clock-rate": "The negative factory adjustment offsets the positive gain. It uses a more precise model than the rounded daily budget.",
  "four-clock-fix": "Both readings include the same clock error. Subtracting the left reading from the right cancels that error and leaves 60 m.",
};


// The source presented the scenario again as the first substitution.
const firstCalculations = {
  "organoid-intelligence-and-closed-loop-learning": ["Scale the power to 800,000 neurons", "Modeled power = 20 W × count / 86 billion", "20 W × 800,000 / 86,000,000,000", "About 0.186 mW"],
  "xray-attenuation": ["Find the optical depth in water", "τ = μx", "0.2059 cm⁻¹ × 20 cm", "4.118"],
  "ct-backprojection": ["Compare the two coefficients", "Ratio = μ / μ(water)", "0.2266 / 0.2060", "1.10"],
  "ultrasound-echo-ranging": ["Find the total travel distance", "Distance = speed × delay", "1,540 m/s × 130 × 10⁻⁶ s", "0.2002 m round trip"],
  "doppler-blood-flow": ["Find the motion along the beam", "v∥ = v cos θ", "0.50 × cos(60°)", "0.25 m/s toward the probe"],
  "spin-precession-larmor": ["Find the resonance frequency", "f = γ̄B", "42.577478 MHz/T × 1.5 T", "63.866 MHz"],
  "gradient-encoding-k-space": ["Find the magnetic field span", "ΔB = |G|Δx", "10 mT/m × 0.005 m", "0.050 mT = 50 µT"],
  "pet-and-tracers": ["Count the half-lives", "Number of half-lives = elapsed time / half-life", "219.54 min / 109.77 min", "2 half-lives"],
};

const secondCalculations = {
  "organoid-intelligence-and-closed-loop-learning": ["Compare the supply with 200,000 neurons", "Power ratio = supply / modeled power", "30 / (20 × 200,000 / 86,000,000,000)", "645,000"],
  "xray-attenuation": ["Compare the transmitted fractions", "T = exp(−sum of optical depths)", "exp(−4.118) and exp[−(18 × 0.2059 + 2 × 0.604416)]", "1.628% in water and 0.734% with bone"],
  "ct-backprojection": ["Convert the ratio to Hounsfield units", "HU = 1,000 × (ratio − 1)", "1,000 × (1.10 − 1)", "100 HU"],
  "ultrasound-echo-ranging": ["Find the depth of the reflector", "Depth = round-trip distance / 2", "0.2002 m / 2", "0.1001 m = 10.01 cm"],
  "doppler-blood-flow": ["Calculate the Doppler shift", "Δf = 2f₀v∥ / c", "2 × 5,000,000 × 0.25 / 1,540", "About +1,623 Hz"],
  "spin-precession-larmor": ["Estimate the spin imbalance", "P ≈ hf / (2kT)", "(6.62607 × 10⁻³⁴ × 63,866,217) / (2 × 1.380649 × 10⁻²³ × 310)", "4.944 parts per million"],
  "gradient-encoding-k-space": ["Convert field span to bandwidth", "Bandwidth = frequency per µT × field span", "42.577478 Hz/µT × 50 µT", "About 2,129 Hz"],
  "pet-and-tracers": ["Apply two successive halvings", "Activity = initial activity × (½)ⁿ", "370 MBq × (½)²", "92.5 MBq"],
};

const titles = {
  "nuclear-binding-ledger": ["Find the difference in mass", "Convert the mass difference to binding energy"],
  "stellar-fusion": ["Calculate the total energy released", "Subtract the energy carried away by neutrinos"],
  "momentum-exchange": ["Convert impulse to momentum change", "Find the cart’s final velocity"],
  "orbital-fall": ["Find the speed for a circular orbit", "Time one trip around the orbit"],
  "ideal-rocket-budget": ["Find the mass ratio", "Find the gain in speed"],
  "orbit-energy": ["Find the potential energy per kilogram", "Include the kinetic energy"],
  "satellite-range": ["Find the geometric range", "Add the receiver’s timing error"],
  "receiver-clock-rate": ["Combine the two daily effects", "Compare with the factory adjustment"],
  "four-clock-fix": ["Read the range from the left", "Compare with the range from the right"],
  "traveling-wave-basics": ["Find the fundamental wavelength", "Find the wave speed"],
  "superposition-and-beats": ["Find the beat frequency", "Recover the possible second tones"],
  "standing-waves-on-a-string": ["Locate the first fret", "Calculate the two pitches"],
  "fourier-overtones-and-timbre": ["Compare harmonic amplitudes", "Compare the intensities"],
  "air-columns-and-pipes": ["Find the pitch with one end closed", "Open the second end"],
  "resonance-and-damping": ["Find the quality factor", "Predict the displacement at resonance"],
  "decibels-and-loudness": ["Spread the power over a sphere", "Express the intensity in decibels"],
  "doppler-shift-of-sound": ["Hear the approaching source", "Hear the receding source"],
};

const interpretations = {
  "spiking-neurons-and-neuromorphic-chips": [
    "The input exceeds the current needed to reach threshold in this model.",
    "The limiting voltage is above threshold, so the modeled voltage can reach threshold in finite time.",
    "The exponential approach slows as the voltage nears its limiting value.",
    "A full interval includes both the charging time and the pause before the next cycle.",
  ],
  "memristors-and-analog-synapses": [
    "Each input contributes a current proportional to its voltage. The currents add in the positive column.",
    "The negative column carries a larger current, so the final signed difference will be negative.",
  ],
  "neurons-on-chip-microelectrode-arrays": [
    "The radius is half the diameter. Converting it to centimetres before squaring gives the area in square centimetres.",
    "The product of current and time has units of charge.",
    "Normalizing by area makes values from different sizes comparable. The limit here is an assumption of the example.",
    "The square root converts a noise variance into a voltage that can be compared with the signal.",
  ],
  "organoid-intelligence-and-closed-loop-learning": [
    "The supply alone uses 161,250 times the estimated metabolic power. Including the modeled metabolic term in the total adds one to that ratio.",
    "Reducing the count by a factor of four reduces the modeled share by four. The same supply now has four times the electrical-to-metabolic ratio.",
  ],
  "dna-data-storage-archiving": [
    "Dividing a count per mole by grams per mole leaves a count per gram.",
    "The upper bound assumes two bits per symbol. Four such symbols carry one byte.",
  ],
  "molecular-and-dna-strand-computing": [
    "Taking the reciprocal of a rate in inverse seconds gives a time in seconds.",
    "Use seconds for both times before dividing. The result is a dimensionless ratio.",
  ],
};

export function guideCopy(lesson, original) {
  const id = lesson.replace(/^lesson-/, "");
  const steps = worked[id] ?? original.steps.map((source, i) => {
    const calculation = i === 0 ? firstCalculations[id] : i === 1 ? secondCalculations[id] : undefined;
    let value = calculation ? step(...calculation, source.explanation)
      : { ...source, title: titles[id]?.[i] ?? source.title };
    const explanation = interpretations[id]?.[i] ?? (i === 0 ? firstExplanations[id] : i === 1 ? secondExplanations[id] : undefined);
    if (id === "dna-data-storage-archiving" && i === 2) {
      value = step("Compare the density estimates", "Ratio = modeled density / measured density",
        "463,242 × (1.57 / 2) / 215", "About 1,691",
        "This ratio is inferred from the two densities. It does not measure the number of physical copies in the published experiment.");
    }
    return explanation ? { ...value, explanation } : value;
  });
  if (steps.length !== original.steps.length) throw new Error("Review the worked example for " + lesson);
  return {
    ...original, steps,
    scenario: scenarios[id] ?? original.scenario,
    misconception: misconceptions[id] ?? original.misconception,
  };
}
