/**
 * Remembers how many round-ups the user has watched arrive on Savings, so each one gets its moment
 * once. This only decides whether an animation plays; every number on screen comes from the chain.
 */
const key = (wallet: string) => `stardust:seen-round-ups:${wallet}`;

export function seenRoundUps(wallet: string): number {
  try {
    return Number(localStorage.getItem(key(wallet))) || 0;
  } catch {
    return 0; // storage can be switched off
  }
}

export function markRoundUpsSeen(wallet: string, roundUps: number): void {
  try {
    localStorage.setItem(key(wallet), String(roundUps));
  } catch {
    // Without storage the moment simply plays again.
  }
}
