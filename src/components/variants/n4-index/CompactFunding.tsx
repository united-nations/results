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

/** Money of a unit, section or entity as a short text link ("$5.4M in
 * 2025"), with the same expenditure tooltip and destination as
 * SecretariatBudgetAmount. */
export function CompactMoney({ money }: { money: UnitFunding["money"] }) {
  const formatted =
    money.amount === null ? null : formatExpenditure(money.amount, money.chf);
  if (formatted === null)
    return (
      <span className={cn(typography.caption, "whitespace-nowrap")}>
        Money not reported
      </span>
    );
  return (
    <Tooltip
      interactive
      width={400}
      content={
        <div className="space-y-3">
          <FinancialTooltip
            title={money.destination}
            context="2025 expenditure"
            total={{
              label: money.partial ? "Expenditure (partial)" : "Expenditure",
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
            className="inline-block rounded-sm text-un-blue-text underline underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            View details on Open UN
          </ExternalLink>
        </div>
      }
    >
      <ExternalLink
        href={money.href}
        aria-label={`${formatted} in 2025${money.partial ? " (partial allocation)" : ""}. Expenditure. Open UN: ${money.destination}.`}
        className={link}
      >
        {formatted} in 2025
        {money.partial && " (partial)"}
        <ArrowUpRight aria-hidden className="size-3" />
      </ExternalLink>
    </Tooltip>
  );
}

/** Money first, then mandates, as two short text links. A mandate scope
 * with no counted mandates shows "Mandates" without a number. */
export function CompactFunding({ funding }: { funding: UnitFunding }) {
  const { money, mandates } = funding;
  const only =
    mandates.scopes.length === 1 && !mandates.unmatched
      ? mandates.scopes[0]
      : null;
  const count = only && only.count > 0 ? only.count : null;
  const mandateHref = only?.href ?? mandates.href;
  return (
    <span className="flex shrink-0 items-center gap-3">
      <CompactMoney money={money} />
      {mandateHref && (
        <ExternalLink href={mandateHref} className={link}>
          {count === null
            ? "Mandates"
            : `${count.toLocaleString("en")} ${count === 1 ? "mandate" : "mandates"}`}
          <ArrowUpRight aria-hidden className="size-3" />
        </ExternalLink>
      )}
    </span>
  );
}
