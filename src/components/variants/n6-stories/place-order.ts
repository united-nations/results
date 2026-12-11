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
