"use client";

import { useAccount } from "@/hooks/use-account";

/** Tells the user when the numbers on screen could not be updated. */
export function AccountStatus() {
  const { failed, refresh } = useAccount();
  if (!failed) return null;
  return (
    <div className="hint" role="alert">
      <span style={{ flex: 1 }}>The latest numbers could not be loaded.</span>
      <button type="button" className="btn q sm" onClick={() => void refresh()}>
        Try again
      </button>
    </div>
  );
}
