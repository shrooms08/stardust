// Sets up a local copy of the web app on Stellar testnet, so it can create wallets, pay fees and give
// out test dollars without the live site's key. Run from web/: npm run setup
//
// It creates (or reuses) a server account, funds it and the five fee-paying accounts with friendbot,
// borrows test USDC from Blend's testnet pool against test XLM, and writes web/.env.local.
// It never prints the secret key, refuses any network but testnet, and is safe to run again.
import { createHmac } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  Address,
  Asset,
  Contract,
  Keypair,
  Networks,
  Operation,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";

const RPC_URL = "https://soroban-testnet.stellar.org";
const HORIZON_URL = "https://horizon-testnet.stellar.org";
const FRIENDBOT_URL = "https://friendbot.stellar.org";
/** Blend's testnet pool and the tokens it lists (the same ones the app and contract use). */
const POOL = "CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF";
const XLM = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const USDC = "CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU";
const USDC_ASSET = new Asset("USDC", "GATALTGTWIOT6BUDBCZM3Q4OQ4BO2COLOAZ7IYSKPLC2PMSOPPGF5V56");
const UNIT = 10_000_000n;
/** Friendbot gives 10,000 XLM. 8,000 go to Blend as collateral for 500 USDC: ten wallets' worth. */
const COLLATERAL = 8_000n * UNIT;
const BORROW = 500n * UNIT;
/** Below this many USDC a second run borrows more against the same collateral. */
const LOW_USDC = 100n * UNIT;
const CHANNEL_COUNT = 5;
const ENV_FILE = fileURLToPath(new URL("../.env.local", import.meta.url));

/** The fee-paying accounts, derived from the secret exactly as src/lib/server/channels.ts does. */
export function deriveChannels(secret) {
  return Array.from({ length: CHANNEL_COUNT }, (_, index) =>
    Keypair.fromRawEd25519Seed(
      createHmac("sha256", secret).update(`stardust-channel-${index}`).digest(),
    ),
  );
}

const server = new rpc.Server(RPC_URL);
const say = (text) => console.log(text);

async function main() {
  const network = await server.getNetwork();
  if (network.passphrase !== Networks.TESTNET) {
    throw new Error(`${RPC_URL} is not Stellar testnet. This script only runs on testnet.`);
  }

  const env = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, "utf8") : "";
  const existing = env.match(/^SPONSOR_SECRET_KEY=(S[A-Z2-7]{55})\s*$/m)?.[1];
  const sponsor = existing ? Keypair.fromSecret(existing) : Keypair.random();
  say(
    existing
      ? "Using the server account already in web/.env.local."
      : "Created a new server account.",
  );
  say(`  Server account: ${sponsor.publicKey()}`);
  // Saved at once, so a run that stops part-way carries on with the same account next time.
  writeEnv(env, sponsor);

  // 1. The server account and the five fee-paying accounts, funded by friendbot
  await fund(sponsor.publicKey(), "server account");
  const channels = deriveChannels(sponsor.secret());
  for (const [index, channel] of channels.entries())
    await fund(channel.publicKey(), `fee account ${index + 1}`);

  // 2. Test USDC: a trustline, then XLM as collateral in Blend and a USDC loan against it
  const balances = await readBalances(sponsor.publicKey());
  if (balances.usdc === null) {
    await send(sponsor, Operation.changeTrust({ asset: USDC_ASSET }));
    say("  Allowed the server account to hold test USDC.");
  }
  const usdc = balances.usdc ?? 0n;
  if (usdc >= LOW_USDC) {
    say(`  It already holds ${format(usdc)} test USDC. No loan needed.`);
  } else {
    const position = await readPosition(sponsor.publicKey());
    const requests = [];
    if (!position.collateral) requests.push(request(2, XLM, COLLATERAL)); // 2: supply collateral
    requests.push(request(4, USDC, BORROW)); // 4: borrow
    await send(
      sponsor,
      new Contract(POOL).call(
        "submit",
        ...[sponsor, sponsor, sponsor].map((k) => new Address(k.publicKey()).toScVal()),
        xdr.ScVal.scvVec(requests),
      ),
      { contract: true },
    );
    say(
      position.collateral
        ? `  Borrowed ${format(BORROW)} test USDC from Blend against the XLM already supplied.`
        : `  Supplied ${format(COLLATERAL)} test XLM to Blend as collateral and borrowed ${format(BORROW)} test USDC.`,
    );
  }
  const after = await readBalances(sponsor.publicKey());
  say(
    `  Now holds ${format(after.usdc ?? 0n)} test USDC: ${(after.usdc ?? 0n) / (50n * UNIT)} wallets at 50 each.`,
  );

  say(
    "Saved in web/.env.local (the secret key is in it; it is not printed and git ignores the file).",
  );
  say("Next: npm run dev, then open http://localhost:3100");
}

/** Writes web/.env.local, readable only by you, keeping any other settings in it. */
function writeEnv(env, sponsor) {
  const lines = env
    .split("\n")
    .filter((line) => line && !/^(SPONSOR_SECRET_KEY|NEXT_PUBLIC_TEST_DOLLARS_SENDER)=/.test(line));
  lines.push(
    `SPONSOR_SECRET_KEY=${sponsor.secret()}`,
    `NEXT_PUBLIC_TEST_DOLLARS_SENDER=${sponsor.publicKey()}`,
  );
  writeFileSync(ENV_FILE, lines.join("\n") + "\n", { mode: 0o600 });
}

/** Friendbot gives a new testnet account 10,000 XLM. An account that exists already is left alone. */
async function fund(address, label) {
  try {
    await server.getAccount(address);
    say(`  ${label}: already exists.`);
    return;
  } catch {
    // not created yet
  }
  const response = await fetch(`${FRIENDBOT_URL}?addr=${address}`);
  if (!response.ok) {
    throw new Error(
      `Friendbot did not fund the ${label} (${response.status}). It limits requests; wait a minute and run this again.`,
    );
  }
  say(`  ${label}: funded with 10,000 test XLM by friendbot.`);
}

async function readBalances(address) {
  const response = await fetch(`${HORIZON_URL}/accounts/${address}`);
  if (!response.ok) throw new Error(`Horizon answered ${response.status}`);
  const { balances } = await response.json();
  const line = balances.find(
    (b) => b.asset_code === USDC_ASSET.code && b.asset_issuer === USDC_ASSET.issuer,
  );
  return { usdc: line ? BigInt(Math.round(Number(line.balance) * 1e7)) : null };
}

/** What the account has in the Blend pool, read by simulating `get_positions`. */
async function readPosition(address) {
  const account = await server.getAccount(address);
  const call = new TransactionBuilder(account, { fee: "100", networkPassphrase: Networks.TESTNET })
    .addOperation(new Contract(POOL).call("get_positions", new Address(address).toScVal()))
    .setTimeout(30)
    .build();
  const simulation = await server.simulateTransaction(call);
  if (rpc.Api.isSimulationError(simulation)) throw new Error(simulation.error);
  const positions = scValToNative(simulation.result.retval);
  return { collateral: Object.keys(positions.collateral ?? {}).length > 0 };
}

/** One Blend request: a struct with its fields in name order. */
function request(type, asset, amount) {
  return xdr.ScVal.scvMap([
    new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol("address"), val: new Address(asset).toScVal() }),
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol("amount"),
      val: nativeToScVal(amount, { type: "i128" }),
    }),
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol("request_type"),
      val: nativeToScVal(type, { type: "u32" }),
    }),
  ]);
}

/** Simulates, signs and sends one operation from `signer`, and waits until it is in a ledger. */
async function send(signer, operation, { contract = false } = {}) {
  const account = await server.getAccount(signer.publicKey());
  const built = new TransactionBuilder(account, {
    fee: "10000",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(operation)
    .setTimeout(60)
    .build();
  // Contract calls are simulated for their resources and authorisation; a trustline is not.
  const prepared = contract ? await server.prepareTransaction(built) : built;
  prepared.sign(signer);
  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR")
    throw new Error(`The network refused the transaction (${sent.hash}).`);
  const done = await server.pollTransaction(sent.hash, { attempts: 40 });
  if (done.status !== "SUCCESS")
    throw new Error(`Transaction ${sent.hash} ended as ${done.status}.`);
  return sent.hash;
}

const format = (units) => (Number(units) / 1e7).toLocaleString("en", { maximumFractionDigits: 2 });

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const started = Date.now();
  main()
    .then(() => say(`Done in ${Math.round((Date.now() - started) / 1000)} seconds.`))
    .catch((error) => {
      console.error(`Setup stopped: ${error.message}`);
      process.exitCode = 1;
    });
}
