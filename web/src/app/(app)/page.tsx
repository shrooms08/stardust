"use client";

import { useState } from "react";
import { AccountStatus } from "@/components/account-status";
import { useAccount } from "@/hooks/use-account";
import { useTestDollars } from "@/hooks/use-test-dollars";
import { useWallet } from "@/hooks/use-wallet";
import { formatMoneyDown } from "@/lib/money";
import { shortAddress } from "@/lib/recipient";

export default function HomePage() {
  const { address, balance } = useAccount();
  const testDollars = useTestDollars();
  const { state } = testDollars;

  return (
    <>
      <h1>Home</h1>
      <AccountStatus />
      <p>Balance: {balance === null ? "loading..." : `${formatMoneyDown(balance)} test USDC`}</p>
      <CopyAddress address={address} />
      <p>
        <button disabled={state.status === "working"} onClick={() => void testDollars.run()}>
          {state.status === "working" ? "Sending test dollars..." : "Get test dollars"}
        </button>
      </p>
      {state.status === "done" && <p role="status">{state.result.message}</p>}
      {state.status === "failed" && <p role="alert">{state.message}</p>}
      <SignOut />
    </>
  );
}

function CopyAddress({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <p>
      Your address: <span title={address}>{shortAddress(address)}</span>{" "}
      <button onClick={() => void navigator.clipboard.writeText(address).then(() => setCopied(true))}>
        {copied ? "Copied" : "Copy address"}
      </button>
    </p>
  );
}

function SignOut() {
  const { signOut } = useWallet();
  const [asking, setAsking] = useState(false);
  if (!asking) return <button onClick={() => setAsking(true)}>Sign out</button>;
  return (
    <section>
      <p>
        This browser will forget your wallet. Your money stays in it. You need your passkey to sign
        back in, so do not delete the passkey from your device.
      </p>
      <button disabled={signOut.state.status === "working"} onClick={() => void signOut.run()}>
        Yes, sign out
      </button>
      <button onClick={() => setAsking(false)}>Cancel</button>
    </section>
  );
}
