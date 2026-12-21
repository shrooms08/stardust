import { Address, xdr } from "@stellar/stellar-sdk";
import { ACCOUNT_WASM_HASH, STARDUST } from "../config";

const SPONSORED_FUNCTIONS = ["pay", "withdraw", "withdraw_all"];

/**
 * Decides whether the server pays the fee for a call: only creating a Stardust wallet, and paying
 * or withdrawing through the Stardust contract. Returns the reason for a refusal, or null.
 */
export function whyNotSponsored(
  func: xdr.HostFunction,
  auth: xdr.SorobanAuthorizationEntry[],
): string | null {
  // A source-account entry would let the caller act as the server's account, which signs the
  // transaction. Users must bring their own wallet's signature.
  const leansOnServerAccount = auth.some(
    (entry) => entry.credentials.type === "sorobanCredentialsSourceAccount",
  );
  if (auth.length === 0 || leansOnServerAccount) {
    return "The call must be authorized by the user's own wallet";
  }

  if (func.type === "hostFunctionTypeCreateContractV2") {
    const { executable } = func.createContractV2;
    const isWallet =
      executable.type === "contractExecutableWasm" &&
      xdr.encodeBytes(executable.wasmHash.toBytes(), "hex") === ACCOUNT_WASM_HASH;
    return isWallet ? null : "Only Stardust wallets can be created";
  }
  if (func.type === "hostFunctionTypeInvokeContract") {
    const { contractAddress, functionName } = func.invokeContract;
    const isSponsored =
      Address.fromScAddress(contractAddress).toString() === STARDUST &&
      SPONSORED_FUNCTIONS.includes(functionName.toString());
    return isSponsored ? null : "Only Stardust payments and withdrawals are sponsored";
  }
  return "This kind of call is not sponsored";
}
