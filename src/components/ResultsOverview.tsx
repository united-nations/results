"use client";

import { useDeferredValue, useMemo, useState, type CSSProperties } from "react";
import { typography } from "@un-eosg/ui/typography";
import { Button } from "@un-eosg/ui/components/button";
import { ResultCard } from "@/components/ResultCard";
import { SecretariatDisplay } from "@/components/SecretariatDisplay";
import { BudgetResultPreview } from "@/components/BudgetResultPreview";
import {
  OverviewFocusProvider,
  useCurrentOverviewFocus,
} from "@/components/OverviewFocus";
import { ResultsExplorerControls } from "@/components/ResultsExplorerControls";
import { ResultsScopeOverview } from "@/components/ResultsScopeOverview";
import type { SecretariatMandates } from "@/lib/secretariat-mandates";
import type { SecretariatBudget } from "@/lib/secretariat-budget";
import {
  emptyExplorerFilters,
  filterExplorerResults,
  type ExplorerResult,
  type ExplorerOptions,
} from "@/lib/result-explorer";
import styles from "./ResultsOverview.module.css";

type ResultsOverviewProps = {
  results: ExplorerResult[];
  edition: number;
  filterOptions: ExplorerOptions;
  budget?: SecretariatBudget;
  mandates?: SecretariatMandates;
};

export function ResultsOverview(props: ResultsOverviewProps) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(emptyExplorerFilters);
  const deferredQuery = useDeferredValue(query);
  const filtered = useMemo(
    () => filterExplorerResults(props.results, filters, deferredQuery),
    [props.results, filters, deferredQuery],
  );
  const clear = () => {
    setQuery("");
    setFilters(emptyExplorerFilters);
  };
  return (
    <OverviewFocusProvider>
      <ResultsScopeOverview
        results={props.results}
        filters={filters}
        onSelect={(dimension, value) =>
          setFilters((current) => ({
            ...current,
            [dimension]: current[dimension].includes(value)
              ? current[dimension].filter((item) => item !== value)
              : [value],
          }))
        }
      />
      <section aria-labelledby="results-achievements">
        <h2 id="results-achievements" className={typography.cardTitle}>
          What we achieve
        </h2>
        <ResultsExplorerControls
          results={props.results}
          options={props.filterOptions}
          filters={filters}
          query={query}
          onQueryChange={setQuery}
          onFiltersChange={setFilters}
          onClear={clear}
          count={filtered.length}
        />
        {filtered.length === 0 ? (
          <div className="py-12">
            <p className={typography.prose} role="status">
              No results match your search and filters.
            </p>
            <Button
              className="mt-3 text-foreground"
              variant="link"
              onClick={clear}
            >
              Clear search and filters
            </Button>
          </div>
        ) : (
          <ResultsHierarchy
            key={JSON.stringify([filters, deferredQuery])}
            {...props}
            results={filtered}
            allResults={props.results}
          />
        )}
      </section>
    </OverviewFocusProvider>
  );
}

function ResultsHierarchy({
  results,
  allResults,
  edition,
  budget,
  mandates,
}: ResultsOverviewProps & { allResults: ExplorerResult[] }) {
  const focus = useCurrentOverviewFocus();
  const visibleTarget =
    focus?.kind === "result" &&
    results.some((result) => result.id === focus.resultId);
  const matches = (result: ExplorerResult) => {
    if (!focus) return true;
    if (focus.kind === "priority") return result.priority === focus.priority;
    if (result.reference.entity !== focus.entityId) return false;
    if (focus.kind === "result" && visibleTarget)
      return result.id === focus.resultId;
    return (
      !focus.subprogrammeId ||
      result.reference.context.subprogramme?.id === focus.subprogrammeId
    );
  };
  return (
    <div className="mt-5" aria-label="Secretariat results">
      <SecretariatDisplay
        records={results}
        allRecords={allResults}
        label="Results"
        budget={budget}
        mandates={mandates}
        renderItem={(result) => {
          const muted = !matches(result);
          return (
            <li
              key={result.id}
              className={`${styles.tile} ${styles.flatTile}`}
              data-readable="true"
              data-entity-id={result.reference.entity}
              data-muted={muted}
              data-highlighted={
                focus?.kind === "result" && focus.resultId === result.id
              }
              inert={muted}
              style={
                { "--tile-color": "var(--muted-foreground)" } as CSSProperties
              }
            >
              <BudgetResultPreview
                summary={result.reference}
                focusGroup={result.priority}
                edition={edition}
                trigger={
                  <ResultCard
                    resultTitle={result.title}
                    color="var(--muted-foreground)"
                    metadata={{
                      entity: result.reference.context.entity,
                      beneficiaries: result.beneficiaries,
                      locations: result.locations,
                    }}
                    disabled={muted}
                    aria-label={`${result.organization}: ${result.title}`}
                  />
                }
              />
            </li>
          );
        }}
      />
    </div>
  );
}
