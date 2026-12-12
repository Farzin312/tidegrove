import { TEETH, type WorkshopTrace } from "@/contracts/workshop";

export const DRUM = 14;
export const RUN_SECONDS = 1.4;

function pitchRadius(teeth: number) {
  return teeth * 3;
}

/** A tooth faces right at zero. Rotate its mate half a pitch to present a gap. */
export function wheelPath(teeth: number) {
  const radius = pitchRadius(teeth);
  const point = (pitch: number, depth: number) => {
    const angle = pitch * 2 * Math.PI / teeth;
    const r = radius + depth;
    return [(r * Math.cos(angle)).toFixed(2), (r * Math.sin(angle)).toFixed(2)].join(",");
  };
  return "M" + Array.from({ length: teeth }, (_, i) =>
    [point(i - .33, -6.5), point(i - .16, 5.5), point(i + .16, 5.5), point(i + .33, -6.5)].join(" ")
  ).join(" ") + "Z";
}

/** Play fast trains in slow motion. Use tooth counts for the rotations because
 * the server rounds intermediate rpm. The output drum winds counterclockwise. */
export function transmission(trace: WorkshopTrace) {
  const pairs = trace.steps.map(step => step.replace(/^×/, "").split("/").map(Number));
  if (!pairs.length || pairs.some(pair => pair.length !== 2 ||
      pair.some(teeth => !TEETH.some(size => size === teeth)))) return null;
  let rpm = trace.values[0] * (pairs.length % 2 ? 1 : -1);
  let left = 0;
  const shafts = pairs.map(([driver, follower]) => {
    const a = pitchRadius(driver);
    const b = pitchRadius(follower);
    const input = { teeth: driver, radius: a, x: left + a, rpm };
    rpm *= -driver / follower;
    const output = { teeth: follower, radius: b, x: input.x + a + b, rpm };
    left = output.x + b + 34;
    return { input, output };
  });
  const fastest = Math.max(...shafts.map(({ input, output }) => Math.max(Math.abs(input.rpm), Math.abs(output.rpm))));
  const seconds = Math.min(RUN_SECONDS, 60 / fastest);
  const lift = -rpm * seconds / 60 * 2 * Math.PI * DRUM;
  return { shafts, lift, seconds, guide: left + 44 };
}

/** Web submissions can have blank lines at the ends even though the
 * interpreter trims them before execution. Keep the readings aligned. */
export function signalFrames(trace: WorkshopTrace) {
  const commands = trace.steps.filter(Boolean);
  return trace.values.map((value, i) => ({
    value,
    command: i === 0 ? "Input" : commands[i - 1]?.replace(/\s+/g, " "),
    delay: (i * 1050 / Math.max(1, trace.values.length - 1)) / 1000,
  }));
}
