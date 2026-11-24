import type { SecretariatDisplayRecord } from "./secretariat-display";
import { formatBudget } from "@un-eosg/ui/format-budget";

export const budgetFundingSources = [
  "regular_budget",
  "other_assessed",
  "extrabudgetary",
] as const;
export type BudgetFundingSource = (typeof budgetFundingSources)[number];
export type BudgetFundingValues = Partial<Record<BudgetFundingSource, number>>;
export type BudgetChf = { amount: number; usdForLayout: number };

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
    { parentId: string | null; label: string; available: boolean }
  >;
};

/** Match Open UN: preserve printed CHF rather than publish a layout FX value. */
export function formatExpenditure(amount: number, chf?: BudgetChf) {
  if (!chf) return formatBudget(amount);
  const usd = amount - chf.usdForLayout;
  const francs = formatBudget(chf.amount).replace("$", "CHF ");
  return Math.abs(usd) < 0.005 ? francs : `${formatBudget(usd)} + ${francs}`;
}

const openBudgetPage =
  "https://open.un-two-zero.org/secretariat/programme-budget/";

/** Open currently restores a node hash, but not the selected year or measure. */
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
  const node = common.findLast((id) => budget.openNodes[id].available);
  return {
    href: node
      ? `${openBudgetPage}#regular-budget=${encodeURIComponent(node)}`
      : openBudgetPage,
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
          usdForLayout: reported.reduce(
            (sum, entry) => sum + (entry.chf?.usdForLayout ?? 0),
            0,
          ),
        }
      : undefined,
  };
}
