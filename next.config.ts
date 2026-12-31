import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  // The portal shows no pictures, so it does not need the library that resizes them.
  images: { unoptimized: true },
  outputFileTracingExcludes: { "*": ["node_modules/sharp/**", "node_modules/@img/**"] },
  poweredByHeader: false,
  reactStrictMode: true,
};

export default config;
