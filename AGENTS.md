# Agent instructions

Stardust is a Soroban contract (Stellar) that rounds payments up and saves the difference in a Blend
v2 lending pool. See `README.md` for the product and its limits.

## Layout

- `contracts/stardust/src/lib.rs`: the contract (`#![no_std]`)
- `contracts/stardust/src/test.rs`: unit tests, run against the real Blend contracts
- `Cargo.toml`: workspace root, with pinned dependency versions
- `design`: the approved design (`Stardust.html`, 8 MB: do not read it whole) and the logo layers
- `web`: Next.js app. Pages and components are presentational and hold no money logic.
  - `src/app/(app)`: the screens. `src/app/dev`: a debug page
  - `src/components`: the visual pieces. `src/hooks`: everything the screens use
  - `src/styles`: the design as CSS. All colours, sizes and timings are in `tokens.css`, and all
    looping or one-off animations in `motion.css`
  - `src/lib`: money arithmetic, messages, and calls to the chain. `wallet.ts` is the only file that
    touches the passkey library
  - `src/lib/server` and `src/app/api`: server only. Pays fees, sends test dollars, finds wallets
  - `scripts/headless-proof.mjs`: a payment from a smart account, without a browser
  - `scripts/logo-dots.mjs`: samples the logo artwork into the dots of the opening sequence
    (`src/lib/intro.ts`, which runs inline before the page loads)

## Rules

- Testnet only. Never commit secret keys, seed phrases or `.env` files. Identities live in the
  Stellar CLI key store.
- Keep `soroban-sdk` on 25.x: `blend-contract-sdk` 2.25.0 is built on it, and the two must share
  the same SDK version.
- Build with `stellar contract build`, not `cargo build --target wasm32v1-none`. It adds flags and
  metadata the network expects.
- Two behaviours must hold after any change: a Blend failure never blocks a payment, and the Stardust
  contract never holds funds.
- Never hard-code the site's address. Passkey settings and origin checks must follow the address the
  site is served on.
- `SPONSOR_SECRET_KEY` belongs only in `web/.env.local` and the host's variables. Never import `src/lib/server` from browser
  code, except types, and keep `/api/relay` limited to the calls it already allows.
- Amounts are `bigint` base units (7 decimals) everywhere. Convert only to display them.
- Screens show amounts with exactly two decimals. Interest under a cent is "less than 0.01".
- Animate only `transform` and `opacity`, and give every animation a reduced-motion version. The
  prismatic glow is only for the star and for money being saved.
- Every error a user can meet needs a plain message in `src/lib/messages.ts`.
- Before committing changes in `web`, run `npm test`, `npm run lint` and
  `npm run build` there.
- Before committing contract changes, run `cargo fmt --all`, `cargo clippy --all-targets -- -D warnings` and
  `cargo test`.

## How to run

You need:

- [Rust](https://rustup.rs) 1.84 or newer, with the target added by `rustup target add wasm32v1-none`
- [Stellar CLI](https://developers.stellar.org/docs/tools/cli/install-cli) 30 or newer
  (`brew install stellar-cli` on macOS)

### Build and test

```sh
git clone https://github.com/shrooms08/stardust
cd stardust
cargo test
stellar contract build
```

### Try the live contract

Run these in one terminal session. First, create two funded testnet accounts and let them hold USDC:

```sh
stellar keys generate payer --network testnet --fund
stellar keys generate friend --network testnet --fund

STARDUST=CCKBOAYMPFVUOHNTKGJYIHAQCJADWV5IYO4T63FZIM5OTNSSUOEXQDOG
POOL=CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF
USDC=CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU
XLM=CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC
USDC_ASSET=USDC:GATALTGTWIOT6BUDBCZM3Q4OQ4BO2COLOAZ7IYSKPLC2PMSOPPGF5V56
PAYER=$(stellar keys public-key payer)
FRIEND=$(stellar keys public-key friend)

stellar tx new change-trust --source-account payer --network testnet --line $USDC_ASSET
stellar tx new change-trust --source-account friend --network testnet --line $USDC_ASSET
```

Next, get test USDC. This puts up 5,000 free test XLM in the Blend pool and borrows 200 USDC against
it (`2` means supply collateral, `4` means borrow):

```sh
stellar contract invoke --id $POOL --network testnet --source-account payer -- submit \
  --from $PAYER --spender $PAYER --to $PAYER \
  --requests "[{\"request_type\":2,\"address\":\"$XLM\",\"amount\":\"50000000000\"},{\"request_type\":4,\"address\":\"$USDC\",\"amount\":\"2000000000\"}]"
```

Now pay 3.40 USDC, look at the savings and withdraw them. USDC has 7 decimals, so 3.40 is
`34000000`:

```sh
stellar contract invoke --id $STARDUST --network testnet --source-account payer -- \
  pay --from $PAYER --to $FRIEND --token $USDC --amount 34000000

stellar contract invoke --id $STARDUST --network testnet --source-account payer -- \
  stats --user $PAYER

stellar contract invoke --id $STARDUST --network testnet --source-account payer -- \
  withdraw --user $PAYER --amount 2500000

stellar contract invoke --id $STARDUST --network testnet --source-account payer -- \
  withdraw_all --user $PAYER
```

### Deploy your own copy

This uses the variables from the previous section:

```sh
stellar contract deploy --wasm target/wasm32v1-none/release/stardust.wasm \
  --source-account payer --network testnet -- --pool $POOL --token $USDC
```

### Run the web app

```sh
cd web
npm install
echo "SPONSOR_SECRET_KEY=$(stellar keys secret payer)" > .env.local
npm test
npm run dev
```

Then open http://localhost:3100.
