import {
  type BudgetContent,
  budgetEntities,
} from "@/lib/programme-budget";
import { formatBudgetText } from "@/lib/budget-text";

// Same summary as the old SecretariatOverview (commit b623225): the
// objectives of the entity or subprogramme, joined into one paragraph.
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

export type ZoomViewData = {
  entityObjectives: Record<string, string>;
  subprogrammeObjectives: Record<string, string>;
};

/** Server-computed data for this view. */
export function loadData(): ZoomViewData {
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
