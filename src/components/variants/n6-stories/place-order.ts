import type { ExplorerResult } from "@/lib/result-explorer";

/** Results tagged with at most this many countries are "for" a place
 * (user feedback, 11 Dec 2026: a place filter mixed results for one
 * country with results for 100 countries). */
export const placeSpecificMax = 5;

/** The number of countries a result is tagged with (null: global or no
 * tags). */
export function countryCount(result: Pick<ExplorerResult, "locations">) {
  return Array.isArray(result.locations) ? result.locations.length : null;
}

/** The order of a list when the place filter is one country: results with
 * fewer countries first, global and untagged last; ties keep the given
 * order (leadResults). */
export function byFewerCountries<T extends Pick<ExplorerResult, "locations">>(
  order: readonly T[],
): T[] {
  return order
    .map((result, index) => ({ result, index }))
    .sort(
      (a, b) =>
        (countryCount(a.result) ?? Infinity) -
          (countryCount(b.result) ?? Infinity) || a.index - b.index,
    )
    .map(({ result }) => result);
}

/** The list by reach for one country (country filter V1, owner, 15 Dec
 * 2026): the matches for the country only, then those for it and other
 * countries (fewer countries first). Every match of a country filter is
 * tagged with that country, so the two parts hold every match. */
export function reachSections<T extends Pick<ExplorerResult, "locations">>(
  order: readonly T[],
) {
  const only: T[] = [];
  const shared: T[] = [];
  for (const result of byFewerCountries(order)) {
    const count = countryCount(result);
    if (count === null)
      throw new Error(
        "A result without countries matches a country as the place",
      );
    (count === 1 ? only : shared).push(result);
  }
  return { only, shared };
}

/** "318 global results are not tied to one country." */
export function globalLineText(count: number) {
  return count === 1
    ? "1 global result is not tied to one country."
    : `${count.toLocaleString("en")} global results are not tied to one country.`;
}
