import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["leaflet"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
      {
        protocol: "http",
        hostname: "**",
      },
    ],
  },
};

export default nextConfig;
