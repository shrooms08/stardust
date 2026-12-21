import { Keypair } from "@stellar/stellar-sdk";
import { expect, it } from "vitest";
import { deriveChannels as fromSetupScript } from "../../../scripts/setup-testnet.mjs";
import { deriveChannels } from "./channels";

it("derives the same fee-paying accounts as the setup script funds", () => {
  const secret = Keypair.random().secret();
  const server = deriveChannels(secret).map((keypair) => keypair.publicKey());
  const script = fromSetupScript(secret).map((keypair: Keypair) => keypair.publicKey());
  expect(server).toHaveLength(5);
  expect(script).toEqual(server);
});
