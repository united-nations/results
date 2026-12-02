import type { ExplorerResult } from "@/lib/result-explorer";
import {
  programmeUnitKey,
  type SecretariatContext,
} from "@/lib/secretariat-context";
import { entityLabel, shortEntityName } from "../units";

/** Programme name for readers (subprogramme name, or the short office name
 * of entities without subprogrammes) and the entity acronym. */
export function resultProgramme(
  result: ExplorerResult,
  context: SecretariatContext,
) {
  const unit = context.units[programmeUnitKey(result)];
  const entity = result.reference.context.entity;
  const name = unit?.subprogrammeId ? unit.name : shortEntityName(entity.name);
  const acronym = entityLabel(entity);
  return {
    name,
    /** Null when the acronym would only repeat the name. */
    acronym: acronym === name || acronym === entity.name ? null : acronym,
    entityName: entity.name,
    unit,
  };
}

/** "Achieved in 2025" or "Planned for 2027". */
export function resultStatus(result: ExplorerResult, edition: number) {
  return result.kind === "performance"
    ? { achieved: true, label: `Achieved in ${edition - 2}` }
    : { achieved: false, label: `Planned for ${edition}` };
}

/** Lead-in of a statement: "In 2025" for actuals, "By 2027" for plans. */
export function statementLead(highlight: { year: number; type: string }) {
  return highlight.type === "planned"
    ? `By ${highlight.year}`
    : `In ${highlight.year}`;
}

/** Number of achieved results (kind "performance"). */
export function achievedCount(results: readonly ExplorerResult[]) {
  return results.filter((result) => result.kind === "performance").length;
}

/** Achieved results before planned ones; otherwise the order is kept. */
export function achievedFirst<T extends Pick<ExplorerResult, "kind">>(
  results: readonly T[],
): T[] {
  return results
    .map((result, index) => ({ result, index }))
    .sort(
      (a, b) =>
        Number(a.result.kind !== "performance") -
          Number(b.result.kind !== "performance") || a.index - b.index,
    )
    .map(({ result }) => result);
}

/** Groups with more achieved results first (then more results); otherwise
 * the order is kept. Makes "achieved first" true for grouped lists. */
export function groupsByAchieved<G>(
  groups: readonly G[],
  resultsOf: (group: G) => readonly ExplorerResult[],
): G[] {
  return groups
    .map((group, index) => ({
      group,
      index,
      achieved: achievedCount(resultsOf(group)),
      total: resultsOf(group).length,
    }))
    .sort(
      (a, b) =>
        b.achieved - a.achieved || b.total - a.total || a.index - b.index,
    )
    .map(({ group }) => group);
}
