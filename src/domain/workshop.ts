import { runProgram, simulateGears, traceDesign, type Blueprint } from "@/contracts/workshop";
import type { StarQuestion } from "./star-questions";

export function workshopQuestion(topic: "gears" | "program", turn: number, seed: number): StarQuestion {
  const factor = 2 + seed % 2;
  const offset = 1 + Math.floor(seed / 2) % 7;
  const phase = (turn - 1) % 4;
  if (topic === "gears") {
    const driver = 12 * factor;
    const rpm = 12 * (offset + 1);
    const wheels = [[12, driver], [driver, 12], [12, driver, 12, 24], [driver, 12, 24, 12]][phase];
    const shafts = wheels.length / 2;
    const answer = wheels.join(",");
    const target = simulateGears({ kind: "gears", rpm, target: 0, shafts }, answer).output;
    return {
      prompt: `Drive the sluice at ${target} rpm from a ${rpm} rpm mill. Choose tooth counts for ${shafts === 1 ? "one gear pair" : "two pairs in series"}.`,
      choices: [], answer, interaction: { kind: "gears", rpm, target, shafts },
      hint: "Each pair multiplies speed by driver teeth ÷ follower teeth. A larger follower turns more slowly.",
      explanation: `One design: ${wheels[0]}/${wheels[1]}${shafts === 2 ? " × " + wheels[2] + "/" + wheels[3] : ""} times ${rpm} rpm gives ${target} rpm.`,
    };
  }

  const tasks = [
    [`Double each light reading, then add ${offset}.`, `mul 2\nadd ${offset}`],
    [`Remove a sensor bias of ${offset}, then amplify by ${factor}.`, `sub ${offset}\nmul ${factor}`],
    [`Subtract ${offset} from each reading, but never return a value below zero.`, `sub ${offset}\nmax 0`],
    [`Advance ${offset} ${offset === 1 ? "place" : "places"} around a dial marked 0 to ${factor + 2}. Wrap back to 0 after ${factor + 2}.`, `add ${offset}\nmod ${factor + 3}`],
  ];
  const [prompt, answer] = tasks[phase];
  const examples = [0, 4, 11].map(input => ({ input, target: runProgram(answer, input, 3).output }));
  return {
    prompt, choices: [], answer, interaction: { kind: "program", examples, limit: 3 },
    hint: "Use one instruction per line. The output of one step becomes the input to the next.",
    explanation: "One working program: " + answer.replace("\n", " → ") + ". Tested on all readings from 0 to 31.",
  };
}

/** Keep the displayed run and the grader on the very same counterexample. */
export function evaluateDesign(blueprint: Blueprint, reference: string, design: string) {
  if (blueprint.kind === "gears") {
    const { output } = simulateGears(blueprint, design);
    const advice = Math.abs(output - blueprint.target) < 1e-8 ? undefined : `Your gears produced ${Number(output.toFixed(3))} rpm instead of ${blueprint.target}.`;
    return { advice, trace: traceDesign(blueprint, design) };
  }
  for (let input = 0; input <= 31; input++) {
    const expected = runProgram(reference, input, blueprint.limit).output;
    const actual = runProgram(design, input, blueprint.limit).output;
    if (expected !== actual) return {
      advice: `At input ${input}, your program returned ${actual} instead of ${expected}.`,
      trace: traceDesign(blueprint, design, input),
    };
  }
  return { advice: undefined, trace: traceDesign(blueprint, design) };
}

export function buildFailure(blueprint: Blueprint, reference: string, design: string) {
  return evaluateDesign(blueprint, reference, design).advice ?? null;
}
