"use client";

import { useMemo } from "react";
import { Button } from "@un-eosg/ui/components/button";
import { typography } from "@un-eosg/ui/typography";
import { BudgetOverviewSidebar } from "@/components/BudgetOverviewSidebar";
import { BudgetResultPreview } from "@/components/BudgetResultPreview";
import { SecretariatActionArrow } from "@/components/SecretariatActionArrow";
import { SecretariatBudgetAmount } from "@/components/SecretariatBudgetAmount";
import { SecretariatMandateCount } from "@/components/SecretariatMandateCount";
import { formatBudgetHeading } from "@/lib/budget-text";
import { secretariatActionBoxFluid } from "@/lib/secretariat-action-box";
import { openBudgetLink, type SecretariatBudget } from "@/lib/secretariat-budget";
import {
  sectionMandatesHref,
  type SecretariatMandates,
} from "@/lib/secretariat-mandates";
import { resultKindLabel, unitFunding } from "../shared/units";
import { Highlight } from "./Highlight";
import { unitName, type VisibleUnit } from "./programme-index";
import styles from "./View.module.css";

export function kindYear(kind: string | undefined, edition: number) {
  return kind === "performance" ? `${edition - 2}` : `${edition}`;
}

/** The year of the money box, written out as the other views do. */
export function MoneyYear({ edition }: { edition: number }) {
  return (
    <span className={`${typography.caption} whitespace-nowrap`}>
      in {edition - 2}
    </span>
  );
}

/** The open state of a programme row: goal, money, mandates, all results. */
export function UnitPanel({
  entry,
  edition,
  budget,
  mandates,
  terms,
}: {
  entry: VisibleUnit;
  edition: number;
  budget: SecretariatBudget;
  mandates: SecretariatMandates;
  terms: string[];
}) {
  const { unit, results } = entry;
  // Money and mandates always belong to the whole unit, whatever is filtered.
  const funding = useMemo(
    () => unitFunding(budget, mandates, unit.results),
    [budget, mandates, unit.results],
  );
  const budgetLink = openBudgetLink(budget, funding.money.nodeIds);
  const mandateHref = unit.section
    ? sectionMandatesHref(mandates, unit.section.number)
    : undefined;
  // A scope without mandates keeps its link but shows no "0".
  const empty =
    funding.mandates.scopes.length === 1 &&
    funding.mandates.scopes[0].count === 0;
  const title = formatBudgetHeading(unitName(unit));
  return (
    <div>
      {unit.objective && (
        <p className={`${typography.body} max-w-3xl text-foreground`}>
          <span className="font-medium">Goal: </span>
          {unit.objective}
        </p>
      )}
      <div className={`${unit.objective ? "mt-2" : ""} flex flex-wrap items-center gap-2`}>
        <SecretariatBudgetAmount
          fluid
          amount={funding.money.amount}
          partial={funding.money.partial}
          values={funding.money.values}
          chf={funding.money.chf}
          href={budgetLink.href}
          destination={budgetLink.label}
        />
        <MoneyYear edition={edition} />
        {mandateHref && (
          <SecretariatMandateCount
            fluid
            scopes={funding.mandates.scopes}
            unmatched={funding.mandates.unmatched || empty}
            fallbackHref={
              empty ? funding.mandates.scopes[0].href : mandateHref
            }
          />
        )}
        <BudgetOverviewSidebar
          entityId={unit.entity.id}
          subprogrammeId={unit.subprogrammeId}
          title={title}
          trigger={
            <Button
              variant="ghost"
              className={`${secretariatActionBoxFluid} focus-visible:outline-solid`}
              aria-label={`Details: ${title}`}
            >
              <span className="min-w-0 flex-1 text-start">Details</span>
              <SecretariatActionArrow direction="right" />
            </Button>
          }
        />
      </div>
      <ul className="mt-3" aria-label={`Results of ${title}`}>
        {results.map((result) => {
          const resultTitle = formatBudgetHeading(result.title);
          return (
            <li key={result.id}>
              <BudgetResultPreview
                summary={result.reference}
                focusGroup={result.priority}
                edition={edition}
                trigger={
                  <button type="button" className={styles.resultRow}>
                    <span
                      className={`${typography.body} ${styles.clampTitle} min-w-0 flex-1 text-foreground`}
                      title={resultTitle}
                    >
                      <Highlight text={resultTitle} terms={terms} />
                    </span>
                    <span
                      className={`${typography.caption} shrink-0 tabular-nums`}
                      title={resultKindLabel(result, edition)}
                    >
                      {kindYear(result.kind, edition)}
                    </span>
                  </button>
                }
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
