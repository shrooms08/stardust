import { expect, it } from "vitest";
import { walletAddressOf } from "./wallet-address";

it("finds the address of a wallet that exists on testnet from its passkey id", () => {
  const passkeyId = Buffer.from("c910a5d6479bf274521651f3375394a277414281", "hex");
  expect(walletAddressOf(passkeyId)).toBe(
    "CBJJHPIDWGZN55MULTG6NBDLSGDAGBQZV63AASQBLPVNJEEVCJB3HO36",
  );
});
