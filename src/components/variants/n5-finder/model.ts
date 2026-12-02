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
import { resultProgramme } from "../shared/card";
import { officeMoney, type Money } from "../shared/money";
import { shortEntityName } from "../shared/units";

/** Achieved results before planned ones; otherwise keep the data order. */
export function achievedFirst(results: ExplorerResult[]) {
  const rank = (result: ExplorerResult) =>
    result.kind === "performance" ? 0 : 1;
  return results
    .map((result, index) => ({ result, index }))
    .sort((a, b) => rank(a.result) - rank(b.result) || a.index - b.index)
    .map((entry) => entry.result);
}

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

/** Matching results by programme unit, in the order of the priority areas
 * ("Other" last); within an area, programmes with more achieved results
 * come first, then those with more results. */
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
  return groups.sort(
    (a, b) =>
      areaRank(a.priority) - areaRank(b.priority) ||
      b.achieved - a.achieved ||
      b.results.length - a.results.length ||
      a.name.localeCompare(b.name),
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
  /** The whole budget line; null when the office reports none. */
  line: LinkedMoney | null;
  /** Reported for the office as a whole (not attributed to a programme
   * with results); null when there is none. */
  rest: LinkedMoney | null;
};

export type MoneyIndex = {
  /** Own money of each programme unit; null: reported only for the office
   * as a whole (see the office's rest). */
  units: Map<string, LinkedMoney | null>;
  offices: Map<string, OfficeMoneyIndex>;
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
      line: linked(split.total),
      rest: linked(split.rest),
    });
  }
  return { units, offices };
}

export type TableRow = {
  key: string;
  kind: "programme" | "office";
  /** The programme of a programme row. */
  group?: ProgrammeGroup;
  /** Office row: the matching programmes without money of their own,
   * folded into the office's money "reported for the office as a whole". */
  members: ProgrammeGroup[];
  office: OfficeMoneyIndex;
  priority: string;
  money: LinkedMoney | null;
};

/** Rows of the Programmes table. A programme with money of its own is a
 * row. The programmes of an office without money of their own fold into
 * one office row with the office's money "reported for the office as a
 * whole". Unfiltered, an office's rest is a row even without such
 * programmes, so the rows add up to the total. */
export function tableRows(
  groups: ProgrammeGroup[],
  index: MoneyIndex,
  filtered: boolean,
): TableRow[] {
  const rows: TableRow[] = [];
  const members = new Map<string, ProgrammeGroup[]>();
  for (const group of groups) {
    const entityId = group.results[0].reference.entity;
    const office = index.offices.get(entityId);
    if (!office)
      throw new Error(`n5 Programmes: no money index for office ${entityId}`);
    const money = index.units.get(group.key) ?? null;
    if (!members.has(entityId)) members.set(entityId, []);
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
    else members.get(entityId)!.push(group);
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
  return rows;
}

/** Money as one number for sorting and bar lengths. Swiss francs are added
 * at par only for this layout (never shown converted). */
export function layoutValue(money: Money | null) {
  return money ? money.usd + money.chf : 0;
}
