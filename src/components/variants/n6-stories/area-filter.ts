/* The area of work as a filter on the Stories view (owner, 18 Dec 2026,
 * option B): the sentence's topic (`about`) is the only area state. The
 * area pills, "See all" under a chapter and the home tiles all set it.
 * Pure rules, no React, so node tests can load them. */

/** An area of work as the view knows it: its chapter id and its priority
 * name (the topic value). */
export type AreaRef = { id: string; name: string };

/** The topic after a click on an area: a pill toggles (a second click on
 * the active pill clears the topic); "See all" (`toggle: false`) always
 * sets it. */
export function areaTopic(
  area: AreaRef,
  active: string | null,
  { toggle }: { toggle: boolean },
): string | null {
  return toggle && active === area.name ? null : area.name;
}

/** The `about` slug that replaces an old `?area=<chapter id>` link, or
 * null when the URL has no `area`. An id that names no chapter fails. */
export function oldAreaAbout(
  search: string,
  areas: readonly AreaRef[],
  aboutSlug: (name: string) => string,
): string | null {
  const id = new URLSearchParams(search).get("area");
  if (id === null) return null;
  const area = areas.find((entry) => entry.id === id);
  if (!area) throw new Error(`Unknown area of work ?area=${id}`);
  return aboutSlug(area.name);
}

/** One area pill: its count (results under the other filters, not the
 * area itself; null while the filter is not ready) and whether it is
 * disabled (no results, and not the active pill: an active pill with 0
 * stays clickable, so the reader can clear it). */
export function areaPill(
  area: AreaRef,
  {
    active,
    counts,
  }: { active: string | null; counts: ReadonlyMap<string, number> | null },
) {
  const selected = active === area.name;
  const count = counts ? (counts.get(area.name) ?? 0) : null;
  return { selected, count, disabled: count === 0 && !selected };
}

/** Cards per "Show more" step: four rows of three. */
export const gridStep = 12;

/** "Show all N" shows when this many or fewer cards remain (and more than
 * one step). */
export const showAllMax = 36;

/** The "Show more" buttons of a grid with `shown` of `total` cards: the
 * cards of the next step, and the total for "Show all" (null: no such
 * button). Nothing remains: null. */
export function gridMore(shown: number, total: number) {
  const remaining = total - shown;
  if (remaining <= 0) return null;
  return {
    next: Math.min(gridStep, remaining),
    all: remaining > gridStep && remaining <= showAllMax ? total : null,
  };
}

/** Delay of a new card's entry animation: 30 ms per card after the first
 * new one, at most 300 ms. */
export function revealDelay(index: number, firstNew: number) {
  return Math.min(Math.max(index - firstNew, 0) * 30, 300);
}
