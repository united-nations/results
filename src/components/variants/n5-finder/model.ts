import {
  programmeUnitKey,
  type SecretariatContext,
} from "@/lib/secretariat-context";
import {
  openBudgetLink,
  resultGroupBudget,
  type SecretariatBudget,
} from "@/lib/secretariat-budget";
import {
  resultGroupMandates,
  sectionMandatesHref,
  type MandateScope,
  type SecretariatMandates,
} from "@/lib/secretariat-mandates";
import type { ExplorerResult } from "@/lib/result-explorer";
import {
  achievedFirst,
  groupsByAchieved,
  resultProgramme,
} from "../shared/card";
import {
  officeMoney,
  officeTotal,
  sectionOnlyMoney,
  type Money,
} from "../shared/money";
import { shortEntityName } from "../shared/units";

export type ProgrammeGroup = {
  key: string;
  /** Budget key that selects exactly this programme in the sentence. */
  budgetKey: string;
  name: string;
  acronym: string | null;
  entityName: string;
  priority: string;
  objective: string | null;
  results: ExplorerResult[];
  achieved: number;
};

/** Matching results by programme unit. Programmes with more achieved
 * results come first (then more results, then by area and name), so
 * "achieved first" is true for the grouped list too; "Other work" last. */
export function groupByProgramme(
  results: ExplorerResult[],
  context: SecretariatContext,
): ProgrammeGroup[] {
  const groups: ProgrammeGroup[] = [];
  for (const [key, rows] of Map.groupBy(results, programmeUnitKey)) {
    const first = rows[0];
    const programme = resultProgramme(first, context);
    const subprogramme = first.reference.context.subprogramme;
    const priorities = Map.groupBy(rows, (row) => row.priority);
    const priority = [...priorities].sort(
      (a, b) => b[1].length - a[1].length,
    )[0][0];
    const sorted = achievedFirst(rows);
    groups.push({
      key,
      budgetKey: subprogramme
        ? `programme:${first.reference.entity}:${subprogramme.id}`
        : `entity:${first.reference.entity}`,
      name: programme.name,
      acronym: programme.acronym,
      entityName: programme.entityName,
      priority,
      objective: programme.unit?.objective ?? null,
      results: sorted,
      achieved: sorted.filter((row) => row.kind === "performance").length,
    });
  }
  const areaRank = (priority: string) => {
    const index = context.priorities.findIndex(
      (entry) => entry.name === priority,
    );
    return index < 0 ? context.priorities.length : index;
  };
  groups.sort(
    (a, b) =>
      areaRank(a.priority) - areaRank(b.priority) ||
      a.name.localeCompare(b.name),
  );
  // "Other work" has no priority area: its groups come after the area
  // groups, so the list opens with a real area programme.
  const [other, areas] = [
    groups.filter((group) => isOtherWork(group.priority, context)),
    groups.filter((group) => !isOtherWork(group.priority, context)),
  ];
  return [
    ...groupsByAchieved(areas, (group) => group.results),
    ...groupsByAchieved(other, (group) => group.results),
  ];
}

/** True for results without a main priority area ("Other work"). */
export function isOtherWork(priority: string, context: SecretariatContext) {
  return (
    priority === "Other" ||
    !context.priorities.some((entry) => entry.name === priority)
  );
}

export type Mandates = {
  scopes: MandateScope[];
  unmatched: boolean;
  href?: string;
};

/** Mandates of each programme unit, from all its results. */
export function programmeMandates(
  results: ExplorerResult[],
  mandates: SecretariatMandates,
) {
  const map = new Map<string, Mandates>();
  for (const [key, rows] of Map.groupBy(results, programmeUnitKey)) {
    const section = rows[0].budgetSection?.number;
    map.set(key, {
      ...resultGroupMandates(mandates, rows),
      href: section ? sectionMandatesHref(mandates, section) : undefined,
    });
  }
  return map;
}

/** One mandate link: the single matched scope with its count, or the
 * section's mandates without a number (count null). */
export function mandateLink(mandates: Mandates) {
  const { scopes, unmatched, href } = mandates;
  const only = scopes.length === 1 && !unmatched ? scopes[0] : null;
  const count = only && only.count > 0 ? only.count : null;
  const target = only?.href ?? href;
  if (!target) return null;
  return { href: target, count };
}

/** Money with its Open UN destination. */
export type LinkedMoney = { money: Money; href: string; destination: string };

export type OfficeMoneyIndex = {
  entityId: string;
  /** "UNRWA" or the office's short name. */
  label: string;
  priority: string;
  /** The whole office (officeTotal: all budget lines, all funding
   * sources); null when the office reports none. */
  line: LinkedMoney | null;
  /** Reported for the office as a whole (not attributed to a programme
   * with results); null when there is none. */
  rest: LinkedMoney | null;
};

/** Money reported only for a whole budget section (Section 23), shared
 * by the "Other work" budget lines whose results are in it. */
export type SectionIndex = {
  sectionId: string;
  label: string;
  name: string;
  money: LinkedMoney;
};

export type MoneyIndex = {
  /** Own money of each programme unit; null: reported only for the office
   * as a whole (see the office's rest). */
  units: Map<string, LinkedMoney | null>;
  offices: Map<string, OfficeMoneyIndex>;
  /** Budget section of each office whose money is reported only for the
   * whole section. */
  sections: Map<string, SectionIndex>;
};

/** Money of every programme unit and office by the shared money rule
 * (shared/money): offices count their whole budget line, programmes with
 * results their own share, the rest is reported for the office as a
 * whole. Built from all results, never from a filtered subset. */
export function buildMoneyIndex(
  results: ExplorerResult[],
  budget: SecretariatBudget,
  context: SecretariatContext,
): MoneyIndex {
  const units = new Map<string, LinkedMoney | null>();
  const offices = new Map<string, OfficeMoneyIndex>();
  const officeLink = (entityId: string) =>
    openBudgetLink(
      budget,
      Object.entries(budget.entities)
        .filter(([key]) => key.startsWith(`${entityId}|`))
        .flatMap(([, allocation]) => allocation.nodeIds),
    );
  for (const [entityId, officeResults] of Map.groupBy(
    results,
    (result) => result.reference.entity,
  )) {
    const groups = [...Map.groupBy(officeResults, programmeUnitKey)];
    const split = officeMoney(
      budget,
      entityId,
      groups.map(([, rows]) => ({
        subprogrammeId: rows[0].reference.context.subprogramme?.id,
        results: rows,
      })),
    );
    groups.forEach(([key, rows], index) => {
      const money = split.programmes[index];
      if (!money) return units.set(key, null);
      const link = openBudgetLink(
        budget,
        resultGroupBudget(budget, rows).nodeIds,
      );
      units.set(key, { money, href: link.href, destination: link.label });
    });
    const link = officeLink(entityId);
    const linked = (money: Money | null) =>
      money && { money, href: link.href, destination: link.label };
    const first = officeResults[0];
    const programme = resultProgramme(first, context);
    offices.set(entityId, {
      entityId,
      label:
        programme.acronym ??
        shortEntityName(first.reference.context.entity.name),
      priority: context.entities[entityId]?.mainPriority ?? first.priority,
      line: linked(officeTotal(budget, entityId)),
      rest: linked(split.rest),
    });
  }
  const sections = new Map<string, SectionIndex>();
  for (const entry of sectionOnlyMoney(budget, results)) {
    const link = openBudgetLink(
      budget,
      budget.sections[entry.sectionId]?.nodeIds ?? [],
    );
    const index: SectionIndex = {
      sectionId: entry.sectionId,
      label: entry.label,
      name: entry.name,
      money: { money: entry.money, href: link.href, destination: link.label },
    };
    for (const entityId of entry.entityIds) sections.set(entityId, index);
  }
  return { units, offices, sections };
}

export type TableRow = {
  key: string;
  kind: "programme" | "office" | "section";
  /** The programme of a programme row. */
  group?: ProgrammeGroup;
  /** Office or section row: the matching programmes without money of
   * their own, folded into one row. */
  members: ProgrammeGroup[];
  office: OfficeMoneyIndex;
  /** Section row: money reported only for the whole budget section. */
  section?: SectionIndex;
  priority: string;
  money: LinkedMoney | null;
};

/** Rows of the Programmes table; they add up to the selection total.
 * - A programme with money of its own is a row.
 * - The programmes of an office without money of their own fold into one
 *   office row with the office's money not split by programme (its rest).
 *   Unfiltered, an office's rest is a row even without such programmes.
 * - Programmes whose money is reported only for a whole budget section
 *   (Section 23) fold into one section row. */
export function tableRows(
  groups: ProgrammeGroup[],
  index: MoneyIndex,
  filtered: boolean,
): TableRow[] {
  const rows: TableRow[] = [];
  const members = new Map<string, ProgrammeGroup[]>();
  const bySection = new Map<string, ProgrammeGroup[]>();
  for (const group of groups) {
    const entityId = group.results[0].reference.entity;
    const office = index.offices.get(entityId);
    if (!office)
      throw new Error(`n5 Programmes: no money index for office ${entityId}`);
    const money = index.units.get(group.key) ?? null;
    if (!members.has(entityId)) members.set(entityId, []);
    const section = index.sections.get(entityId);
    if (money)
      rows.push({
        key: group.key,
        kind: "programme",
        group,
        members: [],
        office,
        priority: group.priority,
        money,
      });
    else if (section && !office.line) {
      const list = bySection.get(section.sectionId) ?? [];
      bySection.set(section.sectionId, [...list, group]);
    } else members.get(entityId)!.push(group);
  }
  for (const [entityId, list] of members) {
    const office = index.offices.get(entityId)!;
    // Filtered, the rest is not part of the selection unless programmes
    // of this office have no money of their own.
    if (!list.length && (filtered || !office.rest)) continue;
    rows.push({
      key: `office:${entityId}`,
      kind: "office",
      members: list,
      office,
      priority: office.priority,
      money: office.rest,
    });
  }
  for (const list of bySection.values()) {
    const entityId = list[0].results[0].reference.entity;
    const section = index.sections.get(entityId)!;
    rows.push({
      key: `section:${section.sectionId}`,
      kind: "section",
      members: list,
      office: index.offices.get(entityId)!,
      section,
      priority: list[0].priority,
      money: section.money,
    });
  }
  return rows;
}

/** Money as one number for sorting and bar lengths. Swiss francs are added
 * at par only for this layout (never shown converted). */
export function layoutValue(money: Money | null) {
  return money ? money.usd + money.chf : 0;
}
