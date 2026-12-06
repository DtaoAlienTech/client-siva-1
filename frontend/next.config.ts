import type { NextConfig } from "next";

// e.g. "/shiva" to serve the site at dtaoofficial.com/shiva; empty = domain root
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  experimental: {
    // Keep pages the visitor has opened / that links preloaded (<Link prefetch>) in the browser for a while,
    // so menu clicks are instant instead of a fresh round trip to the server each time.
    staleTimes: { dynamic: 30, static: 180 },
  },
  ...(basePath ? { basePath } : {}),
};

export default nextConfig;
