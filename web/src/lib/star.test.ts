import { expect, it } from "vitest";
import { starStage } from "./star";

it.each([
  [0n, 0, 0],
  [6000000n, 1, 1],
  [1_3500000n, 2, 2],
  [1_7500000n, 3, 2],
  [2_0000000n, 4, 3],
  [9_0000000n, 40, 3],
])("savings of %s after %i round-ups give stage %i", (value, roundUps, stage) => {
  expect(starStage(value, roundUps)).toBe(stage);
});

it("goes back to stage 0 when everything is withdrawn, also if an invisible trace is left", () => {
  expect(starStage(0n, 7)).toBe(0);
  expect(starStage(800n, 7)).toBe(0);
});
