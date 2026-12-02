/* Space taken by the sticky site header
 * =====================================
 * Masthead writes its rendered height to `--site-header-height` on <html>
 * (64px from 1024px, 56px below; it never changes on scroll). Use it for:
 * - sticky bands under the header: `top: var(--site-header-height, 0px)`;
 * - anchors and scrollIntoView targets: globals.css already sets
 *   `scroll-padding-block-start: var(--site-header-height)` on <html>, so
 *   plain #anchors land below the header. Do not add the header height
 *   again in `scroll-margin-top` (it would double); add only what sits
 *   below the header (a sticky band of your own).
 * - window.scrollTo maths in scripts: `headerHeight()` below. */

/** CSS length of the header height, for inline styles. */
export const belowHeader = "var(--site-header-height, 0px)";

/** `calc()` of the header height plus extra space (sticky bands, gaps). */
export function belowHeaderPlus(extra: string) {
  return `calc(var(--site-header-height, 0px) + ${extra})`;
}

/** The header height in px, read at call time (client only). */
export function headerHeight() {
  return (
    Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--site-header-height",
      ),
    ) || 0
  );
}
