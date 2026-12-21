// Proves that an OpenZeppelin smart account (a C... address) can be the payer in Stardust's pay()
// and own the resulting Blend position. Testnet only.
//
// Run from `web` with `node scripts/headless-proof.mjs`. Needs the Stellar CLI with two identities:
// `stardust-payer`, holding at least 5 test USDC, and `stardust-recipient`. The CLI signs for them,
// so this script never sees a secret key. The smart account is controlled by a new Ed25519 key that
// exists only in memory.
import { execFileSync } from "node:child_process";
import { Address, BASE_FEE, Contract, Keypair, Networks, TransactionBuilder, nativeToScVal, rpc, scValToNative } from "@stellar/stellar-sdk";
import { Ed25519Signer, KNOWN_AUTH_DIGEST_SCHEMES, signAuthEntryWithSigners } from "smart-account-kit";
import { Client as SmartAccountClient } from "smart-account-kit-bindings";

const RPC_URL = "https://soroban-testnet.stellar.org";
const STARDUST = "CCKBOAYMPFVUOHNTKGJYIHAQCJADWV5IYO4T63FZIM5OTNSSUOEXQDOG";
const USDC = "CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU";
const POOL = "CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF";
// stellar-accounts v0.8.0 and its Ed25519 verifier, from smart-account-kit's deployment docs.
const ACCOUNT_WASM = "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1";
const ED25519_VERIFIER = "CAAVTMCBXEIBPR64EAASKFXERVPYFZA2JYP5A3BG6PESWEFUJX5IHKN4";

const server = new rpc.Server(RPC_URL);
const cli = (args, input) =>
  execFileSync("stellar", args, { input, encoding: "utf8", stdio: ["pipe", "pipe", "ignore"] }).trim();
const payer = cli(["keys", "public-key", "stardust-payer"]);
const recipient = cli(["keys", "public-key", "stardust-recipient"]);
const signAsPayer = (xdr) =>
  cli(["tx", "sign", "--sign-with-key", "stardust-payer", "--network", "testnet"], xdr);

const address = (a) => new Address(a).toScVal();
const i128 = (n) => nativeToScVal(n, { type: "i128" });

/** Builds a transaction with one contract call. `stardust-payer` is the source and pays the fee. */
async function build(operation) {
  return new TransactionBuilder(await server.getAccount(payer), { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(operation)
    .setTimeout(120)
    .build();
}

async function simulate(tx) {
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(`Simulation failed: ${sim.error}`);
  return sim;
}

async function submit(tx) {
  const signed = TransactionBuilder.fromXdr(signAsPayer(tx.toXdr()), Networks.TESTNET);
  const sent = await server.sendTransaction(signed);
  if (sent.status === "ERROR") throw new Error(`Rejected: ${sent.errorResult?.toXdr("base64")}`);
  const result = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (result.status !== "SUCCESS") throw new Error(`${sent.hash} ended as ${result.status}`);
  return { hash: sent.hash, value: result.returnValue && scValToNative(result.returnValue) };
}

const read = async (contract, fn, ...args) =>
  scValToNative((await simulate(await build(new Contract(contract).call(fn, ...args)))).result.retval);
const show = (label, value) =>
  console.log(label, JSON.stringify(value, (_, v) => (typeof v === "bigint" ? v.toString() : v)));

// 1. Deploy the smart account.
const signer = new Ed25519Signer(Keypair.random(), ED25519_VERIFIER);
const deployment = await SmartAccountClient.deploy(
  { signers: [signer.signer], policies: new Map() },
  {
    networkPassphrase: Networks.TESTNET,
    rpcUrl: RPC_URL,
    wasmHash: ACCOUNT_WASM,
    publicKey: payer,
    signTransaction: async (xdr) => ({ signedTxXdr: signAsPayer(xdr) }),
  },
);
const account = (await deployment.signAndSend()).result.options.contractId;
show("smart account:", account);

// 2. Give it 5 USDC.
const funding = await build(new Contract(USDC).call("transfer", address(payer), address(account), i128(5_0000000n)));
show("funding tx:", (await submit(rpc.assembleTransaction(funding, await simulate(funding)).build())).hash);

// 3. The smart account pays 3.40 through Stardust. Simulation returns the authorization it needs.
const recipientBefore = await read(USDC, "balance", address(recipient));
const args = [address(account), address(recipient), address(USDC), i128(3_4000000n)];
const unsigned = await build(new Contract(STARDUST).call("pay", ...args));
const recorded = await simulate(unsigned);
const { sequence } = await server.getLatestLedger();
const countCalls = (node) => 1 + node.subInvocations.reduce((sum, sub) => sum + countCalls(sub), 0);
const auth = await Promise.all(
  recorded.result.auth.map((entry) => {
    show("authorized calls in one signature:", countCalls(entry.rootInvocation));
    return signAuthEntryWithSigners(entry, [signer], {
      networkPassphrase: Networks.TESTNET,
      authDigestScheme: KNOWN_AUTH_DIGEST_SCHEMES[ACCOUNT_WASM],
      contextRuleIds: Array(countCalls(entry.rootInvocation)).fill(0), // the account's default rule
      expiration: sequence + 100,
    });
  }),
);
const signedOperation = new Contract(STARDUST).call("pay", ...args);
signedOperation.body.invokeHostFunctionOp.auth = auth;
const payment = await build(signedOperation);
const paid = await submit(rpc.assembleTransaction(payment, await simulate(payment)).build());
show("pay tx:", paid.hash);
show("pay result:", paid.value);

// 4. Check the outcome on chain.
const received = (await read(USDC, "balance", address(recipient))) - recipientBefore;
const stats = await read(STARDUST, "stats", address(account));
const position = await read(POOL, "get_positions", address(account));
show("recipient received:", received);
show("stats:", stats);
show("Blend position of the smart account:", position);
const ok = received === 3_4000000n && stats.total_saved === 6000000n && Object.values(position.supply)[0] > 0n;
console.log(ok ? "PASS" : "FAIL");
process.exit(ok ? 0 : 1);
