/* Prototype: the query keys of the site-wide versions that no longer
 * exist. Old links may still carry them; nothing reads them, and a link
 * that is copied to share a panel leaves them out.
 *
 * Removed: `?panel=` (owner, 21 Dec 2026: panel style B, plain white with
 * dividers, is the only style; C and its pre-paint script are gone),
 * `?bg=` and panel style A (owner, 15 Dec 2026), `?header=`, `?areas=`
 * and `?home=` (owner, 10 Dec 2026).
 * No imports: node tests load this file directly. */

/** Keys of the removed site-wide switches (see above). */
export const retiredSwitchParams: readonly string[] = [
  "panel",
  "header",
  "areas",
  "home",
  "bg",
];

/** The query keys of the prototype versions (the retired switches and the
 * Sources overlay): a link that is copied to share a panel leaves them
 * out, so it never changes the look the recipient sees. */
export const versionParams: readonly string[] = [
  ...retiredSwitchParams,
  "sources",
];

/** `href` without the version parameters (versionParams). */
export function withoutVersionParams(href: string) {
  const url = new URL(href);
  for (const key of versionParams) url.searchParams.delete(key);
  return url.href;
}
