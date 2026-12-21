import { describe, expect, it } from "vitest";
import { claimsOn } from "./claims";

const SPONSOR = "GSPONSOR";

describe("claimsOn", () => {
  it("counts only transactions the sponsor sent on that day", () => {
    const records = [
      { source_account: SPONSOR, created_at: "2026-12-22T00:05:00Z" },
      { source_account: SPONSOR, created_at: "2026-12-22T13:00:00Z" },
      // Sent to the sponsor by someone else, such as a top-up: not a claim
      { source_account: "GOTHER", created_at: "2026-12-22T14:00:00Z" },
      { source_account: SPONSOR, created_at: "2026-12-21T23:59:00Z" },
    ];
    expect(claimsOn(records, SPONSOR, "2026-12-22")).toBe(2);
    expect(claimsOn(records, SPONSOR, "2026-12-21")).toBe(1);
  });
});
