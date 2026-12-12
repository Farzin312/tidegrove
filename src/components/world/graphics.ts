/** Device-local preferences. Do not send hardware hints to the server or tie them to a save. */
export const graphicsKey = "asterweave.graphics.v1";
export const modes = { auto: "Automatic", light: "Light 3D", full: "Detailed 3D", paper: "Illustrated" };
export type Graphics = keyof typeof modes;
type Hints = { cores?: number; memory?: number; narrow?: boolean; coarse?: boolean; saveData?: boolean };

export function graphicsMode(value: string | null): Graphics {
  return value && Object.hasOwn(modes, value) ? value as Graphics : "auto";
}

export function chooseGraphics(mode: Graphics, hints: Hints) {
  if (mode !== "auto") return mode;
  if ((hints.memory && hints.memory <= 2) || (hints.cores && hints.cores <= 2)) return "paper";
  if (hints.narrow || hints.coarse || hints.saveData || (hints.memory && hints.memory <= 4)
    || (hints.cores && hints.cores <= 4)) return "light";
  return "full";
}

let temporary: Graphics | undefined;
export function setGraphics(value: Graphics) {
  temporary = value;
  try { localStorage.setItem(graphicsKey, value); } catch { /* Use the in-memory setting. */ }
}

export function savedGraphics(): Graphics {
  if (temporary) return temporary;
  try { return graphicsMode(localStorage.getItem(graphicsKey)); } catch { return "auto"; }
}

export function graphics(mode = savedGraphics()) {
  if (typeof window === "undefined") return "full";
  const device = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return chooseGraphics(mode, {
    memory: device.deviceMemory, cores: device.hardwareConcurrency, saveData: device.connection?.saveData,
    narrow: window.innerWidth < 760, coarse: window.matchMedia?.("(pointer: coarse)").matches,
  });
}
