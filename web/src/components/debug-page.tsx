"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SHOPS } from "@/lib/config";
import { explainTestDollars, testDollarsArrived } from "@/lib/messages";
import { pay, readStats } from "@/lib/stardust";
import { claimTestDollars } from "@/lib/test-dollars";
import { createWallet, restoreWallet } from "@/lib/wallet";

const SHOP = SHOPS[0];

/** 6000000n becomes "0.6000000". */
function usdc(amount: bigint): string {
  const digits = (amount < 0n ? -amount : amount).toString().padStart(8, "0");
  return `${amount < 0n ? "-" : ""}${digits.slice(0, -7)}.${digits.slice(-7)}`;
}

/** The whole error, including its code, details and causes. */
function describe(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const { code, context, cause } = error as { code?: unknown; context?: unknown; cause?: unknown };
  const details = context
    ? ` details=${JSON.stringify(context, (_, value) => (typeof value === "bigint" ? `${value}` : value))}`
    : "";
  return (
    `${error.name}${code === undefined ? "" : ` [${code}]`}: ${error.message}${details}` +
    (cause ? ` <- caused by ${describe(cause)}` : "")
  );
}

/** Runs each step directly and shows full technical details. */
export function DebugPage() {
  const [wallet, setWallet] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [status, setStatus] = useState("Loading...");
  const [results, setResults] = useState<string[]>([]);
  const started = useRef(false);

  const log = useCallback((line: string) => {
    setResults((lines) => [...lines, `${new Date().toISOString()} ${line}`]);
  }, []);

  /** Runs one action and reports what happened. The action returns its line for the Results box. */
  const run = useCallback(
    async (name: string, action: () => Promise<string>) => {
      setBusy(true);
      setStatus(`${name}: working...`);
      try {
        log(`${name}: OK. ${await action()}`);
        setStatus(`${name}: done`);
      } catch (error) {
        console.error(error);
        log(`${name}: FAILED. ${describe(error)}`);
        setStatus(`${name}: failed. See Results.`);
      } finally {
        setBusy(false);
      }
    },
    [log],
  );

  useEffect(() => {
    if (started.current) return; // React runs effects twice in development
    started.current = true;
    void run("Page loaded", async () => {
      const remembered = await restoreWallet();
      setWallet(remembered);
      return `${remembered ? `Remembered wallet ${remembered}` : "No wallet yet"}. Browser: ${navigator.userAgent}`;
    });
  }, [run]);

  const onCreate = () =>
    run("Create wallet", async () => {
      const created = await createWallet();
      setWallet(created.address);
      return `Address ${created.address}, transaction ${created.hash}`;
    });

  const onFund = (address: string) =>
    run("Get test dollars", async () => {
      const refusal = await claimTestDollars(address);
      if (refusal) throw new Error(`${refusal}: ${explainTestDollars(refusal)}`);
      return `${testDollarsArrived()} Wallet ${address}`;
    });

  const onPay = (address: string) =>
    run("Pay 3.40 to demo shop", async () => {
      const receipt = await pay(address, SHOP.address, SHOP.price);
      return (
        `Paid ${usdc(receipt.paid)} USDC from ${address} to ${SHOP.address}, ` +
        `saved ${usdc(receipt.saved)} USDC (${receipt.status}), transaction ${receipt.hash}`
      );
    });

  const onStats = (address: string) =>
    run("Show savings", async () => {
      const stats = await readStats(address);
      return (
        `Wallet ${address}: total saved ${usdc(stats.totalSaved)}, ` +
        `total withdrawn ${usdc(stats.totalWithdrawn)}, round-ups ${stats.roundUps}, ` +
        `worth now ${usdc(stats.currentValue)} (USDC)`
      );
    });

  return (
    <main>
      <h1>Stardust debug page</h1>
      <p>Runs each step directly and shows full technical details. Testnet only.</p>
      <p>Wallet: {wallet ?? "none"}</p>
      <p>
        <button disabled={busy || wallet !== null} onClick={onCreate}>
          Create wallet
        </button>{" "}
        <button disabled={busy || !wallet} onClick={() => wallet && onFund(wallet)}>
          Get test dollars
        </button>{" "}
        <button disabled={busy || !wallet} onClick={() => wallet && onPay(wallet)}>
          Pay 3.40 to demo shop
        </button>{" "}
        <button disabled={busy || !wallet} onClick={() => wallet && onStats(wallet)}>
          Show savings
        </button>
      </p>
      <p role="status">Status: {status}</p>
      <label htmlFor="results">Results</label>
      <br />
      <textarea id="results" readOnly rows={20} cols={120} value={results.join("\n")} />
    </main>
  );
}
