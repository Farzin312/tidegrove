import { expect, it } from "vitest";
import { returnPath } from "@/app/return-path";

it("returns teachers and players to the requested Adventure page after sign-in", () => {
  expect(returnPath("/world", "#starfall/books")).toBe("/world#starfall/books");
  expect(returnPath("/world", "#starfall/desk/sky/experiment")).toBe("/world#starfall/desk/sky/experiment");
  expect(returnPath("/world#starfall/books", "#starfall")).toBe("/world#starfall/books");
  expect(returnPath("/gate", "#starfall")).toBe("/gate");
  expect(returnPath("/world", "#other")).toBe("/world");
});

it("falls back to the island on external destinations and sign-in loops", () => {
  for (const path of ["https://example.test", "//example.test", "/\\example.test", "/login#now", "/here/../register", "/login?a=1"]) {
    expect(returnPath(path)).toBe("/world");
  }
});
