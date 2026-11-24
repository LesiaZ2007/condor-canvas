import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
};

// Cloudflare Workers build only (set in open-next.config.ts): @vercel/blob brings its own copy of undici,
// which can't open connections on Workers, so it uses the platform's fetch instead (the package's own shim).
if (process.env.CONDOR_CLOUDFLARE === "1") {
  nextConfig.turbopack = { resolveAlias: { undici: "./node_modules/@vercel/blob/dist/undici-browser.js" } };
}

export default nextConfig;
