import { latestRoundUp } from "@/lib/history";
import { keptSavings, yieldEarned } from "@/lib/money";
import { type StarStage, starStage } from "@/lib/star";
import { useAccount } from "./use-account";

export type Savings = {
  /** Everything ever saved, also what was taken out since. */
  totalSaved: bigint;
  /** What was saved and is still there, without interest. */
  kept: bigint;
  roundUps: number;
  /** What the savings are worth now, with interest. */
  currentValue: bigint;
  yieldEarned: bigint;
  /** Null when there is none in the last 7 days, or while the history is loading. */
  latestRoundUp: bigint | null;
  star: StarStage;
};

/** Every number about the user's savings, for the savings screen and the coming visual. */
export function useSavings(): Savings | null {
  const { stats, history } = useAccount();
  if (!stats) return null;
  return {
    totalSaved: stats.totalSaved,
    kept: keptSavings(stats),
    roundUps: stats.roundUps,
    currentValue: stats.currentValue,
    yieldEarned: yieldEarned(stats),
    latestRoundUp: history ? latestRoundUp(history.items) : null,
    star: starStage(stats.currentValue, stats.roundUps),
  };
}
