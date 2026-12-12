import { readNumber } from "./numeric-entry";

/** Each tick has a real reading taken at export. In the final case the
 * instrument is covered and no series is sent. */
export interface Gauge {
  title: string;
  unit: string;
  series: (number | null)[];
  caption?: string[];
  discrete?: boolean;
}
export interface LabDial {
  name: string;
  min: number;
  step: number;
  count: number;
  unit: string;
  gauge?: Gauge;
}

export type LabStage = {
  id: string;
  label: string;
  prompt: string;
  context?: string;
} & (
  | { control: LabDial; choices?: never }
  | { choices: string[]; control?: never }
);

export interface LabResult {
  correct: boolean;
  message: string;
}

export function dialReading(control: LabDial, tick: number) {
  return Number((control.min + control.step * tick).toFixed(9));
}

export function dialTick(control: LabDial, value: number) {
  if (!Number.isFinite(value)) return null;
  const tick = Math.round((value - control.min) / control.step);
  if (tick < 0 || tick > control.count || Math.abs(dialReading(control, tick) - value) > Math.abs(value) * Number.EPSILON * 4) return null;
  return tick;
}

export function asTick(control: LabDial, raw: string) {
  const value = readNumber(raw);
  return value === null ? null : dialTick(control, value);
}
