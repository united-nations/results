// Restored from commit cdb8b01 (src/lib/budget-scope.ts), matched against the
// current ExplorerResult shape.
import type { ExplorerResult } from "@/lib/result-explorer";

export type BudgetScope = {
  sections: string[];
  entity?: string;
  subprogrammeId?: string;
  component?: string;
};

export type BudgetHierarchyNode = {
  id: string;
  label: string;
  entityIds: string[];
  scope: BudgetScope;
  children: BudgetHierarchyNode[];
};

export function resultInBudgetScope(
  result: ExplorerResult,
  scope: BudgetScope,
) {
  const entity = result.reference.entity;
  const subprogrammeId = result.reference.context.subprogramme?.id;
  return (
    scope.sections.includes(result.budgetSection?.number ?? "") &&
    (!scope.entity || scope.entity === entity) &&
    (!scope.subprogrammeId || scope.subprogrammeId === subprogrammeId) &&
    (!scope.component ||
      result.budgetKeys.includes(
        `component:${entity}:${subprogrammeId ?? "entity"}:${scope.component}`,
      ))
  );
}
