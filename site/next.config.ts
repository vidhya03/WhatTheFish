import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

// This machine's own network addresses, so the dev server also works when opened
// from a phone on the same Wi-Fi (http://<this-ip>:3000/customer).
const lanHosts = Object.values(networkInterfaces()).flat()
  .filter((n) => n && n.family === "IPv4" && !n.internal)
  .map((n) => n!.address);

// Builds:
//  - `next dev` / `next build`: the normal site, one route per app (/customer, /fisherman, /operator, /trace).
//  - `EXPORT=1 next build`: the same as a static site in out/ (everything runs in the browser, host it anywhere).
//    NEXT_PUBLIC_BASE_PATH=/sub serves it from a sub-path.
//  - `ARTIFACT=1 EXPORT=1 next build`: a self-contained single-page build with relative asset paths and hash
//    routing (#customer, #fisherman, #operator, #trace-PACK-…) for the shareable link; see scripts/artifact.mjs.
const exporting = process.env.EXPORT === "1";
const artifact = process.env.ARTIFACT === "1";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: lanHosts,
  ...(exporting ? { output: "export" as const, trailingSlash: !artifact, images: { unoptimized: true } } : {}),
  ...(basePath.startsWith("/") ? { basePath } : {}),
  ...(artifact ? { assetPrefix: ".", distDir: ".next-artifact" } : {}),
};

export default nextConfig;
