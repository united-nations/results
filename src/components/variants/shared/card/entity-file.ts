"use client";

import { usePublicJson } from "@/hooks/usePublicJson";
import type { BudgetOverviewData } from "@/lib/budget-overview";
import type { BudgetContent } from "@/lib/programme-budget";

/** The budget file of one office (/data/entities/<id>/overview.json): its
 * results and its own texts (objectives, strategy) in full, as in the
 * budget document. Loaded on demand by the panels. */
export function useEntityFile(entityId: string) {
  const { data, failed, retry } = usePublicJson<BudgetOverviewData>(
    `/data/entities/${entityId}/overview.json`,
  );
  return { entity: data?.entity, loaded: !!data, failed, retry };
}

/** The parts of the budget document of a programme unit: those of its
 * subprogramme, or the office overview for an office without
 * subprogrammes (and for "About <office>"). Throws for an unknown
 * subprogramme (a gap must show, not vanish). */
export function unitContents(
  entity: BudgetOverviewData["entity"],
  subprogrammeId?: string,
): BudgetContent[] {
  if (!subprogrammeId) return entity.overview;
  const programme = entity.subprogrammes.find(
    (entry) => entry.id === subprogrammeId,
  );
  if (!programme)
    throw new Error(
      `Subprogramme ${subprogrammeId} is not in the budget file of ${entity.id}`,
    );
  return programme.sections;
}
