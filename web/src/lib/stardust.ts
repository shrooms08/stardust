/** Reads and calls the Stardust contract. All amounts are USDC base units. */
import { Address, Contract, contract, nativeToScVal, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, RPC_URL, STARDUST, TEST_DOLLARS_SENDER, USDC } from "./config";
import { type HistoryItem, isHistoryComplete, sortNewestFirst } from "./history";
import { NETWORK_BUSY, type SaveStatus } from "./messages";
import { signAndSend } from "./wallet";

export type Stats = {
  totalSaved: bigint;
  totalWithdrawn: bigint;
  roundUps: number;
  /** What the Stardust savings are worth now, with interest. */
  currentValue: bigint;
};
export type Receipt = { hash: string; paid: bigint; saved: bigint; status: SaveStatus };
export type Withdrawal = { hash: string; amount: bigint };
export type History = {
  items: HistoryItem[];
  /** False when older activity exists that the network no longer lists. */
  complete: boolean;
};

const server = new rpc.Server(RPC_URL);
const address = (value: string) => new Address(value).toScVal();
const amountOf = (value: bigint) => nativeToScVal(value, { type: "i128" });

/** `approved` is called when the passkey check is done and only the network is left. */
export async function pay(
  from: string,
  to: string,
  amount: bigint,
  approved?: () => void,
): Promise<Receipt> {
  const args = [address(from), address(to), address(USDC), amountOf(amount)];
  const { hash, value } = await send("pay", args, approved);
  const receipt = value as { paid: bigint; saved: bigint; status: [SaveStatus] };
  return { hash, paid: receipt.paid, saved: receipt.saved, status: receipt.status[0] };
}

/** Withdraws `amount`, or everything if the savings are worth less. */
export async function withdraw(
  user: string,
  amount: bigint,
  approved?: () => void,
): Promise<Withdrawal> {
  const { hash, value } = await send("withdraw", [address(user), amountOf(amount)], approved);
  return { hash, amount: value as bigint };
}

export async function withdrawAll(user: string, approved?: () => void): Promise<Withdrawal> {
  const { hash, value } = await send("withdraw_all", [address(user)], approved);
  return { hash, amount: value as bigint };
}

export async function readBalance(wallet: string): Promise<bigint> {
  const { result } = await simulate(USDC, "balance", [address(wallet)]);
  return scValToNative(result) as bigint;
}

export async function readStats(user: string): Promise<Stats> {
  const { result } = await simulate(STARDUST, "stats", [address(user)]);
  const stats = scValToNative(result) as {
    total_saved: bigint;
    total_withdrawn: bigint;
    round_ups: number;
    current_value: bigint;
  };
  return {
    totalSaved: stats.total_saved,
    totalWithdrawn: stats.total_withdrawn,
    roundUps: stats.round_ups,
    currentValue: stats.current_value,
  };
}

/** The network searches at most this many ledgers (about 14 hours) per request. */
const LEDGERS_PER_REQUEST = 10_000;
const EVENTS_PER_REQUEST = 200;

/**
 * The user's activity, newest first. The network keeps events for 7 days. Reading starts at the newest
 * ledger and stops as soon as the list accounts for every round-up and withdrawal in `stats`. Payments
 * without a saving and test dollars come along in the same requests, as far back as those go.
 */
export async function readHistory(user: string, stats: Stats): Promise<History> {
  const { oldestLedger, latestLedger } = await server.getHealth();
  const symbol = (name: string) => nativeToScVal(name, { type: "symbol" }).toXdr("base64");
  const filters: rpc.Api.EventFilter[] = [
    {
      type: "contract",
      contractIds: [STARDUST],
      topics: [
        [symbol("round_up"), address(user).toXdr("base64"), "*"],
        [symbol("withdraw"), address(user).toXdr("base64")],
        [symbol("save_skipped"), address(user).toXdr("base64"), "*"],
      ],
    },
    {
      type: "contract",
      contractIds: [USDC],
      topics: [
        [
          symbol("transfer"),
          address(TEST_DOLLARS_SENDER).toXdr("base64"),
          address(user).toXdr("base64"),
          "*",
        ],
      ],
    },
  ];

  let items: HistoryItem[] = [];
  let end = latestLedger + 1;
  // The oldest ledgers can disappear while we read, so stay a few minutes away from them.
  const oldest = oldestLedger + 50;
  do {
    const start = Math.max(oldest, end - LEDGERS_PER_REQUEST);
    let page = await server.getEvents({
      filters,
      startLedger: start,
      endLedger: end,
      limit: EVENTS_PER_REQUEST,
    });
    const found = [...page.events];
    while (page.events.length === EVENTS_PER_REQUEST) {
      page = await server.getEvents({ filters, cursor: page.cursor, limit: EVENTS_PER_REQUEST });
      found.push(...page.events);
    }
    items = sortNewestFirst([...items, ...found.map(toHistoryItem)]);
    end = start;
  } while (!isHistoryComplete(items, stats) && end > oldest);
  return { items, complete: isHistoryComplete(items, stats) };
}

function toHistoryItem(event: rpc.Api.EventResponse): HistoryItem {
  const [name, , recipient] = event.topic.map((topic) => scValToNative(topic) as string);
  const entry = { id: event.id, at: event.ledgerClosedAt, transaction: event.txHash };
  switch (name) {
    case "withdraw": {
      const { amount } = scValToNative(event.value) as { amount: bigint };
      return { ...entry, kind: "withdrawal", amount };
    }
    case "save_skipped": {
      const { paid, reason } = scValToNative(event.value) as { paid: bigint; reason: [SaveStatus] };
      return { ...entry, kind: "payment", recipient, paid, reason: reason[0] };
    }
    case "transfer":
      return { ...entry, kind: "test_dollars", amount: scValToNative(event.value) as bigint };
  }
  const { paid, saved } = scValToNative(event.value) as { paid: bigint; saved: bigint };
  return { ...entry, kind: "round_up", recipient, paid, saved };
}

/** The error code of a Stellar RPC server whose queue is full, for a moment. */
const QUEUE_FULL = -32004;

/** Builds a call and runs it without sending it. Throws if the contract would refuse it. */
async function simulate(contractId: string, method: string, args: xdr.ScVal[]) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await simulateOnce(contractId, method, args);
    } catch (error) {
      const { code, message } = error as { code?: unknown; message?: string };
      if (code !== QUEUE_FULL) throw error;
      if (attempt === 3) throw new Error(`${NETWORK_BUSY}: ${message}`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 400));
    }
  }
}

async function simulateOnce(contractId: string, method: string, args: xdr.ScVal[]) {
  const transaction = await contract.AssembledTransaction.buildWithOp<xdr.ScVal>(
    new Contract(contractId).call(method, ...args),
    {
      contractId,
      networkPassphrase: NETWORK_PASSPHRASE,
      rpcUrl: RPC_URL,
      method,
      parseResultXdr: (value) => value,
    },
  );
  const { simulation } = transaction;
  if (simulation && rpc.Api.isSimulationError(simulation)) {
    throw new Error(`Simulation of ${method} failed: ${simulation.error}`);
  }
  return transaction;
}

/** Runs a call that changes something. Simulating first means refusals show before the passkey. */
async function send(
  method: string,
  args: xdr.ScVal[],
  approved?: () => void,
): Promise<{ hash: string; value: unknown }> {
  const hash = await signAndSend(await simulate(STARDUST, method, args), approved);
  const confirmed = await server.pollTransaction(hash, { attempts: 10 });
  if (confirmed.status !== rpc.Api.GetTransactionStatus.SUCCESS || !confirmed.returnValue) {
    throw new Error(`Transaction confirmation timed out: ${hash}`);
  }
  return { hash, value: scValToNative(confirmed.returnValue) };
}
