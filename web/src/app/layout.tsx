import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Stardust test page",
  description: "Testnet proof that a passkey wallet can pay and save through Stardust.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
