import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  output: "standalone", // gera .next/standalone, usado pelo deploy (node server.js)
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
};
export default nextConfig;
