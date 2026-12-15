/* The site profiles of results.un.org, selected at build time with
 * SITE_VARIANT (as on Open UN, with clearer names):
 *
 * - placeholder: the home page says that a new results.un.org is coming
 *   soon. No other page, data file or download.
 * - public: the site as it launches. One fixed version of each page, no
 *   prototype bar, no Sources overlay, no organization results.
 * - extended: everything, with the prototype bar (page versions, panel
 *   style, Sources toggle) for development and review.
 *
 * An unset SITE_VARIANT means extended (local development), except in CI,
 * where it must be set: a deploy must never fall back to extended.
 * No imports: next.config.ts, the build scripts and node tests load this
 * file directly. */

export const SITE_VARIANTS = /** @type {const} */ ([
  "placeholder",
  "public",
  "extended",
]);

/** @typedef {(typeof SITE_VARIANTS)[number]} SiteVariant */

/** The features of each profile. */
export const PROFILES = {
  placeholder: {
    /** All pages beyond the home teaser, the data files and downloads. */
    portal: false,
    /** The prototype bar: page versions and the panel-style switch. */
    versions: false,
    /** The Sources overlay (?sources=1) and its toggle. */
    sources: false,
    /** The 2025 results of the UN System organizations (cards, side
     * panel, search, downloads). */
    orgResults: false,
  },
  public: {
    portal: true,
    versions: false,
    sources: false,
    orgResults: false,
  },
  extended: {
    portal: true,
    versions: true,
    sources: true,
    orgResults: true,
  },
};

/**
 * The profile that `env` selects. Throws for an unknown value, and for an
 * unset value in CI.
 * @param {Record<string, string | undefined>} env
 * @returns {SiteVariant}
 */
export function resolveSiteVariant(env) {
  const value = env.SITE_VARIANT;
  if (value === undefined || value === "") {
    if (env.CI)
      throw new Error(
        `SITE_VARIANT is not set. In CI it must be one of ${SITE_VARIANTS.join(", ")}.`,
      );
    return "extended";
  }
  if (!SITE_VARIANTS.includes(/** @type {SiteVariant} */ (value)))
    throw new Error(
      `Invalid SITE_VARIANT: "${value}". Expected ${SITE_VARIANTS.join(", ")}.`,
    );
  return /** @type {SiteVariant} */ (value);
}
