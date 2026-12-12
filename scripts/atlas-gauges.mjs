// The Atlas has custom simulations as well as declarative ones. Take readings
// from their pure models at each permitted dial tick. Only the resulting
// numbers and captions ship with the game. No React scenes or source code.
export async function customGauges(source) {
  const model = path => source("components/sims/" + path + ".ts");
  const pack = path => model("packs/" + path);
  const [math, em, band, wafer, timing, line, board, shell, bond, splitting, circuit, star, chip, wheel,
    cpu, cache, chance, living, grid, price, sun, heat, light, pools, nerve, digital, sound, slit, glass, frames] =
    await Promise.all([
      model("simMath"), model("em/emModel"), model("band/bandModel"), model("wafer/waferModel"),
      model("flipflop/flipflopModel"), model("bitline/bitlineModel"), model("board/boardModel"),
      pack("atoms-silicon/shellSeatsModel"), pack("atoms-silicon/sharedBondModel"), pack("atoms-silicon/crystalSplittingModel"),
      model("foundations/voltage-and-flow/model"), model("stars/models"), pack("embedded/models"),
      pack("c-to-clock/numberWheelModel"), pack("c-to-clock/stepMachineModel"), pack("program-time/programTimeModels"),
      pack("probability/models"), pack("living-math/models"), pack("grids-chaos/models"), pack("prices-banks/models"),
      pack("cell-energy/leafVsSolarModel"), pack("cell-energy/chemiosmosisModel"), pack("cell-energy/photonCaptureModel"),
      pack("cell-energy/homeostasisModel"),
      Promise.all(["membrane", "diffusion", "nernst", "cable", "hh", "myelin", "synapse"].map(
        name => pack("nerves/models/" + name + "Model"),
      )).then(parts => Object.assign({}, ...parts)),
      pack("biocomputing/models"), pack("waves-sound/models"), pack("wave-optics/models"),
      pack("optics-sky/models"), pack("structures-bridges/models"),
    ]);

  function run(program) {
    const start = cpu.createMachineState(program.bytes, cpu.MEMORY_PRESET_VALUES);
    const trace = cpu.runMachineTrace(start);
    const end = trace.at(-1);
    if (!end.halted) throw new Error("Instruction trace did not end");
    return { ...end, writeAddress: trace.findLast(state => state.lastAccessKind === "write")?.lastAccessAddr };
  }
  const dial = (title, unit, read) => ({ title, unit, read });
  const stepped = (title, unit, read) => ({ title, unit, read, discrete: true });
  const binary = x => x.toString(2).padStart(8, "0");
  const short = x => Number(x.toPrecision(5));
  const instruments = {
    "quantum-atom": () => dial("Total energy", "eV", (x, p) => math.orbitalEnergy(x, p.atomicNumberZ).e),
    "em-field": () => dial("Wavelength", "cm", (x, p) => em.emReading({ ...p, frequencyGHz: x }).lambda),
    "silicon-band": () => dial("Gap ÷ thermal energy", "", (x, p) => band.bandReading({ ...p, temperatureK: x }).ratio),
    "mosfet-channel": () => dial("Overdrive", "V", (x, p) => math.mosfetChannel(x, p.thresholdV, p.drainVoltageV).overdrive),
    "cmos-noise": () => dial("Output voltage", "V", (x, p) => math.inverterOutput(x, p.vddV)),
    "ram-cell": () => dial("Cell voltage", "V", (x, p) => math.capacitorVoltage(x, p.tauMs, p.vddV)),
    "attention-softmax": () => dial("Largest share ÷ next share", "", (x, p) => Math.exp(p.logitGap / x)),
    "wafer-fab": () => dial("Edge margin", "nm", (x, p) => wafer.waferReading({ ...p, maskShiftNm: x }).margin),
    "register-timing": () => dial("Time before setup", "ns", (x, p) => {
      const reading = timing.timingReading({ ...p, dataArrivalNs: x });
      return reading.side === "before" ? reading.spare : [null, "Arrival follows the clock edge"];
    }),
    "memory-hierarchy": () => dial("Signal on the read wire", "mV", (x, p) => line.bitlineReading({ ...p, cellCapFf: x }).delta),
    "motherboard-rails": () => dial("Core voltage", "V", (x, p) => board.boardReading({ ...p, vrmDutyPct: x }).vcore),
    "shell-seats": () => stepped("Outer electrons", "", x => {
      const row = shell.buildShellConfig(x);
      return [row.valence, row.element.name + " · " + row.notation];
    }),
    "shared-electron-bond": (_, i) => i === 0
      ? dial("Pair energy", "eV", (x, p) => bond.bondReading({ ...p, separationNm: x }).energyEv)
      : dial("Force", "eV/nm", (x, p) => bond.bondReading({ ...p, separationNm: x }).forceEvPerNm),
    "crystal-level-splitting": () => dial("Band width", "eV", (x, p) => splitting.crystalSplittingReading({ ...p, couplingEv: x }).widthEv),
    "voltage-and-flow": () => dial("Energy delivered", "J", (x, p) => circuit.voltageReading({ ...p, drop: x }).energy),
    "energy-through-work": () => dial("Work", "J", (x, p) => star.workModel({ ...p, d: x }).work),
    "gas-pressure-work": () => dial("Work per cycle", "J", (x, p) => star.gasModel({ ...p, s: x }).cycle),
    "photon-energy": () => dial("Maximum kinetic energy", "eV", (x, p) => {
      const energy = star.photonModel({ ...p, wavelength: x }).kinetic;
      return energy === null ? [null, "No emission"] : energy;
    }),
    "gravity-with-distance": () => dial("Gravitational field", "m/s²", r => star.gravityModel({ r }).field),
    "stellar-support": () => dial("Net force", "N", (x, p) => star.supportModel({ ...p, dp: x }).residual),
    "nuclear-binding-ledger": () => stepped("Binding per nucleon", "MeV", (x, p) => {
      const s = star.bindingModel({ ...p, i: x });
      return [s.perNucleon, s.name + " · " + s.protons + " proton(s), " + s.neutrons + " neutron(s)"];
    }),
    "stellar-fusion": () => dial("Deposited energy", "MeV", (x, p) => star.fusionModel({ ...p, f: x }).deposited),
    "stellar-energy-transport": () => dial("Direct beam", "%", (x, p) => 100 * star.slabModel({ ...p, d: x }).direct),
    "stellar-lifetimes": () => stepped("Fuel lifetime", "Gyr", (x, p) => star.lifetimeModel({ ...p, M: x }).current.life),
    "microcontroller-on-one-chip": () => dial("Time to fill", "s", (x, p) => chip.computeMcuBuffer(p.bufferBytes, p.sampleBytes, x).windowSec),
    "memory-mapped-register": () => stepped("High pins", "", x => [binary(x).split("1").length - 1, binary(x) + " · pins 7 to 0"]),
    "gpio-pin-drive-and-read": () => dial("LED current", "mA", (x, p) => chip.computeGpioLed(p.supplyV, p.ledVf, x, true).currentMa),
    "timer-counter-and-prescaler": () => dial("Timer period", "ms", (x, p) => chip.computeTimerPeriod(p.fClkHz, p.prescaler, x).periodMs),
    "pwm-duty-and-average": () => dial("Mean voltage", "V", (x, p) => chip.computePwmOutput(p.supplyV, p.timerTop, x, false).avgV),
    "proton-turbine-stoichiometry": () => dial("Driving potential", "mV", (x, p) => heat.protonDrive({ ...p, voltage: x }).driveMv),
    "chlorophyll-spectrum-loss": () => dial("Energy retained", "%", (x, p) => light.photonCapture({ ...p, wavelength: x }).retainedPct),
    "solar-vs-leaf-waterfall": () => dial("Stored power", "W/m²", (x, p) => sun.sunLedger({ ...p, store: x }).fuelW),
    "energy-charge-feedback": () => dial("Energy charge", "", (x, p) => pools.adenylatePools({ ...p, pulse: x }).energyCharge),
    "membrane-capacitor": () => dial("Specific capacitance", "µF/cm²", (x, p) => nerve.membraneReading({ ...p, d_nm: x }).c_uF_cm2),
    "diffusion-spread": () => dial("Diffusion time", "s", (x, p) => nerve.diffusionReading({ ...p, log10_x_m: x }).tDiff_s),
    "nernst-ghk-battery": () => dial("Resting potential", "mV", (x, p) => nerve.nernstReading({ ...p, K_out_mM: x }).vm_mV),
    "membrane-rc-cable": () => dial("Length constant", "mm", (x, p) => nerve.cableReading({ ...p, a_um: x }).lambda_mm),
    "action-potential-hh": () => dial("Peak model voltage", "mV", (x, p) => nerve.hhReading({ ...p, iPulse1: x }).peakVm),
    "myelin-conduction": () => dial("Model travel time", "ms", (x, p) => nerve.myelinReading({ ...p, dOuterUm: x }).tMyelMs),
    "chemical-synapse": () => dial("Steady voltage", "mV", (x, p) => nerve.synapseReading({ ...p, gInhNs: x }).vSsMv),
    "counting-chances": () => stepped("Overlapping squares", "", (x, p) => chance.diceOverlap({ ...p, columns: x }).cells),
    "conditional-probability": () => stepped("Switch win chance", "%", (x, p) => 100 * chance.switchChance({ ...p, doors: x }).win),
    "central-limit-bell": () => stepped("Standard deviation", "", (x, p) => chance.pinBoard({ ...p, rows: x }).sd),
    "number-wheel": () => stepped("Signed value", "", (x, p) => [wheel.signedReading(x, p.bits), binary(x)]),
    "number-wheel-add": () => stepped("Byte sum", "", (x, p) => {
      const s = wheel.addBytes8(p.a, x);
      return [s.result, "Carry C = " + Number(s.carry) + " · Overflow V = " + Number(s.overflow)];
    }),
    "step-machine-registers": p => stepped("Final R" + p.goalRegister, "", x =>
      run(cpu.buildRegistersProgram(p.program, x)).regs[p.goalRegister]),
    "step-machine-memory": () => stepped("Value written", "", (x, p) => {
      const end = run(cpu.buildMemoryProgram(p.program, x));
      const addr = end.writeAddress;
      return [end.mem[addr], "Cell " + addr + (p.labels && cpu.MEMORY_PRESET_LABELS[addr] ? " · " + cpu.MEMORY_PRESET_LABELS[addr] : "")];
    }),
    "step-machine-flags": p => p.program === 2
      ? stepped("Final R2", "", x => run(cpu.buildFlagsProgram(p.program, x)).regs[2])
      : p.goalCycles ? stepped("Cycles", "", x => run(cpu.buildFlagsProgram(p.program, x)).cycles)
        : stepped("Loop passes", "", x => run(cpu.buildFlagsProgram(p.program, x)).passes),
    "fixed-fraction-stepper": () => dial("Final count", "tiles", (x, p) => living.growthTrace(p.start, x, p.days).at(-1)),
    "crowded-stock-stepper": () => dial("Initial rate per unit", "/day", (x, p) => p.rate * (1 - x / 100)),
    "three-store-prevention-stepper": () => dial("Ratio of initial flows", "", (x, p) => p.basic * (1 - (p.seedPct + x) / 100)),
    "arrow-components-and-dot": () => dial("Dot product", "", (x, p) => grid.dot([p.ax, p.ay], [x, p.by])),
    "matrix-as-a-machine": () => dial("Landing x", "", (x, p) => {
      const [a, b] = grid.apply(grid.turnStretch(x, p.stretchX, p.turnFirst === 1), [1, 0]);
      return [a, "Landing y = " + short(b)];
    }),
    "unknowns-by-elimination": () => dial("Crossing y", "", (x, p) => grid.lineSolution(p.total, p.tilt, x).crossing?.[1] ?? null),
    "eigenvectors-and-modes": () => dial("Stretch along arrow", "", (x, p) => {
      const s = grid.modeReading([p.a, p.b, p.c, p.d], x);
      return [s.stretch, "Sideways motion = " + short(s.offLine)];
    }),
    "feedback-loop-gain": () => dial("Settled output", "", (x, p) => grid.loopReadings(x, p.input).settled),
    "logistic-map-route-to-chaos": (_, i) => i === 0
      ? dial("Positive resting point", "", (x, p) => grid.logisticReadings(x, p.start).fixed)
      : dial("Slope at the resting point", "", (x, p) => grid.logisticReadings(x, p.start).slope),
    "lyapunov-divergence": () => stepped("Gap", "", (x, p) => p.startGap * p.stretch ** x),
    "weather-forecast-horizon": () => dial("Error", "K", (x, p) => grid.forecastError(x, p.startError, p.doublingDays)),
    "supply-and-demand-feedback": () => dial("Wanted less offered", "", (x, p) => price.marketAt(x, p.offerBase).gap),
    "elasticity-and-who-pays": () => dial("Buyer rise less seller loss", "$", (x, p) => price.taxAt(x, p.buySlope).difference),
    "compound-interest-and-debt": () => dial("Balance", "$", (x, p) => price.debtSchedule(x, p.months).at(-1).balance),
    "inflation-and-real-value": () => dial("Buying power", "$", (x, p) => price.buyingPower(x, p.inflation).cash),
    "banks-and-interest-rates": () => stepped("Inflation gap", "points", x =>
      [price.delayedGaps(4, 0.25, 4)[Math.max(0, x - 2)], ["Before the loan", "Loan and deposit posted", "Rate change", "Q1", "Q2", "Q3", "Q4"][x]]),
    "neuromorphic-lif": () => dial("Chip power", "µW", (x, p) => digital.spikingModel(x, p.energyPerSpikePj, p.inputCurrentNa, p.tauMs).powerUw),
    "memristor-crossbar": () => dial("Column current", "µA", (x, p) => digital.crossbarModel(x, [p.v1, p.v2, p.v3], p.driftNu, p.timeRatio).columnUa),
    "mea-interface": () => dial("Model charge per area", "µC/cm²", (x, p) => digital.electrodeModel(x, p.areaUm2, p.pulseUs, p.qMaxUcCm2, p.qThreshNc, true).density),
    "organoid-feedback": () => dial("Power ratio", "×", (x, p) => digital.wetwareModel(x, p.neuronsMillions, p.feedbackMode).ratio),
    "dna-archive-vault": (_, i) => i === 0
      ? dial("Storage density", "PB/g", (x, p) => digital.archiveModel(x, p.etaCodeBitsPerNt, p.kDecayYr, p.storageYears).densityPbG)
      : dial("Copies remaining", "", (x, p) => digital.archiveModel(x, p.etaCodeBitsPerNt, p.kDecayYr, p.storageYears).survivingCopies),
    "dna-strand-reactor": () => dial("Time to halfway", "s", (x, p) => digital.reactorModel(x, p.toeholdNt, p.flowRateS).batchHalfS),
    "traveling-wave-basics": () => dial("Wave speed", "m/s", (x, p) => sound.stringWave(x, p.gramsPerMetre).speed),
    "superposition-and-beats": () => dial("Peaks per second", "Hz", (x, p) => sound.beatReading(p.lowerHz, p.lowerHz + x).rate),
    "standing-waves-on-a-string": () => stepped("Frequency", "Hz", (x, p) => sound.stringMode(p.fundamentalHz, 0, x).frequency),
    "fourier-overtones-and-timbre": () => dial("Sum at the cursor", "", (x, p) => p.fixed + x / 100),
    "air-columns-and-pipes": () => dial("Fundamental", "Hz", (x, p) => sound.pipeMode(p.speedMps, x, true, 1).frequency),
    "doppler-shift-of-sound": () => dial("Observed pitch", "Hz", (x, p) => sound.movingSource(x, p.sourceHz).pitch),
    "two-slit-interference": () => dial("Fringe pitch", "mm", (x, p) => slit.slitReading(x, p.lambdaNm, p.distanceM, 0).pitchMm),
    "grating-spectrum": () => dial("First-order angle", "°", (x, p) => {
      const angle = slit.gratingAngle(1, p.lambdaNm, x);
      return angle === null ? [null, "No first order"] : slit.toDegrees(angle);
    }),
    "refraction-and-snell": () => dial("Refracted angle", "°", (x, p) => {
      const s = glass.snellReading(x, p.n1, p.n2);
      return s.totalInternalReflection ? [null, "Total internal reflection"] : s.refractedDeg;
    }),
    "thin-lens-focus": () => dial("Image distance", "cm", (x, p) => {
      const s = glass.thinLensReading(x, p.focalCm);
      return [s.imageCm, s.imageType];
    }),
    "eye-and-camera-focus": () => dial("Focus error", "mm", (x, p) =>
      glass.eyeFocusReading(x, p.caseMode, p.farPointM, p.nearPointM, p.targetNearM).focusErrorMm),
    "dispersion-and-rainbow": () => dial("Signed exit angle", "°", (x, p) => glass.rainbowReading(x, p.n, p.reflections).signedExitDeg),
    "force-balance-and-moments": (_, i) => i === 0
      ? dial("Right support", "kN", (x, p) => frames.forceBalanceReadings(x, p.W, p.L).rightKN)
      : dial("Left support", "kN", (x, p) => frames.forceBalanceReadings(x, p.W, p.L).leftKN),
    "truss-tension-and-compression": (_, i) => i === 0
      ? dial("Tie pull", "kN", (x, p) => frames.trussReadings(x, p.W).tiePullKN)
      : dial("Rafter push", "kN", (x, p) => frames.trussReadings(x, p.W).rafterPushKN),
    "beam-bending-stress": (_, i) => i === 0
      ? dial("Stress", "MPa", (x, p) => frames.beamReadings(x, p.width, p.P, p.L, p.Y).stressMPa)
      : dial("Sag", "mm", (x, p) => frames.beamReadings(x, p.width, p.P, p.L, p.Y).sagMm),
    "column-buckling": () => dial("Buckling force", "N", (x, p) => frames.columnReadings(x, p.Y, p.width, p.thick, p.strength).bowN),
    "arch-and-cable-thrust": () => dial("Sideways push", "kN", (x, p) => frames.archReadings(x, p.w, p.L).thrustKN),
    "bridge-load-path": (_, i) => i === 0
      ? dial("Cable pull", "MN", (x, p) => frames.bridgeReadings(x, p.w, p.L, p.area).cablePullMN)
      : dial("Stress", "MPa", (x, p) => frames.bridgeReadings(x, p.w, p.L, p.area).wireStressMPa),
    "cache-locality": () => stepped("Cache misses", "", (x, p) => cache.simulateCacheGrid({ ...p, tileRows: x }).misses),
  };
  return instruments;
}
