/** Split slow frames into bounded physics steps. A stall can cost at most
 * four steps, so waking a suspended page never advances a whole journey. */
export function islandFrame(seconds: number) {
  const dt = Math.min(0.2, Math.max(0, seconds));
  const steps = Math.max(1, Math.ceil(dt / 0.05));
  return { dt, steps, step: dt / steps };
}

/** Preserve the device's native detail when it can keep up. On slower
 * displays change the drawing buffer, never the CSS size or ray coordinates. */
export function islandResolution(lowPower: boolean) {
  let level = 0, smooth = 0, warmup = 3;
  let elapsed = 0, longest = 0, frames = 0;
  const size = (width: number, height: number, density: number) => {
    const native = Math.min(density, lowPower ? 1.5 : 2);
    const cap = Math.sqrt((lowPower ? 2_400_000 : 4_200_000) / (width * height));
    // Scale the capped density too, so every step saves pixels even at 125% zoom.
    const base = Math.min(native, cap);
    return Math.min(base * [1, 0.85, 0.7][level], [2, 1.35, 1][level]);
  };
  const sample = (seconds: number) => {
    if (warmup > 0) { warmup--; return false; }
    // Discount one isolated pause (e.g. shader compilation) per second of
    // samples, but let repeated stalls count even at very low frame rates.
    const span = Math.min(seconds, 0.2);
    elapsed += span;
    longest = Math.max(longest, span);
    frames++;
    const measured = elapsed - longest;
    if (measured < 1) return false;
    const average = measured / (frames - 1);
    smooth = average < 0.029 ? smooth + measured : 0;
    elapsed = longest = frames = 0;
    if (level < 2 && average > 0.045) level++;
    else if (level > 0 && smooth >= 8) level--;
    else return false;
    warmup = 3;
    smooth = 0;
    return true;
  };
  return { sample, size };
}
