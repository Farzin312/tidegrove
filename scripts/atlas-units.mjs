// The Atlas also uses the unit field for counts, multipliers and format
// labels. Those describe the kind of answer, not a physical unit.
const answerLabels = new Set(["1", "(no unit)", "dimensionless", "integer value", "times", "x", "×",
  "count", "counts", "units", "model units", "value units", "ratio", "fold", "sigma", "decades"]);
const unitNames = {
  m: "metres?|meters?", mm: "millimetres?|millimeters?", cm: "centimetres?|centimeters?",
  km: "kilometres?|kilometers?", nm: "nanometres?|nanometers?", "µm": "micrometres?|micrometers?|microns?",
  s: "seconds?", ms: "milliseconds?", "µs": "microseconds?", ns: "nanoseconds?", ps: "picoseconds?",
  K: "kelvins?", "°C": "celsius", V: "volts?", mV: "millivolts?", A: "amps?|amperes?", mA: "milliamps?|milliamperes?",
  W: "watts?", kW: "kilowatts?", MW: "megawatts?", J: "joules?", kJ: "kilojoules?", MJ: "megajoules?",
  eV: "electronvolts?", N: "newtons?", kN: "kilonewtons?", Pa: "pascals?", kPa: "kilopascals?",
  Hz: "hertz", kHz: "kilohertz", MHz: "megahertz", GHz: "gigahertz",
  "Ω": "ohms?", "kΩ": "kilohms?|kiloohms?", "mΩ": "milliohms?",
  B: "bytes?", KB: "kilobytes?", KiB: "kibibytes?", MB: "megabytes?", MiB: "mebibytes?",
  bits: "bits?", bit: "bits?", bytes: "bytes?", cycles: "cycles?", "%": "percent(?:age)?",
  rad: "radians?", deg: "degrees?|°", "°": "degrees?", kg: "kilograms?", g: "grams?", mol: "moles?",
  h: "hours?", min: "minutes?", mag: "magnitudes?", trillion: "trillions?", pc: "parsecs?", yr: "years?", "N m": "newton[ -]met(?:er|re)s?", "m/s": "met(?:er|re)s? per second",
};

// Require a unit token. A metre is not implied by "time", "mm" or "m/s".
function mentions(prompt, unit) {
  const symbol = unit.replaceAll("μ", "µ").replaceAll("^-3", "⁻³").replaceAll("^2", "²");
  if (!unit || answerLabels.has(unit)) return true;
  if (symbol === "$" && prompt.includes("$")) return true;
  const escaped = symbol.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (new RegExp("(?<![\\p{L}_/])" + escaped + "(?![\\p{L}\\p{N}_/])", "u").test(prompt.replaceAll("μ", "µ"))) return true;
  const names = unitNames[symbol];
  return names && new RegExp("\\b(?:" + names + ")\\b", "i").test(prompt);
}

export function formatNumericPrompt(prompt, rawUnit) {
  const unit = rawUnit?.trim();
  if (!unit || mentions(prompt, unit)) return prompt;
  if (unit === "in decimal") return prompt + " Give the value in decimal.";
  const display = { "N s": "N·s", "N m": "N·m", "kg m/s": "kg·m/s", "°": "degrees", "%": "percent" };
  return prompt + " (Answer in " + (display[unit] ?? unit) + ".)";
}
