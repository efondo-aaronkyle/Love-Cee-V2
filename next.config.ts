import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Use standalone output for Docker builds; let Vercel use its native Next.js output.
  ...(process.env.VERCEL ? {} : { output: "standalone" }),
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
};

export default nextConfig;
