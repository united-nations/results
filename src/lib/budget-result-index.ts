import { createHash } from "node:crypto";
import type { ResultCardMetadata } from "./result-card-metadata";
import {
  budgetEntities,
  type BudgetContent,
  type BudgetEntity,
  type BudgetResultContext,
} from "./programme-budget";

export type BudgetResultReference = {
  cardMetadata?: ResultCardMetadata;
  id: string;
  entity: string;
  title: string;
  /** The printed number of the result ("Result 2"); absent where the
   * budget prints none (most results of programme performance in 2025). */
  label?: string;
  source: string;
  context: BudgetResultContext;
};

/** The id of a result on this site (?result=<id>): the sha256 of what
 * names the result in the budget (record kind, fascicle, printed label and
 * title), so it stays when an import adds data to the record or moves it
 * to another office (F7). scripts/prepare-programme-backbone.mjs makes
 * the same id. Links with the ids of earlier imports open the result
 * through data/result-id-aliases-2027.json. */
export function budgetResultId(
  kind: "performance" | "planned",
  result: { symbol: string; label: string; title: string },
) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        "ppb-result",
        kind,
        result.symbol,
        result.label,
        result.title,
      ]),
    )
    .digest("hex");
}

export const indexedBudgetResults = new Map(
  budgetEntities
    .map(({ id: entity, name, code, overview, subprogrammes }) => {
      const sections = [
        ...overview.map((section) => ({
          section,
          subprogramme: undefined,
          subprogrammeId: undefined,
          subprogrammeNumber: undefined,
        })),
        ...subprogrammes.flatMap((programme) =>
          programme.sections.map((section) => ({
            section,
            subprogramme: programme.name,
            subprogrammeId: programme.id,
            subprogrammeNumber: programme.number,
          })),
        ),
      ];
      const entries = sections.flatMap(
        ({ section, subprogramme, subprogrammeId, subprogrammeNumber }) =>
          (["performance", "planned"] as const).flatMap((kind) =>
            section[kind].map((result) => ({
              reference: {
                id: budgetResultId(kind, result),
                entity,
                title: result.title || "Performance measures",
                ...(result.label ? { label: result.label } : {}),
                // The page of the result's own text (C1); the unit's
                // start page only when the extractor could not place it.
                source: result.source ?? section.source,
                context: {
                  entity: { id: entity, name, code },
                  ...(subprogrammeId &&
                  subprogrammeNumber !== undefined &&
                  subprogramme
                    ? {
                        subprogramme: {
                          id: subprogrammeId,
                          number: subprogrammeNumber,
                          name: subprogramme,
                        },
                      }
                    : {}),
                },
              },
              organization: code && code !== name ? `${code} · ${name}` : name,
              subprogramme,
              location: {
                section: section.section,
                entity,
                subprogrammeId,
                component: section.component,
              },
              symbol: section.symbol,
              kind,
              result,
            })),
          ),
      );
      if (
        new Set(entries.map(({ reference }) => reference.id)).size !==
        entries.length
      ) {
        throw new Error(`Duplicate budget result references for ${entity}`);
      }
      return [entity, entries] as const;
    })
    .filter(([, entries]) => entries.length),
);
{
  // An id names one result of the whole budget, not only of its office.
  const ids = [...indexedBudgetResults.values()]
    .flat()
    .map(({ reference }) => reference.id);
  if (new Set(ids).size !== ids.length)
    throw new Error("Duplicate budget result ids across offices");
}

export function budgetEntityWithReferences(entity: BudgetEntity) {
  const ids = new Map(
    (indexedBudgetResults.get(entity.id) ?? []).map(({ result, reference }) => [
      result,
      reference.id,
    ]),
  );
  const sections = (contents: BudgetContent[]) =>
    contents.map((content) => ({
      ...content,
      performance: content.performance.map((result) => ({
        ...result,
        referenceId: ids.get(result),
      })),
      planned: content.planned.map((result) => ({
        ...result,
        referenceId: ids.get(result),
      })),
    }));
  return {
    ...entity,
    overview: sections(entity.overview),
    subprogrammes: entity.subprogrammes.map((programme) => ({
      ...programme,
      sections: sections(programme.sections),
    })),
  };
}
