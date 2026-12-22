import { useEffect, useState } from "react";
import type { HistoryItem } from "@/lib/history";
import { ROUND_UP } from "@/lib/motion";
import { markRoundUpsSeen, seenRoundUps } from "@/lib/seen";
import { type StarStage, starStage } from "@/lib/star";
import type { Savings } from "./use-savings";

export type RoundUpMoment = {
  /** The star as it should look now. It grows as the flare swells. */
  stage: StarStage;
  /** Set once when there are round-ups the user has not watched arrive. */
  flare: number | undefined;
  /** Where the total starts rolling from, or undefined to stay where it was. */
  from: bigint | undefined;
  /** False until the flare peaks; the total rests on `from` until then, and rolls from there. */
  rolling: boolean;
};

/** Decides whether arriving on Savings plays the round-up moment. Use it once the savings are known. */
export function useRoundUpMoment(wallet: string, savings: Savings, items: HistoryItem[]): RoundUpMoment {
  const [missed] = useState(() => {
    const seen = Math.min(seenRoundUps(wallet), savings.roundUps);
    if (seen === savings.roundUps || savings.star === 0) return null;
    const added = items
      .filter((item) => item.kind === "round_up")
      .slice(0, savings.roundUps - seen)
      .reduce((sum, item) => sum + item.saved, 0n);
    const from = savings.kept > added ? savings.kept - added : 0n;
    return { from, stage: starStage(from, seen) };
  });
  const [grown, setGrown] = useState(missed === null);
  const [rolling, setRolling] = useState(missed === null);

  useEffect(() => {
    markRoundUpsSeen(wallet, savings.roundUps);
    const timers = [
      setTimeout(() => setGrown(true), ROUND_UP.growAt),
      setTimeout(() => setRolling(true), ROUND_UP.rollAt),
    ];
    return () => timers.forEach(clearTimeout);
  }, [wallet, savings.roundUps]);

  return {
    stage: missed && !grown ? missed.stage : savings.star,
    flare: missed ? 1 : undefined,
    from: missed?.from,
    rolling,
  };
}
