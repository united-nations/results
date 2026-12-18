/* One money rule for all Secretariat results views.
 *
 * Money is the reported 2025 expenditure (data/secretariat-expenditure-2025).
 * - An office (entity) counts its whole budget line: the sum of its entity
 *   rows in the expenditure data.
 * - Inside an office, each programme (subprogramme) with results has its own
 *   share. What the programmes with results do not cover is the "rest",
 *   "reported for the office as a whole" (management, support, programmes
 *   without listed results, and offices that report no programme split).
 * - An office with programmes AND results at office level: the programmes
 *   carry their money; the office-level results have no figure of their own
 *   (their money is in the rest). Except results in another section where
 *   the office has a line of its own: Section 23 (regular programme of
 *   technical cooperation), whose component of each implementing office is
 *   that office's line `<office>|section:23`. Those results carry that
 *   line. It is NOT part of the office total (owner, 18 Dec 2026): the
 *   office figure is the office's own budget lines; a selection counts
 *   the component beside it.
 * - All funding sources (regular budget, other assessed, voluntary) unless a
 *   view offers "Regular budget".
 * - Swiss francs (ITC) come as their US dollar equivalent at the UN budget
 *   rate (the source's `chf.usdEquivalent`; chf-rate.ts checks the rate),
 *   so every figure is one US dollar amount.
 * - Peacekeeping operations have their own budget and are not in this money.
 * - A zero row counts as not reported: every function returns null rather
 *   than a zero Money, so no view shows "$0".
 *
 * Selections: without a filter, every office counts its whole line. With a
 * filter, an office counts its programmes with matching results; when a
 * matching programme has no money of its own, the office rest counts too
 * (its spending is reported for the office as a whole). Budget lines with
 * money only for their whole budget section (none since Section 23 is
 * split over its offices) count that section once.
 */

import type { ExplorerResult } from "@/lib/result-explorer";
import { programmeUnitKey } from "@/lib/secretariat-context";
import { chfBudgetRate, expenditureYear } from "./chf-rate";
import {
  resultGroupBudget,
  type BudgetChf,
  type BudgetFundingValues,
  type SecretariatBudget,
} from "@/lib/secretariat-budget";

/** 2025 expenditure by funding source, in US dollars. */
export type Money = {
  /** All sources in US dollars (ITC's Swiss francs as their equivalent at
   * the rate of the budget document). */
  usd: number;
  regular: number;
  otherAssessed: number;
  /** Extrabudgetary (voluntary), US dollars. */
  voluntary: number;
  /** Always 0 since the CHF conversion (kept so that callers compile;
   * formatMoney then shows no "+ CHF"). */
  chf: number;
};

/** Which money a view shows or sizes by. */
export type MoneyBasis = "all" | "regular";

export const noMoney: Money = {
  usd: 0,
  regular: 0,
  otherAssessed: 0,
  voluntary: 0,
  chf: 0,
};

export function addMoney(a: Money, b: Money): Money {
  return {
    usd: a.usd + b.usd,
    regular: a.regular + b.regular,
    otherAssessed: a.otherAssessed + b.otherAssessed,
    voluntary: a.voluntary + b.voluntary,
    chf: a.chf + b.chf,
  };
}

/** True when a Money holds an amount (a zero row counts as not reported:
 * no view shows "$0"). */
export function hasMoney(money: Money | null): money is Money {
  return (
    money !== null &&
    money.usd + money.chf + money.regular + money.otherAssessed > 0
  );
}

/** Sum of the reported amounts; null when nothing above zero is reported,
 * so that no view can show "$0". */
export function sumMoney(list: (Money | null)[]): Money | null {
  const total = list.filter(hasMoney).reduce(addMoney, noMoney);
  return hasMoney(total) ? total : null;
}

/** a − b, by source, never below zero. */
export function subtractMoney(a: Money, b: Money): Money {
  const minus = (x: number, y: number) => Math.max(0, x - y);
  const regular = minus(a.regular, b.regular);
  const otherAssessed = minus(a.otherAssessed, b.otherAssessed);
  const voluntary = minus(a.voluntary, b.voluntary);
  return {
    usd: regular + otherAssessed + voluntary,
    regular,
    otherAssessed,
    voluntary,
    chf: minus(a.chf, b.chf),
  };
}

/** One allocation of the expenditure data as Money, in US dollars only.
 * ITC's Swiss francs are already in `amount` and `extrabudgetary` as their
 * US dollar equivalent at the rate of the budget document (`chf.usdEquivalent`, from
 * the source): no second conversion. The source rate must be the rate of
 * chf-rate.ts (the note on the page names it). */
export function allocationMoney(allocation: {
  amount: number;
  values: BudgetFundingValues;
  chf?: BudgetChf;
}): Money {
  if (allocation.chf) {
    const rate = chfBudgetRate();
    if (
      allocation.chf.chfPerUsd !== rate.chfPerUsd ||
      allocation.chf.rateYear !== rate.rateYear
    )
      throw new Error(
        `CHF rate ${allocation.chf.chfPerUsd} (${allocation.chf.rateYear}) is not the rate of chf-rate.ts`,
      );
  }
  const money = {
    usd: allocation.amount,
    regular: allocation.values.regular_budget ?? 0,
    otherAssessed: allocation.values.other_assessed ?? 0,
    voluntary: allocation.values.extrabudgetary ?? 0,
    chf: 0,
  };
  for (const [key, value] of Object.entries(money))
    if (!Number.isFinite(value))
      throw new Error(
        `Money ${key} is ${value}: ${JSON.stringify(allocation)}`,
      );
  return money;
}

/** US dollars of a Money on a basis (Swiss francs are separate: chfOf). */
export function moneyValue(money: Money | null, basis: MoneyBasis) {
  if (!money) return 0;
  return basis === "regular" ? money.regular : money.usd;
}

/** Swiss francs on a basis (the regular budget has none). */
export function chfOf(money: Money | null, basis: MoneyBasis) {
  return money && basis === "all" ? money.chf : 0;
}

/** The CHF rate is chosen for one spending year: fail loudly when the
 * expenditure data is of another year. */
export function checkBudgetYear(budget: SecretariatBudget) {
  if (budget.year !== expenditureYear)
    throw new Error(
      `Money: expenditure data of ${budget.year}, but the CHF rate is set for ${expenditureYear} spending (chf-rate.ts)`,
    );
}

/** The whole budget line of an office (all its entity rows), or null. */
/** A budget line of an office that is not part of its office total: its
 * component of Section 23 (regular programme of technical cooperation). */
export function isSeparateLine(key: string) {
  return key.endsWith("|section:23");
}

export function officeLine(
  budget: SecretariatBudget,
  entityId: string,
): Money | null {
  checkBudgetYear(budget);
  return sumMoney(
    Object.entries(budget.entities)
      .filter(([key]) => key.startsWith(`${entityId}|`) && !isSeparateLine(key))
      .map(([, allocation]) => allocationMoney(allocation)),
  );
}

/** E5: the WHOLE office: all its budget lines but its Section 23
 * component, all funding sources (the
 * Deliverables figure: OHCHR $454.5M, UNODC $440.3M). Use it wherever a
 * programme has no money of its own ("reported only for the whole
 * office"), never the unallocated rest. */
export function officeTotal(
  budget: SecretariatBudget,
  entityId: string,
): Money | null {
  return officeLine(budget, entityId);
}

/** The money of one budget section, e.g. "section:23". */
export function sectionMoney(
  budget: SecretariatBudget,
  sectionId: string,
): Money | null {
  checkBudgetYear(budget);
  const allocation = budget.sections[sectionId];
  return allocation ? sumMoney([allocationMoney(allocation)]) : null;
}

/** Money reported only for a whole budget section: a section with no
 * office rows (e.g. Section 23, Regular programme of technical
 * cooperation, $44.3M), shared by the budget lines ("Other work") whose
 * results are in it. */
export type SectionOnlyMoney = {
  sectionId: string;
  /** "Section 23" */
  label: string;
  /** "Regular programme of technical cooperation" */
  name: string;
  money: Money;
  /** The entities (budget lines) whose results are in this section. */
  entityIds: string[];
};

/** For results whose office has no money rows: the money of their budget
 * section, when that section has no office rows at all (so it is not
 * counted for any office). One entry per section. */
export function sectionOnlyMoney(
  budget: SecretariatBudget,
  results: ExplorerResult[],
): SectionOnlyMoney[] {
  const sectionsWithRows = new Set(
    Object.keys(budget.entities).map((key) => key.split("|")[1]),
  );
  const bySection = Map.groupBy(
    results.filter(
      (result) =>
        result.budgetSection &&
        !sectionsWithRows.has(result.budgetSection.id) &&
        officeLine(budget, result.reference.entity) === null,
    ),
    (result) => result.budgetSection!.id,
  );
  return [...bySection].flatMap(([sectionId, sectionResults]) => {
    const money = sectionMoney(budget, sectionId);
    if (!money) return [];
    const section = sectionResults[0].budgetSection!;
    return [
      {
        sectionId,
        label: `Section ${section.number}`,
        name: section.name,
        money,
        entityIds: [
          ...new Set(sectionResults.map((result) => result.reference.entity)),
        ],
      },
    ];
  });
}

/** Below this (US dollars plus francs), a rest is rounding, not spending. */
const restThreshold = 100_000;

export type OfficeMoney = {
  /** The whole budget line (or the sum of the programmes when the office
   * has no line of its own). */
  total: Money | null;
  /** Money of each programme, in the order given; null when the programme
   * has no figure of its own. */
  programmes: (Money | null)[];
  /** Reported for the office as a whole; null when there is none. */
  rest: Money | null;
  /** The programmes whose money is a line outside the office total
   * (Section 23 components), summed; null when there is none. */
  separate: Money | null;
};

/** Split an office's budget line over its programmes with results.
 * `programmes`: the results of each programme unit of the office (as from
 * buildProgrammeUnits), all of the office's units in this view. */
export function officeMoney(
  budget: SecretariatBudget,
  entityId: string,
  programmes: { subprogrammeId?: string; results: ExplorerResult[] }[],
): OfficeMoney {
  const hasProgrammes = programmes.some((unit) => unit.subprogrammeId);
  // The budget sections of the office's programmes.
  const programmeSections = new Set(
    programmes
      .filter((unit) => unit.subprogrammeId)
      .flatMap((unit) =>
        unit.results.map((result) => result.budgetSection?.id),
      ),
  );
  // Units whose money is a separate line (isSeparateLine): outside the
  // office total and its rest.
  const separate = programmes.map(() => false);
  const own = programmes.map((unit, index) => {
    // Office-level results beside programmes: their money is in the rest,
    // unless they are in another budget section where the office has a
    // line of its own (Section 23, technical cooperation: DESA's
    // component, $10.1M). That line is their money.
    if (
      hasProgrammes &&
      !unit.subprogrammeId &&
      !unit.results.every(
        (result) =>
          result.budgetSection &&
          !programmeSections.has(result.budgetSection.id) &&
          budget.entities[`${entityId}|${result.budgetSection.id}`],
      )
    )
      return null;
    const { amount, values, chf } = resultGroupBudget(budget, unit.results);
    if (amount === null) return null;
    const money = allocationMoney({ amount, values, chf });
    separate[index] =
      !unit.subprogrammeId &&
      unit.results.every(
        (result) =>
          result.budgetSection &&
          isSeparateLine(`${entityId}|${result.budgetSection.id}`) &&
          budget.entities[`${entityId}|${result.budgetSection.id}`],
      );
    return hasMoney(money) ? money : null;
  });
  const inside = sumMoney(own.filter((_, index) => !separate[index]));
  const outside = sumMoney(own.filter((_, index) => separate[index]));
  const line = officeLine(budget, entityId);
  if (!line)
    return { total: inside, programmes: own, rest: null, separate: outside };
  const rest = subtractMoney(line, inside ?? noMoney);
  return {
    total: line,
    programmes: own,
    rest: rest.usd + rest.chf > restThreshold ? rest : null,
    separate: outside,
  };
}

/** Money of a selection of results, by the rule above. `universe`: all
 * results of the view (to find every programme of an office). */
export function selectionMoney({
  budget,
  results,
  universe,
  filtered,
}: {
  budget: SecretariatBudget;
  results: ExplorerResult[];
  universe: ExplorerResult[];
  /** True when a filter narrows the results. */
  filtered: boolean;
}): Money | null {
  const selected = new Set(results.map((result) => result.id));
  const offices = new Set(results.map((result) => result.reference.entity));
  const byOffice = Map.groupBy(
    universe.filter((result) => offices.has(result.reference.entity)),
    (result) => result.reference.entity,
  );
  const parts: (Money | null)[] = [];
  for (const [entityId, officeResults] of byOffice) {
    const units = [
      ...Map.groupBy(officeResults, programmeUnitKey).values(),
    ].map((unitResults) => ({
      subprogrammeId: unitResults[0].reference.context.subprogramme?.id,
      results: unitResults,
    }));
    const money = officeMoney(budget, entityId, units);
    if (!filtered) {
      parts.push(money.total, money.separate);
      continue;
    }
    let needRest = false;
    units.forEach((unit, index) => {
      if (!unit.results.some((result) => selected.has(result.id))) return;
      if (money.programmes[index]) parts.push(money.programmes[index]);
      else needRest = true;
    });
    if (needRest) parts.push(money.rest);
  }
  // Budget lines with money only for their whole budget section ("Other
  // work", Section 23): the section counts once when any of its results is
  // in the selection.
  parts.push(...sectionOnlyMoney(budget, results).map((entry) => entry.money));
  return sumMoney(parts);
}

/** A subprogramme of the 2025 results that the 2027 budget renamed: its
 * 2025 money is the row of the renamed subprogramme of the same number,
 * which Open UN labels "... (formerly <old name>)" (ODA subprogramme 4,
 * Information and outreach, A/81/6 (Sect. 4), para. 4.63). The money stays
 * with the renamed subprogramme (counted once); this says where it is. */
export function renamedSubprogrammeText(
  budget: SecretariatBudget,
  unit: {
    entity: { id: string };
    subprogrammeId?: string;
    number?: number;
    name: string;
  },
): string | null {
  const base = unit.subprogrammeId?.match(/^(\d+[A-Z]?-sp-\d+)-./i)?.[1];
  if (!base) return null;
  const current = budget.subprogrammes[`${unit.entity.id}:${base}`];
  if (!current || current.amount <= 0) return null;
  const label = current.nodeIds
    .map((id) => budget.openNodes[id]?.label ?? "")
    .find((text) =>
      text.toLowerCase().includes(`(formerly ${unit.name.toLowerCase()})`),
    );
  if (!label) return null;
  const name = label.replace(/\s*\(formerly [^)]*\)\s*$/i, "");
  const number = unit.number === undefined ? "" : ` ${unit.number}`;
  return `2025 spending shown under subprogramme${number}, renamed ${name}`;
}
