"use client";

// Restored from commit cdb8b01 (src/components/ResultSearchMatches.tsx and
// src/hooks/useResultSearch.ts). The old view fetched a search index; this
// view searches the results that the page already has.
import { useMemo, useState } from "react";
import { Button } from "@un-eosg/ui/components/button";
import { typography } from "@un-eosg/ui/typography";
import { ResultsExpander } from "@/components/ResultsExpander";
import type { ExplorerResult } from "@/lib/result-explorer";
import { normalizeSearchText, searchTerms } from "@/lib/search-text";
import { resultInBudgetScope, type BudgetScope } from "./budget-scope";
import { ResultRow } from "./ResultRow";

export function useResultSearch(
  results: ExplorerResult[],
  query: string,
  scope?: BudgetScope,
) {
  const matches = useMemo(() => {
    const terms = searchTerms(query);
    if (!terms.length && !scope) return [];
    const titleMatches: ExplorerResult[] = [];
    const otherMatches: ExplorerResult[] = [];
    for (const entry of results) {
      if (scope && !resultInBudgetScope(entry, scope)) continue;
      if (!terms.every((term) => entry.searchText.includes(term))) continue;
      const title = normalizeSearchText(entry.reference.title);
      (terms.every((term) => title.includes(term))
        ? titleMatches
        : otherMatches
      ).push(entry);
    }
    return [...titleMatches, ...otherMatches];
  }, [results, query, scope]);
  const active = Boolean(query.trim() || scope);
  return { matches, status: active ? "ready" : "idle" } as const;
}

export function ResultMatchList({
  entries,
  edition,
  showOrganization = true,
  pageSize = 12,
}: {
  entries: ExplorerResult[];
  edition: number;
  showOrganization?: boolean;
  pageSize?: number;
}) {
  const [limit, setLimit] = useState(pageSize);
  const nextCount = Math.min(pageSize, entries.length - limit);
  return (
    <>
      <ul className="divide-y">
        {entries.slice(0, limit).map((entry) => {
          const resultType =
            entry.kind === "planned"
              ? "planned result"
              : "programme performance";
          // All performance results of this budget report on the year two
          // years before the budget year.
          const year = entry.kind === "planned" ? edition : edition - 2;
          const status = `${year} ${resultType}`;
          return (
            <li key={entry.id}>
              <ResultRow
                summary={entry.reference}
                edition={edition}
                eyebrow={status}
                supportingText={[
                  showOrganization ? entry.organization : undefined,
                  entry.reference.context.subprogramme?.name,
                  status,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              />
            </li>
          );
        })}
      </ul>
      {nextCount > 0 && (
        <Button
          type="button"
          variant="link"
          size="sm"
          onClick={() => setLimit(limit + nextCount)}
        >
          Show {nextCount} more {nextCount === 1 ? "result" : "results"}
        </Button>
      )}
    </>
  );
}

export function ResultSearchMatches({
  results,
  query,
  edition,
}: {
  results: ExplorerResult[];
  query: string;
  edition: number;
}) {
  const { matches, status } = useResultSearch(results, query);
  if (status !== "ready") return null;
  if (!matches.length)
    return (
      <p className={`${typography.meta} mt-6`} role="status">
        No programme budget results match your search.
      </p>
    );

  return (
    <section className="mt-6">
      <p role="status" className="sr-only">
        {matches.length} matching {matches.length === 1 ? "result" : "results"}
      </p>
      <ResultsExpander
        title="Matching programme budget results"
        headingLevel={2}
        count={matches.length}
        defaultOpen
      >
        <ResultMatchList key={query} entries={matches} edition={edition} />
      </ResultsExpander>
    </section>
  );
}
