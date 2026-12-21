import type { ReactNode } from "react";
import { Landing } from "@/components/landing";
import { Notice } from "@/components/notice";
import { WalletGate } from "@/components/wallet-gate";
import { WalletProvider } from "@/hooks/use-wallet";
import { OPENING_SCRIPT } from "@/lib/opening-hint";

/** Every screen of the app. `/dev` sits outside, with its own controls. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <WalletProvider>
      <script dangerouslySetInnerHTML={{ __html: OPENING_SCRIPT }} />
      <Notice />
      <WalletGate landing={<Landing />}>{children}</WalletGate>
    </WalletProvider>
  );
}
