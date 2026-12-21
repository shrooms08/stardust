import { expect, it } from "vitest";
import { type HistoryItem, isHistoryComplete, latestRoundUp, sortNewestFirst } from "./history";

const roundUp = (id: string, saved: bigint): HistoryItem => ({
  kind: "round_up",
  id,
  at: "2026-12-21T00:00:00Z",
  transaction: id,
  recipient: "G",
  paid: 1n,
  saved,
});
const withdrawal = (id: string, amount: bigint): HistoryItem => ({
  kind: "withdrawal",
  id,
  at: "2026-12-21T00:00:00Z",
  transaction: id,
  amount,
});

it("is complete when the list adds up to the contract's own totals", () => {
  const items = [roundUp("2", 5n), withdrawal("3", 4n), roundUp("1", 6n)];
  expect(isHistoryComplete(items, { roundUps: 2, totalWithdrawn: 4n })).toBe(true);
  expect(isHistoryComplete(items, { roundUps: 3, totalWithdrawn: 4n })).toBe(false);
  expect(isHistoryComplete(items, { roundUps: 2, totalWithdrawn: 9n })).toBe(false);
  expect(isHistoryComplete([], { roundUps: 0, totalWithdrawn: 0n })).toBe(true);
});

it("sorts newest first, drops duplicates and finds the latest round-up", () => {
  const items = sortNewestFirst([roundUp("1", 6n), withdrawal("3", 4n), roundUp("2", 5n), roundUp("2", 5n)]);
  expect(items.map((item) => item.id)).toEqual(["3", "2", "1"]);
  expect(latestRoundUp(items)).toBe(5n);
  expect(latestRoundUp([withdrawal("3", 4n)])).toBeNull();
});

it("does not let payments without savings or test dollars count towards completeness", () => {
  const extra: HistoryItem[] = [
    { kind: "payment", id: "9", at: "", transaction: "9", recipient: "G", paid: 1n, reason: "ExactAmount" },
    { kind: "test_dollars", id: "8", at: "", transaction: "8", amount: 50n },
  ];
  expect(isHistoryComplete(extra, { roundUps: 1, totalWithdrawn: 0n })).toBe(false);
  expect(latestRoundUp(extra)).toBeNull();
});
