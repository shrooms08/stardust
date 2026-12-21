"use client";

import { type ReactNode, createContext, useContext, useEffect, useState } from "react";
import { explainSignInError } from "@/lib/messages";
import * as wallet from "@/lib/wallet";
import { type Action, useAction } from "./use-action";

type Session =
  | { status: "loading" }
  /** The remembered wallet could not be opened, for example because there is no connection. */
  | { status: "unavailable" }
  | { status: "signed_out" }
  | { status: "signed_in"; address: string };

export type Wallet = {
  session: Session;
  create: Action<[], void>;
  signIn: Action<[], void>;
  signOut: Action<[], void>;
  /** Tries again to open the remembered wallet. */
  retry: () => void;
};

const WalletContext = createContext<Wallet | null>(null);

/** Opens the wallet this browser used last, if any, and offers creating, signing in and out. */
export function WalletProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    wallet.restoreWallet().then(
      (address) => {
        if (current)
          setSession(address ? { status: "signed_in", address } : { status: "signed_out" });
      },
      (error) => {
        console.error(error);
        if (current) setSession({ status: "unavailable" });
      },
    );
    return () => {
      current = false;
    };
  }, [attempt]);

  const create = useAction(async () => {
    setSession({ status: "signed_in", address: (await wallet.createWallet()).address });
  });
  const signIn = useAction(async () => {
    setSession({ status: "signed_in", address: await wallet.signIn() });
  }, explainSignInError);
  const signOut = useAction(async () => {
    await wallet.signOut();
    setSession({ status: "signed_out" });
  });
  const retry = () => {
    setSession({ status: "loading" });
    setAttempt((n) => n + 1);
  };

  return (
    <WalletContext value={{ session, create, signIn, signOut, retry }}>{children}</WalletContext>
  );
}

/** Whether a wallet is open, and the actions that change that. */
export function useWallet(): Wallet {
  const value = useContext(WalletContext);
  if (!value) throw new Error("useWallet needs a WalletProvider");
  return value;
}
