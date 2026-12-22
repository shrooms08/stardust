"use client";

import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef } from "react";
import { AccountProvider } from "@/hooks/use-account";
import { useWallet } from "@/hooks/use-wallet";
import { rememberSignedIn } from "@/lib/opening-hint";
import { Dust } from "./dust";
import { PageChange } from "./handover";
import { MotionRoot } from "./motion-root";
import { Nav } from "./nav";
import { HomeSkeleton, SavingsSkeleton } from "./skeletons";
import { Toaster } from "./toaster";

/**
 * Shows the app to signed-in users and the landing page to everyone else. Until this browser's wallet
 * has been looked up, both are on the page and styles/app.css shows the one it had last time, so
 * nobody sees the wrong one flash by.
 */
export function WalletGate({ landing, children }: { landing: ReactNode; children: ReactNode }) {
  const { session, retry } = useWallet();
  const path = usePathname();

  useEffect(() => {
    if (session.status === "signed_in") rememberSignedIn(true);
    if (session.status === "signed_out") rememberSignedIn(false);
  }, [session.status]);

  // Signing in plays the short opening (lib/intro.ts) over the app as it appears. It never waits.
  const before = useRef(session.status);
  useEffect(() => {
    if (session.status === "signed_in" && before.current === "signed_out") {
      (window as { __stardustIntro?: (mode: "app") => void }).__stardustIntro?.("app");
    }
    before.current = session.status;
  }, [session.status]);

  if (session.status === "signed_in") {
    return (
      <AccountProvider key={session.address} address={session.address}>
        <MotionRoot>
          <div className="app">
            <Dust on="pale" count={22} seed={5} />
            <Toaster>
              <main>
                <PageChange>{children}</PageChange>
              </main>
            </Toaster>
            <Nav />
          </div>
        </MotionRoot>
      </AccountProvider>
    );
  }
  if (session.status === "unavailable") {
    return (
      <main className="col page">
        <h1>Stardust</h1>
        <p className="note lg" role="alert">
          We could not open your wallet. Check your internet connection.
        </p>
        <button className="btn block" onClick={retry}>
          Try again
        </button>
      </main>
    );
  }
  return (
    <div className={session.status === "loading" ? "opening" : undefined}>
      {landing}
      {session.status === "loading" && (
        <div className="app">
          <div className="col">
            <div className="hero-gap" />
            {path === "/savings" ? <SavingsSkeleton /> : <HomeSkeleton />}
          </div>
          <Nav />
        </div>
      )}
    </div>
  );
}
