"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { PillToggle, formatValue } from "@/components/look";
import { SentenceFilter, useSentenceFilter } from "../shared/sentence";
import type { VariantProps } from "../types";
import { buildMoneyIndex, groupByProgramme, programmeMandates } from "./model";
import { Portrait } from "./Portrait";
import { ProgrammeTable } from "./Programmes";
import {
  EmptyState,
  GroupingToggle,
  ProgrammeSummary,
  ResultCards,
  type Grouping,
} from "./Results";
import styles from "./finder.module.css";

type Mode = "results" | "programmes";

/** After a completed change of the sentence, a reader who is below the top
 * of the results goes back to it, so the new first results are in view. */
function scrollToResults() {
  requestAnimationFrame(() => {
    const target =
      document.getElementById("finder-results") ??
      document.getElementById("finder-empty");
    if (target && target.getBoundingClientRect().top < 0)
      target.scrollIntoView({
        block: "start",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
  });
}

/** Results finder: the sentence filter as the hero, one slim clickable
 * band that pictures the selection, then the matching results as cards, or
 * their programmes as a table with money and mandates. */
export default function View({
  results,
  filterOptions,
  edition,
  budget,
  mandates,
  context,
}: VariantProps) {
  const filter = useSentenceFilter({
    results,
    filterOptions,
    context,
    edition,
    statusChoice: true,
    onCommit: scrollToResults,
  });
  const [mode, setMode] = useState<Mode>("results");
  const [grouping, setGrouping] = useState<Grouping>("programme");
  // Money follows the shared rule as n6 and n7 apply it: a priority area
  // is a scope of its own (each office counts its whole line in it), and
  // only the other choices narrow the money to matching programmes.
  // filter.matches follows a deferred copy of the choices; the money
  // scope must follow the same copy, or the table mixes two selections.
  const choices = useDeferredValue(filter.state);
  const topic = choices.topic;
  const moneyScope = useMemo(
    () =>
      topic ? results.filter((result) => result.priority === topic) : results,
    [results, topic],
  );
  const moneyFiltered =
    choices.kind !== null ||
    choices.who !== null ||
    choices.where !== null ||
    choices.offices.length > 0 ||
    choices.query.trim() !== "";
  const moneyIndex = useMemo(
    () => buildMoneyIndex(moneyScope, budget, context),
    [moneyScope, budget, context],
  );
  const unitMandates = useMemo(
    () => programmeMandates(results, mandates),
    [results, mandates],
  );
  const groups = useMemo(
    () => groupByProgramme(filter.matches, context),
    [filter.matches, context],
  );
  const count = filter.matches.length;

  const achieved = filter.matches.filter(
    (result) => result.kind === "performance",
  ).length;

  return (
    <div className={styles.view} id="finder-top">
      <SentenceFilter filter={filter} stickyCompact className={styles.hero} />
      {!filter.ready ? (
        // The URL is not read yet: no counts, so a deep link does not
        // first show the unfiltered numbers.
        <div className={styles.pending} aria-busy="true" />
      ) : (
        <Portrait filter={filter} context={context} />
      )}
      {!filter.ready ? null : count === 0 ? (
        <EmptyState filter={filter} />
      ) : (
        <section className={styles.results} aria-labelledby="finder-results">
          <div className={styles.resultsHead}>
            <div className={styles.resultsLine}>
              <h2 id="finder-results" className={styles.resultsTitle}>
                {filter.description}
              </h2>
              <span className={styles.resultsMeta}>
                {formatValue(count)} {count === 1 ? "result" : "results"} in{" "}
                {formatValue(groups.length)}{" "}
                {groups.length === 1 ? "programme" : "programmes"}
                {mode === "results" &&
                  achieved > 0 &&
                  achieved < count &&
                  " · achieved first"}
              </span>
            </div>
            <div className={styles.toggles}>
              <PillToggle
                label="Show"
                value={mode}
                onChange={setMode}
                options={[
                  { value: "results", label: "Results" },
                  { value: "programmes", label: "Programmes" },
                ]}
              />
              {mode === "results" && groups.length > 1 && (
                <GroupingToggle value={grouping} onChange={setGrouping} />
              )}
            </div>
          </div>
          {mode === "results" ? (
            <>
              {groups.length === 1 && (
                <ProgrammeSummary
                  group={groups[0]}
                  money={moneyIndex.units.get(groups[0].key) ?? null}
                  office={moneyIndex.offices.get(
                    groups[0].results[0].reference.entity,
                  )}
                  section={moneyIndex.sections.get(
                    groups[0].results[0].reference.entity,
                  )}
                  mandates={unitMandates.get(groups[0].key)}
                  context={context}
                />
              )}
              <ResultCards
                results={filter.matches}
                groups={groups}
                grouping={grouping}
                filter={filter}
                context={context}
                edition={edition}
              />
            </>
          ) : (
            <ProgrammeTable
              key={filter.description}
              groups={groups}
              moneyIndex={moneyIndex}
              mandates={unitMandates}
              universe={moneyScope}
              filtered={moneyFiltered}
              matches={filter.matches}
              budget={budget}
              filter={filter}
              context={context}
            />
          )}
        </section>
      )}
    </div>
  );
}
