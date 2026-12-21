"use client";

import { useWallet } from "@/hooks/use-wallet";

function useEntry() {
  const { create, signIn } = useWallet();
  const creating = create.state.status === "working";
  const signingIn = signIn.state.status === "working";
  return {
    busy: creating || signingIn,
    creating,
    signingIn,
    problem:
      create.state.status === "failed"
        ? create.state.message
        : signIn.state.status === "failed"
          ? signIn.state.message
          : null,
    create: () => {
      signIn.reset();
      void create.run();
    },
    signIn: () => {
      create.reset();
      void signIn.run();
    },
  };
}

export function CreateWalletButton({ className }: { className: string }) {
  const entry = useEntry();
  return (
    <button type="button" className={className} disabled={entry.busy} onClick={entry.create}>
      {entry.creating ? "Creating..." : "Create wallet"}
    </button>
  );
}

/** The two ways in, and what went wrong if one of them failed. */
export function EntryButtons() {
  const entry = useEntry();
  return (
    <>
      <div className="cta">
        <button type="button" className="btn w" disabled={entry.busy} onClick={entry.create}>
          {entry.creating ? "Creating your wallet..." : "Create wallet"}
        </button>
        <button type="button" className="btn o" disabled={entry.busy} onClick={entry.signIn}>
          {entry.signingIn ? "Signing in..." : "Sign in with passkey"}
        </button>
      </div>
      {entry.problem && (
        <p className="lerror appear" role="alert">
          {entry.problem}
        </p>
      )}
    </>
  );
}
