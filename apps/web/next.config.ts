import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  turbopack: {
    root: path.resolve(__dirname, "../../"),
  },
  devIndicators: {
    position: 'bottom-right',
  },
};

export default nextConfig;
