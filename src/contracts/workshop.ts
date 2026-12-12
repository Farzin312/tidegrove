export type Blueprint =
  | { kind: "gears"; rpm: number; target: number; shafts: number }
  | { kind: "program"; examples: { input: number; target: number }[]; limit: number };

export const TEETH = [12, 18, 24, 36] as const;

export type TreeGrowth = { leaves: number; blooms: number; fruit: number; compass: boolean };
export type Beacon = { tree?: TreeGrowth; crown?: import("./remembering-tree").CrownMap; skiff?: { wheel: boolean; relay: boolean }; ratio: number; readings: number[] };

/** One sample per channel marker. Only the output reaches the island renderer. */
export function beaconFor(designs?: Partial<Record<Blueprint["kind"], string>>): Beacon {
  const ratio = designs?.gears ? simulateGears({
    kind: "gears", rpm: 1, shafts: designs.gears.split(",").length / 2, target: 1,
  }, designs.gears).output : 1;
  const program = designs?.program;
  const readings = program ? Array.from({ length: 9 }, (_, i) => runProgram(program, Math.min(i * 4, 31), 3).output) : [];
  return { ratio, readings };
}

export type WorkshopTrace = { kind: "gears" | "program"; values: number[]; steps: string[] };

/** Replay the learner's own design, including alternative valid solutions. */
export function traceDesign(plan: Blueprint, design: string, sample?: number): WorkshopTrace {
  if (plan.kind === "program") {
    const { trace } = runProgram(design, sample ?? plan.examples[1]?.input ?? 0, plan.limit);
    return { kind: plan.kind, values: trace, steps: design.trim().split(/\r?\n/).map(step => step.trim()) };
  }
  const { speeds } = simulateGears(plan, design);
  const teeth = design.split(",");
  return {
    kind: plan.kind, values: speeds.map(speed => Number(speed.toFixed(3))),
    steps: speeds.slice(1).map((_, i) => "× " + teeth[2 * i] + "/" + teeth[2 * i + 1]),
  };
}

export function simulateGears(blueprint: Extract<Blueprint, { kind: "gears" }>, design: string) {
  const wheels = design.split(",").map(Number);
  if (wheels.length !== blueprint.shafts * 2 || wheels.some(teeth => !TEETH.some(size => size === teeth))) {
    throw new Error("Choose a driver and follower for every pair.");
  }
  const speeds = [blueprint.rpm];
  for (let index = 0; index < wheels.length; index += 2) {
    speeds.push(speeds.at(-1)! * wheels[index] / wheels[index + 1]);
  }
  return { speeds, output: speeds.at(-1)! };
}

export const INSTRUCTIONS = ["add", "sub", "mul", "mod", "max"] as const;

export function runProgram(source: string, input: number, limit: number) {
  const lines = source.trim().split(/\r?\n/);
  if (!source.trim() || lines.length > limit || source.length > 256) throw new Error("Write 1 to " + limit + " instructions.");
  const trace = [input];
  for (const [index, line] of lines.entries()) {
    const instruction = /^(add|sub|mul|mod|max)\s+(\d{1,2})$/.exec(line.trim().toLowerCase());
    if (!instruction) throw new Error("Line " + (index + 1) + ": use a command and a number from 0 to 99.");
    const operand = Number(instruction[2]);
    const value = trace.at(-1)!;
    switch (instruction[1]) {
      case "add": trace.push(value + operand); break;
      case "sub": trace.push(value - operand); break;
      case "mul": trace.push(value * operand); break;
      case "max": trace.push(Math.max(value, operand)); break;
      case "mod":
        if (!operand) throw new Error("The divisor must be positive.");
        trace.push(((value % operand) + operand) % operand);
        break;
    }
  }
  return { trace, output: trace.at(-1)! };
}
