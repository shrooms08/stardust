# Agent instructions

Stardust is a Soroban contract on Stellar testnet that pays, rounds the payment up to the next whole
unit and supplies the difference to a Blend v2 pool for the payer, plus a Next.js web app in `web`.
`README.md` describes the product, its limits and the contract's interface.

## Layout

- `contracts/stardust/src/lib.rs`: the contract (`#![no_std]`). `test.rs`: its tests, which run
  against Blend's compiled contracts from `blend-contract-sdk`
- `Cargo.toml`: workspace root, with pinned dependency versions
- `design`: the design source (`Stardust.html`, 8 MB: do not read it whole) and the logo layers
- `web`: the Next.js app
  - `src/app/(app)`: the screens. `src/app/api`: server routes. `src/app/dev`: a debug page, open in
    development and, in production, only with `ENABLE_DEV_PAGE=true`
  - `src/components`: the visual pieces. `src/hooks`: the state the screens use. Components hold no
    money logic
  - `src/lib`: amounts, messages and calls to the network. `wallet.ts` is the only file that uses
    the passkey library. `intro.ts` is the opening sequence, run as an inline script
  - `src/lib/server`: server only. Fee accounts, test dollars, the relay policy, wallet lookup
  - `src/styles`: CSS. Colours, sizes and timings are in `tokens.css`; animations in `motion.css`.
    Every duration, curve, stagger and spring comes from `src/lib/motion.ts`, which `tokens.css`
    repeats as custom properties (`src/lib/motion.test.ts` keeps them equal)
  - `scripts/setup-testnet.mjs`: creates and funds a testnet server account and writes `.env.local`
  - `scripts/example-pay.mjs`: the README's example of calling `pay` and `stats`
  - `scripts/headless-proof.mjs`: a payment from a smart account without a browser
  - `scripts/logo-dots.mjs`, `scripts/inline-font.mjs`, `scripts/third-party-notices.mjs`: generate
    `src/lib/logo-dots.ts`, `src/styles/font-sans.css` and `THIRD_PARTY_NOTICES.md`
- `.github/workflows/checks.yml`: the checks run on every push

## Commands

Contract, from the repository root: `cargo test`, `cargo fmt --all`,
`cargo clippy --all-targets -- -D warnings`, and `stellar contract build` (not
`cargo build --target wasm32v1-none`: the CLI adds flags and metadata the network expects).

Web app, from `web`: `npm ci`, `npm run setup` (testnet accounts and `.env.local`), `npm run dev`
(http://localhost:3100), `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`,
`npm start`.

Before committing contract changes, run the format, clippy and test commands. Before committing web
changes, run `npm test`, `npm run lint`, `npm run typecheck` and `npm run build`.

## Rules

- Testnet only. Never commit secret keys, seed phrases or `.env` files. Identities live in the
  Stellar CLI key store.
- `SPONSOR_SECRET_KEY` belongs only in `web/.env.local` and the host's variables. Never import
  `src/lib/server` from browser code, except types. Keep `/api/relay` limited to the calls it allows.
- Keep `soroban-sdk` on 25.x: `blend-contract-sdk` 2.25.0 is built on it, and both must use the same
  SDK version.
- After any change, a Blend failure must not block a payment, and the contract must not hold funds.
- Do not hard-code the site's address. Passkey settings and origin checks follow the address the site
  is served on.
- Amounts are `bigint` base units (7 decimals). Convert only to display them, with exactly two
  decimals; interest under a cent shows as "less than 0.01".
- Animate only `transform` and `opacity`, give every animation a reduced-motion version, and keep the
  landing page's effects out of the signed-in screens. Take every duration and curve from the motion
  tokens; time animations by the clock, never by counting frames.
- Every error a user can meet needs a plain message in `src/lib/messages.ts`.
- The visual design is fixed: change visuals only to fix a defect.
