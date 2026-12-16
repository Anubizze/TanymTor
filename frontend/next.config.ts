import type { NextConfig } from "next";
import path from "path";

const backendTarget =
  process.env.API_PROXY_TARGET ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:4000";

const nextConfig: NextConfig = {
  // The dev badge would cover the bottom navigation on phones.
  devIndicators: false,
  outputFileTracingRoot: path.join(__dirname, ".."),
  webpack(config) {
    if (process.env.TANYMTOR_DISABLE_BUILD_CACHE === "1") config.cache = false;
    return config;
  },
  async rewrites() {
    if (process.env.NEXT_PUBLIC_DATA_MODE !== "api") return [];
    return [
      {
        source: "/api/:path*",
        destination: `${backendTarget}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
