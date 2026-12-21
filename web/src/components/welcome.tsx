"use client";

import { useWallet } from "@/hooks/use-wallet";

export function Welcome() {
  const { create, signIn } = useWallet();
  const busy = create.state.status === "working" || signIn.state.status === "working";

  return (
    <main>
      <h1>Stardust</h1>
      <p>Pay with your fingerprint and save the spare change.</p>
      <p>This is a testnet demo with test dollars, not real money.</p>
      <button
        disabled={busy}
        onClick={() => {
          signIn.reset();
          void create.run();
        }}
      >
        {create.state.status === "working" ? "Creating your wallet..." : "Create wallet"}
      </button>
      <button
        disabled={busy}
        onClick={() => {
          create.reset();
          void signIn.run();
        }}
      >
        {signIn.state.status === "working" ? "Signing in..." : "Sign in with passkey"}
      </button>
      {[create.state, signIn.state].map(
        (state, index) =>
          state.status === "failed" && (
            <p key={index} role="alert">
              {state.message}
            </p>
          ),
      )}
    </main>
  );
}
