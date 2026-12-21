import { expect, it } from "vitest";
import { RateLimiter } from "./rate-limit";

it("allows the limit per visitor and window, then resets", () => {
  let now = 0;
  const limiter = new RateLimiter(2, 1000, () => now);
  expect([limiter.allow("a"), limiter.allow("a"), limiter.allow("a")]).toEqual([true, true, false]);
  expect(limiter.allow("b")).toBe(true);
  now = 1000;
  expect(limiter.allow("a")).toBe(true);
});
