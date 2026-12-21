/** The passkey wallet. Browser only. The only file that talks to smart-account-kit. */
import type { contract, xdr } from "@stellar/stellar-sdk";
import { IndexedDBStorage, SmartAccountKit } from "smart-account-kit";
import { ACCOUNT_WASM_HASH, NETWORK_PASSPHRASE, RPC_URL, WEBAUTHN_VERIFIER } from "./config";

let instance: SmartAccountKit | undefined;

/** Passkeys belong to the site's hostname, which the kit reads from the page. */
function kit(): SmartAccountKit {
  instance ??= new SmartAccountKit({
    rpcUrl: RPC_URL,
    networkPassphrase: NETWORK_PASSPHRASE,
    accountWasmHash: ACCOUNT_WASM_HASH,
    webauthnVerifierAddress: WEBAUTHN_VERIFIER,
    relayerUrl: "/api/relay",
    indexerUrl: `${window.location.origin}/api/wallets`,
    storage: new IndexedDBStorage(),
    rpName: "Stardust",
  });
  return instance;
}

/** Reopens the wallet used last in this browser, for up to 7 days. Asks for nothing. */
export async function restoreWallet(): Promise<string | null> {
  return (await kit().connectWallet())?.contractId ?? null;
}

/** Creates a passkey and a new wallet that only this passkey controls. */
export async function createWallet(): Promise<{ address: string; hash: string }> {
  const { contractId, submitResult } = await kit().createWallet("Stardust", "Stardust wallet", {
    autoSubmit: true,
    // The device must be able to list this passkey later, or signing in would not find it.
    authenticatorSelection: { residentKey: "required" },
  });
  if (!submitResult?.success) throw submitResult?.error ?? new Error("The wallet was not submitted");
  return { address: contractId, hash: submitResult.hash };
}

/** Asks for a passkey and opens the wallet it belongs to, also on a new device. */
export async function signIn(): Promise<string> {
  const connected = await kit().connectWallet({ prompt: true });
  if (!connected) throw new Error("The passkey did not open a wallet");
  return connected.contractId;
}

/** Forgets the open wallet in this browser. The passkey and the wallet itself stay as they are. */
export function signOut(): Promise<void> {
  return kit().disconnect();
}

/** Asks for the passkey, sends the call and waits for it. Returns the transaction hash. */
export async function signAndSend(
  transaction: contract.AssembledTransaction<xdr.ScVal>,
): Promise<string> {
  const result = await kit().signAndSubmit(transaction);
  if (!result.success) throw result.error;
  return result.hash;
}
