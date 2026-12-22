# Stardust

[![Checks](https://github.com/shrooms08/stardust/actions/workflows/checks.yml/badge.svg)](https://github.com/shrooms08/stardust/actions/workflows/checks.yml)

Stardust rounds each USDC payment up to the next whole dollar and saves the difference in a Blend
lending pool, under your own address, on Stellar testnet.

Live: [stardust-production-4533c3fb.up.railway.app](https://stardust-production-4533c3fb.up.railway.app)

<img src="docs/screenshots/opening.webp" width="480" alt="The opening: dust turns inward and forms the Stardust logo">

## Try it in 60 seconds

1. Open the [live site](https://stardust-production-4533c3fb.up.railway.app) and choose **Create
   wallet**. Confirm with your fingerprint or face. This creates a passkey wallet on testnet.
2. On Home, tap **Add** to receive 50 test dollars.
3. Tap **Pay**, then **Coffee**, then **Pay with passkey**. You pay 3.40, and 0.60 goes to your
   savings.
4. Tap **See savings**, or **Savings** in the menu, to see the saved amount and your star.

Tested by a person: Brave on a Mac, and Brave on an iPhone 17.

Also run by scripts, not by a person: the whole flow (create, test dollars, pay, withdraw, withdraw
everything, sign out, sign in) in headless Chromium (Chrome for Testing 156) and in Playwright's
WebKit build (the Safari 27.2 engine), at 390 and 1440 pixels wide, with a software stand-in for the
passkey.

| Landing page | Pay confirmation | Savings |
| --- | --- | --- |
| <img src="docs/screenshots/landing.png" width="420" alt="The landing page: Your spare change, saved in the stars"> | <img src="docs/screenshots/pay-confirmation.png" width="200" alt="Paying 3.40 for coffee: 0.60 goes to your savings and 4.00 leaves your wallet"> | <img src="docs/screenshots/savings.png" width="200" alt="The Savings screen after one round-up: 0.60 saved"> |

## What it is and who it is for

Stardust is a smart contract and a web app. The contract makes a payment and, in the same
transaction, saves the spare change from rounding it up. The web app is a wallet built around it:
passkey sign-in, no seed phrase, and no XLM needed for fees.

It is for people who already pay in stablecoins and would like to save without thinking about it,
and for wallet developers who want to offer round-up savings by calling one contract function.

## How it works

1. **Pay.** A wallet calls `pay(from, to, token, amount)`. The recipient receives exactly `amount`,
   for example 3.40 USDC.
2. **Round up.** The contract rounds the amount up to the next whole unit, 4.00, which leaves 0.60.
3. **Save.** In the same transaction the contract supplies the 0.60 to
   [Blend](https://docs.blend.capital)'s testnet pool for `from`. The pool position belongs to the
   payer's own address and earns the pool's interest. **The Stardust contract never holds user
   funds**: the tokens go from the payer to the recipient and from the payer to Blend. Stardust only
   keeps a record of how much each user saved and withdrew through it.
4. **Withdraw.** `withdraw(user, amount)` or `withdraw_all(user)` moves savings from the pool back to
   the user's wallet.

When the savings step cannot run, the payment still completes and nothing is saved. The receipt and
a `save_skipped` event say why: the amount was already whole, the round-up was smaller than Blend's
smallest deposit, the payer could not afford the round-up, or Blend refused the deposit (for example
because the pool is frozen or full). The one exception is described under
[Risks and known limits](#risks-and-known-limits).

## What is real and what is not

- **Testnet only, with test dollars.** Nothing here touches mainnet or real money. The test dollars
  are Blend's testnet USDC, which the server borrows from Blend's testnet pool against free testnet
  XLM.
- **Network fees are paid by our server account** in this demo, through five fee-paying accounts
  derived from its key. A real deployment would need its own way to pay or pass on fees.
- **Wallets are passkey smart accounts** made with [smart-account-kit](https://github.com/stellar/smart-account-kit),
  whose authors describe it as unaudited integration software. The OpenZeppelin account contracts it
  deploys (`stellar-accounts` 0.8.0) were audited at an earlier version than the one deployed, as the
  kit's README states.
- **The amounts on the landing page are examples**, marked "Example": the phone picture and the
  "One day of spare change" story are not anyone's live data.
- **The shops are testnet accounts** standing in for a coffee shop, lunch, a taxi and groceries.
  "Pay someone else" sends to any testnet address that can hold USDC.
- **History covers about 7 days.** The network keeps contract events for 7 days. Totals always
  include everything.
- **Signing in on a second physical device has not been confirmed by a person.** Passkeys that sync
  between devices should work, but this has not been checked.
- **Each wallet gets 50 test dollars once.** The live site gives out at most 150 a day, and at most 10
  a day to one visitor.
- **The contract is unaudited hackathon code.**

## Which parts of Stellar it uses

| Part | Version | Released | Checked against |
| --- | --- | --- | --- |
| Soroban smart contracts, written with `soroban-sdk` | 25.3.2 | 21 July 2026 | crates.io |
| Stellar CLI, to build and deploy the contract | 30.1.0 | 15 December 2026 | GitHub release |
| `@stellar/stellar-sdk` (JavaScript), in the web app and server | 17.5.0 | 2 December 2026 | npm registry |
| Smart accounts: OpenZeppelin `stellar-accounts` contracts, through `smart-account-kit` | 0.8.0 and 0.11.1 | 20 October and 9 December 2026 | crates.io, npm registry |
| Blend v2, through `blend-contract-sdk` | 2.25.0 | 26 January 2026 | crates.io |
| Stellar RPC and Horizon on testnet | RPC reports 30.0.1, protocol 30 | (network service) | RPC `getVersionInfo` |
| Passkey signature checks on chain (secp256r1) | Protocol 21 | 2024 | [stellar.org](https://stellar.org/blog/developers/protocol-21-is-live-on-stellar-mainnet) |
| Contract constructors (`__constructor`) | Protocol 22 | 2024 | [stellar.org](https://stellar.org/blog/developers/announcing-protocol-22) |
| Stellar Asset Contract: test USDC is a classic asset used through its token contract | | (built into the network) | Horizon shows the balances on USDC trustlines |

The first five rows are versions released in 2026. Stardust uses no feature that is new in
protocol 30.

## On-chain proof

Network: Stellar testnet. Contract:
[`CCKBOAYMPFVUOHNTKGJYIHAQCJADWV5IYO4T63FZIM5OTNSSUOEXQDOG`](https://stellar.expert/explorer/testnet/contract/CCKBOAYMPFVUOHNTKGJYIHAQCJADWV5IYO4T63FZIM5OTNSSUOEXQDOG).

| Transaction | What it shows |
| --- | --- |
| [`eb6d5377…`](https://stellar.expert/explorer/testnet/tx/eb6d5377387632dfdf6ff045142ee23ad101a771c25071003f33d918e07f7d39) | `pay` 3.40 USDC: the recipient got 3.40 and 0.60 was saved to Blend (status `Saved`) |
| [`a92eb4f5…`](https://stellar.expert/explorer/testnet/tx/a92eb4f5e6cd8abee753d5feb7d06a23dfcd4720529f838190caf736aea01262) | `pay` 2.00 USDC: already a whole amount, so nothing saved (status `ExactAmount`) |
| [`44266610…`](https://stellar.expert/explorer/testnet/tx/44266610237b839787c32611619b94da436cfd1a816de01510625231c54d664d) | `withdraw` 0.25 USDC back to the payer |
| [`dfcbafba…`](https://stellar.expert/explorer/testnet/tx/dfcbafba380ad6c0795161ea8ec825c0d439c90a0e4a57bd1f515a1e99326628) | `withdraw_all`: the remaining 0.3499999 back to the payer (Blend rounds shares down by 0.0000001) |
| [`40f4745c…`](https://stellar.expert/explorer/testnet/tx/40f4745c8353edb5b3dc270b726662dd8f7532807a4069050f5f93f89ed7dd13) | `pay` from a passkey wallet through the web app, with the fee paid by the server |
| [`ce80ec5f…`](https://stellar.expert/explorer/testnet/tx/ce80ec5ff72186a38549a198d453900752f0cff543f793d57bcf997baffd9468) | `withdraw_all` from a passkey wallet through the web app, one of six users withdrawing at the same moment |

The first four were sent from a plain testnet account with the Stellar CLI. The pool and USDC
addresses are from Blend's
[testnet address list](https://github.com/blend-capital/blend-utils/blob/main/testnet.contracts.json).

## How to run

Prerequisites:

- [Rust](https://rustup.rs) 1.84 or newer, with `rustup target add wasm32v1-none`
- [Stellar CLI](https://developers.stellar.org/docs/tools/cli/install-cli) 30 or newer (only to build
  and deploy the contract)
- [Node.js](https://nodejs.org) 24 and npm
- A browser with passkeys (Chrome, Brave, Safari or Edge) on a device with a fingerprint or face
  sensor, a PIN, or a phone to scan with

```sh
git clone https://github.com/shrooms08/stardust
cd stardust
cargo test                # the contract's tests
stellar contract build    # builds target/wasm32v1-none/release/stardust.wasm

cd web
npm ci
npm run setup             # testnet accounts and test USDC for your copy (about 40 seconds)
npm test                  # the web app's tests
npm run dev               # the app, at http://localhost:3100
```

`npm run setup` ([`web/scripts/setup-testnet.mjs`](web/scripts/setup-testnet.mjs)) works only on
testnet. It creates a server account, has friendbot fund it and the five fee-paying accounts with
test XLM, supplies 8,000 test XLM to Blend's testnet pool and borrows 500 test USDC against it
(enough for ten wallets), and writes `web/.env.local`. It never prints the secret key. Running it
again reuses the same account and only borrows more when the account holds less than 100 test USDC.

If friendbot refuses (it limits requests), wait a minute and run `npm run setup` again. If it keeps
refusing, fund the account it printed with friendbot by hand at
`https://friendbot.stellar.org?addr=<account>` and run it again.

Your local app uses the live contract and its own server account. Passkeys belong to the address a
site is served from, so wallets made on `localhost` and on the live site are separate.

Other commands, from `web`: `npm run lint`, `npm run typecheck`, `npm run build` and `npm start`
(the production build). From the repository root: `cargo fmt --all` and
`cargo clippy --all-targets -- -D warnings`.

Environment variables (in `web/.env.local`, or the host's settings):

| Name | Needed | What it is |
| --- | --- | --- |
| `SPONSOR_SECRET_KEY` | yes | Secret key of the testnet account that gives out test dollars and from which the fee accounts are derived. Server only. |
| `NEXT_PUBLIC_TEST_DOLLARS_SENDER` | no | That account's public key, so the activity list can name test dollars. Defaults to the live site's. |
| `ENABLE_DEV_PAGE` | no | `true` opens the debug page at `/dev` on a production build. It is always open with `npm run dev`. |
| `RAILWAY_PUBLIC_DOMAIN`, `RAILWAY_GIT_COMMIT_SHA` | no | Set by Railway: the site's address for share images, and the commit shown by `/api/health`. |

To deploy your own copy of the contract (uses a Stellar CLI identity of your own, here `me`):

```sh
stellar contract deploy --wasm target/wasm32v1-none/release/stardust.wasm \
  --source-account me --network testnet -- \
  --pool CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF \
  --token CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU
```

The live site runs on [Railway](https://railway.com) from the `web` folder (`web/railpack.json`),
with the health check at `/api/health`.

## Build on Stardust

A wallet calls `pay` instead of a plain token transfer. This example
([`web/scripts/example-pay.mjs`](web/scripts/example-pay.mjs)) pays 3.40 test USDC from a testnet
account and then reads its totals. It was run as shown; a passkey wallet does the same with its own
address as `from` and signs the authorisation with its passkey.

```js
import { Address, Contract, Keypair, Networks, TransactionBuilder, nativeToScVal, rpc, scValToNative } from "@stellar/stellar-sdk";

const server = new rpc.Server("https://soroban-testnet.stellar.org");
const stardust = new Contract("CCKBOAYMPFVUOHNTKGJYIHAQCJADWV5IYO4T63FZIM5OTNSSUOEXQDOG");
const USDC = "CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU";
const COFFEE_SHOP = "GCAHERKSSI2IWUHMCE2RN3SMFSGCH3AM4ZH52EI4ZACC4G24KAHZMXVA";
const payer = Keypair.fromSecret(process.env.STELLAR_SECRET);
const address = (value) => new Address(value).toScVal();

async function build(method, ...args) {
  const account = await server.getAccount(payer.publicKey());
  return new TransactionBuilder(account, { fee: "10000", networkPassphrase: Networks.TESTNET })
    .addOperation(stardust.call(method, ...args)).setTimeout(60).build();
}

// pay(from, to, token, amount): 7 decimals, so 3.40 is 34000000
const payment = await server.prepareTransaction(await build("pay",
  address(payer.publicKey()), address(COFFEE_SHOP), address(USDC), nativeToScVal(34_000_000n, { type: "i128" })));
payment.sign(payer);
const sent = await server.sendTransaction(payment);
const done = await server.pollTransaction(sent.hash, { attempts: 30 });
console.log("receipt", scValToNative(done.returnValue)); // { paid: 34000000n, saved: 6000000n, status: ['Saved'] }

// stats(user) only reads, so a simulation answers it
const simulation = await server.simulateTransaction(await build("stats", address(payer.publicKey())));
console.log("stats", scValToNative(simulation.result.retval));
```

```sh
cd web && STELLAR_SECRET=S... node scripts/example-pay.mjs
```

Public functions ([`contracts/stardust/src/lib.rs`](contracts/stardust/src/lib.rs)):

| Function | What it does |
| --- | --- |
| `__constructor(pool, token)` | Runs once at deployment. Sets the Blend pool and the token, and fails if the pool does not list the token. |
| `pay(from, to, token, amount) -> Receipt` | Pays `amount` to `to`, then tries to save the round-up for `from`. `Receipt { paid, saved, status }`. |
| `stats(user) -> Stats` | `total_saved`, `total_withdrawn`, `round_ups`, `current_value` (savings with interest) and `pool_position` (the user's whole pool balance). |
| `saved(user) -> i128` | The user's whole non-collateral pool balance, including anything supplied without Stardust. |
| `withdraw(user, amount) -> i128` | Returns `amount` of the savings, or everything if `amount` is more. Returns what was withdrawn. |
| `withdraw_all(user) -> i128` | Returns all Stardust savings with interest, leaving anything the user supplied on their own. |

`status` is one of `Saved`, `ExactAmount`, `TooSmall`, `InsufficientBalance` or `DepositFailed`.
Amounts are in the token's base units (7 decimals for USDC).

Errors:

| Code | Name | Meaning |
| --- | --- | --- |
| 1 | `WrongToken` | The token is not the one the contract was set up with. |
| 2 | `InvalidAmount` | The amount is zero or negative. |
| 3 | `SelfPayment` | The payer and the recipient are the same address. |
| 4 | `InsufficientBalance` | The payer holds less than the payment amount. |
| 5 | `PaymentFailed` | The token refused the payment, for example because the recipient cannot hold it. |
| 6 | `NothingSaved` | There are no Stardust savings left to withdraw. |
| 7 | `WithdrawFailed` | Blend refused the withdrawal, for example because too much of the pool is lent out. |
| 8 | `TokenNotInPool` | At deployment: the pool does not list the token. |

Events:

| Event | Topics | Data |
| --- | --- | --- |
| `round_up` | `payer`, `recipient` | `token`, `paid`, `saved` |
| `save_skipped` | `payer`, `recipient` | `token`, `paid`, `reason` |
| `withdraw` | `user` | `amount` |

## Repository map

| Path | What it holds |
| --- | --- |
| `contracts/stardust/src/lib.rs` | The contract |
| `contracts/stardust/src/test.rs` | Its tests, run against Blend's compiled contracts |
| `web/src/app` | The web app's screens, and its server routes in `api` |
| `web/src/components`, `web/src/hooks` | What the screens are made of, and the state they use |
| `web/src/lib` | Amounts, messages, calls to the network; `lib/server` is server only |
| `web/src/styles` | The design: `tokens.css` for colours, sizes and motion timings, `motion.css` for animation |
| `web/scripts` | Setup, the example above, and the generators for the font, logo dots and notices |
| `design` | The design source and the logo artwork |
| `.github/workflows/checks.yml` | The checks run on every push |

## Tests

- **Contract: 34 tests** (`cargo test`), run in the Soroban test environment against Blend's compiled
  pool contracts. They cover paying with and without a round-up, every reason saving can be skipped
  (exact amount, too small, unaffordable, frozen pool, full pool), refused payments and withdrawals,
  signatures, partial and full withdrawals with interest, keeping Stardust savings apart from the
  user's own Blend supply, events, storage lifetimes, and a full withdrawal signed before interest
  moves the amount.
- **Web app: 156 tests** in 16 files (`npm test`). They cover amount parsing and formatting, the
  messages for every error, the activity list, recipients, star stages, rolling digits, that every
  animation takes its timing from one set of motion tokens, and on
  the server: which calls the fee relay accepts, origin checks, rate limits, the fee accounts, the
  daily count of test dollars, and recognising a transaction that failed because its simulation went
  out of date.
- **Not covered by automated tests in this repository:** the screens themselves. The browser runs
  described under [Try it in 60 seconds](#try-it-in-60-seconds) were scripted outside the repository.

The [Checks](.github/workflows/checks.yml) workflow runs formatting, lints, type checks, both test
suites and both builds on every push. It needs no secrets.

## Risks and known limits

- **Blend is a third-party lending protocol, and savings carry its risk.** On 22 February 2026 a
  Blend v2 pool run by YieldBlox DAO lost about $10 million through oracle price manipulation.
  Published analyses ([BlockSec](https://blocksec.com/blog/yieldblox-dao-incident-on-stellar-oracle-misconfiguration-enabled-a-10m-drain),
  [Halborn](https://www.halborn.com/blog/post/explained-the-yieldblox-hack-february-2026)) attribute it
  to that pool's oracle and collateral settings rather than Blend's core contracts, but depositors in
  any pool depend on how it is run.
- **"The payment always goes through" has one exception.** The contract catches Blend's refusals, but
  the network does not let a contract catch every failure: if a transaction runs out of its resource
  limits, the whole transaction fails, including the payment, and no money moves.
- **Withdrawals depend on the pool.** If too much of it is lent out, a withdrawal can be refused until
  funds return.
- **Withdrawing everything can leave 0.0000001** because Blend rounds shares down.
- **Faucet limits.** Friendbot limits requests, so `npm run setup` may need running again. Test
  dollars are limited to once per wallet, 150 a day on the live site and 10 a day per visitor; the fee
  relay accepts 30 requests per 10 minutes from one visitor. Limits per visitor are kept in memory and
  reset when the server restarts.
- **The demo's fees depend on one server account.** If its fee accounts run out of test XLM, or it runs
  out of test USDC, the matching features stop until it is topped up. `/api/health` reports both.
- **Using Blend directly can blur the numbers.** If someone withdraws their savings in Blend itself and
  then supplies their own money before using Stardust again, Stardust may count some of that money as
  savings. Withdrawals still only ever go to them.
- **Unaudited.** Stardust and the passkey wallet kit are unaudited. Do not use them with real money.

## Credits and licences

- The round-up savings idea is inspired by round-up apps on other chains.
- The landing page's motion was modelled on the behaviour of [prima.markets](https://prima.markets).
  All of its code was written for this project; no code or assets were taken from that site.
- Fonts: DM Sans and DM Mono, under the SIL Open Font License 1.1
  ([`web/src/fonts`](web/src/fonts)).
- The Stardust logo is the project owner's own artwork.
- Main libraries: `soroban-sdk` (Apache-2.0), `blend-contract-sdk` (MIT), `@stellar/stellar-sdk`
  (Apache-2.0), `smart-account-kit` (Apache-2.0), `@simplewebauthn/browser` (MIT), Next.js (MIT),
  React (MIT) and Motion (MIT). Every dependency and its licence is listed in
  [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Licence

[MIT](LICENSE).
