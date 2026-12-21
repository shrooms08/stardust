# Stardust

Stardust is a smart contract on Stellar that saves your spare change: each time you pay someone in
USDC, it rounds the payment up to the next whole dollar and puts the difference into a lending pool
to earn yield. It is for people who already pay in stablecoins and want to save without thinking
about it.

## How it works

1. **Pay.** You pay someone 3.40 USDC through Stardust. They receive exactly 3.40.
2. **Round up.** The payment is rounded up to 4.00, which leaves 0.60 of spare change.
3. **Save.** In the same transaction, the 0.60 goes into a [Blend](https://docs.blend.capital)
   lending pool, where it earns yield. The deposit belongs to your own address. Stardust never holds
   your money.
4. **Withdraw.** Take out part of your savings, or all of it, whenever the pool has funds available.

The payment comes first. If Blend refuses the deposit, the payment still goes through and the spare
change stays in your wallet.

| Function | What it does |
| --- | --- |
| `pay(from, to, token, amount)` | Pays `to`, then tries to save the round-up. Returns the amounts paid and saved, and a status. |
| `stats(user)` | Total saved, total withdrawn, number of round-ups, current value with yield, and whole pool balance. |
| `saved(user)` | Whole pool balance only. Includes anything the user supplied to Blend without Stardust. |
| `withdraw(user, amount)` | Returns part of the savings to the user. |
| `withdraw_all(user)` | Returns all Stardust savings, including yield. |

## What is real today

**Built:** the contract, live on Stellar testnet and saving into Blend's own testnet pool, with 34
unit tests that run against Blend's compiled contracts.

**Also built:** a web app in `web` with the complete flow. You create a wallet with your fingerprint,
get test dollars, pay, watch your star grow with every round-up, withdraw, and sign back in with your
passkey. Your wallet needs no XLM, because the app's server pays the network fees
([example payment](https://stellar.expert/explorer/testnet/tx/40f4745c8353edb5b3dc270b726662dd8f7532807a4069050f5f93f89ed7dd13)).

It is live at
[stardust-production-4533c3fb.up.railway.app](https://stardust-production-4533c3fb.up.railway.app).

| Landing page |
| --- |
| ![The landing page of Stardust, with the tagline: Your spare change, saved in the stars](docs/screenshots/landing.png) |

| Pay confirmation | Savings |
| --- | --- |
| <img src="docs/screenshots/pay-confirmation.png" width="300" alt="Paying 3.40 for coffee: 0.60 goes to your savings and 4.00 leaves your wallet"> | <img src="docs/screenshots/savings.png" width="300" alt="The Savings screen, with a star that grows with every round-up and 1.35 saved"> |

**Limits:** Stardust is not on mainnet, and it supports one token, USDC.

## Live on testnet

Contract:
[`CCKBOAYMPFVUOHNTKGJYIHAQCJADWV5IYO4T63FZIM5OTNSSUOEXQDOG`](https://stellar.expert/explorer/testnet/contract/CCKBOAYMPFVUOHNTKGJYIHAQCJADWV5IYO4T63FZIM5OTNSSUOEXQDOG)
on Stellar testnet.

| Transaction | Result |
| --- | --- |
| [Pay 3.40 USDC](https://stellar.expert/explorer/testnet/tx/c35c4e631e2dbf0ae683250087a95e88bef7ebbddf9e1ec19ca3ea01a6723fb7) | Recipient got 3.40, and 0.60 was saved to Blend |
| [Pay 2.00 USDC](https://stellar.expert/explorer/testnet/tx/f2e915a741c4143568d9a1e3c46c1c4e3ebcc1a2eb1a0122a37e3fd974082a70) | Exact amount, so nothing to save |
| [Withdraw 0.25 USDC](https://stellar.expert/explorer/testnet/tx/b82bfd348dadf1638749388e4256f75c91296fcf34d732206567799ca9ce57d3) | 0.25 back to the payer |
| [Withdraw all](https://stellar.expert/explorer/testnet/tx/3c07b7d43a1571e3d86e81ffadb8f027ffc7f1d7f5e5edf6487ba8d01a08b294) | The remaining 0.3499999 back to the payer (Blend rounds down by 0.0000001) |

The pool and USDC addresses used below come from Blend's
[testnet address list](https://github.com/blend-capital/blend-utils/blob/main/testnet.contracts.json).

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

You need Node.js 24, a browser with passkey support, and a funded testnet account that
holds test USDC. The `payer` account from above works. This puts its secret key in `web/.env.local`,
which git ignores:

```sh
cd web
npm install
echo "SPONSOR_SECRET_KEY=$(stellar keys secret payer)" > .env.local
npm test
npm run dev
```

Then open http://localhost:3100. There is a debug page with technical details at `/dev`.

Each wallet can get 50 test dollars once, and the app gives them out at most 40 times a day.

### How the live site is configured

The site is made to run on [Railway](https://railway.com), from the `web` folder of this repository.
`web/railpack.json` and `web/package.json` fix the Node version and the build and start commands. In
the Railway dashboard, set the root directory to `/web` and the health check path to `/api/health`.

| Environment variable | What it is |
| --- | --- |
| `SPONSOR_SECRET_KEY` | Required. Secret key of the testnet account that gives out test dollars. The five accounts that pay network fees are derived from it and get their XLM from friendbot. |
| `ENABLE_DEV_PAGE` | Optional. Set to `true` to open the debug page at `/dev`, which is off on a live site. |

The site works on whatever address it is served from. Passkeys belong to that address, so a wallet
created on one address cannot be opened on another.

## Risks

- **Stardust is unaudited hackathon code on testnet.** Do not use it with real money. The passkey
  wallet library it uses, [smart-account-kit](https://github.com/stellar/smart-account-kit), is
  also unaudited.
- **Blend is a third-party lending protocol, and savings carry its risk.** In February 2026 the
  YieldBlox pool on Blend V2 lost about $10 million. Published analysis
  ([BlockSec](https://blocksec.com/blog/yieldblox-dao-incident-on-stellar-oracle-misconfiguration-enabled-a-10m-drain))
  blames how that pool's price oracle was configured, not Blend's core contracts, but depositors in
  any pool depend on how it is run.
- **Saving can be skipped.** If the pool refuses a deposit, the payment completes and nothing is
  saved. The network does not let a contract catch every kind of failure: if a transaction runs out
  of its resource limits, the whole transaction fails, including the payment, and no money moves.
- **The history list covers 7 days.** The network does not keep events for longer. The totals always
  include everything.
- **Limits per visitor reset when the server restarts.** They are kept in memory. The once-per-wallet
  and daily limits on test dollars are read from the chain and do not reset.
- **Withdrawals depend on the pool.** If too much of it is lent out, you may have to wait.
- **Moving savings through Blend directly can blur the numbers.** If you withdraw your savings in
  Blend and then supply your own money before using Stardust again, Stardust may count some of that
  money as savings. Withdrawals still only ever go to you.

## Credit

The round-up savings idea is inspired by round-up apps on other chains. This is a new implementation
for Stellar, built during the hackathon window.

The fonts are DM Sans and DM Mono, under the SIL Open Font License (`web/src/fonts`). The design source,
produced during the hackathon, is in `design`.

Licensed under [MIT](LICENSE).
