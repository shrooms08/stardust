import { describe, expect, it } from "vitest";
import {
  contractErrorCode,
  explainAmountProblem,
  explainError,
  explainSaveStatus,
  explainSignInError,
  explainTestDollars,
  isOutcomeUnknown,
  isWithdrawRefused,
  testDollarsArrived,
} from "./messages";

const simulationError = (code: number) =>
  new Error(
    `Simulation failed: HostError: Error(Contract, #${code})\n\nEvent log (newest first):\n   0: ` +
      `[Failed Diagnostic Event] data:["failing with contract error", ${code}]\n   1: Error(Contract, #13)`,
  );

describe("contractErrorCode", () => {
  it("takes the outermost error, not one from a nested contract", () => {
    expect(contractErrorCode(simulationError(5))).toBe(5);
  });

  it("looks through wrapped errors", () => {
    expect(contractErrorCode(new Error("wrapped", { cause: simulationError(7) }))).toBe(7);
  });

  it("ignores codes that belong to other contracts", () => {
    expect(contractErrorCode(simulationError(3010))).toBeNull();
    expect(contractErrorCode(new Error("network down"))).toBeNull();
    expect(contractErrorCode("text")).toBeNull();
  });
});

describe("explainError", () => {
  it("has a different plain message for every contract error", () => {
    const texts = [1, 2, 3, 4, 5, 6, 7, 8].map((code) => explainError(simulationError(code)));
    expect(new Set(texts).size).toBe(8);
    for (const text of texts) expect(text).not.toMatch(/#|\d{3}|Error|Contract/);
  });

  it("recognises a cancelled fingerprint prompt, also when wrapped", () => {
    const cancelled = Object.assign(new Error("not allowed"), { name: "NotAllowedError" });
    expect(explainError(cancelled)).toMatch(/cancelled/);
    expect(explainError(new Error("wrapped", { cause: cancelled }))).toMatch(/cancelled/);
  });

  it("warns against paying twice when the outcome is unknown", () => {
    expect(explainError(new Error("Transaction confirmation timed out"))).toMatch(/before you try/);
    expect(explainError(new Error("Relayer request timed out"))).toMatch(/before you try/);
  });

  it("explains rate limits and unknown wallets", () => {
    expect(explainError(new Error("RATE_LIMITED"))).toMatch(/Too many/);
    expect(
      explainError(new Error("Smart account contract not found on-chain for credential x")),
    ).toMatch(/No Stardust wallet/);
    expect(explainError(Object.assign(new Error("x"), { name: "WalletProvenanceError" }))).toMatch(
      /minute/,
    );
  });

  it("says when the test network is busy", () => {
    expect(explainError(new Error("NETWORK_BUSY: preflight queue full"))).toMatch(
      /busy.*Nothing was sent/,
    );
  });

  it("falls back to a message without technical text", () => {
    expect(explainError(new TypeError("undefined is not a function"))).not.toMatch(/undefined/);
  });
});

it("offers a retry only when the savings pool refused the withdrawal", () => {
  expect(isWithdrawRefused(simulationError(7))).toBe(true);
  expect(isWithdrawRefused(simulationError(6))).toBe(false);
});

it("explains every way a saving can be skipped, and nothing when it was saved", () => {
  expect(explainSaveStatus("Saved")).toBeNull();
  const reasons = (
    ["ExactAmount", "TooSmall", "InsufficientBalance", "DepositFailed"] as const
  ).map(explainSaveStatus);
  expect(reasons.every(Boolean)).toBe(true);
  expect(new Set(reasons).size).toBe(4);
});

it("explains amount problems and test dollar refusals", () => {
  expect(explainAmountProblem("too_many_decimals")).toMatch(/2 decimal/);
  expect(explainTestDollars("already_claimed")).toMatch(/already/);
  expect(explainTestDollars("daily_cap", new Date("2026-12-21T21:10:00Z"))).toBe(
    "Test dollars have run out for today. More arrive at midnight UTC, in about 3 hours.",
  );
  expect(explainTestDollars("daily_cap", new Date("2026-12-21T23:30:00Z"))).toMatch(
    /run out for today\. More arrive at midnight UTC, in less than an hour\.$/,
  );
});

it("names the amount that is really sent", () => {
  expect(testDollarsArrived()).toBe("50 test dollars have arrived.");
});

describe("explainSignInError", () => {
  it("points people without a passkey for this address to creating a wallet", () => {
    // Browsers do not say whether the prompt was cancelled or there was no passkey to choose.
    const nothingChosen = Object.assign(new Error("not allowed"), { name: "NotAllowedError" });
    expect(explainSignInError(nothingChosen)).toMatch(/Create wallet/);
    expect(explainSignInError(nothingChosen)).toMatch(/another address/);
  });

  it("explains everything else as usual", () => {
    const unknown = new Error("Smart account contract not found on-chain for credential x");
    expect(explainSignInError(unknown)).toBe(explainError(unknown));
  });
});

it("knows when it cannot tell whether money moved", () => {
  expect(isOutcomeUnknown(new Error("Transaction confirmation timed out"))).toBe(true);
  expect(isOutcomeUnknown(new Error("Relayer request timed out"))).toBe(true);
  expect(isOutcomeUnknown(simulationError(4))).toBe(false);
  expect(isOutcomeUnknown(Object.assign(new Error("x"), { name: "NotAllowedError" }))).toBe(false);
});
