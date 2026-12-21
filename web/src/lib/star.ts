import { STAR_STAGES } from "./config";
import { showsAsZero } from "./money";

export type StarStage = 0 | 1 | 2 | 3;

/** How far the user's star has grown. It needs savings to shine, and grows with every round-up. */
export function starStage(currentValue: bigint, roundUps: number): StarStage {
  if (showsAsZero(currentValue)) return 0;
  return STAR_STAGES.filter((needed) => roundUps >= needed).length as StarStage;
}
