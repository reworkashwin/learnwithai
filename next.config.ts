import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  /** Lets phones / other machines on your LAN load dev HMR scripts from the network URL. */
  allowedDevOrigins: ["10.51.241.171"],
};

export default nextConfig;
