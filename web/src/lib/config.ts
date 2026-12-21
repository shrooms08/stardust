/** Public testnet settings, shared by the browser and the server. No secrets here. */
export const RPC_URL = "https://soroban-testnet.stellar.org";
export const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";

export const STARDUST = "CCKBOAYMPFVUOHNTKGJYIHAQCJADWV5IYO4T63FZIM5OTNSSUOEXQDOG";
/** Blend's testnet USDC. */
export const USDC = "CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU";
export const USDC_UNIT = 10_000_000n;

/** The `stardust-recipient` testnet account, standing in for a shop. */
export const DEMO_SHOP = "GBHDEM7A3LSLA2DGWZPWCNQSQJJ25HOHUMITWGWK7HIH7A2PZ7VF2UZC";

/**
 * OpenZeppelin smart account (stellar-accounts v0.8.0) and its passkey verifier on testnet, from
 * smart-account-kit's docs/deployments-stellar-accounts-0.8-2026-10-25.md.
 */
export const ACCOUNT_WASM_HASH =
  "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1";
export const WEBAUTHN_VERIFIER = "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F";
