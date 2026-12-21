import "server-only";
import { FeeBumpTransaction, TransactionBuilder, xdr } from "@stellar/stellar-sdk";
import { HORIZON_URL, NETWORK_PASSPHRASE } from "../config";
import { server } from "./submit";
import { walletAddressOf, walletIdentity } from "./wallet-address";

const hex = (value: Uint8Array) => xdr.encodeBytes(value, "hex");

/**
 * Finds the wallet created with a passkey, so people can sign in on a new device. This answers
 * smart-account-kit's lookup request (its indexer/README.md, "schema 2") straight from the chain.
 *
 * It replaces the hosted service the kit uses by default, which marked every answer as incomplete
 * when we tested it on 2026-12-21, and that blocks signing in. Nothing here has to be trusted: the
 * kit checks the creation transaction, the wallet's code and the passkey's signature by itself.
 *
 * It knows only the wallet this app creates for a passkey. A passkey that was added to another
 * wallet as an extra signer is not found; this app has no such feature.
 */
export async function lookUpWallet(passkeyId: Uint8Array) {
  const { sequence } = await server.getLatestLedger();
  const wallet = await findWallet(passkeyId);
  return {
    schema: 2,
    complete: wallet !== "unverifiable",
    credentialId: hex(passkeyId),
    indexed_through_ledger: sequence,
    contracts: typeof wallet === "object" ? [wallet] : [],
    count: typeof wallet === "object" ? 1 : 0,
  };
}

async function findWallet(passkeyId: Uint8Array) {
  const address = walletAddressOf(passkeyId);
  let record: Awaited<ReturnType<typeof server.getContractData>>;
  try {
    record = await server.getContractData(address, xdr.ScVal.scvLedgerKeyContractInstance());
  } catch (error) {
    if ((error as { code?: unknown }).code === 404) return "none";
    throw error;
  }

  // Using a wallet does not change this record, so it was last written when the wallet was created.
  const ledger = record.lastModifiedLedgerSeq;
  const creation = ledger && (await findCreation(ledger, walletIdentity(passkeyId)));
  const currentCode = codeOf(record.val);
  if (!creation || !currentCode) return "unverifiable";
  return {
    contract_id: address,
    birth_wasm_hash: creation.code,
    current_wasm_hash: currentCode,
    creation_transaction_hash: creation.hash,
    creation_ledger: ledger,
    first_seen_ledger: ledger,
    last_seen_ledger: ledger,
    context_rule_ids: [0],
    context_rule_count: 1,
    external_signer_count: 1,
    delegated_signer_count: 0,
    native_signer_count: 0,
    derived_address: true,
    collision: false,
    incomplete: false,
  };
}

/** Finds the transaction in a ledger that created the contract with this identity. */
async function findCreation(ledger: number, identity: xdr.ContractIdPreimage) {
  const wanted = identity.toXdr("base64");
  let url: string | null = `${HORIZON_URL}/ledgers/${ledger}/transactions?limit=200`;
  while (url) {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error(`Horizon answered ${response.status}`);
    const page = (await response.json()) as {
      _links: { next: { href: string } };
      _embedded: { records: { hash: string; envelope_xdr: string }[] };
    };
    for (const record of page._embedded.records) {
      const parsed = TransactionBuilder.fromXdr(record.envelope_xdr, NETWORK_PASSPHRASE);
      const transaction = parsed instanceof FeeBumpTransaction ? parsed.innerTransaction : parsed;
      for (const operation of transaction.operations) {
        if (operation.type !== "invokeHostFunction") continue;
        if (operation.func.type !== "hostFunctionTypeCreateContractV2") continue;
        const { contractIdPreimage, executable } = operation.func.createContractV2;
        if (contractIdPreimage.toXdr("base64") !== wanted) continue;
        if (executable.type !== "contractExecutableWasm") continue;
        return { hash: record.hash, code: hex(executable.wasmHash.toBytes()) };
      }
    }
    url = page._embedded.records.length === 200 ? page._links.next.href : null;
  }
  return null;
}

function codeOf(entry: xdr.LedgerEntryData): string | null {
  if (entry.type !== "contractData" || entry.contractData.val.type !== "scvContractInstance") {
    return null;
  }
  const { executable } = entry.contractData.val.instance;
  return executable.type === "contractExecutableWasm" ? hex(executable.wasmHash.toBytes()) : null;
}
