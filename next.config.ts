import type { NextConfig } from "next";

// Cache Components is off: every page renders per request so newly added
// timings and approved corrections show up immediately.
const nextConfig: NextConfig = {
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
