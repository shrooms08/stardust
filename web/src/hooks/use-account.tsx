"use client";

import { type ReactNode, createContext, useCallback, useContext, useEffect, useState } from "react";
import { type History, type Stats, readBalance, readHistory, readStats } from "@/lib/stardust";

export type Account = {
  address: string;
  /** Null until loaded. Kept on screen while a refresh is running or if it fails. */
  balance: bigint | null;
  stats: Stats | null;
  history: History | null;
  /** The last attempt to read from the network failed. */
  failed: boolean;
  /** Reads everything again. Call it after anything that moves money. */
  refresh: () => Promise<void>;
};

const AccountContext = createContext<Account | null>(null);

/** Holds what the network knows about the signed-in wallet, shared by all screens. */
export function AccountProvider({ address, children }: { address: string; children: ReactNode }) {
  const [balance, setBalance] = useState<bigint | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [history, setHistory] = useState<History | null>(null);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [newBalance, newStats] = await Promise.all([readBalance(address), readStats(address)]);
      setBalance(newBalance);
      setStats(newStats);
      setHistory(await readHistory(address, newStats));
      setFailed(false);
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
  }, [address]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes after the network answers
    void refresh();
  }, [refresh]);

  return (
    <AccountContext value={{ address, balance, stats, history, failed, refresh }}>
      {children}
    </AccountContext>
  );
}

/** The signed-in wallet's balance, Stardust totals and recent activity, and a way to reload them. */
export function useAccount(): Account {
  const value = useContext(AccountContext);
  if (!value) throw new Error("useAccount needs an AccountProvider");
  return value;
}
