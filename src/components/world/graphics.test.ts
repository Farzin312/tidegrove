import { expect, it } from "vitest";
import { chooseGraphics, graphicsMode } from "./graphics";
import { islandResolution } from "./island-frame";

it("keeps hardware selection local and gives the player final say", () => {
  expect(graphicsMode("constructor")).toBe("auto");
  expect(chooseGraphics("auto", { cores: 2 })).toBe("paper");
  expect(chooseGraphics("auto", { cores: 8, memory: 2 })).toBe("paper");
  for (const hints of [{ cores: 4 }, { memory: 4 }, { coarse: true }, { narrow: true }, { saveData: true }]) {
    expect(chooseGraphics("auto", hints)).toBe("light");
    expect(chooseGraphics("full", hints)).toBe("full");
  }
  expect(chooseGraphics("auto", {})).toBe("full");
  expect(chooseGraphics("paper", { cores: 16 })).toBe("paper");
});

it("reduces raster work on struggling 1x displays without reacting to a single pause", () => {
  const budget = islandResolution(false);
  expect(budget.size(1600, 900, 1)).toBe(1);
  for (let n = 0; n < 30; n++) budget.sample(1 / 60);
  budget.sample(2);
  expect(budget.size(1600, 900, 1)).toBe(1);
  for (let n = 0; n < 70; n++) budget.sample(0.08);
  expect(budget.size(1600, 900, 1)).toBeLessThan(0.85);
  for (let n = 0; n < 1100; n++) budget.sample(1 / 60);
  expect(budget.size(1600, 900, 1)).toBe(1);
});
