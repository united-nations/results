"use client";

import { useMemo, type ReactNode } from "react";
import { resultCountText } from "@/lib/result-counts";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Landmark, ScrollText } from "lucide-react";
import { Src } from "@/components/sources/Sourced";
import { programmePageHref } from "@/lib/programme-backbone";
import { fundingSources } from "@un-eosg/ui/funding-sources";
import type { ExplorerResult } from "@/lib/result-explorer";
import { openBudgetLink } from "@/lib/secretariat-budget";
import { sisterSites } from "@/components/look/sites";
import {
  chfNote,
  formatMoney,
  formatMoneyOn,
  moneySplit,
  moneyWords,
  MoneyFigure,
  noMoneyPhrase,
  officeTotal,
  peacekeepingNote,
  type Money as MoneyData,
  type OfficeMoney,
} from "../shared/money";
import { sectionMandatesHref } from "@/lib/secretariat-mandates";
import type { VariantProps } from "../types";
import { entityLabel, unitFunding, type ProgrammeUnit } from "../shared/units";
import { Drawer, type ReturnFocus } from "./Drawer";
import { useOpenResult } from "./ResultNav";
import { searchMatch, tint, unitDisplayName, type Story } from "./model";
import { ResultCard, achievementOrder, resultRowCell } from "../shared/card";
import { rankedFirst, rankingApplies } from "@/lib/editorial-order";
import type { BudgetEntity } from "@/lib/programme-budget";
import { useEntityFile, unitContents } from "../shared/card/entity-file";
import { SourceText } from "../shared/card/SourceText";
import { OfficeEvaluations } from "./Evaluations";
import { sourceGroups } from "../shared/card/text";

/** Name of the site that the money link opens (same as ProgrammePage). */
const openSiteName = sisterSites.find((site) => site.id === "open")!.name;

type Shared = Pick<VariantProps, "edition" | "budget" | "mandates">;
type WithContext = Pick<VariantProps, "context">;

const focusRing =
  "rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Money and mandates of a programme unit (same rules as n3-chapters). */
function useFunding(
  unit: ProgrammeUnit,
  budget: Shared["budget"],
  mandates: Shared["mandates"],
) {
  return useMemo(() => {
    const funding = unitFunding(budget, mandates, unit.results);
    const link = openBudgetLink(budget, funding.money.nodeIds);
    const section = unit.section?.number;
    return {
      money: funding.money,
      link,
      scopes: funding.mandates.scopes,
      unmatched: funding.mandates.unmatched,
      fallback: section ? sectionMandatesHref(mandates, section) : null,
    };
  }, [unit, budget, mandates]);
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-xs font-semibold tracking-[0.14em] text-foreground/65 uppercase">
      {children}
    </h3>
  );
}

export type AreaTotal = {
  /** The money of the programme's budget section (sectionShareBase). */
  money: MoneyData;
  /** What the money is, after "of the $X": "spent in Section 9,
   * Economic and social affairs". */
  phrase: string;
  /** The chapter's headline names peacekeeping (not in this money). */
  peacekeeping: boolean;
};

function Money({
  unit,
  edition,
  budget,
  mandates,
  areaTotal,
  unitMoney,
  office,
  noMoney,
}: {
  unit: ProgrammeUnit;
  /** Words for a programme without its own figure (from the tile). */
  noMoney: string;
  areaTotal: AreaTotal | null;
  unitMoney: MoneyData | null;
  office: OfficeMoney | null;
} & Shared) {
  const funding = useFunding(unit, budget, mandates);
  const year = edition - 2;
  // The programme's own figure; else the WHOLE office (all budget lines,
  // all funding sources), said as such (E5); else the words from the tile
  // (whole budget section, or no reported spending).
  const whole = officeTotal(budget, unit.entity.id);
  const forOffice = !unitMoney && Boolean(whole);
  const shown = unitMoney ?? whole;
  const parts = shown
    ? [
        { key: "regular_budget" as const, usd: shown.regular, chf: 0 },
        { key: "other_assessed" as const, usd: shown.otherAssessed, chf: 0 },
        {
          key: "extrabudgetary" as const,
          usd: shown.voluntary,
          chf: shown.chf,
        },
      ].filter((part) => part.usd > 0 || part.chf > 0)
    : [];
  const sum = parts.reduce((total, part) => total + part.usd, 0);
  const share =
    unitMoney &&
    areaTotal &&
    !unitMoney.chf &&
    !areaTotal.money.chf &&
    areaTotal.money.usd > 0
      ? (unitMoney.usd / areaTotal.money.usd) * 100
      : null;
  return (
    <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <Label>
          <span className="inline-flex items-center gap-1.5">
            <Landmark aria-hidden="true" className="size-3.5" />
            {moneyWords("all", year)}
          </span>
        </Label>
        {!shown ? (
          <p className="mt-3 text-base text-foreground/80">{noMoney}</p>
        ) : (
          <>
            {forOffice && (
              <p className="mt-2 text-sm font-medium text-foreground/80">
                {noMoneyPhrase.officeOnly.replace(/^./, (first) =>
                  first.toUpperCase(),
                )}{" "}
                ({entityLabel(unit.entity)})
              </p>
            )}
            <p className="mt-2 text-4xl font-light tracking-tight tabular-nums">
              <MoneyFigure money={shown} />
            </p>
            {share !== null && areaTotal && (
              <p className="mt-1 text-sm text-foreground/75">
                {share < 0.1
                  ? "Less than 0.1%"
                  : `${Math.round(share * 10) / 10}%`}{" "}
                of the{" "}
                <span className="font-semibold tabular-nums">
                  {formatMoneyOn(areaTotal.money)}
                </span>{" "}
                {areaTotal.phrase}
              </p>
            )}
            {unitMoney && office?.rest && (
              <p className="mt-1 text-sm text-foreground/75">
                {entityLabel(unit.entity)} also reports{" "}
                <span className="font-semibold tabular-nums">
                  {formatMoneyOn(office.rest)}
                </span>{" "}
                not split by programme
                {whole && (
                  <>
                    {" "}
                    (whole office:{" "}
                    <span className="tabular-nums">{formatMoneyOn(whole)}</span>
                    )
                  </>
                )}
                .
              </p>
            )}
            {areaTotal?.peacekeeping && (
              <p className="mt-1 text-sm text-foreground/75">
                {peacekeepingNote}
              </p>
            )}
            {parts.length > 0 && (
              <>
                {sum > 0 && (
                  <div
                    className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-muted"
                    role="img"
                    aria-label={moneySplit(shown)}
                  >
                    {parts.map((part) => (
                      <span
                        key={part.key}
                        style={{
                          width: `${(part.usd / sum) * 100}%`,
                          background: fundingSources[part.key].color,
                        }}
                      />
                    ))}
                  </div>
                )}
                <ul className="mt-3 space-y-1 text-sm">
                  {parts.map((part) => (
                    <li
                      key={part.key}
                      className="flex items-center gap-2"
                      title={fundingSources[part.key].explanation}
                    >
                      <span
                        aria-hidden="true"
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ background: fundingSources[part.key].color }}
                      />
                      <span className="flex-1 text-foreground/80">
                        {fundingSources[part.key].label}
                      </span>
                      <span className="tabular-nums">
                        {formatMoney(part.usd, part.chf)}
                      </span>
                    </li>
                  ))}
                </ul>
                {unit.entity.id === "itc" && (
                  <p className="mt-2 text-xs text-foreground/65">{chfNote}</p>
                )}
              </>
            )}
            <a
              href={funding.link.href}
              target="_blank"
              rel="noreferrer"
              className={`mt-4 inline-flex items-center gap-1 text-sm font-medium text-un-blue-text hover:underline hover:underline-offset-4 ${focusRing}`}
            >
              {/* The link opens the expenditure view of Open UN, which
                  shows the same "2025 expenditure" figures (C5). */}
              Open on {openSiteName}
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
          </>
        )}
      </section>
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <Label>
          <span className="inline-flex items-center gap-1.5">
            <ScrollText aria-hidden="true" className="size-3.5" />
            Mandates
          </span>
        </Label>
        {funding.scopes.length === 1 && !funding.unmatched ? (
          <>
            {funding.scopes[0].count > 0 && (
              <>
                <p className="mt-2 text-4xl font-bold tracking-tight tabular-nums">
                  {funding.scopes[0].count.toLocaleString("en")}
                </p>
                <p className="text-sm text-muted-foreground">
                  {funding.scopes[0].count === 1 ? "mandate" : "mandates"}
                </p>
              </>
            )}
            <a
              href={funding.scopes[0].href}
              target="_blank"
              rel="noreferrer"
              className={`mt-4 inline-flex items-center gap-1 text-sm font-medium text-un-blue-text hover:underline hover:underline-offset-4 ${focusRing}`}
            >
              See them on mandates.un.org
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
          </>
        ) : funding.scopes.length > 0 ? (
          <ul className="mt-3 space-y-2 text-sm">
            {funding.scopes.map((scope) => (
              <li key={scope.href}>
                <a
                  href={scope.href}
                  target="_blank"
                  rel="noreferrer"
                  className={`flex items-baseline gap-2 hover:text-un-blue-text ${focusRing}`}
                >
                  <span className="min-w-0 flex-1 truncate" title={scope.label}>
                    {scope.label}
                  </span>
                  {scope.count > 0 && (
                    <span className="font-semibold tabular-nums">
                      {scope.count.toLocaleString("en")}
                    </span>
                  )}
                  <ArrowUpRight
                    aria-hidden="true"
                    className="size-3.5 shrink-0"
                  />
                </a>
              </li>
            ))}
          </ul>
        ) : funding.fallback ? (
          <a
            href={funding.fallback}
            target="_blank"
            rel="noreferrer"
            className={`mt-3 inline-flex items-center gap-1 text-sm font-medium text-un-blue-text hover:underline hover:underline-offset-4 ${focusRing}`}
          >
            Mandates of budget section {unit.section?.number}
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </a>
        ) : (
          <p className="mt-3 text-lg text-muted-foreground">Not available</p>
        )}
      </section>
    </div>
  );
}

/** Loading or failure line of the budget texts (objective, strategy). */
function TextState({ failed, retry }: { failed?: boolean; retry: () => void }) {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      {failed ? (
        <>
          The budget text could not be loaded.{" "}
          <button
            type="button"
            className={`underline underline-offset-4 ${focusRing}`}
            onClick={retry}
          >
            Try again
          </button>
        </>
      ) : (
        "Loading the budget text…"
      )}
    </p>
  );
}

/** The overview of a whole office (the overall orientation of its budget
 * section, before the subprogrammes), in full as in the budget, for the
 * panels of its subprogrammes and the budget section level. Nothing when
 * the budget has no such text. */
export function OfficeOverview({
  entityId,
  label,
  query,
  className,
}: {
  entityId: string;
  /** Heading above the text; none when null. */
  label: ReactNode;
  query?: string | null;
  className?: string;
}) {
  const file = useEntityFile(entityId);
  if (!file.entity) return file.failed ? <TextState {...file} /> : null;
  return (
    <OfficeOverviewText
      entity={file.entity}
      label={label}
      query={query}
      className={className}
    />
  );
}

function OfficeOverviewText({
  entity,
  label,
  query,
  className,
}: {
  entity: BudgetEntity;
  label: ReactNode;
  query?: string | null;
  className?: string;
}) {
  const contents = unitContents(entity);
  const objectives = sourceGroups(contents, "objectives");
  const strategy = sourceGroups(contents, "strategy");
  if (!objectives.length && !strategy.length) return null;
  return (
    <section className={className}>
      {label && <Label>{label}</Label>}
      <div className={label ? "mt-3 space-y-3" : "space-y-3"}>
        <SourceText groups={objectives} query={query} />
        <SourceText groups={strategy} query={query} />
      </div>
    </section>
  );
}

/** Links to the shared programme page (mandates, resources and results in
 * one place) of this subprogramme and of its entity. */
function ProgrammePageLinks({ unit }: { unit: ProgrammeUnit }) {
  const own = programmePageHref(unit.entity.id, unit.subprogrammeId);
  const entity = unit.subprogrammeId ? programmePageHref(unit.entity.id) : null;
  if (!own && !entity) return null;
  const link = `inline-flex items-center gap-1 text-sm font-medium text-un-blue-text hover:underline hover:underline-offset-4 ${focusRing}`;
  return (
    <p className="flex flex-wrap gap-x-6 gap-y-2">
      {own && (
        <Link href={own} className={link}>
          <Src kind="agent" from="ProgrammePanel.tsx (round 8)">
            Full programme page
          </Src>
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      )}
      {entity && (
        <Link href={entity} className={link}>
          <Src kind="agent" from="ProgrammePanel.tsx (round 8)">
            All subprogrammes of {entityLabel(unit.entity)}
          </Src>
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      )}
    </p>
  );
}

type ProgrammePanelProps = {
  story: Story;
  unit: ProgrammeUnit | null;
  /** Results that pass the current filter (all when unfiltered). */
  matched: ExplorerResult[] | null;
  onClose: () => void;
  /** Back to the list the panel was opened from. */
  onBack?: () => void;
  backLabel?: string;
  /** The budget path above this programme (D4). */
  trail?: ReactNode;
  returnFocus?: ReturnFocus;
  areaTotal: AreaTotal | null;
  unitMoney: MoneyData | null;
  office: OfficeMoney | null;
  noMoney: string;
  /** The free-text search: its words are marked on the result cards and
   * in the budget texts. */
  query?: string | null;
} & Shared &
  WithContext;

/** Everything about one programme unit: the only place in this view with
 * objective, strategy, office, money and mandates. The objective and
 * strategy are the budget's own texts in full (no summary). */
export function ProgrammePanel(props: ProgrammePanelProps) {
  return props.unit ? (
    <ProgrammePanelBody {...props} unit={props.unit} />
  ) : null;
}

function ProgrammePanelBody({
  story,
  unit,
  matched,
  onClose,
  onBack,
  backLabel = "All results",
  trail,
  returnFocus,
  areaTotal,
  unitMoney,
  office,
  noMoney,
  edition,
  budget,
  mandates,
  context,
  query,
}: ProgrammePanelProps & { unit: ProgrammeUnit }) {
  const openResult = useOpenResult();
  // The budget texts of the unit, in full, from the office's budget file.
  const file = useEntityFile(unit.entity.id);
  const acronym = entityLabel(unit.entity);
  // Ranked results first, unless a search is set (src/lib/editorial-order.ts).
  const ordered = achievementOrder(matched ?? unit.results);
  const results = rankingApplies({ query: query ?? "" })
    ? rankedFirst(ordered)
    : ordered;
  const contents = file.entity
    ? unitContents(file.entity, unit.subprogrammeId)
    : [];
  const objectives = sourceGroups(contents, "objectives");
  const strategy = sourceGroups(contents, "strategy");
  return (
    <Drawer
      open
      onClose={onClose}
      onBack={onBack}
      backLabel={backLabel}
      trail={trail}
      returnFocus={returnFocus}
      eyebrow={story.title}
      title={unitDisplayName(unit)}
      color={story.color}
      subtitle={
        <p>
          {unit.subprogrammeId && unit.number !== undefined && (
            <span>Subprogramme {unit.number} of the </span>
          )}
          {unit.entity.name}
          {acronym !== unit.entity.name && (
            <span className="font-semibold"> · {acronym}</span>
          )}
        </p>
      }
    >
      <div className="space-y-10">
        {!file.entity && <TextState {...file} />}
        {objectives.length > 0 && (
          <section>
            <Label>
              {objectives.length > 1 || objectives[0].paragraphs.length > 1
                ? "Objectives"
                : "Objective"}
            </Label>
            <SourceText
              key={unit.key}
              groups={objectives}
              query={query}
              lead
              className="mt-3"
            />
          </section>
        )}
        <Money
          areaTotal={areaTotal}
          unitMoney={unitMoney}
          office={office}
          noMoney={noMoney}
          unit={unit}
          edition={edition}
          budget={budget}
          mandates={mandates}
        />
        <ProgrammePageLinks unit={unit} />
        {strategy.length > 0 && (
          <section>
            <Label>How it works</Label>
            <SourceText
              key={unit.key}
              groups={strategy}
              query={query}
              className="mt-3"
            />
          </section>
        )}
        {unit.subprogrammeId && file.entity && (
          <OfficeOverviewText
            key={unit.key}
            entity={file.entity}
            label={`About ${acronym}`}
            query={query}
          />
        )}
        <section>
          <Label>
            {results.length === unit.results.length
              ? resultCountText(results.length)
              : `${results.length.toLocaleString("en")} of ${resultCountText(unit.results.length)} match`}
          </Label>
          <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {results.map((result) => (
              <li
                key={result.id}
                data-nav-key={`result:${result.id}`}
                className={resultRowCell}
              >
                <ResultCard
                  result={result}
                  context={context}
                  edition={edition}
                  onOpen={openResult}
                  showProgramme={false}
                  note={query ? searchMatch(result, query).note : null}
                  query={query}
                />
              </li>
            ))}
          </ul>
        </section>
        <OfficeEvaluations
          key={`evaluations-${unit.entity.id}`}
          entityId={unit.entity.id}
          label={`Evaluations · ${acronym}`}
        />
        <p
          className="rounded-2xl p-4 text-sm text-foreground/75"
          style={{ background: tint(story.color, 10) }}
        >
          Money and mandates belong to the whole programme, not to single
          results.
        </p>
      </div>
    </Drawer>
  );
}
