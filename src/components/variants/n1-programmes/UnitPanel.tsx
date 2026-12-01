"use client";

import { useMemo } from "react";
import { Button } from "@un-eosg/ui/components/button";
import { typography } from "@un-eosg/ui/typography";
import { BudgetOverviewSidebar } from "@/components/BudgetOverviewSidebar";
import { BudgetResultPreview } from "@/components/BudgetResultPreview";
import { ResultCard } from "@/components/ResultCard";
import { SecretariatActionArrow } from "@/components/SecretariatActionArrow";
import { SecretariatBudgetAmount } from "@/components/SecretariatBudgetAmount";
import { SecretariatMandateCount } from "@/components/SecretariatMandateCount";
import { formatBudgetHeading } from "@/lib/budget-text";
import type { ExplorerResult } from "@/lib/result-explorer";
import { secretariatActionBox } from "@/lib/secretariat-action-box";
import {
  openBudgetLink,
  type SecretariatBudget,
} from "@/lib/secretariat-budget";
import {
  sectionMandatesHref,
  type SecretariatMandates,
} from "@/lib/secretariat-mandates";
import { unitFunding } from "../shared/units";
import type { VisibleUnit } from "./programme-index";
import styles from "./View.module.css";

/** The open state of a programme row: goal, all results, money, mandates. */
export function UnitPanel({
  entry,
  edition,
  budget,
  mandates,
  searching,
}: {
  entry: VisibleUnit;
  edition: number;
  budget: SecretariatBudget;
  mandates: SecretariatMandates;
  searching: boolean;
}) {
  const { unit, results, matching } = entry;
  // Money and mandates always belong to the whole unit, whatever is filtered.
  const funding = useMemo(
    () => unitFunding(budget, mandates, unit.results),
    [budget, mandates, unit.results],
  );
  const budgetLink = openBudgetLink(budget, funding.money.nodeIds);
  const mandateHref = unit.section
    ? sectionMandatesHref(mandates, unit.section.number)
    : undefined;
  const parts: { label: string; results: ExplorerResult[] }[] =
    searching && matching
      ? [
          { label: "Matching results", results: results.slice(0, matching) },
          { label: "Other results", results: results.slice(matching) },
        ]
      : [
          {
            label: `Achieved in ${edition - 2}`,
            results: results.filter((result) => result.kind === "performance"),
          },
          {
            label: `Planned for ${edition}`,
            results: results.filter((result) => result.kind !== "performance"),
          },
        ];
  const title = formatBudgetHeading(unit.name);
  return (
    <div>
      {unit.objective && (
        <p className={`${typography.body} max-w-3xl text-foreground`}>
          <span className="font-medium">Goal: </span>
          {unit.objective}
        </p>
      )}
      {parts
        .filter((part) => part.results.length)
        .map((part) => (
          <div key={part.label} className="mt-4">
            <h3 className={typography.caption}>{part.label}</h3>
            <ul className={styles.cards}>
              {part.results.map((result) => (
                <li key={result.id} className="min-w-0">
                  <BudgetResultPreview
                    summary={result.reference}
                    focusGroup={result.priority}
                    edition={edition}
                    trigger={
                      <ResultCard
                        resultTitle={result.title}
                        thumbnail={result.thumbnail}
                        color="var(--muted-foreground)"
                        metadata={{
                          beneficiaries: result.beneficiaries,
                          locations: result.locations,
                        }}
                      />
                    }
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
      <div
        className={`${styles.actions} mt-4 flex flex-wrap items-center gap-2`}
      >
        {budgetLink && (
          <SecretariatBudgetAmount
            amount={funding.money.amount}
            partial={funding.money.partial}
            values={funding.money.values}
            chf={funding.money.chf}
            href={budgetLink.href}
            destination={budgetLink.label}
          />
        )}
        {mandateHref && (
          <SecretariatMandateCount
            {...funding.mandates}
            fallbackHref={mandateHref}
          />
        )}
        <BudgetOverviewSidebar
          entityId={unit.entity.id}
          subprogrammeId={unit.subprogrammeId}
          title={title}
          trigger={
            <Button
              variant="ghost"
              className={secretariatActionBox}
              aria-label={`Details: ${title}`}
            >
              <span className="min-w-0 flex-1 text-start">Details</span>
              <SecretariatActionArrow direction="right" />
            </Button>
          }
        />
      </div>
    </div>
  );
}
