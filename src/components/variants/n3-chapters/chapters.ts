import { unclassified, type ExplorerResult } from "@/lib/result-explorer";
import {
  programmeUnitKey,
  type PriorityContext,
  type SecretariatContext,
} from "@/lib/secretariat-context";
import {
  buildProgrammeUnits,
  headlineOrder,
  type ProgrammeUnit,
} from "../shared/units";

export type BeneficiaryCount = { value: string; count: number };

export type Chapter = PriorityContext & {
  id: string;
  results: ExplorerResult[];
  units: ProgrammeUnit[];
  /** Unit of each result, by result id. */
  unitOf: Map<string, ProgrammeUnit>;
  /** Tagged beneficiary groups, most frequent first. Tags overlap. */
  beneficiaries: BeneficiaryCount[];
};

/** Plain wording of a beneficiary tag for readers outside the UN. */
export function beneficiaryLabel(value: string) {
  if (value === unclassified) return "No beneficiary tag";
  return value === "Enabling" ? "Enabling work" : value;
}

function slug(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function buildChapters(
  results: ExplorerResult[],
  context: SecretariatContext,
): Chapter[] {
  const byPriority = Map.groupBy(results, (result) => result.priority);
  return context.priorities.flatMap((priority) => {
    const chapterResults = byPriority.get(priority.name) ?? [];
    if (!chapterResults.length) return [];
    const units = buildProgrammeUnits(chapterResults, context).sort(
      (a, b) =>
        b.results.length - a.results.length || a.name.localeCompare(b.name),
    );
    const unitOf = new Map(
      units.flatMap((unit) => unit.results.map((result) => [result.id, unit])),
    );
    const counts = new Map<string, number>();
    for (const result of chapterResults)
      for (const value of new Set(result.beneficiaries))
        counts.set(value, (counts.get(value) ?? 0) + 1);
    return [
      {
        ...priority,
        id: `chapter-${slug(priority.shortName)}`,
        results: chapterResults,
        units,
        unitOf,
        beneficiaries: [...counts]
          .map(([value, count]) => ({ value, count }))
          .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)),
      },
    ];
  });
}

/** Four results that tell the story of a chapter: achieved results before
 * planned ones, results with a figure first, and spread across entities and
 * programme units. */
export function featuredResults(results: ExplorerResult[], count = 4) {
  const ordered = headlineOrder(results);
  const picked: ExplorerResult[] = [];
  const entities = new Set<string>();
  const units = new Set<string>();
  const tiers = [
    ordered.filter((result) => result.kind === "performance"),
    ordered.filter((result) => result.kind !== "performance"),
  ];
  const passes: ((result: ExplorerResult) => boolean)[] = [
    (result) =>
      !entities.has(result.reference.entity) &&
      !units.has(programmeUnitKey(result)),
    (result) => !units.has(programmeUnitKey(result)),
    () => true,
  ];
  for (const tier of tiers)
    for (const pass of passes)
      for (const result of tier) {
        if (picked.length >= count) return picked;
        if (picked.includes(result) || !pass(result)) continue;
        picked.push(result);
        entities.add(result.reference.entity);
        units.add(programmeUnitKey(result));
      }
  return picked;
}

export function hasBeneficiary(result: ExplorerResult, value: string | null) {
  return value === null || result.beneficiaries.includes(value);
}
