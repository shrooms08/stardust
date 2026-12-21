import { latestRoundUp } from "@/lib/history";
import { yieldEarned } from "@/lib/money";
import { useAccount } from "./use-account";

export type Savings = {
  totalSaved: bigint;
  roundUps: number;
  /** What the savings are worth now, with interest. */
  currentValue: bigint;
  yieldEarned: bigint;
  /** Null when there is none in the last 7 days, or while the history is loading. */
  latestRoundUp: bigint | null;
};

/** Every number about the user's savings, for the savings screen and the coming visual. */
export function useSavings(): Savings | null {
  const { stats, history } = useAccount();
  if (!stats) return null;
  return {
    totalSaved: stats.totalSaved,
    roundUps: stats.roundUps,
    currentValue: stats.currentValue,
    yieldEarned: yieldEarned(stats),
    latestRoundUp: history ? latestRoundUp(history.items) : null,
  };
}
