import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Stardust",
  description: "Pay in test dollars and save the spare change. A Stellar testnet demo.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
