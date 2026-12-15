import fs from "node:fs";
import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { resolveSiteVariant } from "./config/site-variants.mjs";
// Empty for custom domains; /repository-name for GitHub project Pages.
const basePath = process.env.BASE_PATH || "";
// Resolved once at build time, so server and browser use the same profile
// (config/site-variants.mjs). Throws for an unknown value.
const siteVariant = resolveSiteVariant(process.env);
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
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
    NEXT_PUBLIC_SITE_VARIANT: siteVariant,
  },
};
export default function config(phase: string): NextConfig {
  // The profile of this build, for scripts/prune-site-variant.mjs (it
  // refuses an export of another profile).
  if (phase === PHASE_PRODUCTION_BUILD) {
    fs.mkdirSync(".next", { recursive: true });
    fs.writeFileSync(
      ".next/site-variant.json",
      JSON.stringify({ siteVariant }) + "\n",
    );
  }
  return nextConfig;
}
