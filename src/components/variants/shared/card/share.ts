/* The "Copy link" target of the result panel (pure, for tests). */

/** The link that "Copy link" copies for a result: on the Results page
 * that shows this result (`?result=<id>` in the address), the page
 * address, so the filters stay; anywhere else the plain Results page
 * link (other pages do not read `?result=`). */
export function resultShareUrl(
  id: string,
  here: { href: string; search: string },
) {
  return new URLSearchParams(here.search).get("result") === id
    ? here.href
    : `/secretariat/results/?result=${encodeURIComponent(id)}`;
}
