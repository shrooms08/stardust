"use client";

import { useAccount } from "@/hooks/use-account";

/** Tells the user when the numbers on screen could not be updated. */
export function AccountStatus() {
  const { failed, refresh } = useAccount();
  if (!failed) return null;
  return (
    <p role="alert">
      The latest numbers could not be loaded. <button onClick={() => void refresh()}>Try again</button>
    </p>
  );
}
