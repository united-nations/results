"use client";

import { ArrowUpRight } from "lucide-react";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { FinancialTooltip } from "@un-eosg/ui/components/financial-tooltip";
import { Tooltip } from "@un-eosg/ui/components/tooltip";
import { fundingSources } from "@un-eosg/ui/funding-sources";
import { typography } from "@un-eosg/ui/typography";
import { cn } from "@/lib/utils";
import {
  budgetFundingSources,
  formatExpenditure,
  type BudgetChf,
  type BudgetFundingValues,
} from "@/lib/secretariat-budget";
import type { MandateScope } from "@/lib/secretariat-mandates";

export type UnitFunding = {
  money: {
    amount: number | null;
    partial: boolean;
    values: BudgetFundingValues;
    chf?: BudgetChf;
    href: string;
    destination: string;
  };
  mandates: {
    scopes: MandateScope[];
    unmatched: boolean;
    href?: string;
  };
};

const link = cn(
  typography.caption,
  "inline-flex items-center gap-0.5 rounded-sm whitespace-nowrap text-un-blue-text tabular-nums underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
);

/** Money and mandates of a programme unit as two short text links, with the
 * same expenditure tooltip and destinations as SecretariatBudgetAmount and
 * SecretariatMandateCount. */
export function CompactFunding({ funding }: { funding: UnitFunding }) {
  const { money, mandates } = funding;
  const single =
    mandates.scopes.length === 1 &&
    !mandates.unmatched &&
    mandates.scopes[0].count > 0
      ? mandates.scopes[0]
      : null;
  const mandateHref =
    mandates.scopes.length === 1 && !mandates.unmatched
      ? mandates.scopes[0].href
      : mandates.href;
  const formatted =
    money.amount === null ? null : formatExpenditure(money.amount, money.chf);
  return (
    <span className="flex shrink-0 items-center gap-3">
      {mandateHref && (
        <ExternalLink href={mandateHref} className={link}>
          {single
            ? `${single.count.toLocaleString("en")} ${single.count === 1 ? "mandate" : "mandates"}`
            : "Mandates"}
          <ArrowUpRight aria-hidden className="size-3" />
        </ExternalLink>
      )}
      {formatted === null ? (
        <span className={typography.caption}>Money not reported</span>
      ) : (
        <Tooltip
          interactive
          width={400}
          content={
            <div className="space-y-3">
              <FinancialTooltip
                title={money.destination}
                context="2025 expenditure"
                total={{
                  label: money.partial
                    ? "Expenditure (partial)"
                    : "Expenditure",
                  value: formatted,
                }}
                rows={budgetFundingSources.map((key) => ({
                  label: fundingSources[key].label,
                  value:
                    money.values[key] === undefined
                      ? "Not reported"
                      : formatExpenditure(
                          money.values[key]!,
                          key === "extrabudgetary" ? money.chf : undefined,
                        ),
                  color: fundingSources[key].color,
                }))}
              />
              <ExternalLink
                href={money.href}
                className="inline-block text-un-blue-text underline underline-offset-4 hover:decoration-2"
              >
                View details on Open UN
              </ExternalLink>
            </div>
          }
        >
          <ExternalLink
            href={money.href}
            aria-label={`${formatted}${money.partial ? " (partial allocation)" : ""}. 2025 expenditure. Open UN: ${money.destination}.`}
            className={link}
          >
            {formatted}
            {money.partial && " (partial)"}
            <ArrowUpRight aria-hidden className="size-3" />
          </ExternalLink>
        </Tooltip>
      )}
    </span>
  );
}
