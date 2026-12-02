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
