import {
  PROFILES,
  SITE_VARIANTS,
  type SiteVariant,
} from "../../config/site-variants.mjs";

export type { SiteVariant };
export type Feature = keyof (typeof PROFILES)["public"];

/** The profile of this build. next.config.ts validates SITE_VARIANT and
 * embeds it as NEXT_PUBLIC_SITE_VARIANT for server and browser. */
function embedded(): SiteVariant {
  const value = process.env.NEXT_PUBLIC_SITE_VARIANT;
  if (!SITE_VARIANTS.includes(value as SiteVariant))
    throw new Error(
      `NEXT_PUBLIC_SITE_VARIANT is "${value}": run the build through next.config.ts, or set it in a test.`,
    );
  return value as SiteVariant;
}

export const SITE_VARIANT: SiteVariant = embedded();
export const FEATURES: Readonly<Record<Feature, boolean>> =
  PROFILES[SITE_VARIANT];

/** Pages beyond the home teaser (false on placeholder). */
export const SHOW_PORTAL = FEATURES.portal;
/** The prototype bar and the versions it selects (extended only). */
export const SHOW_VERSIONS = FEATURES.versions;
/** The Sources overlay, ?sources=1 (extended only). */
export const SHOW_SOURCES = FEATURES.sources;
/** The 2025 results of the UN System organizations (extended only). */
export const SHOW_ORG_RESULTS = FEATURES.orgResults;
/** Features in review: the five Ps, country-team evaluations (extended
 * only). */
export const SHOW_PREVIEW = FEATURES.preview;
/** Everything about peacekeeping missions: the page, its tab, search
 * entries and download, and the results on the Results page (extended
 * only). */
export const SHOW_PEACEKEEPING = FEATURES.peacekeeping;
