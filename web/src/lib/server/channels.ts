import { createHmac } from "node:crypto";
import { Keypair } from "@stellar/stellar-sdk";

/** How many accounts pay network fees for users: five people can act at the same moment. */
const CHANNEL_COUNT = 5;

/**
 * The fee-paying accounts, derived from the sponsor's secret so there is only one secret to keep.
 * web/scripts/setup-testnet.mjs derives the same accounts to fund them; a test checks they agree.
 */
export function deriveChannels(sponsorSecret: string): Keypair[] {
  return Array.from({ length: CHANNEL_COUNT }, (_, index) =>
    Keypair.fromRawEd25519Seed(
      createHmac("sha256", sponsorSecret).update(`stardust-channel-${index}`).digest(),
    ),
  );
}
