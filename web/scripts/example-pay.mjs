// A minimal example of calling Stardust from JavaScript on testnet: pay 3.40 test USDC with a
// round-up, then read the payer's totals. Run from web/ with the secret key of a testnet account
// that holds test USDC (it is read from the environment and never printed):
//   STELLAR_SECRET=S... node scripts/example-pay.mjs
import {
  Address,
  Contract,
  Keypair,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";

const server = new rpc.Server("https://soroban-testnet.stellar.org");
const stardust = new Contract("CCKBOAYMPFVUOHNTKGJYIHAQCJADWV5IYO4T63FZIM5OTNSSUOEXQDOG");
const USDC = "CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU";
const COFFEE_SHOP = "GCAHERKSSI2IWUHMCE2RN3SMFSGCH3AM4ZH52EI4ZACC4G24KAHZMXVA";
const payer = Keypair.fromSecret(process.env.STELLAR_SECRET);
const address = (value) => new Address(value).toScVal();

async function build(method, ...args) {
  const account = await server.getAccount(payer.publicKey());
  return new TransactionBuilder(account, { fee: "10000", networkPassphrase: Networks.TESTNET })
    .addOperation(stardust.call(method, ...args))
    .setTimeout(60)
    .build();
}

// pay(from, to, token, amount): amounts are in base units, 7 decimals, so 3.40 is 34000000.
const payment = await server.prepareTransaction(
  await build(
    "pay",
    address(payer.publicKey()),
    address(COFFEE_SHOP),
    address(USDC),
    nativeToScVal(34_000_000n, { type: "i128" }),
  ),
);
payment.sign(payer);
const sent = await server.sendTransaction(payment);
const done = await server.pollTransaction(sent.hash, { attempts: 30 });
console.log("transaction", sent.hash, done.status);
console.log("receipt", scValToNative(done.returnValue));

// stats(user) only reads, so a simulation answers it: no fee, no signature.
const simulation = await server.simulateTransaction(
  await build("stats", address(payer.publicKey())),
);
console.log("stats", scValToNative(simulation.result.retval));
