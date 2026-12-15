/** The home page of the placeholder profile (config/site-variants.mjs):
 * the only page of results.un.org until the new site launches. Built
 * like Open UN's teaser (PublicTeaser), with a plainer message and no
 * other content (owner, 15 Dec 2026). */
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
    </section>
  );
}
