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
  let level = 0, slow = 0, smooth = 0, warmup = 3;
  const size = (width: number, height: number, density: number) => {
    const native = Math.min(density, lowPower ? 1.5 : 2);
    const cap = Math.sqrt((lowPower ? 2_400_000 : 4_200_000) / (width * height));
    // Trim supersampling before sacrificing fine geometry on a standard display.
    const base = Math.min(native, cap);
    return base <= 1 ? base * [1, 0.85, 0.7][level] : Math.min(base, [2, 1.35, 1][level]);
  };
  const sample = (seconds: number) => {
    if (warmup > 0) { warmup--; return false; }
    // Discount isolated delays such as shader compilation and opening a drawer.
    slow = Math.max(0, slow + (seconds > 0.045 ? Math.min(0.2, seconds) : -0.08));
    smooth = seconds < 0.029 ? smooth + seconds : Math.max(0, smooth - 0.25);
    if (level < 2 && slow >= 1.1) level++;
    else if (level > 0 && smooth >= 8) level--;
    else return false;
    warmup = 3;
    slow = smooth = 0;
    return true;
  };
  return { sample, size };
}
