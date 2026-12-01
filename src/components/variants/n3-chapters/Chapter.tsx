"use client";

import { useMemo, useState, type ReactNode } from "react";
import Image from "next/image";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronRight, X } from "lucide-react";
import { SegmentedControl } from "@un-eosg/ui/components/segmented-control";
import { SidecarContent } from "@/components/SidecarContent";
import { withBasePath } from "@/lib/paths";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { typography } from "@un-eosg/ui/typography";
import { BudgetOverviewSidebar } from "@/components/BudgetOverviewSidebar";
import { SecretariatBudgetAmount } from "@/components/SecretariatBudgetAmount";
import { SecretariatMandateCount } from "@/components/SecretariatMandateCount";
import { formatExpenditure, openBudgetLink } from "@/lib/secretariat-budget";
import { sectionMandatesHref } from "@/lib/secretariat-mandates";
import type { VariantProps } from "../types";
import {
  entityLabel,
  shortEntityName,
  unitFunding,
  type ProgrammeUnit,
} from "../shared/units";
import {
  beneficiaryLabel,
  featuredResults,
  type Chapter as ChapterData,
} from "./chapters";
import { ChapterResultCard } from "./ChapterResultCard";
import type { ChapterPhoto, ChaptersData } from "./data";
import type { ChapterMatch } from "./View";

type Shared = Pick<VariantProps, "edition" | "budget" | "mandates">;

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const stickyTop =
  "calc(var(--site-header-height, 0px) + var(--chapter-nav-height, 0px))";

/** Name for lists: the subprogramme name, or a short office name. */
export function unitDisplayName(unit: ProgrammeUnit) {
  return unit.subprogrammeId ? unit.name : shortEntityName(unit.name);
}

function UnitSidebar({
  unit,
  className,
  children,
}: {
  unit: ProgrammeUnit;
  className: string;
  children: ReactNode;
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

/** Money and mandates of a programme unit (2025 expenditure). */
function useUnitFunding(
  unit: ProgrammeUnit,
  budget: Shared["budget"],
  mandates: Shared["mandates"],
) {
  return useMemo(() => {
    const funding = unitFunding(budget, mandates, unit.results);
    const link = openBudgetLink(budget, funding.money.nodeIds);
    const section = unit.section?.number;
    const fallback = section ? sectionMandatesHref(mandates, section) : null;
    const { scopes, unmatched } = funding.mandates;
    const single = scopes.length === 1 && !unmatched ? scopes[0] : null;
    return {
      money: funding.money,
      link,
      mandateHref: single?.href ?? fallback,
      mandateCount: single && single.count > 0 ? single.count : null,
      mandateScopes: scopes,
      mandateUnmatched: unmatched,
    };
  }, [unit, budget, mandates]);
}

function UnitActions({
  unit,
  edition,
  budget,
  mandates,
}: { unit: ProgrammeUnit } & Shared) {
  const funding = useUnitFunding(unit, budget, mandates);
  return (
    <span className="flex shrink-0 flex-wrap items-center gap-2">
      {funding.money.amount === 0 ? (
        // A reported zero: honest, but not a link that looks like money.
        <span className={`${typography.caption} px-2 tabular-nums`}>
          $0 in {edition - 2}
        </span>
      ) : (
        funding.link && (
          <SecretariatBudgetAmount
            fluid
            amount={funding.money.amount}
            partial={funding.money.partial}
            values={funding.money.values}
            chf={funding.money.chf}
            href={funding.link.href}
            destination={funding.link.label}
          />
        )
      )}
      {funding.mandateHref && (
        <SecretariatMandateCount
          fluid
          scopes={funding.mandateScopes}
          // A scope without counted mandates reads "Mandates", not "0 mandates".
          unmatched={funding.mandateUnmatched || funding.mandateCount === null}
          fallbackHref={funding.mandateHref}
        />
      )}
    </span>
  );
}

function ProgrammeRow({
  unit,
  edition,
  budget,
  mandates,
}: { unit: ProgrammeUnit } & Shared) {
  const funding = useUnitFunding(unit, budget, mandates);
  const name = unitDisplayName(unit);
  const acronym = entityLabel(unit.entity);
  const amount = funding.money.amount;
  return (
    <li className="flex min-w-0 items-start gap-4 border-b py-2">
      <UnitSidebar
        unit={unit}
        className={`group min-w-0 flex-1 rounded-sm text-start ${focusRing}`}
      >
        <span
          className={`${typography.body} line-clamp-2 text-foreground group-hover:text-un-blue-text group-hover:underline group-hover:underline-offset-4`}
          title={
            unit.subprogrammeId
              ? `${unit.name} · ${unit.entity.name}`
              : unit.name
          }
        >
          {acronym !== name && (
            <span className="text-muted-foreground">{acronym} </span>
          )}
          {name}
        </span>
      </UnitSidebar>
      <span
        className={`${typography.caption} flex shrink-0 flex-col items-end gap-0.5 pt-0.5 sm:flex-row sm:gap-3`}
      >
        {amount === null ? (
          <span className="whitespace-nowrap">Not reported</span>
        ) : amount === 0 || !funding.link ? (
          <span className="whitespace-nowrap tabular-nums">
            {formatExpenditure(amount, funding.money.chf)} in {edition - 2}
          </span>
        ) : (
          <ExternalLink
            href={funding.link.href}
            title={`2025 expenditure. Open UN: ${funding.link.label}`}
            className={`rounded-sm whitespace-nowrap tabular-nums hover:text-un-blue-text hover:underline hover:underline-offset-4 ${focusRing}`}
          >
            {formatExpenditure(amount, funding.money.chf)} in {edition - 2}
          </ExternalLink>
        )}
        {funding.mandateHref && (
          <ExternalLink
            href={funding.mandateHref}
            className={`rounded-sm whitespace-nowrap hover:text-un-blue-text hover:underline hover:underline-offset-4 ${focusRing}`}
          >
            {funding.mandateCount === null
              ? "Mandates"
              : `${funding.mandateCount} ${funding.mandateCount === 1 ? "mandate" : "mandates"}`}
          </ExternalLink>
        )}
      </span>
    </li>
  );
}

function AllResults({
  units,
  matched,
  edition,
  budget,
  mandates,
  sticky = true,
  pageSize,
}: {
  units: ProgrammeUnit[];
  matched: Set<string>;
  sticky?: boolean;
  /** Programmes per page; all at once when absent. */
  pageSize?: number;
} & Shared) {
  const withMatches = units.filter((unit) =>
    unit.results.some((result) => matched.has(result.id)),
  );
  const [shown, setShown] = useState(pageSize ?? withMatches.length);
  const remaining = withMatches.length - shown;
  return (
    <div className="mt-6 space-y-8">
      {withMatches.slice(0, shown).map((unit) => {
        const results = unit.results.filter((result) => matched.has(result.id));
        if (!results.length) return null;
        const name = unitDisplayName(unit);
        const acronym = entityLabel(unit.entity);
        return (
          <section key={unit.key} aria-label={name}>
            <header
              className={`${sticky ? "sticky z-10" : ""} flex flex-wrap items-center gap-x-4 gap-y-1 border-b bg-background py-2`}
              style={sticky ? { top: stickyTop } : undefined}
            >
              <h4 className="min-w-0 flex-1 basis-full sm:basis-0">
                <UnitSidebar
                  unit={unit}
                  className={`${typography.subTitle} block max-w-full truncate rounded-sm text-start hover:underline hover:underline-offset-4 ${focusRing}`}
                >
                  <span title={unit.name}>{name}</span>
                  {acronym !== name && (
                    <span className="font-normal text-muted-foreground">
                      {" · "}
                      {acronym}
                    </span>
                  )}
                </UnitSidebar>
              </h4>
              <UnitActions
                unit={unit}
                edition={edition}
                budget={budget}
                mandates={mandates}
              />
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
      {pageSize !== undefined && remaining > 0 && (
        <button
          type="button"
          onClick={() => setShown((count) => count + pageSize)}
          className={`${typography.body} inline-flex items-center gap-1 rounded-sm text-un-blue-text hover:underline hover:underline-offset-4 ${focusRing}`}
        >
          {remaining <= pageSize
            ? `Show the last ${remaining} ${remaining === 1 ? "programme" : "programmes"}`
            : `Show ${pageSize} more programmes (${remaining} left)`}
        </button>
      )}
    </div>
  );
}

/** With a search or filter, a chapter with this many matches or fewer shows
 * them all at once. */
const openLimit = 12;

function BeneficiaryButton({
  value,
  count,
  active,
  onChange,
}: {
  value: string;
  count: number;
  active: boolean;
  onChange: (value: string | null) => void;
}) {
  return (
    <span className="inline-flex items-center gap-1">
      <button
        type="button"
        aria-pressed={active}
        onClick={() => onChange(active ? null : value)}
        className={`${typography.body} rounded-sm text-start underline-offset-4 hover:underline ${focusRing} ${
          active ? "text-un-blue-text underline" : "text-foreground"
        }`}
      >
        {beneficiaryLabel(value)}{" "}
        <span className={active ? "" : "text-muted-foreground"}>{count}</span>
      </button>
      {active && (
        <button
          type="button"
          aria-label={`Clear ${beneficiaryLabel(value)}`}
          onClick={() => onChange(null)}
          className={`inline-flex size-5 items-center justify-center rounded-sm text-un-blue-text hover:bg-un-blue/10 ${focusRing}`}
        >
          <X aria-hidden="true" className="size-3.5" />
        </button>
      )}
    </span>
  );
}

/** Programmes shown in the chapter before "All N programmes". */
const programmePreview = 8;

type PanelTab = "results" | "programmes";

/** Everything of one chapter, in a side panel, so the page stays short. */
function ChapterPanel({
  chapter,
  units,
  matched,
  resultCount,
  filtered,
  tab,
  onTab,
  onClose,
  edition,
  budget,
  mandates,
}: {
  chapter: ChapterData;
  units: ProgrammeUnit[];
  matched: Set<string>;
  resultCount: number;
  filtered: boolean;
  tab: PanelTab | null;
  onTab: (tab: PanelTab) => void;
  onClose: () => void;
} & Shared) {
  return (
    <Dialog.Root
      open={tab !== null}
      onOpenChange={(open) => !open && onClose()}
    >
      {tab !== null && (
        <SidecarContent
          title={chapter.shortName}
          eyebrow={chapter.name}
          closeLabel="Close"
          onClose={onClose}
          headerMetadata={
            <SegmentedControl
              label="Show"
              value={tab}
              onValueChange={(value) => onTab(value as PanelTab)}
              options={[
                {
                  value: "results",
                  label: `${filtered ? "Matching results" : "Results"} (${resultCount})`,
                },
                { value: "programmes", label: `Programmes (${units.length})` },
              ]}
            />
          }
        >
          {tab === "results" ? (
            <AllResults
              units={units}
              matched={matched}
              edition={edition}
              budget={budget}
              mandates={mandates}
              sticky={false}
              pageSize={10}
            />
          ) : (
            <ul className="grid grid-cols-1">
              {units.map((unit) => (
                <ProgrammeRow
                  key={unit.key}
                  unit={unit}
                  edition={edition}
                  budget={budget}
                  mandates={mandates}
                />
              ))}
            </ul>
          )}
        </SidecarContent>
      )}
    </Dialog.Root>
  );
}

function ChapterPhotoFigure({ photo }: { photo: ChapterPhoto }) {
  return (
    <figure className="mt-6">
      <div className="aspect-[21/9] overflow-hidden rounded-sm bg-secondary">
        <Image
          src={withBasePath(photo.src)}
          alt={photo.caption}
          width={photo.width}
          height={photo.height}
          sizes="(min-width: 1152px) 72rem, 100vw"
          className="size-full object-cover"
        />
      </div>
      <figcaption className={`${typography.caption} mt-2 max-w-[70ch]`}>
        {photo.caption}
        {photo.placeAndDate ? ` (${photo.placeAndDate})` : ""}{" "}
        <span className="whitespace-nowrap">{photo.credit}</span>
      </figcaption>
    </figure>
  );
}

export function Chapter({
  chapter,
  match,
  filtered,
  beneficiary,
  onBeneficiary,
  data,
  edition,
  budget,
  mandates,
}: {
  chapter: ChapterData;
  match: ChapterMatch;
  filtered: boolean;
  beneficiary: string | null;
  onBeneficiary: (value: string | null) => void;
  data: ChaptersData | null;
} & Shared) {
  const [panel, setPanel] = useState<PanelTab | null>(null);
  const results = match.results;
  const matched = useMemo(
    () => new Set(results.map((result) => result.id)),
    [results],
  );
  const featured = useMemo(() => featuredResults(results), [results]);
  // Largest programmes first: 2025 expenditure, then number of results.
  const rankedUnits = useMemo(() => {
    const amount = (unit: ProgrammeUnit) =>
      unitFunding(budget, mandates, unit.results).money.amount ?? -1;
    return match.units.toSorted(
      (a, b) =>
        amount(b) - amount(a) ||
        b.results.length - a.results.length ||
        a.name.localeCompare(b.name),
    );
  }, [match.units, budget, mandates]);
  const photo = data?.photos[chapter.name];
  const goal = chapter.goals[0];
  const page = data?.pages[chapter.name];
  const headingId = `${chapter.id}-heading`;
  const sectionProps = {
    id: chapter.id,
    "data-chapter": true,
    style: {
      // The page already pads scrolling by the site header height.
      scrollMarginTop: "calc(var(--chapter-nav-height, 0px) + 0.5rem)",
    },
  };

  if (filtered && !results.length && !match.units.length)
    return (
      <section
        {...sectionProps}
        data-empty
        aria-label={chapter.shortName}
        className={`${typography.meta} border-t py-4`}
      >
        No matching results in{" "}
        <span className="text-foreground">{chapter.shortName}</span>
      </section>
    );

  return (
    <section
      {...sectionProps}
      aria-labelledby={headingId}
      className="border-t pt-10 pb-6"
    >
      <p className={`${typography.eyebrow} text-muted-foreground`}>
        {chapter.name}
      </p>
      <h2 id={headingId} className={`${typography.sectionTitle} mt-1`}>
        {chapter.shortName}
      </h2>
      {photo && !filtered && <ChapterPhotoFigure photo={photo} />}
      {goal && (
        <div className={`max-w-[70ch] ${filtered ? "mt-2" : "mt-5"}`}>
          <p
            className={`${typography.prose} ${filtered ? "line-clamp-1" : ""}`}
            title={filtered ? goal : undefined}
          >
            {goal}
          </p>
          {data && !filtered && (
            <ExternalLink
              href={page ? `${data.source}#page=${page}` : data.source}
              className={`${typography.caption} mt-2 inline-block rounded-sm hover:underline hover:underline-offset-4 ${focusRing}`}
            >
              Annual report {data.reportYear}
            </ExternalLink>
          )}
        </div>
      )}

      {filtered &&
        beneficiary &&
        chapter.beneficiaries.some(({ value }) => value === beneficiary) && (
          <p className={`${typography.body} mt-4 flex items-center gap-2`}>
            <span className="text-muted-foreground">For</span>
            <BeneficiaryButton
              value={beneficiary}
              count={
                chapter.beneficiaries.find(
                  ({ value }) => value === beneficiary,
                )!.count
              }
              active
              onChange={onBeneficiary}
            />
          </p>
        )}

      {!filtered && chapter.beneficiaries.length > 0 && (
        <div className="mt-8">
          <h3 className={typography.subTitle}>Who it serves</h3>
          <ul
            className="mt-2 flex flex-wrap gap-x-4 gap-y-1"
            aria-label="Show results for one group, in all areas"
          >
            {chapter.beneficiaries.map(({ value, count }) => (
              <li key={value}>
                <BeneficiaryButton
                  value={value}
                  count={count}
                  active={value === beneficiary}
                  onChange={onBeneficiary}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      {filtered && results.length > 0 && results.length <= openLimit && (
        <div className="mt-6">
          <h3 className={typography.subTitle}>
            {results.length} matching{" "}
            {results.length === 1 ? "result" : "results"}
          </h3>
          <AllResults
            units={match.units}
            matched={matched}
            edition={edition}
            budget={budget}
            mandates={mandates}
          />
        </div>
      )}

      {results.length > 0 && !(filtered && results.length <= openLimit) && (
        <div className={filtered ? "mt-6" : "mt-10"}>
          <h3 className={typography.subTitle}>
            {filtered ? "Matching results" : "What was achieved"}
          </h3>
          <ul className="mt-4 grid grid-cols-1 gap-4 md:auto-rows-fr md:grid-cols-2">
            {featured.map((result, index) => (
              // Two featured results on narrow screens, four on wide ones.
              <li
                key={result.id}
                className={index >= 2 ? "hidden md:block" : ""}
              >
                <ChapterResultCard
                  result={result}
                  unit={chapter.unitOf.get(result.id)}
                  edition={edition}
                />
              </li>
            ))}
          </ul>
          {results.length > 2 && (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setPanel("results")}
              className={`${typography.body} mt-4 inline-flex items-center gap-1 rounded-sm text-un-blue-text hover:underline hover:underline-offset-4 ${focusRing} ${results.length <= featured.length ? "md:hidden" : ""}`}
            >
              {filtered
                ? `See all ${results.length} matching results`
                : `See all ${results.length} results in this area`}
              <ChevronRight aria-hidden="true" className="size-4" />
            </button>
          )}
        </div>
      )}

      {match.units.length > 0 && (
        <div className="mt-10">
          <h3 className={typography.subTitle}>
            The programmes behind this work
          </h3>
          {rankedUnits.length > programmePreview && (
            <p className={`${typography.meta} mt-1`}>
              The {programmePreview} largest by 2025 expenditure
            </p>
          )}
          <ul
            data-programmes
            className="mt-3 grid grid-cols-1 gap-x-8 md:grid-cols-2"
          >
            {rankedUnits.slice(0, programmePreview).map((unit) => (
              <ProgrammeRow
                key={unit.key}
                unit={unit}
                edition={edition}
                budget={budget}
                mandates={mandates}
              />
            ))}
          </ul>
          {rankedUnits.length > programmePreview && (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setPanel("programmes")}
              className={`${typography.body} mt-4 inline-flex items-center gap-1 rounded-sm text-un-blue-text hover:underline hover:underline-offset-4 ${focusRing}`}
            >
              All {rankedUnits.length} programmes
              <ChevronRight aria-hidden="true" className="size-4" />
            </button>
          )}
        </div>
      )}
      <ChapterPanel
        chapter={chapter}
        units={rankedUnits}
        matched={matched}
        resultCount={results.length}
        filtered={filtered}
        tab={panel}
        onTab={setPanel}
        onClose={() => setPanel(null)}
        edition={edition}
        budget={budget}
        mandates={mandates}
      />
    </section>
  );
}
