import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { FinancialTooltip } from "@un-eosg/ui/components/financial-tooltip";
import { Tooltip } from "@un-eosg/ui/components/tooltip";
import { fundingSources } from "@un-eosg/ui/funding-sources";
import { typography } from "@un-eosg/ui/typography";
import {
  secretariatActionBox,
  secretariatActionBoxFluid,
} from "@/lib/secretariat-action-box";
import { SecretariatActionArrow } from "@/components/SecretariatActionArrow";
import {
  budgetFundingSources,
  formatExpenditure,
  type BudgetChf,
  type BudgetFundingValues,
} from "@/lib/secretariat-budget";

export function SecretariatBudgetAmount({
  amount,
  values = {},
  chf,
  href,
  destination,
  partial = false,
  fluid = false,
}: {
  amount: number | null;
  values?: BudgetFundingValues;
  chf?: BudgetChf;
  href: string;
  destination: string;
  partial?: boolean;
  /** Grow with the text instead of truncating at a fixed width. */
  fluid?: boolean;
}) {
  if (amount === null)
    return (
      <span
        className={`${fluid ? secretariatActionBoxFluid : secretariatActionBox} justify-end text-right text-muted-foreground`}
      >
        Not reported
      </span>
    );
  const formatted = formatExpenditure(amount, chf);
  const description = `${formatted}${partial ? " (partial allocation)" : ""}. 2025 expenditure. Open UN: ${destination}.`;
  return (
    <Tooltip
      interactive
      width={400}
      content={
        <div className="space-y-3">
          <FinancialTooltip
            title={destination}
            context="2025 expenditure"
            total={{
              label: partial ? "Expenditure (partial)" : "Expenditure",
              value: formatted,
            }}
            rows={budgetFundingSources.map((key) => ({
              label: fundingSources[key].label,
              value:
                values[key] === undefined
                  ? "Not reported"
                  : formatExpenditure(
                      values[key]!,
                      key === "extrabudgetary" ? chf : undefined,
                    ),
              color: fundingSources[key].color,
            }))}
          />
          <ExternalLink
            href={href}
            className="inline-block text-un-blue-text underline underline-offset-4 hover:decoration-2"
          >
            View details on Open UN
          </ExternalLink>
        </div>
      }
    >
      <ExternalLink
        href={href}
        aria-label={description}
        className={fluid ? secretariatActionBoxFluid : secretariatActionBox}
      >
        <span
          className={`min-w-0 flex-1 text-right ${fluid ? "whitespace-nowrap" : "truncate"}`}
        >
          {formatted}
          {partial && <span className={typography.caption}> (partial)</span>}
        </span>
        <SecretariatActionArrow />
      </ExternalLink>
    </Tooltip>
  );
}
