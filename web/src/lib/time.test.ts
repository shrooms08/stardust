import { expect, it } from "vitest";
import { formatTime, greeting } from "./time";

it("writes times like 21 Dec, 09:40", () => {
  expect(formatTime(new Date(2026, 11, 21, 9, 40).toISOString())).toBe("21 Dec, 09:40");
});

it.each([
  [4, "Good evening"],
  [5, "Good morning"],
  [12, "Good afternoon"],
  [18, "Good evening"],
])("at %i o'clock says %s", (hour, text) => {
  expect(greeting(new Date(2026, 0, 1, hour))).toBe(text);
});
