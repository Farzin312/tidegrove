import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TEETH, traceDesign, type WorkshopTrace } from "@/contracts/workshop";
import { WorkshopRun } from "./WorkshopRun";
import { DRUM, signalFrames, transmission, wheelPath } from "./workshop-motion";

const gears = (wheels: number[]) => traceDesign({
  kind: "gears", shafts: wheels.length / 2, rpm: 48, target: 24,
}, wheels.join(","));

const program = (source: string) => traceDesign({
  kind: "program", examples: [{ input: 0, target: 0 }, { input: 4, target: 4 }], limit: 3,
}, source);

const render = (trace: WorkshopTrace, correct: boolean, quiet = false) =>
  renderToStaticMarkup(createElement(WorkshopRun, { trace, correct, quiet }));

describe("mill transmission", () => {
  it("meshes every supported tooth count and turns both linked pulleys together", () => {
    for (const a of TEETH) {
      expect(wheelPath(a).match(/,/g)).toHaveLength(a * 4);
      for (const b of TEETH) {
        const trace = gears([a, b, 18, 24]);
        const { shafts, seconds, lift } = transmission(trace)!;
        for (const [i, { input, output }] of shafts.entries()) {
          expect(output.x - input.x).toBe(input.radius + output.radius);
          expect(output.rpm * output.teeth).toBeCloseTo(-input.rpm * input.teeth);
          expect(Math.abs(output.rpm)).toBeCloseTo(trace.values[i + 1], 3);
        }
        expect(shafts[1].input.rpm).toBe(shafts[0].output.rpm);
        expect(lift).toBeCloseTo(-shafts[1].output.rpm * seconds / 60 * 2 * Math.PI * DRUM);
        expect(lift).toBeGreaterThan(0);
        expect(lift).toBeLessThan(89);
      }
    }
  });

  it("reverses the driver for one pair and shows the submitted ratio even on a miss", () => {
    const trace = gears([12, 36]);
    const { shafts, lift } = transmission(trace)!;
    expect(shafts[0].output.rpm).toBe(-16);
    expect(lift).toBeLessThan(transmission(gears([12, 24]))!.lift);
    const html = render(trace, false, true);
    expect(html).toContain('class="battle-stage sf-workshop-run"');
    expect(html).toContain('data-quiet="true"');
    expect(html).toContain("48. × 12/36, 16. Design needs adjustment.");
  });
});

describe("tower signal", () => {
  it("pairs each real reading with its instruction in order, including repeated and negative values", () => {
    const trace = program("\n sub   6\r\nmax 0\nMUL 9\n");
    expect(signalFrames(trace)).toEqual([
      { value: 4, command: "Input", delay: 0 },
      { value: -2, command: "sub 6", delay: .35 },
      { value: 0, command: "max 0", delay: .7 },
      { value: 0, command: "MUL 9", delay: 1.05 },
    ]);
  });

  it("keeps the output visible but withholds transmission when the sample alone matches", () => {
    const trace = program("max 4");
    const incorrect = render(trace, false);
    expect(incorrect.match(/>4<\/text>/g)).toHaveLength(2);
    expect(incorrect).toContain(">max 4</text>");
    expect(incorrect).not.toContain("sf-tower-beam");
    expect(render(trace, true, true)).toContain("sf-tower-beam");
  });
});
