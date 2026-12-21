import "server-only";
import { createHmac } from "node:crypto";
import { type Account, Keypair, TransactionBuilder, rpc, type xdr } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, RPC_URL } from "../config";
import { ChannelPool } from "./channel-pool";

/** Paid on top of the resource fee, so transactions still get in when testnet is busy. */
const INCLUSION_FEE = "10000";
/** Refuse to pay for anything unexpectedly expensive. A first payment costs about 1 XLM. */
const MAX_RESOURCE_FEE = 5n * 10_000_000n;
const CHANNEL_COUNT = 5;
const MAX_ATTEMPTS = 5;

export const server = new rpc.Server(RPC_URL);

/** Another transaction used the account's sequence number first. Nothing was sent. */
export class SequenceTakenError extends Error {
  override name = "SequenceTakenError";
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
let channels: ChannelPool<Keypair> | undefined;
function channelPool(): ChannelPool<Keypair> {
  channels ??= new ChannelPool(
    Array.from({ length: CHANNEL_COUNT }, (_, index) =>
      Keypair.fromRawEd25519Seed(
        createHmac("sha256", sponsorSecret()).update(`stardust-channel-${index}`).digest(),
      ),
    ),
  );
  return channels;
}

/** Sends one contract call for a user and pays its fee. Returns the transaction hash. */
export function submitForUser(operation: xdr.Operation): Promise<string> {
  return channelPool().use(async (channel) => {
    for (let attempt = 1; ; attempt++) {
      try {
        return await submitFrom(channel, await loadChannel(channel), operation);
      } catch (error) {
        // Another server instance can use the same channel. Load the new sequence and try again.
        if (!(error instanceof SequenceTakenError) || attempt === MAX_ATTEMPTS) throw error;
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
  if (confirmed.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`Transaction ${sent.hash} ended as ${confirmed.status}`);
  }
  return sent.hash;
}
