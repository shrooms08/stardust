import type { ReactNode } from "react";
import { Landing } from "@/components/landing";
import { Notice } from "@/components/notice";
import { WalletGate } from "@/components/wallet-gate";
import { WalletProvider } from "@/hooks/use-wallet";
import point from "@/assets/star.webp";
import swirl from "@/assets/swirl.webp";
import { stardustIntro } from "@/lib/intro";
import { LOGO_ARM_DOTS, LOGO_DOTS } from "@/lib/logo-dots";
import { OPENING } from "@/lib/motion";
import { OPENING_SCRIPT } from "@/lib/opening-hint";

/** The opening sequence (lib/intro.ts), as a script that runs before the rest of the page arrives. */
const INTRO_SCRIPT = `(${stardustIntro.toString()})(${JSON.stringify({
  dots: LOGO_DOTS,
  arms: LOGO_ARM_DOTS,
  swirl: swirl.src,
  star: point.src,
  motion: OPENING,
})})`;

/** Every screen of the app. `/dev` sits outside, with its own controls. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <WalletProvider>
      <script dangerouslySetInnerHTML={{ __html: OPENING_SCRIPT }} />
      <script id="intro-script" dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
      <Notice />
      <WalletGate landing={<Landing />}>{children}</WalletGate>
    </WalletProvider>
  );
}
