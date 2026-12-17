"use client";

import type { ReactNode } from "react";
import { ArrowUp } from "lucide-react";
import { DisplayTitle, PillToggle } from "@/components/look";
import { cn } from "@/lib/utils";
import type { UninfoManifest, UninfoPlan } from "@/lib/uninfo";
import {
  periodLabels,
  planCountries,
  planKind,
  planYears,
  unName,
} from "./data";
import styles from "./country-teams.module.css";

/* The country header, shared by the views of the page. No money on this
 * page (owner, 15 Dec 2026). */

export const linkClass =
  "rounded-full font-semibold text-[var(--link)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]";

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
  const sharedWith =
    plan &&
    planCountries(plan)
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
