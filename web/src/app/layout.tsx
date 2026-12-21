import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "@/styles/tokens.css";
import "@/styles/base.css";
import "@/styles/app.css";
import "@/styles/landing.css";
import "@/styles/motion.css";

const sans = localFont({
  src: "../fonts/dm-sans-latin.woff2",
  weight: "400 600",
  variable: "--font-sans",
});
const mono = localFont({
  src: "../fonts/dm-mono-latin.woff2",
  weight: "400",
  variable: "--font-mono",
  adjustFontFallback: false,
  fallback: ["ui-monospace", "monospace"],
});

const domain = process.env.RAILWAY_PUBLIC_DOMAIN;
const description =
  "Pay as normal. Every payment rounds up, and the difference is saved for you. " +
  "A Stellar testnet demo with test dollars.";

export const metadata: Metadata = {
  metadataBase: new URL(domain ? `https://${domain}` : "http://localhost:3100"),
  title: "Stardust",
  description,
  openGraph: { title: "Stardust", description, type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  viewportFit: "cover", // the page lays itself out around the notch and the home indicator
  themeColor: "#e3e3e0",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // A script in app/(app)/layout.tsx may add an attribute here before React starts.
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
