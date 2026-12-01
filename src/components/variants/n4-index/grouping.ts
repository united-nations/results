import type { ExplorerOptions, ExplorerResult } from "@/lib/result-explorer";
import { unclassified } from "@/lib/result-explorer";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { buildProgrammeUnits, entityLabel } from "../shared/units";

export type GroupBy = "topic" | "beneficiary" | "budget" | "entity";

export type IndexUnit = {
  key: string;
  name: string;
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
  color?: string;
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

function units(
  results: ExplorerResult[],
  context: SecretariatContext,
): IndexUnit[] {
  return buildProgrammeUnits(results, context).map((unit) => ({
    key: unit.key,
    name: unit.name,
    entityId: unit.entity.id,
    entityCode: entityLabel(unit.entity),
    subprogrammeId: unit.subprogrammeId,
    results: unit.results,
  }));
}

export function buildGroups(
  results: ExplorerResult[],
  groupBy: GroupBy,
  context: SecretariatContext,
  options: ExplorerOptions,
): IndexGroup[] {
  const make = (
    key: string,
    members: ExplorerResult[],
    fields: Omit<IndexGroup, "key" | "domId" | "count" | "units">,
  ): IndexGroup => ({
    key,
    domId: domId(groupBy, key),
    count: members.length,
    units: units(members, context),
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
        label: priority?.shortName ?? name,
        outlineLabel: priority?.shortName ?? name,
        secondary: priority && priority.shortName !== name ? name : undefined,
        color: priority?.color,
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
      return make(id, members, {
        label: code,
        secondary: code !== entity.name ? entity.name : undefined,
        outlineLabel: code,
        sidebar: { kind: "entity" as const, entityId: id, title: entity.name },
      });
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}
