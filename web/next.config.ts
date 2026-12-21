import type { NextConfig } from "next";
import { HORIZON_URL, RPC_URL } from "./src/lib/config";

const isProduction = process.env.NODE_ENV === "production";

/** What pages may load. The browser talks only to this site and to Stellar's testnet servers. */
const contentSecurityPolicy = [
  "default-src 'self'",
  // Next.js puts small scripts and styles into the page itself. Development also needs eval.
  `script-src 'self' 'unsafe-inline'${isProduction ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${RPC_URL} ${HORIZON_URL}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

// Cache Components stay off: every screen loads its data in the browser, behind the sign-in gate.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: contentSecurityPolicy },
        // Browsers ignore this one on http, so it does not affect localhost.
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        {
          key: "Permissions-Policy",
          value:
            "publickey-credentials-create=(self), publickey-credentials-get=(self), " +
            "camera=(), geolocation=(), microphone=()",
        },
      ],
    },
  ],
};

export default nextConfig;
