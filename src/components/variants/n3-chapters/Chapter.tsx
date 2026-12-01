"use client";

import { useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { typography } from "@un-eosg/ui/typography";
import { BudgetOverviewSidebar } from "@/components/BudgetOverviewSidebar";
import { SecretariatBudgetAmount } from "@/components/SecretariatBudgetAmount";
import { SecretariatMandateCount } from "@/components/SecretariatMandateCount";
import { openBudgetLink } from "@/lib/secretariat-budget";
import { sectionMandatesHref } from "@/lib/secretariat-mandates";
import type { VariantProps } from "../types";
import { entityLabel, unitFunding, type ProgrammeUnit } from "../shared/units";
import {
  beneficiaryLabel,
  featuredResults,
  hasBeneficiary,
  type Chapter as ChapterData,
} from "./chapters";
import { ChapterResultCard } from "./ChapterResultCard";
import type { ChaptersData } from "./data";

type Shared = Pick<VariantProps, "edition" | "budget" | "mandates">;

const stickyTop =
  "calc(var(--site-header-height, 0px) + var(--chapter-nav-height, 0px))";

function UnitSidebar({
  unit,
  className,
  children,
}: {
  unit: ProgrammeUnit;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <BudgetOverviewSidebar
      entityId={unit.entityId}
      subprogrammeId={unit.subprogrammeId}
      title={unit.name}
      trigger={
        <button type="button" className={className}>
          {children}
        </button>
      }
    />
  );
}

function UnitActions({
  unit,
  budget,
  mandates,
}: { unit: ProgrammeUnit } & Pick<Shared, "budget" | "mandates">) {
  const { money, mandates: unitMandates } = unitFunding(
    budget,
    mandates,
    unit.results,
  );
  const link = openBudgetLink(budget, money.nodeIds);
  const section = unit.section?.number;
  const mandateHref = section ? sectionMandatesHref(mandates, section) : null;
  return (
    <span className="flex shrink-0 gap-2">
      {mandateHref && (
        <SecretariatMandateCount {...unitMandates} fallbackHref={mandateHref} />
      )}
      {link && (
        <SecretariatBudgetAmount
          amount={money.amount}
          partial={money.partial}
          values={money.values}
          chf={money.chf}
          href={link.href}
          destination={link.label}
        />
      )}
    </span>
  );
}

function AllResults({
  units,
  selected,
  edition,
  budget,
  mandates,
}: { units: ProgrammeUnit[]; selected: string | null } & Shared) {
  return (
    <div className="mt-6 space-y-8">
      {units.map((unit) => {
        const results = unit.results.filter((result) =>
          hasBeneficiary(result, selected),
        );
        if (!results.length) return null;
        return (
          <section key={unit.key} aria-label={unit.name}>
            <header
              className="sticky z-10 flex items-center gap-4 border-b bg-background py-2"
              style={{ top: stickyTop }}
            >
              <h4 className="min-w-0 flex-1">
                <UnitSidebar
                  unit={unit}
                  className={`${typography.subTitle} block max-w-full truncate text-start hover:underline hover:underline-offset-4`}
                >
                  <span title={unit.name}>{unit.name}</span>
                  {unit.subprogrammeId && (
                    <span className="font-normal text-muted-foreground">
                      {" · "}
                      {entityLabel(unit.entity)}
                    </span>
                  )}
                </UnitSidebar>
              </h4>
              <span className="hidden sm:flex">
                <UnitActions unit={unit} budget={budget} mandates={mandates} />
              </span>
            </header>
            <ul className="mt-3 grid grid-cols-1 gap-3 sm:auto-rows-fr sm:grid-cols-2 lg:grid-cols-3">
              {results.map((result) => (
                <li key={result.id}>
                  <ChapterResultCard
                    result={result}
                    unit={unit}
                    edition={edition}
                    showProgramme={false}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function Chapter({
  chapter,
  data,
  edition,
  budget,
  mandates,
}: { chapter: ChapterData; data: ChaptersData | null } & Shared) {
  const [selected, setSelected] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const results = useMemo(
    () => chapter.results.filter((result) => hasBeneficiary(result, selected)),
    [chapter.results, selected],
  );
  const featured = useMemo(() => featuredResults(results), [results]);
  const units = useMemo(
    () =>
      chapter.units.filter((unit) =>
        unit.results.some((result) => hasBeneficiary(result, selected)),
      ),
    [chapter.units, selected],
  );
  const goal = chapter.goals[0];
  const page = data?.pages[chapter.name];
  const headingId = `${chapter.id}-heading`;
  return (
    <section
      id={chapter.id}
      aria-labelledby={headingId}
      data-chapter
      className="border-t pt-10 pb-6"
      style={{
        scrollMarginTop:
          // The page already pads scrolling by the site header height.
          "calc(var(--chapter-nav-height, 0px) + 0.5rem)",
      }}
    >
      <p className={`${typography.eyebrow} text-muted-foreground`}>
        {chapter.name}
      </p>
      <h2 id={headingId} className={`${typography.sectionTitle} mt-1`}>
        {chapter.shortName}
      </h2>
      {goal && (
        <div className="mt-5 max-w-[70ch]">
          <p className={typography.prose}>{goal}</p>
          {data && (
            <ExternalLink
              href={page ? `${data.source}#page=${page}` : data.source}
              className={`${typography.caption} mt-2 inline-block hover:underline hover:underline-offset-4`}
            >
              Annual report {data.reportYear}
            </ExternalLink>
          )}
        </div>
      )}

      {chapter.beneficiaries.length > 0 && (
        <div className="mt-8">
          <h3 className={typography.subTitle}>Who it serves</h3>
          <ul
            className="mt-2 flex flex-wrap gap-x-4 gap-y-1"
            aria-label={`Show results of ${chapter.shortName} for one group`}
          >
            {chapter.beneficiaries.map(({ value, count }) => {
              const active = value === selected;
              return (
                <li key={value}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelected(active ? null : value)}
                    className={`${typography.body} rounded-sm text-start underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                      active
                        ? "text-un-blue-text underline decoration-2"
                        : "text-foreground"
                    }`}
                  >
                    {beneficiaryLabel(value)}{" "}
                    <span
                      className={
                        active ? "text-un-blue-text" : "text-muted-foreground"
                      }
                    >
                      {count}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="mt-10">
        <h3 className={typography.subTitle}>What was achieved</h3>
        <ul className="mt-4 grid grid-cols-1 gap-4 md:auto-rows-fr md:grid-cols-2">
          {featured.map((result) => (
            <li key={result.id}>
              <ChapterResultCard
                result={result}
                unit={chapter.unitOf.get(result.id)}
                edition={edition}
              />
            </li>
          ))}
        </ul>
        {results.length > featured.length && (
          <div className="mt-4">
            <button
              ref={toggle}
              type="button"
              aria-expanded={showAll}
              data-see-all
              onClick={() => setShowAll((open) => !open)}
              className={`${typography.body} inline-flex items-center gap-1 rounded-sm text-un-blue-text hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`}
            >
              {showAll
                ? "Show fewer results"
                : `See all ${results.length} results in this area`}
              <ChevronDown
                aria-hidden="true"
                className={`size-4 transition-transform duration-200 ${showAll ? "rotate-180" : ""}`}
              />
            </button>
            {showAll && (
              <AllResults
                units={units}
                selected={selected}
                edition={edition}
                budget={budget}
                mandates={mandates}
              />
            )}
            {showAll && (
              <button
                type="button"
                onClick={() => {
                  setShowAll(false);
                  requestAnimationFrame(() =>
                    toggle.current?.scrollIntoView({ block: "center" }),
                  );
                }}
                className={`${typography.body} mt-6 inline-flex items-center gap-1 rounded-sm text-un-blue-text hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`}
              >
                Show fewer results
                <ChevronDown aria-hidden="true" className="size-4 rotate-180" />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mt-10">
        <h3 className={typography.subTitle}>The programmes behind this work</h3>
        <ul
          data-programmes
          className="mt-4 grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3"
        >
          {units.map((unit) => (
            <li key={unit.key} className="min-w-0 border-b">
              <UnitSidebar
                unit={unit}
                className="group flex w-full min-w-0 items-baseline gap-2 py-2 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span
                  className={`${typography.body} min-w-0 flex-1 truncate text-foreground group-hover:text-un-blue-text group-hover:underline group-hover:underline-offset-4`}
                  title={unit.name}
                >
                  {unit.name}
                </span>
                {unit.subprogrammeId && (
                  <span
                    className={`${typography.caption} max-w-[40%] shrink-0 truncate`}
                    title={unit.entity.name}
                  >
                    {entityLabel(unit.entity)}
                  </span>
                )}
              </UnitSidebar>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
