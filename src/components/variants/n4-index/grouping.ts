import type { ExplorerOptions, ExplorerResult } from "@/lib/result-explorer";
import { unclassified } from "@/lib/result-explorer";
import type { SecretariatContext } from "@/lib/secretariat-context";
import {
  buildProgrammeUnits,
  entityLabel,
  shortEntityName,
} from "../shared/units";

export const otherTopicLabel = "Other (no main priority area)";

export type GroupBy = "topic" | "beneficiary" | "budget" | "entity";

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

function units(
  results: ExplorerResult[],
  context: SecretariatContext,
  placeFirst: boolean,
): IndexUnit[] {
  return buildProgrammeUnits(results, context).map((unit) => ({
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
  placeFirst = false,
): IndexGroup[] {
  const make = (
    key: string,
    members: ExplorerResult[],
    fields: Omit<IndexGroup, "key" | "domId" | "count" | "units">,
  ): IndexGroup => ({
    key,
    domId: domId(groupBy, key),
    count: members.length,
    units: units(members, context, placeFirst),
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
      const label =
        option.value === unclassified ? "No beneficiary tags" : option.label;
      return [make(option.value, members, { label, outlineLabel: label })];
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
