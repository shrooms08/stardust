/** Public testnet settings, shared by the browser and the server. No secrets here. */
export const RPC_URL = "https://soroban-testnet.stellar.org";
export const HORIZON_URL = "https://horizon-testnet.stellar.org";
export const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";

export const STARDUST = "CCKBOAYMPFVUOHNTKGJYIHAQCJADWV5IYO4T63FZIM5OTNSSUOEXQDOG";
/** Blend's testnet USDC. */
export const USDC = "CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU";
export const USDC_UNIT = 10_000_000n;

/** Round-ups needed for star stages 1, 2 and 3. Without savings the star is at stage 0. */
export const STAR_STAGES = [1, 2, 4];

/**
 * The account that sends test dollars, used to recognise them in the activity list. A local copy set
 * up with scripts/setup-testnet.mjs has its own; otherwise it is the live site's.
 */
export const TEST_DOLLARS_SENDER =
  process.env.NEXT_PUBLIC_TEST_DOLLARS_SENDER ||
  "GAAR6YMJ2YAQWKTWEJR4PQ6WZ2T2DM27WU5HGMZ2F2UY4UUR47TW7CZD";

/** How much "Get test dollars" sends. */
export const TEST_DOLLARS = 50n * USDC_UNIT;

export type Shop = { id: string; name: string; price: bigint; address: string };

/** Testnet accounts standing in for shops. Each one is funded and can receive test USDC. */
export const SHOPS: Shop[] = [
  {
    id: "coffee",
    name: "Coffee",
    price: 3_4000000n,
    address: "GCAHERKSSI2IWUHMCE2RN3SMFSGCH3AM4ZH52EI4ZACC4G24KAHZMXVA",
  },
  {
    id: "lunch",
    name: "Lunch",
    price: 7_2500000n,
    address: "GCLNUMVQQ2HZMWHFUMQRVC5WSLVXOYT7QDUMU7IWB3NLI5773ABRJG7R",
  },
  {
    id: "taxi",
    name: "Taxi",
    price: 12_6000000n,
    address: "GC52LFP5FNJ4RXIZX424W5EJASEWTZIGI45KNZMAD6BNKRRHLJ6QTD5B",
  },
  {
    id: "groceries",
    name: "Groceries",
    price: 23_1500000n,
    address: "GAGL64TAN2JGHFP3BL5IWCK3SN2P65JP5RX7CWHTQD52MAHK47CQCQYQ",
  },
];

/**
 * OpenZeppelin smart account (stellar-accounts v0.8.0) and its passkey verifier on testnet, from
 * smart-account-kit's docs/deployments-stellar-accounts-0.8-2026-10-25.md.
 */
export const ACCOUNT_WASM_HASH = "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1";
export const WEBAUTHN_VERIFIER = "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F";

export const CODE_URL = "https://github.com/shrooms08/stardust";
export const CONTRACT_URL = `https://stellar.expert/explorer/testnet/contract/${STARDUST}`;

export function transactionUrl(hash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${hash}`;
}
