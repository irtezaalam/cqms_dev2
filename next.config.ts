import type { NextConfig } from "next";

/**
 * CQMS — Next.js config.
 *
 * Kept intentionally minimal per AGENTS.md ("do not introduce new libraries
 * without approval", "follow existing structure strictly"). Add config here
 * incrementally as real needs (image domains, headers, etc.) come up.
 */
const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Mobile site photo uploads can be large; server actions default
      // body limit is 1mb. Raise it for evidence/photo uploads.
      bodySizeLimit: "10mb",
    },
  },
  images: {
    // Add real remote hosts here once object storage (S3/Cloud storage)
    // is wired up for evidence photos.
    remotePatterns: [],
  },
};

export default nextConfig;
