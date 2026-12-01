import { formatBudgetText } from "@/lib/budget-text";
import { budgetEntities, type BudgetContent } from "@/lib/programme-budget";

/** Objective summaries as SecretariatOverview built them on 24 Nov
 * (commit 93e4d4b), from the current programme budget data. */
function objectiveSummary(sections: BudgetContent[]) {
  return formatBudgetText([
    ...new Set(sections.flatMap((section) => section.objectives)),
  ])
    .map((block) =>
      block.kind === "list"
        ? block.items
            .map((item) => [item.text, ...item.children].join(" "))
            .join(" ")
        : block.text,
    )
    .join(" ");
}

export type AccordionData = {
  entityObjectives: Record<string, string>;
  subprogrammeObjectives: Record<string, string>;
};

/** Server-computed data for this view. */
export function loadData(): AccordionData {
  return {
    entityObjectives: Object.fromEntries(
      budgetEntities.map((entity) => [
        entity.id,
        objectiveSummary(entity.overview),
      ]),
    ),
    subprogrammeObjectives: Object.fromEntries(
      budgetEntities.flatMap((entity) =>
        entity.subprogrammes.map((programme) => [
          `${entity.id}:${programme.id}`,
          objectiveSummary(programme.sections),
        ]),
      ),
    ),
  };
}
