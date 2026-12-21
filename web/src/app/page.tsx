"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DEMO_SHOP } from "@/lib/config";
import { createWallet, payDemoShop, readStats, restoreWallet } from "@/lib/wallet";

const PAYMENT = 3_4000000n;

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

export default function TestPage() {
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
      const response = await fetch("/api/test-dollars", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address }),
      });
      const body = await response.json();
      if (!body.success) throw new Error(`${response.status} ${body.error}`);
      return `10 test USDC arrived at ${address}, transaction ${body.data.hash}`;
    });

  const onPay = (address: string) =>
    run("Pay 3.40 to demo shop", async () => {
      const { hash, receipt } = await payDemoShop(address, PAYMENT);
      return (
        `Paid ${usdc(receipt.paid)} USDC from ${address} to ${DEMO_SHOP}, ` +
        `saved ${usdc(receipt.saved)} USDC (${receipt.status[0]}), transaction ${hash}`
      );
    });

  const onStats = (address: string) =>
    run("Show savings", async () => {
      const stats = await readStats(address);
      return (
        `Wallet ${address}: total saved ${usdc(stats.total_saved)}, ` +
        `total withdrawn ${usdc(stats.total_withdrawn)}, round-ups ${stats.round_ups}, ` +
        `worth now ${usdc(stats.current_value)}, whole Blend balance ${usdc(stats.pool_position)} (USDC)`
      );
    });

  return (
    <main>
      <h1>Stardust test page</h1>
      <p>Testnet only. Test dollars have no value.</p>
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
