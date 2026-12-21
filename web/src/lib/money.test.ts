import { describe, expect, it } from "vitest";
import {
  formatEarned,
  formatMoney,
  formatMoneyDown,
  keptSavings,
  parseAmount,
  previewPayment,
  roundUpOf,
  yieldEarned,
} from "./money";

describe("parseAmount", () => {
  it.each([
    ["3.40", 3_4000000n],
    ["3.4", 3_4000000n],
    ["5", 5_0000000n],
    ["5.", 5_0000000n],
    [".5", 5000000n],
    [" 12.60 ", 12_6000000n],
    ["0.01", 100000n],
    ["007", 7_0000000n],
  ])("reads %j", (text, amount) => {
    expect(parseAmount(text)).toEqual({ ok: true, amount });
  });

  it.each([
    ["", "empty"],
    ["   ", "empty"],
    [".", "not_a_number"],
    ["abc", "not_a_number"],
    ["-3", "not_a_number"],
    ["1e5", "not_a_number"],
    ["3,40", "not_a_number"],
    ["1.2.3", "not_a_number"],
    ["0", "not_positive"],
    ["0.00", "not_positive"],
    ["3.401", "too_many_decimals"],
    ["1000000000", "too_large"],
  ])("refuses %j as %s", (text, problem) => {
    expect(parseAmount(text)).toEqual({ ok: false, problem });
  });

  it("does not lose precision the way floating point does", () => {
    expect(parseAmount("1.10")).toEqual({ ok: true, amount: 1_1000000n });
    expect(parseAmount("999999999.99")).toEqual({ ok: true, amount: 999999999_9900000n });
  });
});

describe("roundUpOf", () => {
  it.each([
    [3_4000000n, 6000000n],
    [7_2500000n, 7500000n],
    [12_6000000n, 4000000n],
    [23_1500000n, 8500000n],
    [5_0000000n, 0n],
    [3_9999999n, 1n],
  ])("%s rounds up by %s", (amount, roundUp) => {
    expect(roundUpOf(amount)).toBe(roundUp);
  });
});

describe("previewPayment", () => {
  it("adds the round-up to the total", () => {
    expect(previewPayment(3_4000000n, 10_0000000n)).toEqual({
      amount: 3_4000000n,
      saving: 6000000n,
      total: 4_0000000n,
      outcome: "saves",
    });
  });

  it("saves nothing on a whole amount", () => {
    expect(previewPayment(5_0000000n, 10_0000000n)).toMatchObject({
      saving: 0n,
      total: 5_0000000n,
      outcome: "exact_amount",
    });
  });

  it("still allows the payment when only the round-up is too much", () => {
    expect(previewPayment(3_4000000n, 3_9999999n)).toMatchObject({
      saving: 0n,
      total: 3_4000000n,
      outcome: "round_up_not_affordable",
    });
  });

  it("saves when the balance covers the total exactly", () => {
    expect(previewPayment(3_4000000n, 4_0000000n).outcome).toBe("saves");
  });

  it("flags a payment the wallet cannot cover", () => {
    expect(previewPayment(3_4000000n, 3_3999999n).outcome).toBe("balance_too_low");
  });
});

describe("yieldEarned", () => {
  const stats = (current: bigint, withdrawn: bigint, saved: bigint) => ({
    currentValue: current,
    totalWithdrawn: withdrawn,
    totalSaved: saved,
  });

  it("counts what was withdrawn as well as what is left", () => {
    expect(yieldEarned(stats(5000011n, 1000000n, 6000000n))).toBe(11n);
  });

  it("is never negative, although Blend rounds down by one unit", () => {
    expect(yieldEarned(stats(5999999n, 0n, 6000000n))).toBe(0n);
  });
});

describe("formatting", () => {
  it.each([
    [0n, "0.00"],
    [3_4000000n, "3.40"],
    [5999999n, "0.60"],
    [1234_5000000n, "1,234.50"],
    [99999n, "0.01"],
    [11n, "0.00"],
    [1_3500002n, "1.35"],
  ])("shows %s as %s", (amount, text) => {
    expect(formatMoney(amount)).toBe(text);
  });

  it("never shows a wallet as holding more than it does", () => {
    expect(formatMoneyDown(3_3950000n)).toBe("3.39");
    expect(formatMoneyDown(6_0000000n)).toBe("6.00");
    expect(formatMoneyDown(4_5989999n)).toBe("4.59");
  });

  it("does not turn Blend's rounding by one unit into a missing cent", () => {
    expect(formatMoneyDown(4_5999999n)).toBe("4.60");
  });
});

it("never shows interest under a cent as a long number", () => {
  expect(formatEarned(0n)).toBe("0.00");
  expect(formatEarned(2n)).toBe("less than 0.01");
  expect(formatEarned(99999n)).toBe("less than 0.01");
  expect(formatEarned(100000n)).toBe("0.01");
  expect(formatEarned(1_2300000n)).toBe("1.23");
});

describe("keptSavings", () => {
  const stats = (totalSaved: bigint, totalWithdrawn: bigint, currentValue: bigint) => ({
    totalSaved,
    totalWithdrawn,
    currentValue,
  });

  it("is what was saved and not taken out, without the interest", () => {
    expect(keptSavings(stats(1_3500000n, 0n, 1_3500002n))).toBe(1_3500000n);
    expect(keptSavings(stats(1_3500000n, 5000000n, 8500002n))).toBe(8500000n);
  });

  it("is never more than what is there, or less than nothing", () => {
    expect(keptSavings(stats(6000000n, 0n, 5999999n))).toBe(5999999n);
    expect(keptSavings(stats(1_3500000n, 1_3500002n, 0n))).toBe(0n);
  });
});
