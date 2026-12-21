import "server-only";
import { Address, Contract, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { HORIZON_URL, TEST_DOLLARS, USDC } from "../config";
import type { TestDollarsRefusal } from "../messages";
import { ChannelPool } from "./channel-pool";
import { type AccountTransaction, claimsOn } from "./claims";
import {
  SequenceTakenError,
  StaleSimulationError,
  server,
  sponsorKeypair,
  submitFrom,
} from "./submit";

/** 7,500 test USDC a day: enough for judging traffic. The sponsor holds enough for more than a day. */
export const DAILY_CAP = 150;
const MAX_ATTEMPTS = 5;

export type TestDollarsResult =
  { sent: true; hash: string } | { sent: false; refusal: TestDollarsRefusal };

/** One claim at a time within this server. */
const line = new ChannelPool(["sponsor"]);

/**
 * Sends test dollars, at most once per wallet and DAILY_CAP times a day. Both limits are read from the
 * chain, so they survive restarts and need no database.
 *
 * The sequence number is loaded before the limits are checked. If another server instance pays out
 * in between, that number is used up, the network rejects this transaction, and the checks run
 * again. So two servers cannot both pay the same wallet.
 */
export function sendTestDollars(wallet: string): Promise<TestDollarsResult> {
  return line.use(async () => {
    const sponsor = sponsorKeypair();
    for (let attempt = 1; ; attempt++) {
      const account = await server.getAccount(sponsor.publicKey());
      if (await hasReceivedUsdc(wallet)) return { sent: false, refusal: "already_claimed" };
      if ((await claimsToday(sponsor.publicKey())) >= DAILY_CAP) {
        return { sent: false, refusal: "daily_cap" };
      }
      const transfer = new Contract(USDC).call(
        "transfer",
        new Address(sponsor.publicKey()).toScVal(),
        new Address(wallet).toScVal(),
        nativeToScVal(TEST_DOLLARS, { type: "i128" }),
      );
      try {
        return { sent: true, hash: await submitFrom(sponsor, account, transfer) };
      } catch (error) {
        const retry = error instanceof SequenceTakenError || error instanceof StaleSimulationError;
        if (!retry || attempt === MAX_ATTEMPTS) throw error;
      }
    }
  });
}

/**
 * The USDC contract creates a balance record the first time a wallet receives anything, and keeps
 * it even at zero. So the record existing means the wallet has had test dollars before. The network
 * may archive it after about 30 days without use, which would allow one more claim.
 */
async function hasReceivedUsdc(wallet: string): Promise<boolean> {
  const key = xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Balance"), new Address(wallet).toScVal()]);
  try {
    await server.getContractData(USDC, key);
    return true;
  } catch (error) {
    if ((error as { code?: unknown }).code === 404) return false;
    throw error;
  }
}

/**
 * The sponsor sends little besides test dollars, so what it sent today is the count. Read from the
 * chain, so it is shared by every copy of the server and survives restarts.
 */
export async function claimsToday(sponsor: string): Promise<number> {
  const response = await fetch(
    `${HORIZON_URL}/accounts/${sponsor}/transactions?order=desc&limit=${Math.min(200, DAILY_CAP + 20)}`,
    { cache: "no-store" },
  );
  if (!response.ok) throw new Error(`Horizon answered ${response.status}`);
  const { _embedded } = (await response.json()) as { _embedded: { records: AccountTransaction[] } };
  return claimsOn(_embedded.records, sponsor, new Date().toISOString().slice(0, 10));
}
