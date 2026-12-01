import type { ExplorerOptions, ExplorerResult } from "@/lib/result-explorer";
import { globalLocation, unclassified } from "@/lib/result-explorer";
import { normalizeSearchText } from "@/lib/search-text";
import type { SecretariatContext } from "@/lib/secretariat-context";
import {
  buildProgrammeUnits,
  entityLabel,
  shortEntityName,
} from "../shared/units";

export const otherTopicLabel = "Other (no main priority area)";
export const noBeneficiaryLabel = "No beneficiary tag";
export const regionOrder = ["Africa", "Americas", "Asia", "Europe", "Oceania"];

/** Display name of a beneficiary tag. */
export function beneficiaryLabel(value: string) {
  if (value === unclassified) return noBeneficiaryLabel;
  if (value === "Enabling") return "Enabling work";
  return value;
}

export type GroupBy = "topic" | "beneficiary" | "place" | "budget" | "entity";

export type IndexUnit = {
  key: string;
  name: string;
  /** Official name, for hover. */
  fullName: string;
  entityId: string;
  entityCode: string;
  subprogrammeId?: string;
  results: ExplorerResult[];
};

export type IndexGroup = {
  key: string;
  /** DOM id of the group section. */
  domId: string;
  label: string;
  /** Muted second part of the heading, e.g. the official name. */
  secondary?: string;
  /** Short label for the outline. */
  outlineLabel: string;
  /** Muted text after the outline label. */
  outlineSecondary?: string;
  /** Full name on hover. */
  title?: string;
  /** Opens a context sidebar from the group heading. */
  sidebar?:
    | { kind: "priority"; priority: string }
    | { kind: "entity"; entityId: string; title: string };
  count: number;
  units: IndexUnit[];
};

/** Fixed heights (px) of the list parts, also used to reserve space for
 * groups that are not rendered yet, so jumps land in the right place. */
export const groupHeaderHeight = 44;
export const unitHeaderHeight = 40;
export const unitGap = 8;
/** Equals the min-h-8.5 / md:h-8.5 classes of a result row. */
export const rowHeight = 34;
export const groupGap = 16;

export function estimateGroupHeight(group: IndexGroup) {
  return (
    groupHeaderHeight +
    group.units.length * (unitHeaderHeight + unitGap) +
    group.count * rowHeight +
    groupGap
  );
}

const domId = (groupBy: GroupBy, key: string) =>
  `n4-${groupBy}-${key.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;

/** Number of location tags; global and untagged results count as many. */
function locationCount(result: ExplorerResult) {
  return Array.isArray(result.locations) && result.locations.length
    ? result.locations.length
    : Number.POSITIVE_INFINITY;
}

export type GroupOptions = {
  /** A place is chosen: results specific to few places come first. */
  placeFirst?: boolean;
  /** Free search text: units whose name or entity starts with it come first. */
  query?: string;
};

function units(
  results: ExplorerResult[],
  context: SecretariatContext,
  { placeFirst = false, query = "" }: GroupOptions,
): IndexUnit[] {
  const phrase = normalizeSearchText(query).trim();
  const matchesName = (unit: ReturnType<typeof buildProgrammeUnits>[number]) =>
    phrase.length > 0 &&
    [
      unit.name,
      shortEntityName(unit.name),
      unit.entity.name,
      unit.entity.code ?? "",
    ]
      .map((name) => normalizeSearchText(name))
      .some((name) => name.startsWith(phrase));
  const built = buildProgrammeUnits(results, context);
  const ordered = phrase
    ? [
        ...built.filter((unit) => matchesName(unit)),
        ...built.filter((unit) => !matchesName(unit)),
      ]
    : built;
  return ordered.map((unit) => ({
    key: unit.key,
    name: unit.subprogrammeId ? unit.name : shortEntityName(unit.name),
    fullName: unit.name,
    entityId: unit.entity.id,
    entityCode: entityLabel(unit.entity),
    subprogrammeId: unit.subprogrammeId,
    // With a place chosen, results specific to few places come first.
    results: placeFirst
      ? unit.results.toSorted((a, b) => locationCount(a) - locationCount(b))
      : unit.results,
  }));
}

export function buildGroups(
  results: ExplorerResult[],
  groupBy: GroupBy,
  context: SecretariatContext,
  options: ExplorerOptions,
  groupOptions: GroupOptions = {},
): IndexGroup[] {
  const make = (
    key: string,
    members: ExplorerResult[],
    fields: Omit<IndexGroup, "key" | "domId" | "count" | "units">,
  ): IndexGroup => ({
    key,
    domId: domId(groupBy, key),
    count: members.length,
    units: units(members, context, groupOptions),
    ...fields,
  });

  if (groupBy === "topic") {
    const byPriority = Map.groupBy(results, (result) => result.priority);
    const known = context.priorities.map((priority) => priority.name);
    const keys = [
      ...known.filter((name) => byPriority.has(name)),
      ...[...byPriority.keys()].filter((name) => !known.includes(name)),
    ];
    return keys.map((name) => {
      const priority = context.priorities.find((entry) => entry.name === name);
      return make(name, byPriority.get(name)!, {
        label: priority?.shortName ?? otherTopicLabel,
        outlineLabel: priority?.shortName ?? otherTopicLabel,
        secondary: priority && priority.shortName !== name ? name : undefined,
        sidebar: priority ? { kind: "priority", priority: name } : undefined,
      });
    });
  }

  if (groupBy === "beneficiary") {
    return options.beneficiary.flatMap((option) => {
      const members = results.filter((result) =>
        option.value === unclassified
          ? !result.beneficiaries.length
          : result.beneficiaries.includes(option.value),
      );
      if (!members.length) return [];
      const label = beneficiaryLabel(option.value);
      return [make(option.value, members, { label, outlineLabel: label })];
    });
  }

  if (groupBy === "place") {
    const touches = (result: ExplorerResult, key: string) => {
      if (key === globalLocation) return result.locations === "global";
      if (key === unclassified)
        return result.locations !== "global" && !result.locations?.length;
      return (
        Array.isArray(result.locations) &&
        result.locations.some(
          (code) => context.countryRegions[code]?.region === key,
        )
      );
    };
    const keys = [globalLocation, ...regionOrder, unclassified];
    return keys.flatMap((key) => {
      const members = results.filter((result) => touches(result, key));
      if (!members.length) return [];
      const label =
        key === globalLocation
          ? "Global coverage"
          : key === unclassified
            ? "No location tags"
            : key;
      return [make(key, members, { label, outlineLabel: label })];
    });
  }

  if (groupBy === "budget") {
    const bySection = Map.groupBy(
      results,
      (result) => result.budgetSection?.number ?? "",
    );
    return [...bySection]
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
      .map(([number, members]) => {
        const name =
          members[0].budgetSection?.name ??
          members[0].reference.context.entity.name;
        return make(`section-${number}`, members, {
          label: name,
          secondary: number ? `Section ${number}` : undefined,
          outlineLabel: number ? `${number} · ${name}` : name,
        });
      });
  }

  const byEntity = Map.groupBy(results, (result) => result.reference.entity);
  return [...byEntity]
    .map(([id, members]) => {
      const entity = members[0].reference.context.entity;
      const code = entityLabel(entity);
      const short = shortEntityName(entity.name);
      return make(id, members, {
        label: short,
        secondary: code !== entity.name ? code : undefined,
        outlineLabel: code,
        outlineSecondary: code !== entity.name ? short : undefined,
        title: entity.name,
        sidebar: { kind: "entity" as const, entityId: id, title: entity.name },
      });
    })
    .sort((a, b) => a.outlineLabel.localeCompare(b.outlineLabel));
}
