"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { AccountProvider } from "@/hooks/use-account";
import { useWallet } from "@/hooks/use-wallet";
import { Welcome } from "./welcome";

/** Shows the app to signed-in users and the welcome screen to everyone else. */
export function WalletGate({ children }: { children: ReactNode }) {
  const { session, retry } = useWallet();

  if (session.status === "loading") return <p role="status">Opening your wallet...</p>;
  if (session.status === "signed_out") return <Welcome />;
  if (session.status === "unavailable") {
    return (
      <main>
        <p role="alert">We could not open your wallet. Check your internet connection.</p>
        <button onClick={retry}>Try again</button>
      </main>
    );
  }
  return (
    <AccountProvider key={session.address} address={session.address}>
      <nav>
        <Link href="/">Home</Link>
        <Link href="/pay">Pay</Link>
        <Link href="/savings">Savings</Link>
        <Link href="/withdraw">Withdraw</Link>
      </nav>
      <main>{children}</main>
    </AccountProvider>
  );
}
