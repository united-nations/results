/** The archive of the previous results.un.org dashboard (captured
 * 13 Dec 2026, united-nations/results-legacy-website). */
export const LEGACY_ARCHIVE_URL =
  "https://united-nations.github.io/results-legacy-website/";

/** The home page of the placeholder profile (config/site-variants.mjs):
 * the only page of results.un.org until the new site launches. Built
 * like Open UN's teaser (PublicTeaser): a plain message and, as there,
 * a link to the archive of the previous site (owner, 15 Dec 2026). */
export function ComingSoon() {
  return (
    <section
      aria-labelledby="coming-soon-heading"
      className="max-w-3xl py-8 sm:py-16"
    >
      <h1
        id="coming-soon-heading"
        className="text-4xl font-bold tracking-tight text-foreground md:text-5xl"
      >
        A new results.un.org is coming soon.
      </h1>
      <p className="mt-6 text-lg leading-8 text-muted-foreground">
        We are preparing a new site on the results of the UN Secretariat and the
        UN System.
      </p>
      <p className="mt-4 text-base leading-7 text-muted-foreground">
        In the meantime, you can explore the{" "}
        <a
          href={LEGACY_ARCHIVE_URL}
          className="text-un-blue-text underline underline-offset-4 hover:no-underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue"
        >
          archived results dashboard
        </a>
        , including its interactive views.
      </p>
    </section>
  );
}
