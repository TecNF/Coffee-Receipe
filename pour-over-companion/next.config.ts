import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Classic rendering on purpose: with cacheComponents, signed-out visits to
  // auth-gated pages get a prerendered HTTP 200 error shell in production —
  // the redirect() only travels in the RSC stream (vercel/next.js#97898).
  // cacheComponents: true,
  // partialPrefetching: true,
  // Allow the Arena preview host in dev — without this, Next blocks all
  // /_next/* resources cross-origin and the app gets zero client JS
  // (no hydration, buttons do nothing).
  allowedDevOrigins: ["*.e2b.app"],
  // Native module — must not be bundled by Next.
  serverExternalPackages: ["better-sqlite3"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
