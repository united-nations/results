import type { SecretariatDisplayRecord } from "./secretariat-display";
import { formatBudget, formatCurrency } from "@un-eosg/ui/format-budget";
import { SISTER_SITES } from "./sister-sites";

export const budgetFundingSources = [
  "regular_budget",
  "other_assessed",
  "extrabudgetary",
] as const;
export type BudgetFundingSource = (typeof budgetFundingSources)[number];
export type BudgetFundingValues = Partial<Record<BudgetFundingSource, number>>;
/** ITC's extrabudgetary spending as printed in Swiss francs, and its US
 * dollar equivalent at the rate the budget document applies to that
 * year's expenditure. The allocation's `amount` and
 * `extrabudgetary` already hold `usdEquivalent`: never convert again. */
export type BudgetChf = {
  amount: number;
  usdEquivalent: number;
  /** CHF per US dollar, for the expenditure of `rateYear`. */
  chfPerUsd: number;
  rateYear: number;
};

export type BudgetAllocation = {
  amount: number;
  values: BudgetFundingValues;
  chf?: BudgetChf;
  nodeIds: string[];
  sources: string[];
};

export type SecretariatBudget = {
  year: number;
  label: string;
  total: number;
  source: { release: string; document: string };
  sections: Record<string, BudgetAllocation>;
  entities: Record<string, BudgetAllocation>;
  subprogrammes: Record<string, BudgetAllocation>;
  openNodes: Record<
    string,
    {
      parentId: string | null;
      label: string;
      available: boolean;
      /** Row kind and printed number in Open UN ("subprogramme", "2"). */
      kind?: string | null;
      code?: string | number | null;
      /** The row holds regular-budget money. */
      regularBudget?: boolean;
    }
  >;
};

/** Match Open UN: the printed CHF stay francs; the other money is US
 * dollars. */
export function formatExpenditure(amount: number, chf?: BudgetChf) {
  if (!chf) return formatBudget(amount);
  const usd = amount - chf.usdEquivalent;
  if (!Number.isFinite(usd))
    throw new Error(`Expenditure ${amount} with CHF ${JSON.stringify(chf)}`);
  const francs = formatCurrency(chf.amount, "CHF");
  return Math.abs(usd) < 0.005 ? francs : `${formatBudget(usd)} + ${francs}`;
}

/** Open UN's programme budget page at the year and stage of this data:
 * Open reads `?year=` and `?stage=` (src/lib/globalYear.ts there) and
 * opens a node's panel from `#regular-budget=<node id>` (any node of
 * public/data/budget-ppb-expenditure-<year>.json). The funding sources are
 * not in its URL: the page starts with the regular budget. */
const openBudgetPage = (year: number) =>
  `${SISTER_SITES.open}/secretariat/programme-budget/?year=${year}&stage=expenditure`;

export function openBudgetLink(budget: SecretariatBudget, nodeIds: string[]) {
  const path = (id: string) => {
    const ids: string[] = [];
    let current: string | null = id;
    while (current && budget.openNodes[current]) {
      ids.unshift(current);
      current = budget.openNodes[current].parentId;
    }
    return ids;
  };
  const paths = nodeIds.map(path);
  const common =
    paths[0]?.filter((id, index) =>
      paths.every((entry) => entry[index] === id),
    ) ?? [];
  // One subprogramme printed in two rows of different tables (regular
  // budget and extrabudgetary, e.g. OCHA subprogramme 2): open its
  // regular-budget row, not the office or the programme of work above both
  // rows (F6). Only when all rows are the rows of one subprogramme entry of
  // one office (R3); rows of several subprogrammes open their common parent.
  const ids = new Set(nodeIds);
  const oneSubprogramme =
    nodeIds.length > 1 &&
    Object.values(budget.subprogrammes).some(
      (entry) =>
        entry.nodeIds.length === ids.size &&
        entry.nodeIds.every((id) => ids.has(id)),
    ) &&
    nodeIds.every((id) => budget.openNodes[id]?.available);
  const node = oneSubprogramme
    ? (nodeIds.find((id) => budget.openNodes[id].regularBudget) ?? nodeIds[0])
    : common.findLast((id) => budget.openNodes[id].available);
  return {
    href: node
      ? `${openBudgetPage(budget.year)}#regular-budget=${encodeURIComponent(node)}`
      : openBudgetPage(budget.year),
    label: node ? budget.openNodes[node].label : "Programme budget overview",
  };
}

/** Count each financial allocation once, independently of its result cards. */
export function resultGroupBudget(
  budget: SecretariatBudget,
  results: SecretariatDisplayRecord[],
) {
  const scopes = new Map<string, BudgetAllocation | undefined>();
  for (const result of results) {
    const entity = result.reference.entity;
    const programme = result.reference.context.subprogramme;
    if (programme) {
      const key = `${entity}:${programme.id}`;
      scopes.set(key, budget.subprogrammes[key]);
    } else {
      const key = `${entity}|${result.budgetSection?.id ?? entity}`;
      scopes.set(key, budget.entities[key]);
    }
  }
  const reported = [...scopes.values()].filter(
    (entry): entry is BudgetAllocation => entry !== undefined,
  );
  return {
    amount: reported.length
      ? reported.reduce((total, entry) => total + entry.amount, 0)
      : null,
    partial: reported.length < scopes.size,
    nodeIds: [...new Set(reported.flatMap((entry) => entry.nodeIds))],
    values: Object.fromEntries(
      budgetFundingSources.flatMap((key) => {
        const values = reported.flatMap((entry) =>
          entry.values[key] === undefined ? [] : [entry.values[key]!],
        );
        return values.length
          ? [[key, values.reduce((sum, value) => sum + value, 0)]]
          : [];
      }),
    ) as BudgetFundingValues,
    chf: reported.some((entry) => entry.chf)
      ? {
          amount: reported.reduce(
            (sum, entry) => sum + (entry.chf?.amount ?? 0),
            0,
          ),
          usdEquivalent: reported.reduce(
            (sum, entry) => sum + (entry.chf?.usdEquivalent ?? 0),
            0,
          ),
          ...oneChfRate(reported),
        }
      : undefined,
  };
}

/** The one CHF rate of several allocations; throws for two rates. */
function oneChfRate(entries: { chf?: BudgetChf }[]) {
  const rates = [
    ...new Set(
      entries.flatMap((entry) =>
        entry.chf ? [`${entry.chf.chfPerUsd}|${entry.chf.rateYear}`] : [],
      ),
    ),
  ];
  if (rates.length !== 1) throw new Error(`CHF rates: ${rates.join(", ")}`);
  const [chfPerUsd, rateYear] = rates[0].split("|").map(Number);
  return { chfPerUsd, rateYear };
}
