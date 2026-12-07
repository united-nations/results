// The one rule for counting programme budget results and for saying which
// of them were achieved in the reported year. The home page
// (src/components/home/home-data.ts), the results page (the default view,
// src/components/variants/n6-stories/, and the shared sentence filter) and
// the card status (shared/card/describe.ts) use these functions, so the
// same scope gives the same number in every place
// (tests/result-counts.test.mjs).
//
// A result is a record of the programme budget: 951 in A/81/6. The 30
// results of Section 23 (regular programme of technical cooperation) are
// results of their implementing office like any other; each also names
// the result of that office's own section it contributes to
// (`contributesTo`).
//
// "Achieved in 2025" (owner decision D1): the budget prints a 2025 actual
// for the result (see resultAchievement in result-highlight.ts, which sets
// `achievement`).
//
// Only type imports here: tests load this file in node as it is.
import type { ResultAchievement } from "./result-highlight";

/** What the status reads of a result (ExplorerResult has it). */
export type StatusResult = { achievement?: ResultAchievement };

/** The budget prints a 2025 actual for this result (D1). */
export function isAchieved(result: StatusResult) {
  return Boolean(result.achievement);
}

/** The value of the status filter ("kind" in the URL): "performance" is
 * "Achieved in 2025", "planned" is "New for 2027" (no 2025 actual
 * printed). The same rule as the card status. */
export function statusKind(result: StatusResult): "performance" | "planned" {
  return isAchieved(result) ? "performance" : "planned";
}

const plural = (count: number, one: string, many: string) =>
  `${count.toLocaleString("en")} ${count === 1 ? one : many}`;

/** "951 results"; "57 matching results". */
export function resultCountText(
  count: number,
  { matching = false }: { matching?: boolean } = {},
) {
  return plural(
    count,
    matching ? "matching result" : "result",
    matching ? "matching results" : "results",
  );
}

/** The Secretariat totals for one list of results: results, the results
 * achieved in the reported year, results per priority area, and the
 * offices that report results. */
export function secretariatResultCounts<
  T extends StatusResult & {
    priority: string;
    reference: { entity: string };
  },
>(results: readonly T[]) {
  const byArea = new Map<string, number>();
  for (const result of results)
    byArea.set(result.priority, (byArea.get(result.priority) ?? 0) + 1);
  return {
    results: results.length,
    achieved: results.filter(isAchieved).length,
    byArea,
    entities: new Set(results.map((result) => result.reference.entity)),
  };
}

/** The first figure of the home page: the number and its sentence. */
export function homeResultsFigure({
  results,
  achieved,
  edition,
  reportedYear,
}: {
  results: number;
  achieved: number;
  edition: number;
  reportedYear: number;
}): { value: string; label: string } {
  return {
    value: results.toLocaleString("en"),
    label: `results in the ${edition} programme budget; ${achieved.toLocaleString("en")} of them report what was achieved in ${reportedYear}`,
  };
}
