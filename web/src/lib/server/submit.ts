import "server-only";
import { createHmac } from "node:crypto";
import { type Account, Keypair, TransactionBuilder, rpc, type xdr } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, RPC_URL } from "../config";
import { ChannelPool } from "./channel-pool";
import { failedFromStaleSimulation } from "./stale-simulation";

/** Paid on top of the resource fee, so transactions still get in when testnet is busy. */
const INCLUSION_FEE = "10000";
/** Refuse to pay for anything unexpectedly expensive. A first payment costs about 1 XLM. */
const MAX_RESOURCE_FEE = 5n * 10_000_000n;
/**
 * Room above the simulated resource fee for storage rent. When other users' transactions change
 * Blend's shared pool data between our simulation and our turn in a ledger, the rent can be several
 * times the estimate (once 32,086 stroops against 8,221). The network refunds what is not used.
 */
const RENT_ALLOWANCE = 200_000n;
const CHANNEL_COUNT = 5;
const MAX_ATTEMPTS = 5;

export const server = new rpc.Server(RPC_URL);

/** Another transaction used the account's sequence number first. Nothing was sent. */
export class SequenceTakenError extends Error {
  override name = "SequenceTakenError";
}

/**
 * The network ran the transaction and stopped it because its fee did not cover the storage rent or
 * resources it needed by then: what it touches changed after it was simulated. A failed transaction
 * changes nothing, so it is safe to simulate it again and resend.
 */
export class StaleSimulationError extends Error {
  override name = "StaleSimulationError";
}

function sponsorSecret(): string {
  const secret = process.env.SPONSOR_SECRET_KEY;
  if (!secret) throw new Error("SPONSOR_SECRET_KEY is not set (see .env.example)");
  return secret;
}

/** Holds the test dollars. */
export function sponsorKeypair(): Keypair {
  return Keypair.fromSecret(sponsorSecret());
}

/**
 * Accounts that pay fees for users. Each transaction needs its account's next sequence number, so
 * one account can only send one at a time. Five accounts let five people act at the same moment,
 * and others wait in line. Their keys are derived from the sponsor's, so there is one secret.
 */
export function channelKeypairs(): Keypair[] {
  return Array.from({ length: CHANNEL_COUNT }, (_, index) =>
    Keypair.fromRawEd25519Seed(
      createHmac("sha256", sponsorSecret()).update(`stardust-channel-${index}`).digest(),
    ),
  );
}

let channels: ChannelPool<Keypair> | undefined;

/** Sends one contract call for a user and pays its fee. Returns the transaction hash. */
export function submitForUser(operation: xdr.Operation): Promise<string> {
  channels ??= new ChannelPool(channelKeypairs());
  return channels.use(async (channel) => {
    for (let attempt = 1; ; attempt++) {
      try {
        return await submitFrom(channel, await loadChannel(channel), operation);
      } catch (error) {
        // Another server instance can use the same channel, or the simulation went out of date while
        // other users acted on the same pool. Nothing happened either way: load and try again.
        const retry = error instanceof SequenceTakenError || error instanceof StaleSimulationError;
        if (!retry || attempt === MAX_ATTEMPTS) throw error;
        await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
      }
    }
  });
}

/** A channel that does not exist yet gets free testnet XLM from friendbot. */
async function loadChannel(channel: Keypair): Promise<Account> {
  try {
    return await server.getAccount(channel.publicKey());
  } catch {
    await server.fundAddress(channel.publicKey());
    return server.getAccount(channel.publicKey());
  }
}

/** Simulates, signs, sends and confirms one call with `signer` as the source and fee payer. */
export async function submitFrom(
  signer: Keypair,
  account: Account,
  operation: xdr.Operation,
): Promise<string> {
  const transaction = new TransactionBuilder(account, {
    fee: INCLUSION_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(operation)
    .setTimeout(60)
    .build();

  const simulation = await server.simulateTransaction(transaction);
  if (rpc.Api.isSimulationError(simulation)) {
    throw new Error(`Simulation failed: ${simulation.error}`);
  }
  if (BigInt(simulation.minResourceFee) > MAX_RESOURCE_FEE) {
    throw new Error(`Resource fee ${simulation.minResourceFee} is above the limit`);
  }

  // The assembled transaction pays the resource fee set here, plus room for rent (RENT_ALLOWANCE).
  const minimum = BigInt(simulation.minResourceFee);
  const room = minimum / 2n > RENT_ALLOWANCE ? minimum / 2n : RENT_ALLOWANCE;
  simulation.transactionData.setResourceFee(minimum + room);
  const prepared = rpc.assembleTransaction(transaction, simulation).build();
  prepared.sign(signer);
  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR" && sent.errorResult?.result.type === "txBadSeq") {
    throw new SequenceTakenError(`Sequence number of ${signer.publicKey()} was already used`);
  }
  if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") {
    throw new Error(`Rejected by the network: ${sent.errorResult?.toXdr("base64") ?? sent.status}`);
  }

  const confirmed = await server.pollTransaction(sent.hash, { attempts: 40 });
  if (
    confirmed.status === rpc.Api.GetTransactionStatus.FAILED &&
    failedFromStaleSimulation(confirmed.resultXdr)
  ) {
    throw new StaleSimulationError(`Transaction ${sent.hash} needed more than its simulation said`);
  }
  if (confirmed.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`Transaction ${sent.hash} ended as ${confirmed.status}`);
  }
  return sent.hash;
}
