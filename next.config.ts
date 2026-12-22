import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  cacheComponents: false,
  turbopack: {
    // essentia.js references Node modules it never uses in the browser: swap them for an empty stub.
    resolveAlias: Object.fromEntries(["fs", "path", "crypto"].map((m) => [m, { browser: "./src/audio/node-stub.ts" }])),
  },
};

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
