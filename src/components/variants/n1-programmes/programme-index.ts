import type { ExplorerResult } from "@/lib/result-explorer";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { normalizeSearchText } from "@/lib/search-text";
import { entityLabel, type ProgrammeUnit } from "../shared/units";

export type Lens = "topic" | "budget" | "entity";

export type UnitGroup = {
  key: string;
  heading: string;
  caption?: string;
  /** Jump index entry; consecutive groups with the same key share one. */
  index: { key: string; label: string; title: string };
  units: ProgrammeUnit[];
};

const numeric = (value: string | undefined) =>
  Number.parseInt(value ?? "", 10) || Number.MAX_SAFE_INTEGER;

/** Budget order: part, section, entity, subprogramme number. */
export function budgetOrder(a: ProgrammeUnit, b: ProgrammeUnit) {
  return (
    (a.part?.order ?? 999) - (b.part?.order ?? 999) ||
    numeric(a.section?.number) - numeric(b.section?.number) ||
    (a.section?.number ?? "").localeCompare(b.section?.number ?? "") ||
    a.entity.name.localeCompare(b.entity.name) ||
    (a.number ?? 0) - (b.number ?? 0)
  );
}

export function groupUnits(
  units: ProgrammeUnit[],
  lens: Lens,
  context: SecretariatContext,
): UnitGroup[] {
  const sorted = units.toSorted(budgetOrder);
  if (lens === "topic") {
    const byPriority = Map.groupBy(sorted, (unit) => unit.priority);
    return context.priorities.flatMap((priority) => {
      const members = byPriority.get(priority.name);
      if (!members?.length) return [];
      return [
        {
          key: priority.name,
          heading: priority.shortName,
          caption:
            priority.shortName === priority.name ? undefined : priority.name,
          index: {
            key: priority.name,
            label: priority.shortName,
            title: priority.name,
          },
          units: members,
        },
      ];
    });
  }
  if (lens === "budget") {
    const groups = [
      ...Map.groupBy(sorted, (unit) => unit.section?.id ?? "none"),
    ].map(([key, members]) => {
      const { section, part } = members[0];
      return {
        key,
        heading: section?.name ?? "Other",
        caption: [
          section && `Section ${section.number}`,
          part && `Part ${part.number}`,
        ]
          .filter(Boolean)
          .join(" · "),
        part,
        units: members,
      };
    });
    // The jump index lists budget parts; each entry opens its first section.
    return groups.map(({ part, ...group }) => ({
      ...group,
      index: {
        key: part?.number ?? "none",
        label: part ? `${part.number}. ${part.title}` : "Other",
        title: part ? `Part ${part.number}: ${part.title}` : "Other",
      },
    }));
  }
  const byEntity = [...Map.groupBy(sorted, (unit) => unit.entity.id)].sort(
    ([, a], [, b]) => a[0].entity.name.localeCompare(b[0].entity.name),
  );
  return byEntity.map(([key, members]) => {
    const { entity } = members[0];
    const letter = entity.name.charAt(0).toUpperCase();
    return {
      key,
      heading: entity.name,
      caption:
        entity.code && entity.code !== entity.name ? entity.code : undefined,
      index: { key: letter, label: letter, title: letter },
      units: members.toSorted((a, b) => (a.number ?? 0) - (b.number ?? 0)),
    };
  });
}

/** Caption line under a unit's name. */
export function unitCaption(unit: ProgrammeUnit, lens: Lens) {
  const code = entityLabel(unit.entity);
  if (lens === "entity")
    return unit.number !== undefined
      ? `${code} · Subprogramme ${unit.number}`
      : code;
  if (unit.subprogrammeId) return unit.entity.name;
  // An entity without subprogrammes: its name is already the row name.
  return unit.entity.code && unit.entity.code !== unit.entity.name
    ? unit.entity.code
    : (unit.section?.name ?? "");
}

export type VisibleUnit = {
  unit: ProgrammeUnit;
  /** Results to show, matching ones first while searching. */
  results: ExplorerResult[];
  matching: number;
  headline: ExplorerResult;
};

export function unitSearchText(unit: ProgrammeUnit) {
  return normalizeSearchText(
    [unit.name, unit.entity.name, unit.entity.code ?? ""].join(" "),
  );
}

/** Filter units to those with results in scope, and pick their headline. */
export function visibleUnits(
  units: ProgrammeUnit[],
  terms: string[],
  achievedOnly: boolean,
  unitText: Map<string, string>,
  titleText: Map<string, string>,
): VisibleUnit[] {
  return units.flatMap((unit) => {
    const pool = achievedOnly
      ? unit.results.filter((result) => result.kind === "performance")
      : unit.results;
    if (!pool.length) return [];
    if (!terms.length)
      return [{ unit, results: pool, matching: 0, headline: pool[0] }];
    const unitMatches = terms.every((term) =>
      unitText.get(unit.key)!.includes(term),
    );
    const matches = pool.filter((result) =>
      terms.every((term) => result.searchText.includes(term)),
    );
    if (!matches.length && !unitMatches) return [];
    // Results that name the terms in their title read as the best match.
    const titleScore = (result: ExplorerResult) => {
      const title = titleText.get(result.id)!;
      return terms.filter((term) => title.includes(term)).length;
    };
    const ranked = matches
      .map((result, index) => ({ result, index, score: titleScore(result) }))
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .map(({ result }) => result);
    const rest = pool.filter((result) => !matches.includes(result));
    const results = [...ranked, ...rest];
    return [{ unit, results, matching: ranked.length, headline: results[0] }];
  });
}
