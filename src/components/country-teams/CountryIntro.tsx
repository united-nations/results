"use client";

import type { ReactNode } from "react";
import { ArrowUp } from "lucide-react";
import { DisplayTitle, PillToggle, textStyles } from "@/components/look";
import { usePublicJson } from "@/hooks/usePublicJson";
import { cn } from "@/lib/utils";
import type {
  UninfoAnnualExpenditure,
  UninfoManifest,
  UninfoPlan,
} from "@/lib/uninfo";
import {
  money,
  periodLabels,
  planKind,
  planYears,
  spendingOf,
  unName,
} from "./data";
import { noSdgColor, sdgs } from "./sdg";
import styles from "./country-teams.module.css";

/* The country header (shared by all views of the page) and, for the Full
 * detail view only, the country's expenditure and where it went. */

type SdgFile = Record<
  string,
  {
    color: string | null;
    name: string;
    countries: Record<string, { spent: number }>;
  }
>;

export const linkClass =
  "rounded-full font-semibold text-[var(--link)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]";

/** Required → available → spent as one bar (each layer on the same scale). */
export function FundingBar({
  required,
  available,
  spent,
  className,
}: {
  required: number | null;
  available: number | null;
  spent: number | null;
  className?: string;
}) {
  const maximum = Math.max(required ?? 0, available ?? 0, spent ?? 0, 1);
  const width = (value: number | null) =>
    `${Math.max(0, ((value ?? 0) / maximum) * 100)}%`;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative block h-2 overflow-hidden rounded-full bg-[var(--data-track)]",
        className,
      )}
    >
      {required != null && (
        <span
          className="absolute inset-y-0 start-0 rounded-full bg-[var(--data-navy-25)]"
          style={{ width: width(required) }}
        />
      )}
      {available != null && (
        <span
          className="absolute inset-y-0 start-0 rounded-full bg-[var(--data-navy-45)]"
          style={{ width: width(available) }}
        />
      )}
      {spent != null && (
        <span
          className="absolute inset-y-0 start-0 rounded-full bg-[var(--data-navy)]"
          style={{ width: width(spent) }}
        />
      )}
    </span>
  );
}

export function FundingKey({
  required,
  available,
  spent,
}: {
  required: number | null;
  available: number | null;
  spent: number | null;
}) {
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {(
        [
          ["bg-[var(--data-navy)]", "Expenditure", spent],
          ["bg-[var(--data-navy-45)]", "Available", available],
          ["bg-[var(--data-navy-25)]", "Required", required],
        ] as const
      )
        .filter(([, , value]) => value != null)
        .map(([color, label, value]) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={cn("size-2.5 rounded-full", color)}
            />
            {label}{" "}
            <span className="text-foreground tabular-nums">
              {money(value!)}
            </span>
          </span>
        ))}
    </span>
  );
}

export function SdgMix({ code, year }: { code: string; year: number }) {
  const { data } = usePublicJson<SdgFile>(
    `/data/uninfo/${year}/uninfo-sdgs.json`,
  );
  if (!data) return null;
  const parts = Object.entries(data)
    .map(([goal, entry]) => ({
      goal,
      amount: entry.countries[code]?.spent ?? 0,
    }))
    .filter((part) => part.amount > 0);
  const total = parts.reduce((sum, part) => sum + part.amount, 0);
  if (!total) return null;
  const linked = parts
    .filter((part) => part.goal !== "unclassified")
    .sort((a, b) => b.amount - a.amount);
  const unlinked = parts.find((part) => part.goal === "unclassified");
  const share = (amount: number) => Math.round((amount / total) * 100);
  const describe = linked
    .slice(0, 3)
    .map(
      (part) =>
        `SDG ${part.goal} ${sdgs[Number(part.goal)].name} ${share(part.amount)}%`,
    )
    .join(", ");
  return (
    <figure className="mt-8 border-t border-[var(--panel-rule)] pt-6">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-foreground">
          Where the {year} money went, by Sustainable Development Goal
        </span>
        <span className="text-xs text-muted-foreground">
          Share of {money(total)} expenditure
        </span>
      </figcaption>
      <div
        role="img"
        aria-label={`Largest shares: ${describe}.`}
        className="mt-3 flex h-4 overflow-hidden rounded-full bg-white"
      >
        {[...linked, ...(unlinked ? [unlinked] : [])].map((part) => (
          <span
            key={part.goal}
            title={`${part.goal === "unclassified" ? "Not linked to a Goal" : `SDG ${part.goal} ${sdgs[Number(part.goal)].name}`}: ${money(part.amount)}`}
            className="h-full border-e border-white last:border-e-0"
            style={{
              width: `${(part.amount / total) * 100}%`,
              background:
                part.goal === "unclassified"
                  ? noSdgColor
                  : sdgs[Number(part.goal)].color,
            }}
          />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {linked.slice(0, 4).map((part) => (
          <li key={part.goal} className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-flex size-6 items-center justify-center rounded-md text-[0.6875rem] font-bold text-white"
              style={{ background: sdgs[Number(part.goal)].color }}
            >
              {part.goal}
            </span>
            <span>
              {sdgs[Number(part.goal)].name}{" "}
              <span className="font-semibold tabular-nums">
                {share(part.amount)}%
              </span>
            </span>
          </li>
        ))}
        {linked.length > 4 && (
          <li className="text-muted-foreground">
            +{linked.length - 4} more goals
          </li>
        )}
        {unlinked && share(unlinked.amount) > 0 && (
          <li className="text-muted-foreground">
            {share(unlinked.amount)}% not linked to a Goal
          </li>
        )}
      </ul>
    </figure>
  );
}

/** The top of a country section: "Choose another country", the name, the
 * plan and its period toggle. `children` shows under the plan (for notes). */
export function CountryIntro({
  code,
  manifest,
  planId,
  plan,
  onPlanChange,
  onChangeCountry,
  children,
}: {
  code: string;
  manifest: UninfoManifest;
  planId: number;
  plan: UninfoPlan | undefined;
  onPlanChange: (planId: number) => void;
  onChangeCountry: () => void;
  children?: ReactNode;
}) {
  const country = manifest.countries[code];
  const summary = manifest.plans[String(planId)];
  const plans = [...country.plan_ids]
    .map((id) => manifest.plans[String(id)])
    .sort((a, b) => (b.start ?? "").localeCompare(a.start ?? ""));
  const sharedWith = plan?.workspace_countries
    .map(unName)
    .filter((name) => name !== country.name);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={onChangeCountry}
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-[var(--link)] shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-lift)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
        >
          <ArrowUp aria-hidden="true" className="size-4" />
          Choose another country
        </button>
      </div>
      <DisplayTitle
        as="h2"
        id="country-dossier-title"
        lead={country.name}
        size="page"
        className="mt-3"
      />
      <p className="mt-3 text-lg font-light text-foreground/80 sm:text-xl">
        {planKind(summary)}{" "}
        <span className="font-semibold text-foreground">
          {planYears(summary)}
        </span>
        {sharedWith && sharedWith.length > 0 && (
          <>
            , shared with {sharedWith.length}{" "}
            {sharedWith.length === 1 ? "other country" : "other countries"}
          </>
        )}
      </p>
      {plans.length > 1 && (
        <div className={cn(styles.scroller, "mt-5")}>
          <PillToggle
            label="Framework period"
            value={String(planId)}
            onChange={(value) => onPlanChange(Number(value))}
            options={plans.map((item, index) => ({
              value: String(item.id),
              label: periodLabels(plans)[index],
            }))}
          />
        </div>
      )}

      {children}
    </div>
  );
}

/** Full detail view only: the country's expenditure in the year, over the
 * plan so far, and its SDG mix. */
export function CountryMoney({
  code,
  manifest,
  annual,
  plan,
}: {
  code: string;
  manifest: UninfoManifest;
  annual: UninfoAnnualExpenditure;
  plan: UninfoPlan | undefined;
}) {
  const country = manifest.countries[code];
  const spending = spendingOf(code, annual);
  const total = plan?.resources;
  const place = spending.shared
    ? `the shared ${unName(spending.shared.label.split(" ·")[0])} plan`
    : country.name;

  return (
    <div>
      {/* One figure and one sentence, then the bar. */}
      <div className="mt-8 max-w-3xl">
        {spending.amount != null ? (
          <>
            <p className={textStyles.figure}>{money(spending.amount)}</p>
            <p className="mt-2 text-lg leading-relaxed font-light">
              UN expenditure in {place} in {annual.year}
              {spending.shared && " (one total for all its countries)"}.
              {total?.spent != null && (
                <>
                  {" "}
                  Over the plan so far:{" "}
                  <strong className="font-semibold">
                    {money(total.spent)}
                  </strong>{" "}
                  expenditure
                  {total.required != null && (
                    <>
                      {" "}
                      against the{" "}
                      <strong className="font-semibold">
                        {money(total.required)}
                      </strong>{" "}
                      it requires
                    </>
                  )}
                  .
                </>
              )}
            </p>
          </>
        ) : (
          <p className="text-lg leading-relaxed font-light">
            UN INFO has no {annual.year} expenditure for {place}.
            {total?.spent != null && (
              <>
                {" "}
                Over the plan so far:{" "}
                <strong className="font-semibold">
                  {money(total.spent)}
                </strong>{" "}
                expenditure
                {total.required != null && (
                  <>
                    {" "}
                    against the{" "}
                    <strong className="font-semibold">
                      {money(total.required)}
                    </strong>{" "}
                    it requires
                  </>
                )}
                .
              </>
            )}
          </p>
        )}
        {total && (total.required != null || total.spent != null) && (
          <div className="mt-4">
            <FundingBar {...total} className="h-2.5" />
            <div className="mt-2.5">
              <FundingKey {...total} />
            </div>
          </div>
        )}
      </div>
      <SdgMix code={code} year={annual.year} />
    </div>
  );
}
