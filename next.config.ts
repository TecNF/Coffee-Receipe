import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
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
