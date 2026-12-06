import type { NextConfig } from "next";

// e.g. "/shiva" to serve the site at dtaoofficial.com/shiva; empty = domain root
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  ...(basePath ? { basePath } : {}),
};

export default nextConfig;
