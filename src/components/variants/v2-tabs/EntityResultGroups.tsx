"use client";

// Restored from commit cdb8b01 (src/components/EntityResultGroups.tsx).
import type { ReactNode } from "react";
import { typography } from "@un-eosg/ui/typography";
import type { EntityContext } from "@/lib/secretariat-context";
import type { ExplorerResult } from "@/lib/result-explorer";
import { ResultRow } from "./ResultRow";

export type EntityResults = {
  entity: Pick<EntityContext, "id" | "code" | "name">;
  results: ExplorerResult[];
};

/** Groups results by entity, in the order of the budget's entity list. */
export function groupByEntity(
  results: ExplorerResult[],
  entityOrder: readonly string[],
): EntityResults[] {
  const groups = new Map<string, EntityResults>();
  for (const result of results) {
    const entity = result.reference.context.entity;
    const group = groups.get(entity.id) ?? { entity, results: [] };
    group.results.push(result);
    groups.set(entity.id, group);
  }
  const rank = (id: string) => {
    const index = entityOrder.indexOf(id);
    return index < 0 ? entityOrder.length : index;
  };
  return [...groups.values()].sort(
    (a, b) => rank(a.entity.id) - rank(b.entity.id),
  );
}

export function EntityResultGroups({
  groups,
  edition,
  headingLevel,
  renderAfterResult,
}: {
  groups: EntityResults[];
  edition: number;
  headingLevel: 3 | 4;
  renderAfterResult?: (result: ExplorerResult) => ReactNode;
}) {
  const Heading = headingLevel === 4 ? "h4" : "h3";
  return (
    <div className="my-3 space-y-3 ps-3">
      {groups.map(({ entity, results }) => (
        <section className="border-s-2 border-un-blue-surface" key={entity.id}>
          <Heading
            className={`${typography.body} bg-muted px-3 py-2 font-medium`}
          >
            {entity.code && (
              <>
                <span className="me-1 text-un-blue-text">
                  {entity.code}
                </span>{" "}
              </>
            )}
            {entity.name !== entity.code && entity.name}
          </Heading>
          <ul className="divide-y">
            {results.map((result) => (
              <li key={result.id}>
                <ResultRow summary={result.reference} edition={edition} />
                {renderAfterResult?.(result)}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
