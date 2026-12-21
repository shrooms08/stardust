import "server-only";
import {
  Keypair,
  TransactionBuilder,
  rpc,
  type xdr,
} from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, RPC_URL } from "./config";

/** Paid on top of the resource fee, so transactions still get in when testnet is busy. */
const INCLUSION_FEE = "10000";
/** Refuse to sponsor anything unexpectedly expensive. Creating a wallet is the dearest call. */
const MAX_RESOURCE_FEE = 20n * 10_000_000n;

const server = new rpc.Server(RPC_URL);

export function sponsorKeypair(): Keypair {
  const secret = process.env.SPONSOR_SECRET_KEY;
  if (!secret) throw new Error("SPONSOR_SECRET_KEY is not set in web/.env.local");
  return Keypair.fromSecret(secret);
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Submits one contract call with the sponsor account as the source, so the sponsor pays the fee.
 * Calls run one at a time, because each one uses the account's next sequence number.
 */
export function submitSponsored(
  operation: xdr.Operation,
): Promise<string> {
  const result = queue.then(() => submit(operation));
  queue = result.catch(() => undefined);
  return result;
}

async function submit(operation: xdr.Operation): Promise<string> {
  const keypair = sponsorKeypair();
  const transaction = new TransactionBuilder(await server.getAccount(keypair.publicKey()), {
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
    throw new Error(`Resource fee ${simulation.minResourceFee} is above the sponsor's limit`);
  }

  const prepared = rpc.assembleTransaction(transaction, simulation).build();
  prepared.sign(keypair);
  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR") {
    throw new Error(`Rejected by the network: ${sent.errorResult?.toXdr("base64")}`);
  }
  const confirmed = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (confirmed.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`Transaction ${sent.hash} ended as ${confirmed.status}`);
  }
  return sent.hash;
}

/** Browsers always send an Origin header with POST requests, so this keeps other sites out. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin") ?? "";
  return URL.canParse(origin) && new URL(origin).host === request.headers.get("host");
}

export function errorResponse(error: unknown, status: number): Response {
  const message = error instanceof Error ? error.message : String(error);
  return Response.json({ success: false, error: message }, { status });
}
