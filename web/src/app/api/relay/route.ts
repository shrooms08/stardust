import { Address, Operation, xdr } from "@stellar/stellar-sdk";
import { ACCOUNT_WASM_HASH, STARDUST } from "@/lib/config";
import { errorResponse, isSameOrigin, submitSponsored } from "@/lib/sponsor";

/**
 * Pays the network fee for a call the user has already signed with their passkey.
 *
 * smart-account-kit posts `{ func, auth }` here and expects `{ success, data: { hash } }` back,
 * the same format as OpenZeppelin's hosted relayer, so that service can replace this route later.
 */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return errorResponse("Requests must come from this site", 403);

  let func: xdr.HostFunction;
  let auth: xdr.SorobanAuthorizationEntry[];
  try {
    const body = (await request.json()) as { func: string; auth: string[] };
    func = xdr.HostFunction.fromXdr(body.func, "base64");
    auth = body.auth.map((entry) => xdr.SorobanAuthorizationEntry.fromXdr(entry, "base64"));
  } catch {
    return errorResponse("Expected a body with base64 `func` and `auth`", 400);
  }

  const refusal = whyNotSponsored(func, auth);
  if (refusal) return errorResponse(refusal, 403);

  try {
    const hash = await submitSponsored(Operation.invokeHostFunction({ func, auth }));
    return Response.json({ success: true, data: { hash, status: "confirmed" } });
  } catch (error) {
    console.error("[relay]", error);
    return errorResponse(error, 502);
  }
}

/** Only creating a wallet and paying through Stardust are sponsored. */
function whyNotSponsored(
  func: xdr.HostFunction,
  auth: xdr.SorobanAuthorizationEntry[],
): string | null {
  // An entry like this would let the caller act as the sponsor account, which signs the transaction.
  const usesSponsorAuthority = auth.some(
    (entry) => entry.credentials.type === "sorobanCredentialsSourceAccount",
  );
  if (auth.length === 0 || usesSponsorAuthority) {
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
    const isPay =
      Address.fromScAddress(contractAddress).toString() === STARDUST &&
      functionName.toString() === "pay";
    return isPay ? null : "Only Stardust payments are sponsored";
  }
  return "This kind of call is not sponsored";
}
