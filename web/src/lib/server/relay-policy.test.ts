import { Address, Keypair, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { ACCOUNT_WASM_HASH, STARDUST, USDC } from "../config";
import { whyNotSponsored } from "./relay-policy";

const WALLET = "CBJJHPIDWGZN55MULTG6NBDLSGDAGBQZV63AASQBLPVNJEEVCJB3HO36";

const invocation = (contract: string, name: string) =>
  new xdr.InvokeContractArgs({
    contractAddress: new Address(contract).toScAddress(),
    functionName: name,
    args: [],
  });
const call = (contract: string, name: string) =>
  xdr.HostFunction.hostFunctionTypeInvokeContract(invocation(contract, name));
const entry = (credentials: xdr.SorobanCredentials) =>
  new xdr.SorobanAuthorizationEntry({
    credentials,
    rootInvocation: new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
        invocation(STARDUST, "pay"),
      ),
      subInvocations: [],
    }),
  });
const signedByWallet = entry(
  xdr.SorobanCredentials.sorobanCredentialsAddress(
    new xdr.SorobanAddressCredentials({
      address: new Address(WALLET).toScAddress(),
      nonce: 1n,
      signatureExpirationLedger: 1,
      signature: xdr.ScVal.scvVoid(),
    }),
  ),
);
const usesSponsor = entry(xdr.SorobanCredentials.sorobanCredentialsSourceAccount());
const createWallet = (wasmHash: string) =>
  xdr.HostFunction.hostFunctionTypeCreateContractV2(
    new xdr.CreateContractArgsV2({
      contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(
        new xdr.ContractIdPreimageFromAddress({
          address: new Address(Keypair.random().publicKey()).toScAddress(),
          salt: new Uint8Array(32),
        }),
      ),
      executable: xdr.ContractExecutable.contractExecutableWasm(
        xdr.decodeBytes(wasmHash, "hex"),
      ),
      constructorArgs: [nativeToScVal(1)],
    }),
  );

describe("whyNotSponsored", () => {
  it.each(["pay", "withdraw", "withdraw_all"])("pays for %s on the Stardust contract", (name) => {
    expect(whyNotSponsored(call(STARDUST, name), [signedByWallet])).toBeNull();
  });

  it("pays for creating a Stardust wallet and nothing else that creates contracts", () => {
    expect(whyNotSponsored(createWallet(ACCOUNT_WASM_HASH), [signedByWallet])).toBeNull();
    expect(whyNotSponsored(createWallet("ab".repeat(32)), [signedByWallet])).toMatch(/wallets/);
  });

  it("refuses other functions, other contracts and other kinds of call", () => {
    expect(whyNotSponsored(call(STARDUST, "stats"), [signedByWallet])).toBeTruthy();
    expect(whyNotSponsored(call(USDC, "transfer"), [signedByWallet])).toBeTruthy();
    expect(whyNotSponsored(call(WALLET, "pay"), [signedByWallet])).toBeTruthy();
    expect(
      whyNotSponsored(xdr.HostFunction.hostFunctionTypeUploadContractWasm(new Uint8Array(4)), [
        signedByWallet,
      ]),
    ).toBeTruthy();
  });

  it("refuses anything that leans on the server account's own authority", () => {
    expect(whyNotSponsored(call(STARDUST, "pay"), [])).toBeTruthy();
    expect(whyNotSponsored(call(STARDUST, "pay"), [usesSponsor])).toBeTruthy();
    expect(whyNotSponsored(call(STARDUST, "pay"), [signedByWallet, usesSponsor])).toBeTruthy();
  });
});
