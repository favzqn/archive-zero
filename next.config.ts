import type { NextConfig } from "next";

// Cross-origin isolation: unkernel needs SharedArrayBuffer for shared-memory
// worker transport, SMP and in-place shm (same headers as unkernel.dev).
// Consequence: every subresource must be same-origin or send CORP/CORS, so
// fonts and images are self-hosted.
const isolation = [
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: isolation }];
  },
};

export default nextConfig;
