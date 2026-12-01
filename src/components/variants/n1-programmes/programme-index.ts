import type { ExplorerResult } from "@/lib/result-explorer";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { normalizeSearchText, searchTerms } from "@/lib/search-text";
import {
  entityLabel,
  shortEntityName,
  type ProgrammeUnit,
} from "../shared/units";

export type Lens = "topic" | "beneficiary" | "place" | "budget" | "entity";
export type KindFilter = "all" | "performance" | "planned";

/** A unit inside a group, with the results that belong to that group. */
export type Member = { unit: ProgrammeUnit; pool: ExplorerResult[] };

export type UnitGroup = {
  key: string;
  heading: string;
  caption?: string;
  /** Jump index entry; consecutive groups with the same key share one. */
  index: { key: string; label: string; title: string };
  members: Member[];
  /** Budget lens: all results of the section, for its money. */
  sectionResults?: ExplorerResult[];
  /** Full official name, shown on hover. */
  official?: string;
  /** Entity lens: the entity has one unit, so the row repeats no name. */
  single?: boolean;
};

export const noBeneficiary = "No beneficiary tag";

/** Display label of a beneficiary tag. */
export function beneficiaryLabel(tag: string) {
  return tag === "Enabling" ? "Enabling work" : tag;
}

const regionOrder = ["Africa", "Americas", "Asia", "Europe", "Oceania"];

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

const whole = (unit: ProgrammeUnit): Member => ({ unit, pool: unit.results });

export function groupUnits(
  units: ProgrammeUnit[],
  lens: Lens,
  context: SecretariatContext,
  beneficiaryOrder: string[],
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
          members: members.map(whole),
        },
      ];
    });
  }
  if (lens === "beneficiary") {
    const tags = (result: ExplorerResult) =>
      result.beneficiaries.length ? result.beneficiaries : [noBeneficiary];
    const present = new Set(
      sorted.flatMap((unit) => unit.results.flatMap(tags)),
    );
    const order = [
      ...beneficiaryOrder.filter((label) => present.has(label)),
      ...[...present]
        .filter((label) => !beneficiaryOrder.includes(label))
        .sort((a, b) =>
          a === noBeneficiary
            ? 1
            : b === noBeneficiary
              ? -1
              : a.localeCompare(b),
        ),
    ];
    return order.map((label) => ({
      key: `beneficiary:${label}`,
      heading: beneficiaryLabel(label),
      index: {
        key: label,
        label: beneficiaryLabel(label),
        title: beneficiaryLabel(label),
      },
      members: sorted.flatMap((unit) => {
        const pool = unit.results.filter((result) =>
          tags(result).includes(label),
        );
        return pool.length ? [{ unit, pool }] : [];
      }),
    }));
  }
  if (lens === "place") {
    const regions = (result: ExplorerResult) => {
      if (result.locations === "global") return ["Global coverage"];
      if (!result.locations?.length) return ["No location tags"];
      return [
        ...new Set(
          result.locations.map(
            (code) => context.countryRegions[code]?.region ?? "Other places",
          ),
        ),
      ];
    };
    const order = [
      "Global coverage",
      ...regionOrder,
      "Other places",
      "No location tags",
    ];
    const places = (pool: ExplorerResult[]) =>
      new Set(
        pool.flatMap((result) =>
          Array.isArray(result.locations) ? result.locations : [],
        ),
      ).size;
    return order.flatMap((label) => {
      const members = sorted
        .flatMap((unit) => {
          const pool = unit.results.filter((result) =>
            regions(result).includes(label),
          );
          return pool.length ? [{ unit, pool, count: places(pool) }] : [];
        })
        // Units that name few places say most about the region.
        .sort((a, b) => a.count - b.count)
        .map(({ unit, pool }) => ({ unit, pool }));
      return members.length
        ? [
            {
              key: `place:${label}`,
              heading: label,
              index: { key: label, label, title: label },
              members,
            },
          ]
        : [];
    });
  }
  if (lens === "budget") {
    return [...Map.groupBy(sorted, (unit) => unit.section?.id ?? "none")].map(
      ([key, members]) => {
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
          // The jump index lists budget parts; each opens its first section.
          index: {
            key: part?.number ?? "none",
            label: part ? `${part.number}. ${part.title}` : "Other",
            title: part ? `Part ${part.number}: ${part.title}` : "Other",
          },
          members: members.map(whole),
          sectionResults: members.flatMap((unit) => unit.results),
        };
      },
    );
  }
  const byEntity = [...Map.groupBy(sorted, (unit) => unit.entity.id)].sort(
    ([, a], [, b]) =>
      entityLabel(a[0].entity).localeCompare(entityLabel(b[0].entity)),
  );
  return byEntity.map(([key, members]) => {
    const { entity } = members[0];
    const label = entityLabel(entity);
    const letter = label.charAt(0).toUpperCase();
    return {
      key,
      heading:
        label === entity.name
          ? shortEntityName(entity.name)
          : `${label} · ${shortEntityName(entity.name)}`,
      official: entity.name,
      index: { key: letter, label: letter, title: letter },
      members: members
        .toSorted((a, b) => (a.number ?? 0) - (b.number ?? 0))
        .map(whole),
      single: members.length === 1 && !members[0].subprogrammeId,
    };
  });
}

/** Row name: subprogramme name, or a short entity name. */
export function unitName(unit: ProgrammeUnit) {
  return unit.subprogrammeId ? unit.name : shortEntityName(unit.entity.name);
}

/** Caption under a row name: always the acronym. */
export function unitCaption(unit: ProgrammeUnit) {
  const code = entityLabel(unit.entity);
  return unit.number !== undefined
    ? `${code} · Subprogramme ${unit.number}`
    : code;
}

/* ---------- Search ---------- */

export type Query =
  | { kind: "none" }
  | { kind: "text"; terms: string[] }
  | { kind: "structured"; keys: Set<string>; label: string };

export type StructureIndex = {
  entities: Map<string, { id: string; label: string; name: string }>;
  sections: Map<string, string>;
  parts: Map<string, string>;
};

export function structureIndex(
  results: ExplorerResult[],
  context: SecretariatContext,
): StructureIndex {
  const entities = new Map<
    string,
    { id: string; label: string; name: string }
  >();
  for (const entity of Object.values(context.entities))
    if (entity.code)
      entities.set(entity.code.toLowerCase(), {
        id: entity.id,
        label: entity.code,
        name: entity.name,
      });
  const sections = new Map<string, string>();
  const parts = new Map<string, string>();
  for (const result of results) {
    if (result.budgetSection)
      sections.set(
        result.budgetSection.number.toLowerCase(),
        result.budgetSection.name,
      );
    if (result.budgetPart)
      parts.set(
        result.budgetPart.number.toLowerCase(),
        result.budgetPart.title,
      );
  }
  return { entities, sections, parts };
}

/** Read "dppa", "DESA UNCTAD", "section 29A" or "part II" as structure. */
export function parseQuery(query: string, index: StructureIndex): Query {
  const text = query.trim().toLowerCase();
  if (!text) return { kind: "none" };
  const keys = new Set<string>();
  const labels: string[] = [];
  let rest = text;
  while (rest) {
    const section = rest.match(/^section\s+(\d+[a-z]?)\b\s*/);
    const part = rest.match(/^part\s+([ivxlcdm]+)\b\s*/);
    const word = rest.match(/^(\S+)\s*/)!;
    if (section && index.sections.has(section[1])) {
      const number = section[1].toUpperCase();
      keys.add(`section:${number}`);
      labels.push(`Section ${number} · ${index.sections.get(section[1])}`);
      rest = rest.slice(section[0].length);
    } else if (part && index.parts.has(part[1])) {
      const number = part[1].toUpperCase();
      keys.add(`part:${number}`);
      labels.push(`Part ${number} · ${index.parts.get(part[1])}`);
      rest = rest.slice(part[0].length);
    } else if (index.entities.has(word[1])) {
      const entity = index.entities.get(word[1])!;
      keys.add(`entity:${entity.id}`);
      labels.push(`${entity.label} · ${shortEntityName(entity.name)}`);
      rest = rest.slice(word[0].length);
    } else {
      return { kind: "text", terms: searchTerms(query) };
    }
  }
  return {
    kind: "structured",
    keys,
    label: labels.join(", "),
  };
}

export type ResultMatch = { score: number; tag?: string };

/** 3: the title has every term; 2: a beneficiary tag has them; 1: elsewhere. */
export function matchResults(
  results: ExplorerResult[],
  terms: string[],
  titleText: Map<string, string>,
) {
  const matches = new Map<string, ResultMatch>();
  if (!terms.length) return matches;
  const all = (text: string) => terms.every((term) => text.includes(term));
  for (const result of results) {
    if (!all(result.searchText)) continue;
    if (all(titleText.get(result.id)!)) {
      matches.set(result.id, { score: 3 });
      continue;
    }
    const tags = result.beneficiaries.map((tag) => [
      tag,
      normalizeSearchText(tag),
    ]);
    const full = tags.find(([, text]) => all(text));
    const some = tags.find(([, text]) =>
      terms.some((term) => text.includes(term)),
    );
    matches.set(
      result.id,
      full
        ? { score: 2, tag: beneficiaryLabel(full[0]) }
        : { score: 1, tag: some && beneficiaryLabel(some[0]) },
    );
  }
  return matches;
}

export type VisibleUnit = {
  /** Unique per group, as one unit can sit in several groups. */
  rowKey: string;
  unit: ProgrammeUnit;
  /** Results to show, matching ones first while searching. */
  results: ExplorerResult[];
  matching: number;
  headline: ExplorerResult;
  /** Why the row matches when the headline title does not show it. */
  reason?: string;
  /** Search strength: 4 name, 3 title or entity, 2 tag, 1 other text. */
  score: number;
};

export function unitSearchText(unit: ProgrammeUnit) {
  return {
    name: normalizeSearchText(unitName(unit) + " " + unit.name),
    entity: normalizeSearchText(
      [unit.entity.name, unit.entity.code ?? ""].join(" "),
    ),
  };
}

export function visibleEntry(
  groupKey: string,
  { unit, pool: groupPool }: Member,
  query: Query,
  kind: KindFilter,
  matches: Map<string, ResultMatch>,
  unitText: ReturnType<typeof unitSearchText>,
): VisibleUnit | null {
  const rowKey = `${groupKey}|${unit.key}`;
  const pool =
    kind === "all"
      ? groupPool
      : groupPool.filter((result) =>
          kind === "performance"
            ? result.kind === "performance"
            : result.kind !== "performance",
        );
  if (!pool.length) return null;
  if (query.kind === "none")
    return {
      rowKey,
      unit,
      results: pool,
      matching: 0,
      headline: pool[0],
      score: 0,
    };
  if (query.kind === "structured") {
    const results = pool.filter((result) =>
      result.budgetKeys.some((key) => query.keys.has(key)),
    );
    return results.length
      ? { rowKey, unit, results, matching: 0, headline: results[0], score: 0 }
      : null;
  }
  const all = (text: string) =>
    query.terms.every((term) => text.includes(term));
  const nameMatch = all(unitText.name);
  const entityMatch = all(unitText.entity);
  const ranked = pool
    .map((result, index) => ({ result, index, match: matches.get(result.id) }))
    .filter((entry) => entry.match)
    .sort((a, b) => b.match!.score - a.match!.score || a.index - b.index);
  if (!ranked.length && !nameMatch && !entityMatch) return null;
  const matching = ranked.map(({ result }) => result);
  const results = [
    ...matching,
    ...pool.filter((result) => !matches.has(result.id)),
  ];
  const best = ranked[0]?.match;
  let reason: string | undefined;
  if (best?.score === 3 || nameMatch) reason = undefined;
  else if (entityMatch)
    reason = all(normalizeSearchText(entityLabel(unit.entity)))
      ? undefined
      : unit.entity.name;
  else if (best?.tag) reason = best.tag;
  else reason = "result text";
  return {
    rowKey,
    unit,
    results,
    matching: matching.length,
    headline: results[0],
    reason,
    score: nameMatch ? 4 : Math.max(best?.score ?? 0, entityMatch ? 3 : 0),
  };
}
