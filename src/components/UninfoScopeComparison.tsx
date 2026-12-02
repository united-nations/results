import { formatBudget as money } from "@un-eosg/ui/format-budget";
import { withBasePath } from "@/lib/paths";
import { moneyScope } from "@/components/variants/shared/money";
import type { UninfoAnnualExpenditure } from "@/lib/uninfo";

const percent = (value: number) =>
  new Intl.NumberFormat("en", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value);

export function UninfoScopeComparison({
  data,
}: {
  data: UninfoAnnualExpenditure;
}) {
  const rows = [
    {
      label: "All UN system spending",
      year: data.year,
      amount: data.cebExpenditure,
      color: "var(--data-navy-25)",
    },
    {
      label: "Spent through UN country teams",
      year: data.countryTeamBenchmark.year,
      amount: data.countryTeamBenchmark.amount,
      color: "var(--data-navy-45)",
    },
    {
      label: "Reported in UN INFO frameworks",
      year: data.year,
      amount: data.uninfoExpenditure,
      color: "var(--data-navy)",
    },
  ];
  return (
    <figure
      aria-labelledby="uninfo-scope-title"
      className="flex h-full flex-col"
    >
      <figcaption>
        <span
          id="uninfo-scope-title"
          className="text-sm font-semibold text-foreground"
        >
          How much of UN spending these plans show
        </span>
      </figcaption>
      <dl className="mt-4 space-y-3">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-muted-foreground">
                {row.label}{" "}
                {row.year === data.year ? (
                  <span className="tabular-nums">({row.year})</span>
                ) : (
                  <span className="rounded-full bg-[var(--surface-warm-strong)] px-1.5 py-0.5 text-xs font-semibold text-foreground tabular-nums">
                    {row.year}, not {data.year}
                  </span>
                )}
              </span>
            </dt>
            <dd className="mt-1 flex items-center gap-3">
              <span
                aria-hidden="true"
                className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--data-track)]"
              >
                <span
                  className="block h-full rounded-full"
                  style={{
                    width: `${(row.amount / data.cebExpenditure) * 100}%`,
                    background: row.color,
                  }}
                />
              </span>
              <span className="w-14 text-end text-sm font-semibold tabular-nums">
                {money(row.amount)}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">
        UN system spending: {moneyScope.ceb}.
      </p>
      <details className="group mt-auto pt-4 text-xs text-muted-foreground">
        <summary className="w-fit cursor-pointer rounded-full font-semibold text-[var(--link)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]">
          Why the numbers differ, and sources
        </summary>
        <div className="mt-3 space-y-2 leading-relaxed">
          <p>
            UN INFO’s reported amount is equivalent to {percent(data.ratio)} of
            UN system expenditure in {data.year}. These are scale comparisons,
            not audited coverage rates or an accounting breakdown. All three
            bars use the same zero-based scale.
          </p>
          <p>
            The middle bar uses the published {data.countryTeamBenchmark.year}
            UN80 benchmark of {money(data.countryTeamBenchmark.amount)} spent
            through UN country teams. The UN system and UN INFO bars use{" "}
            {data.year}. The different years are intentional; no ratio to the
            country-team benchmark is presented. Its published precision is one
            decimal place in billions. The briefing attributes the figure to{" "}
            {data.countryTeamBenchmark.upstreamAttribution}, but does not
            specify the complete calculation or filters. Current CEB
            country-attributed totals do not reproduce it, so a source-vintage
            or population difference remains unresolved. This uncertainty
            concerns the calculation, not the briefing’s label.
          </p>
          <p>
            UN INFO reports country Cooperation Framework work rather than a
            complete financial ledger for the UN development system. An official
            evaluation found incomplete or outdated joint workplans, missing
            entity contributions and duplicate-entry burdens. Regional
            commissions also faced difficulty reporting budgets by country.
            Country teams also work on emergencies and recovery; their
            expenditure is broader than the subset reported through Cooperation
            Frameworks. Country coverage therefore does not imply full
            expenditure coverage. The difference between the bars cannot be
            assigned entirely to unreported spending or interpreted as a
            same-year funding gap.
          </p>
          <p>
            Sources:{" "}
            <a href={data.cebSource} className="text-[var(--link)] underline">
              CEB system expenditure snapshot
            </a>
            ,{" "}
            <a
              href={data.countryTeamBenchmark.source}
              className="text-[var(--link)] underline"
            >
              UN80 country-team expenditure benchmark (
              {data.countryTeamBenchmark.year})
            </a>
            ,{" "}
            <a
              href={data.uninfoCoverageSource}
              className="text-[var(--link)] underline"
            >
              UN INFO coverage evaluation
            </a>
            . Annual UN INFO observations:{" "}
            <a
              href={withBasePath(
                `/data/uninfo/annual-expenditure-${data.year}.json`,
              )}
              className="text-[var(--link)] underline"
            >
              amounts and source query
            </a>
            .
          </p>
        </div>
      </details>
    </figure>
  );
}
