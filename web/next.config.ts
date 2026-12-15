import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The TanStack AI SDK packages are ESM; load them from node_modules at
  // runtime instead of bundling them into the server build.
  serverExternalPackages: ["@tanstack/ai", "@tanstack/ai-openai", "@ag-ui/core"],
};

export default nextConfig;
