/** Several software backends accept a hardware preference but stall for seconds on the first draw. */
export function softwareRenderer(name: string) {
  return /swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render driver|\bwarp\b/i.test(name);
}

/** Reduce reflection and raster costs first. A stalled arena must never hold up a timed answer. */
export function battleBudget() {
  let tier = 0;
  let slowSeconds = 0;
  let stalls = 0;
  return (elapsed: number, timed: boolean) => {
    // Isolated pauses (tab switches, loading one effect) should not discard the scene.
    stalls = elapsed >= 0.15 ? stalls + 1 : Math.max(0, stalls - 2);
    slowSeconds = Math.max(0, slowSeconds + (elapsed > 0.035 ? Math.min(elapsed, 0.25) : -0.06));
    if (stalls >= 5 && timed) return "still";
    if (stalls >= 2 && tier < 2) {
      tier = 2;
      slowSeconds = 0;
      return "economy";
    }
    if (tier < 2 && slowSeconds >= 2.4) {
      slowSeconds = 0;
      return ++tier === 1 ? "lighter" : "economy";
    }
    return "keep";
  };
}
