import { seededUnit } from "./story-atmosphere-catalog";

// Visible strips of water measured on the uncropped artwork, in percent.
// Keep a margin from the banks, figures, boats, furniture and reflections of solid objects.
type Strip = readonly [left: number, right: number, top: number, bottom: number];
export const waterAreas: Record<string, readonly Strip[]> = {
  pier: [[59, 68, 45, 53], [1, 29, 49, 68], [71, 99, 54, 72], [86, 99, 73, 91]],
  answer: [[1, 28, 50, 69], [72, 99, 51, 72], [86, 99, 73, 90]],
  underpier: [[47, 61, 65, 83], [65, 75, 66, 73], [81, 90, 82, 91]],
  "places/ford": [[23, 32, 68, 76], [66, 79, 70, 77], [10, 18, 55, 61]],
  "places/clock": [[48, 57, 65, 78], [38, 53, 82, 98], [56, 66, 91, 98]],
  "places/cistern": [[34, 56, 63, 73], [30, 42, 75, 82]],
  "places/homecoming": [[1, 21, 54, 70], [74, 99, 58, 65]],
  "places/island": [[94, 100, 47, 67], [1, 6, 65, 90], [75, 99, 96, 100]],
  "shores/dawn": [[45, 56, 72, 86], [34, 67, 87, 99]],
  "realms/scales": [[11, 29, 51, 56], [67, 77, 47, 54]],
  "realms/houses": [[59, 74, 37, 44], [1, 29, 44, 56], [71, 98, 44, 63], [44, 70, 72, 79]],
  "realms/kittens": [[29, 40, 40, 46], [64, 74, 39, 46], [78, 84, 41, 49]],
  "realms/shallows": [[72, 99, 45, 54], [5, 39, 63, 74], [83, 99, 56, 77], [59, 87, 84, 94]],
  "realms/fiddle": [[15, 27, 38, 43], [68, 76, 64, 68], [83, 92, 65, 69]],
  "realms/market": [[1, 7, 58, 72], [8, 27, 55, 59], [2, 7, 76, 83]],
};

/** A broken crest moves towards the viewer. Nearer ripples grow wider and travel further.
 * Leave room inside the strip for the curve, rounded ends and animated displacement. */
export function ripple(scene: string, i: number) {
  const areas = waterAreas[scene];
  const [left, right, top, bottom] = areas[i % areas.length];
  const unit = (n: number) => seededUnit(scene, i, n);
  const depth = 0.13 + 0.74 * unit(1);
  const length = Math.min((right - left) * 3.5, 10 + depth * 21 + unit(2) * 12);
  const dx = Math.min(length * 0.25, 7);
  const x = left * 6 + 2 + unit(3) * ((right - left) * 6 - length - dx - 4);
  const y = top * 4 + 3 + depth * ((bottom - top) * 4 - 9);
  const dy = 1 + 2 * depth;
  const path = "M" + x + " " + y + " q" + length / 4 + " " + -dy + " " + length / 2 + " 0 t" + length / 2 + " 0";
  return { path, x, y, dx, dy, length, delay: unit(4), speed: 0.68 + unit(5) * 0.47 };
}
