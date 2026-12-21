import { Address, Contract, contract, nativeToScVal, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import { IndexedDBStorage, SmartAccountKit } from "smart-account-kit";
import {
  ACCOUNT_WASM_HASH,
  DEMO_SHOP,
  NETWORK_PASSPHRASE,
  RPC_URL,
  STARDUST,
  USDC,
  WEBAUTHN_VERIFIER,
} from "./config";

export type Receipt = { paid: bigint; saved: bigint; status: [string] };
export type Stats = {
  total_saved: bigint;
  total_withdrawn: bigint;
  round_ups: number;
  current_value: bigint;
  pool_position: bigint;
};

let instance: SmartAccountKit | undefined;

/** Browser only. The passkey belongs to the site's hostname, which the kit reads from the page. */
function kit(): SmartAccountKit {
  instance ??= new SmartAccountKit({
    rpcUrl: RPC_URL,
    networkPassphrase: NETWORK_PASSPHRASE,
    accountWasmHash: ACCOUNT_WASM_HASH,
    webauthnVerifierAddress: WEBAUTHN_VERIFIER,
    relayerUrl: "/api/relay",
    storage: new IndexedDBStorage(),
    rpName: "Stardust",
  });
  return instance;
}

/** Reconnects the wallet used last in this browser. Does not ask for a fingerprint. */
export async function restoreWallet(): Promise<string | null> {
  return (await kit().connectWallet())?.contractId ?? null;
}

export async function createWallet(): Promise<{ address: string; hash: string }> {
  const { contractId, submitResult } = await kit().createWallet("Stardust", "Stardust wallet", {
    autoSubmit: true,
  });
  if (!submitResult?.success) throw submitResult?.error ?? new Error("The wallet was not submitted");
  return { address: contractId, hash: submitResult.hash };
}

/** Pays the demo shop from the wallet. The passkey signs the payment and the saving together. */
export async function payDemoShop(
  wallet: string,
  amount: bigint,
): Promise<{ hash: string; receipt: Receipt }> {
  const transaction = await callStardust("pay", [
    new Address(wallet).toScVal(),
    new Address(DEMO_SHOP).toScVal(),
    new Address(USDC).toScVal(),
    nativeToScVal(amount, { type: "i128" }),
  ]);
  const result = await kit().signAndSubmit(transaction);
  if (!result.success) throw result.error;

  const confirmed = await new rpc.Server(RPC_URL).getTransaction(result.hash);
  if (confirmed.status !== rpc.Api.GetTransactionStatus.SUCCESS || !confirmed.returnValue) {
    throw new Error(`Payment ${result.hash} was sent, but its receipt could not be read`);
  }
  return { hash: result.hash, receipt: scValToNative(confirmed.returnValue) as Receipt };
}

export async function readStats(wallet: string): Promise<Stats> {
  const transaction = await callStardust("stats", [new Address(wallet).toScVal()]);
  return scValToNative(transaction.result) as Stats;
}

/** Builds and simulates a call to the Stardust contract. */
async function callStardust(method: string, args: xdr.ScVal[]) {
  const transaction = await contract.AssembledTransaction.buildWithOp<xdr.ScVal>(
    new Contract(STARDUST).call(method, ...args),
    {
      contractId: STARDUST,
      networkPassphrase: NETWORK_PASSPHRASE,
      rpcUrl: RPC_URL,
      method,
      parseResultXdr: (value) => value,
    },
  );
  const { simulation } = transaction;
  if (simulation && rpc.Api.isSimulationError(simulation)) {
    throw new Error(`Simulation of ${method} failed: ${simulation.error}`);
  }
  return transaction;
}
