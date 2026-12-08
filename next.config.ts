import type { NextConfig } from "next";
// Empty for custom domains; /repository-name for GitHub project Pages.
const basePath = process.env.BASE_PATH || "";
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath,
  transpilePackages: ["@un-eosg/ui"],
  // The download route writes Excel files at build time; exceljs stays a
  // plain Node require (not bundled).
  serverExternalPackages: ["exceljs"],
  reactStrictMode: true,
  poweredByHeader: false,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};
export default nextConfig;
