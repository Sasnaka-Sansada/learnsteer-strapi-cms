import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // The dashboard sits inside the Strapi repo, which has its own lockfile.
  turbopack: { root: path.resolve(__dirname) },
};

export default nextConfig;
