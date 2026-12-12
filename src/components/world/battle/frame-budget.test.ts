import { describe, expect, it } from "vitest";
import { battleBudget, softwareRenderer } from "./frame-budget";

describe("Arena frame budget", () => {
  it("recognizes software renderers and leaves hardware and hidden devices alone", () => {
    for (const name of ["ANGLE (Google, Vulkan 1.3 (SwiftShader Device))", "llvmpipe (LLVM)", "Microsoft Basic Render Driver"]) {
      expect(softwareRenderer(name)).toBe(true);
    }
    for (const name of ["", "WebKit WebGL", "ANGLE Metal Renderer: Apple M3", "Mesa Intel Graphics"]) {
      expect(softwareRenderer(name)).toBe(false);
    }
  });
  it("retains smooth 30 and 60 Hz scenes through isolated interruptions", () => {
    const frame = battleBudget();
    for (let i = 0; i < 300; i++) {
      expect(frame(i % 100 === 0 ? 2 : i % 2 ? 1 / 30 : 1 / 60, true)).toBe("keep");
    }
  });
  it("lowers resolution twice under sustained load before considering the painted view", () => {
    const frame = battleBudget();
    const changes = Array.from({ length: 200 }, () => frame(0.05, true)).filter(next => next !== "keep");
    expect(changes).toEqual(["lighter", "economy"]);
  });
  it("responds to repeated frames over 250ms and keeps the model without a deadline", () => {
    const frame = battleBudget();
    expect(frame(0.42, true)).toBe("keep");
    expect(frame(0.31, true)).toBe("economy");
    expect(frame(0.36, true)).toBe("keep");
    expect(frame(0.36, true)).toBe("keep");
    expect(frame(0.36, true)).toBe("still");
    const practice = battleBudget();
    for (let i = 0; i < 20; i++) expect(practice(0.4, false)).not.toBe("still");
  });
});
