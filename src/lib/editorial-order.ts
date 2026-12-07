// Order rules for the editorial ranking (data/featured-results-2027.json,
// resolved in src/lib/editorial-ranking.ts). Pure functions, safe in the
// browser. Owner rule: the ranking applies only where the order would
// otherwise come from no stated criterion. A user-chosen sort and a
// free-text search have their own order; filters only narrow the set, so
// the ranked results that pass them still come first.

/** Rank of a result in its priority area (1 = first); absent: not ranked. */
export type Ranked = { editorialRank?: number };

/** True when the ranking may decide the order: no free-text search and no
 * sort the user chose. Filters (for whom, where, office, kind) do not
 * block it. */
export function rankingApplies({
  query,
  userSort = false,
}: {
  query: string;
  userSort?: boolean;
}) {
  return !query.trim() && !userSort;
}

/** Ranked results first, in rank order; the others follow in the order
 * they come in. */
export function rankedFirst<T extends Ranked>(results: readonly T[]): T[] {
  const ranked = results
    .filter((result) => result.editorialRank !== undefined)
    .sort((a, b) => a.editorialRank! - b.editorialRank!);
  const rest = results.filter((result) => result.editorialRank === undefined);
  return [...ranked, ...rest];
}

/** The first `count` results of a chapter: ranked results in rank order,
 * then `pickRest` fills the remaining places from the unranked results
 * (the existing order rule). */
export function editorialLeads<T extends Ranked>(
  results: readonly T[],
  count: number,
  pickRest: (rest: T[], count: number) => T[],
): T[] {
  const ranked = rankedFirst(results)
    .filter((result) => result.editorialRank !== undefined)
    .slice(0, count);
  const rest = results.filter((result) => result.editorialRank === undefined);
  return [...ranked, ...pickRest(rest, count - ranked.length)];
}

/** Highest rank the home page draws from. */
export const homeRankLimit = 3;

/** Home page leads: from ranks 1 to `homeRankLimit` only, one per area
 * first (areas in the given order), then the next rank of each area, up to
 * `count`. Deterministic: same data, same list. */
export function homeLeads<T>(
  areas: readonly { area: string; ranked: readonly T[] }[],
  count: number,
): T[] {
  const picked: T[] = [];
  for (let rank = 1; rank <= homeRankLimit; rank++)
    for (const { ranked } of areas) {
      if (picked.length >= count) return picked;
      const entry = ranked[rank - 1];
      if (entry !== undefined) picked.push(entry);
    }
  return picked;
}
