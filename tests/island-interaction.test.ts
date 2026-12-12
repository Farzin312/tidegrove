import { describe, expect, it } from "vitest";
import { islandInteraction, plantPrompt, realmAt } from "../src/contracts/island-interaction";

describe("Island map and proximity controls", () => {
  it("waits for a deliberate action before displaying a note on the island", () => {
    const idea = { title: "Private journal entry", privacy: { clientReadable: false }, authorship: "human" } as const;
    expect(plantPrompt(idea)).toBe("Open a private idea");
    const shared = { ...idea, privacy: { clientReadable: true } };
    expect(plantPrompt(shared)).toBe("Read this idea");
    expect(plantPrompt({ ...shared, authorship: "ai_provisional" })).toBe("Review an AI suggestion");
  });

  it("gives priority to the cottage threshold and the bark only in reach", () => {
    expect(islandInteraction(1, 0.2, 1, 2, 0.35)).toBe("cottage");
    expect(islandInteraction(2, 0.2, 1, 2, 0.35)).toBe("tree");
    expect(islandInteraction(2, 0.9, 2.67, 1.93, 0.33)).toBe("spirit");
    expect(islandInteraction(2, 0.9, 2.67, 1.93, 3)).toBe("station");
    expect(islandInteraction(2, 0.9, 2.67, 2.82, 3)).toBe("idea");
    expect(islandInteraction(2, 1, 3.21, 4.21, 2.81)).toBeNull();
  });

  it("offers the chosen destination on arrival, then returns to distance on manual input", () => {
    expect(islandInteraction(2, 0.9, 2.67, 1.93, 0.33, true)).toBe("station");
    expect(islandInteraction(2, 0.9, 2.67, 1.93, 0.33, false)).toBe("spirit");
    expect(islandInteraction(2, 0.9, 2.67, 4.21, 0.33, true)).toBe("spirit");
  });

  it("keeps Barnaby in reach at the lantern landing", () => {
    expect(islandInteraction(11, 12, 10, 4.074, 8)).toBe("station");
    expect(realmAt(0, 15.4)).toBe("lantern_pier");
    expect(realmAt(0.7, 16.3)).toBe("lantern_pier");
  });

  it("distinguishes walking into the plaza from starting a walk there", () => {
    expect(realmAt(-0.35, 5.65)).toBe("meadow_hearth");
    expect(realmAt(2.1, 5)).toBe("meadow_hearth");
    expect(realmAt(6.6, 4.2)).toBe("crossroads");
    expect(realmAt(4, 5.2, "crossroads")).toBe("crossroads");
    expect(realmAt(3, 5.2, "crossroads")).toBe("meadow_hearth");
  });
});
