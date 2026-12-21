import type { SaveStatus } from "./messages";

/** The user's activity list. The contract's stats() stay the source of truth for all totals. */
type Entry = {
  id: string;
  /** ISO time of the ledger that included it. */
  at: string;
  transaction: string;
};
export type HistoryItem =
  | (Entry & { kind: "round_up"; recipient: string; paid: bigint; saved: bigint })
  | (Entry & { kind: "withdrawal"; amount: bigint })
  /** A payment without a saving, and why. */
  | (Entry & { kind: "payment"; recipient: string; paid: bigint; reason: SaveStatus })
  | (Entry & { kind: "test_dollars"; amount: bigint });

/** Whether the list accounts for everything in stats(), so nothing older is missing. */
export function isHistoryComplete(
  items: HistoryItem[],
  totals: { roundUps: number; totalWithdrawn: bigint },
): boolean {
  const roundUps = items.filter((item) => item.kind === "round_up").length;
  const withdrawn = items.reduce(
    (sum, item) => (item.kind === "withdrawal" ? sum + item.amount : sum),
    0n,
  );
  return roundUps >= totals.roundUps && withdrawn >= totals.totalWithdrawn;
}

/** Event ids have a fixed width and grow over time, so they sort as text. */
export function sortNewestFirst(items: HistoryItem[]): HistoryItem[] {
  const unique = new Map(items.map((item) => [item.id, item]));
  return [...unique.values()].sort((a, b) => (a.id < b.id ? 1 : -1));
}

export function latestRoundUp(newestFirst: HistoryItem[]): bigint | null {
  return newestFirst.find((item) => item.kind === "round_up")?.saved ?? null;
}
