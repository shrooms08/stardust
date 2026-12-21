import type { ReactNode } from "react";
import { WalletGate } from "@/components/wallet-gate";
import { WalletProvider } from "@/hooks/use-wallet";

/** Every screen of the app. `/dev` sits outside, with its own controls. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <WalletProvider>
      <WalletGate>{children}</WalletGate>
    </WalletProvider>
  );
}
