# Stardust

A Soroban contract on Stellar that saves your spare change. Each payment is rounded up to the next
whole token unit, and the difference is supplied to a [Blend v2](https://docs.blend.capital)
lending pool, where it earns yield. Paying 3.40 USDC sends 3.40 and saves 0.60.

**Status: Phase 0, testnet proof only.** Unaudited. Do not use on mainnet.

## Contract

| Function | What it does |
| --- | --- |
| `__constructor(pool, token)` | Sets the Blend pool and the token to save. Fails if the pool does not list the token. |
| `pay(from, to, token, amount)` | Pays `to`, then supplies the round-up to Blend for `from`. Returns the amount saved. |
| `saved(user)` | The user's balance in the pool, including yield. |
| `withdraw(user, amount)` | Moves savings back to the user. Capped at their full balance. |

The Blend position belongs to the user's own address. Stardust never holds funds, and users can
always withdraw from Blend directly.

### Known limits

- `saved` reads the user's whole non-collateral balance of the token in that pool. If they also
  supplied to it outside Stardust, that amount is included.
- `pay` is all or nothing. If Blend refuses the deposit (for example, the pool is frozen, or the
  round-up is a single base unit, 0.0000001), the payment fails too and no money moves.

## Testnet addresses

| What | Address | Source |
| --- | --- | --- |
| Blend v2 pool (`TestnetV2`) | `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF` | [blend-utils/testnet.contracts.json](https://github.com/blend-capital/blend-utils/blob/main/testnet.contracts.json) |
| USDC | `CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU` | same file |
| Stardust contract | `CBUO7AVWUDPIZZYCNEUWUZSC6U6SUZ6M3KAG63NMVBIFE5VG7JC7W6H4` | deployed from this repo, 2026-12-21 |

The [Blend deployments page](https://docs.blend.capital/mainnet-deployments) links to that file.

To get test USDC, use the faucet button on [testnet.blend.capital](https://testnet.blend.capital),
or supply friendbot XLM to the pool as collateral and borrow USDC. The account needs a USDC
trustline first.

## Develop

Needs Rust 1.84+, the `wasm32v1-none` target and the Stellar CLI.

```sh
cargo test               # unit tests against the real Blend contracts
stellar contract build   # writes target/wasm32v1-none/release/stardust.wasm
```

`soroban-sdk` is pinned to 25.x because `blend-contract-sdk` 2.25.0 is built on it.

Keep testnet identities in the Stellar CLI key store (`stellar keys generate`), never in this repo.
