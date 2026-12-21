import "server-only";
import { HORIZON_URL, STARDUST } from "../config";
import { channelKeypairs, sponsorKeypair } from "./submit";
import { DAILY_CAP, claimsToday } from "./test-dollars";

const CACHE_MS = 60_000;
const TIMEOUT_MS = 4_000;
/** Enough for about 100 payments. */
const LOW_XLM = 100;

export type Health = {
  status: "ok";
  network: "testnet";
  contract: string;
  /** The version of the code that is running. Null outside Railway. */
  commit: string | null;
  /** Null when it could not be checked just now. */
  feeAccountsFunded: boolean | null;
  /** Rounded down to hundreds. Null when it could not be checked just now. */
  testDollarsRemaining: number | null;
  /**
   * Transactions the sponsor sent today (UTC): test-dollar claims, plus any for its own upkeep. Counts
   * against the daily cap. Null when it could not be checked just now.
   */
  testDollarsClaimedToday: number | null;
  testDollarsDailyCap: number;
};

type Accounts = Pick<
  Health,
  "feeAccountsFunded" | "testDollarsRemaining" | "testDollarsClaimedToday"
>;
let cached: { at: number; accounts: Promise<Accounts> } | undefined;

/**
 * Says whether the site is running, with a rough look at the accounts behind it. The site counts as
 * healthy even when Stellar does not answer, because restarting it would not help.
 */
export async function readHealth(): Promise<Health> {
  if (!cached || Date.now() - cached.at > CACHE_MS) {
    cached = { at: Date.now(), accounts: readAccounts() };
  }
  const accounts = await cached.accounts;
  const commit = process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 7) ?? null;
  return {
    status: "ok",
    network: "testnet",
    contract: STARDUST,
    commit,
    ...accounts,
    testDollarsDailyCap: DAILY_CAP,
  };
}

async function readAccounts(): Promise<Accounts> {
  try {
    const [claimed, sponsor, ...channels] = await Promise.all([
      claimsToday(sponsorKeypair().publicKey()),
      ...[sponsorKeypair(), ...channelKeypairs()].map((keypair) =>
        readBalances(keypair.publicKey()),
      ),
    ]);
    return {
      feeAccountsFunded: channels.every((channel) => channel.xlm >= LOW_XLM),
      testDollarsRemaining: Math.floor(sponsor.usdc / 100) * 100,
      testDollarsClaimedToday: claimed,
    };
  } catch (error) {
    console.error("[health]", error);
    return { feeAccountsFunded: null, testDollarsRemaining: null, testDollarsClaimedToday: null };
  }
}

async function readBalances(address: string): Promise<{ xlm: number; usdc: number }> {
  const response = await fetch(`${HORIZON_URL}/accounts/${address}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 404) return { xlm: 0, usdc: 0 };
  if (!response.ok) throw new Error(`Horizon answered ${response.status}`);
  const { balances } = (await response.json()) as {
    balances: { balance: string; asset_type: string; asset_code?: string }[];
  };
  const find = (matches: (b: (typeof balances)[number]) => boolean) =>
    Number(balances.find(matches)?.balance ?? 0);
  return {
    xlm: find((b) => b.asset_type === "native"),
    usdc: find((b) => b.asset_code === "USDC"),
  };
}
