/** The passkey wallet. Browser only. The only file that talks to smart-account-kit. */
import type { contract, xdr } from "@stellar/stellar-sdk";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { IndexedDBStorage, SmartAccountKit } from "smart-account-kit";
import { ACCOUNT_WASM_HASH, NETWORK_PASSPHRASE, RPC_URL, WEBAUTHN_VERIFIER } from "./config";

let instance: SmartAccountKit | undefined;

/** Called when the user has approved with their passkey and only the network is left. */
let onApproved: (() => void) | undefined;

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
    webAuthn: {
      startRegistration,
      startAuthentication: async (options) => {
        const response = await startAuthentication(options);
        onApproved?.();
        return response;
      },
    },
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

/**
 * The wallet needs a permission rule for every contract call a signature covers. Wallets made here
 * have one rule, number 0, which their passkey satisfies. Saying so saves the kit from searching for
 * others, which would delay the passkey prompt by about 2 seconds.
 */
function countCalls(invocation: xdr.SorobanAuthorizedInvocation): number {
  return invocation.subInvocations.reduce((sum, call) => sum + countCalls(call), 1);
}

/**
 * Asks for the passkey, sends the call and waits for it. Returns the transaction hash. `approved` is
 * called as soon as the passkey check is done.
 */
export async function signAndSend(
  transaction: contract.AssembledTransaction<xdr.ScVal>,
  approved?: () => void,
): Promise<string> {
  onApproved = approved;
  try {
    const result = await kit().signAndSubmit(transaction, {
      resolveContextRuleIds: ({ rootInvocation }) => Array(countCalls(rootInvocation)).fill(0),
    });
    if (!result.success) throw result.error;
    return result.hash;
  } finally {
    onApproved = undefined;
  }
}
