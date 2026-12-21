import { StrKey } from "@stellar/stellar-sdk";

export type RecipientProblem = "empty" | "invalid" | "own_wallet";

/** Checks an address someone typed. Accounts start with G and smart wallets with C. */
export function checkRecipient(
  text: string,
  ownWallet: string,
): { ok: true; address: string } | { ok: false; problem: RecipientProblem } {
  const address = text.trim();
  if (address === "") return { ok: false, problem: "empty" };
  if (!StrKey.isValidEd25519PublicKey(address) && !StrKey.isValidContract(address)) {
    return { ok: false, problem: "invalid" };
  }
  if (address === ownWallet) return { ok: false, problem: "own_wallet" };
  return { ok: true, address };
}

/** "CBJJ...HO36" */
export function shortAddress(address: string): string {
  return `${address.slice(0, 4)}...${address.slice(-4)}`;
}
