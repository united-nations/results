"use client";

import { useMemo, type ReactNode } from "react";
import { resultCountText } from "@/lib/result-counts";
import type { ExplorerResult } from "@/lib/result-explorer";
import { openBudgetLink } from "@/lib/secretariat-budget";
import { sisterSites } from "@/components/look/sites";
import {
  PanelDisclosure,
  PanelFact,
  PanelFacts,
  PanelLink,
  PanelLinks,
  PanelMeta,
  PanelSection,
  PanelSections,
  PanelText,
  SourceMark,
} from "@/components/look/PanelKit";
import {
  formatMoneyOn,
  moneySplit,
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
import { searchMatch, unitDisplayName, type Story } from "./model";
import {
  ResultCard,
  achievedCount,
  achievementOrder,
  resultRowCell,
} from "../shared/card";
import { rankedFirst, rankingApplies } from "@/lib/editorial-order";
import type { BudgetEntity } from "@/lib/programme-budget";
import { useEntityFile, unitContents } from "../shared/card/entity-file";
import { SourceText, sourceTextMark } from "../shared/card/SourceText";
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

export type AreaTotal = {
  /** The money of the programme's budget section (sectionShareBase). */
  money: MoneyData;
  /** What the money is, after "of the $X": "expenditure of Section 9,
   * Economic and social affairs". */
  phrase: string;
  /** The chapter's headline names peacekeeping (not in this money). */
  peacekeeping: boolean;
};

/** The facts row of a programme (r10 kit, R1 #14 and #18): 2025
 * expenditure (with its share of the section, the office rest, and the
 * link to Open UN; no funding section of its own) and the mandates. No
 * boxes. The result count is the hint of the results section. */
function Facts({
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
  // (whole budget section, or no reported expenditure).
  const whole = officeTotal(budget, unit.entity.id);
  const forOffice = !unitMoney && Boolean(whole);
  const shown = unitMoney ?? whole;
  const share =
    unitMoney &&
    areaTotal &&
    !unitMoney.chf &&
    !areaTotal.money.chf &&
    areaTotal.money.usd > 0
      ? (unitMoney.usd / areaTotal.money.usd) * 100
      : null;
  const single =
    funding.scopes.length === 1 && !funding.unmatched
      ? funding.scopes[0]
      : null;
  // The share stays visible; the other notes of the figure are behind
  // one mark beside its label (V1 #15).
  const shareNote =
    share !== null && areaTotal
      ? `${share < 0.1 ? "Less than 0.1%" : `${Math.round(share * 10) / 10}%`} of the ${formatMoneyOn(areaTotal.money)} ${areaTotal.phrase}.`
      : null;
  const notes = [
    unitMoney &&
      office?.rest &&
      `${entityLabel(unit.entity)} also reports ${formatMoneyOn(office.rest)} not split by programme${whole ? ` (whole office: ${formatMoneyOn(whole)})` : ""}.`,
    shown && `${moneySplit(shown)}.`,
    areaTotal?.peacekeeping && peacekeepingNote,
  ].filter((note): note is string => Boolean(note));
  return (
    <div>
      <PanelFacts>
        <PanelFact
          label={
            forOffice
              ? `Expenditure in ${year}, all sources, ${noMoneyPhrase.officeOnly} (${entityLabel(unit.entity)})`
              : `Expenditure in ${year}, all sources`
          }
          value={shown ? <MoneyFigure money={shown} /> : noMoney}
          source={
            notes.length > 0 ? (
              <SourceMark label="About this figure">
                {notes.map((note) => (
                  <span key={note} className="block">
                    {note}
                  </span>
                ))}
              </SourceMark>
            ) : undefined
          }
          link={
            shown ? (
              // The expenditure view of Open UN shows the same "2025
              // expenditure" figures (C5).
              <PanelLink href={funding.link.href} external>
                Open on {openSiteName}
              </PanelLink>
            ) : undefined
          }
        />
        {single && single.count > 0 && (
          <PanelFact
            label={single.count === 1 ? "mandate" : "mandates"}
            value={single.count.toLocaleString("en")}
            link={
              <PanelLink href={single.href} external>
                See them on mandates.un.org
              </PanelLink>
            }
          />
        )}
      </PanelFacts>
      {shareNote && <PanelMeta>{shareNote}</PanelMeta>}
      {single && single.count === 0 && (
        <PanelLinks label="Mandates">
          <PanelLink href={single.href} external>
            See the mandates on mandates.un.org
          </PanelLink>
        </PanelLinks>
      )}
      {!single && funding.scopes.length > 0 && (
        <PanelLinks label="Mandates">
          {funding.scopes.map((scope) => (
            <PanelLink
              key={scope.href}
              href={scope.href}
              external
              description={
                scope.count > 0
                  ? `${scope.count.toLocaleString("en")} ${scope.count === 1 ? "mandate" : "mandates"}`
                  : undefined
              }
            >
              {scope.label}
            </PanelLink>
          ))}
        </PanelLinks>
      )}
      {funding.scopes.length === 0 && funding.fallback && (
        <PanelLinks label="Mandates">
          <PanelLink href={funding.fallback} external>
            Mandates of budget section {unit.section?.number}
          </PanelLink>
        </PanelLinks>
      )}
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
 * panels of its subprogrammes and the budget section level: a closed
 * panel section (r10 kit) with `question` as its heading. Nothing when
 * the budget has no such text. */
export function OfficeOverview({
  entityId,
  question,
  query,
}: {
  entityId: string;
  question: string;
  query?: string | null;
}) {
  const file = useEntityFile(entityId);
  if (!file.entity) return file.failed ? <TextState {...file} /> : null;
  return (
    <OfficeOverviewText
      entity={file.entity}
      question={question}
      query={query}
    />
  );
}

function OfficeOverviewText({
  entity,
  question,
  query,
}: {
  entity: BudgetEntity;
  question: string;
  query?: string | null;
}) {
  const contents = unitContents(entity);
  const objectives = sourceGroups(contents, "objectives");
  const strategy = sourceGroups(contents, "strategy");
  if (!objectives.length && !strategy.length) return null;
  return (
    <PanelDisclosure question={question}>
      <PanelText>
        <SourceText groups={objectives} query={query} collapsible={false} />
        <SourceText groups={strategy} query={query} collapsible={false} />
      </PanelText>
    </PanelDisclosure>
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
      <PanelSections>
        {!file.entity && <TextState {...file} />}
        <Facts
          areaTotal={areaTotal}
          unitMoney={unitMoney}
          office={office}
          noMoney={noMoney}
          unit={unit}
          edition={edition}
          budget={budget}
          mandates={mandates}
        />
        {objectives.length > 0 && (
          <PanelSection
            question="What does it aim to achieve?"
            source={sourceTextMark(objectives, "Source of the objective")}
          >
            <SourceText
              key={unit.key}
              groups={objectives}
              query={query}
              lead
              cite={objectives.length === 1 ? "none" : "inline"}
            />
          </PanelSection>
        )}
        <PanelSection
          id="programme-results"
          question="What did it achieve?"
          hint={
            results.length === unit.results.length
              ? `${resultCountText(results.length)} · ${achievedCount(results).toLocaleString("en")} achieved in ${edition - 2}`
              : `${results.length.toLocaleString("en")} of ${resultCountText(unit.results.length)} match`
          }
        >
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
        </PanelSection>
        {strategy.length > 0 && (
          <PanelSection
            question="How does it work?"
            source={sourceTextMark(strategy, "Source of the strategy")}
          >
            <PanelText>
              <SourceText
                key={unit.key}
                groups={strategy}
                query={query}
                cite={strategy.length === 1 ? "none" : "inline"}
              />
            </PanelText>
          </PanelSection>
        )}
        {unit.subprogrammeId && file.entity && (
          <OfficeOverviewText
            key={unit.key}
            entity={file.entity}
            question={`About ${acronym}`}
            query={query}
          />
        )}
        <OfficeEvaluations
          key={`evaluations-${unit.entity.id}`}
          entityId={unit.entity.id}
        />
      </PanelSections>
    </Drawer>
  );
}
