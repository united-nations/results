"use client";

import { useMemo, type ReactNode } from "react";
import { resultCountText } from "@/lib/result-counts";
import type { ExplorerResult } from "@/lib/result-explorer";
import { openBudgetLink } from "@/lib/secretariat-budget";
import { sisterSites } from "@/components/look/sites";
import type { PanelShare } from "@/components/look/SidePanel";
import {
  PanelFact,
  PanelFacts,
  PanelLink,
  PanelLinks,
  PanelMeta,
  PanelReadMore,
  PanelSection,
  PanelSections,
  PanelText,
  SourceMark,
} from "@/components/look/PanelKit";
import {
  moneySplit,
  MoneyFigure,
  officeOnlyPhrase,
  officeTotal,
  peacekeepingNote,
  type Money as MoneyData,
} from "../shared/money";
import {
  officeMandates,
  sectionMandatesHref,
  type MandateScope,
} from "@/lib/secretariat-mandates";
import type { VariantProps } from "../types";
import { entityLabel, unitFunding, type ProgrammeUnit } from "../shared/units";
import { Drawer, type ReturnFocus } from "./Drawer";
import { entityNoun } from "@/lib/entity-noun";
import { useOpenResult } from "./ResultNav";
import {
  isTechnicalCooperation,
  searchMatch,
  technicalCooperationLabel,
  unitDisplayName,
  type Story,
} from "./model";
import { achievedCount, achievementOrder } from "../shared/card";
import { ResultLink } from "../shared/card/ResultLink";
import styles from "../shared/card/card.module.css";
import budgetStyles from "./budget.module.css";
import { areaShortName, areaStyle, areaColor } from "@/components/look/area";
import { rankedFirst, rankingApplies } from "@/lib/editorial-order";
import type { BudgetEntity } from "@/lib/programme-budget";
import { useEntityFile, unitContents } from "../shared/card/entity-file";
import { SourceText, sourceTextMark } from "../shared/card/SourceText";
import { OfficeEvaluations, OfficeEvaluationsPointer } from "./Evaluations";
import { programmeExpenditure } from "./programme-expenditure";
import { sourceGroups, type SourceGroup } from "../shared/card/text";

/** Name of the site that the money link opens (same as ProgrammePage). */
export const openSiteName = sisterSites.find(
  (site) => site.id === "open",
)!.name;
/** Name of the site that the mandates link opens. */
export const mandatesSiteName = sisterSites.find(
  (site) => site.id === "mandates",
)!.name;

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

/** "26 mandates" / "1 mandate". */
export function mandateCount(count: number) {
  return `${count.toLocaleString("en")} ${count === 1 ? "mandate" : "mandates"}`;
}

/** One mandates fact: the count and the link to the list on
 * mandates.un.org. */
export function MandatesFact({
  label,
  scope,
}: {
  label: ReactNode;
  scope: MandateScope;
}) {
  return (
    <PanelFact
      label={label}
      value={scope.count.toLocaleString("en")}
      href={scope.href}
      site={mandatesSiteName}
    />
  );
}

/** The facts row of a programme (r11, owner 10 Dec 2026): the 2025
 * expenditure (the amount and the link to Open UN; no share of a section
 * or office anywhere) and the mandates. A subprogramme for which the
 * budget prints no mandate list of its own shows the list of its office,
 * said plainly ("The budget lists mandates for DPPA as a whole"). No
 * boxes. The result count is the hint of the results section. Nothing
 * that is there only for money (owner, 18 Dec 2026): no line for a
 * programme without a figure, no office money "not split by programme". */
function Facts({
  unit,
  edition,
  budget,
  mandates,
  unitMoney,
  peacekeeping,
}: {
  unit: ProgrammeUnit;
  unitMoney: MoneyData | null;
  /** The chapter's headline names peacekeeping (not in this money). */
  peacekeeping: boolean;
} & Shared) {
  const funding = useFunding(unit, budget, mandates);
  const year = edition - 2;
  const whole = officeTotal(budget, unit.entity.id);
  const expenditure = programmeExpenditure(unit, unitMoney, whole);
  const forOffice = expenditure?.forOffice ?? false;
  const shown = expenditure?.money ?? null;
  const acronym = entityLabel(unit.entity);
  // Section 23: the office's technical cooperation line is the figure;
  // the whole office (all its budget lines) is the context.
  const cooperation = Boolean(unitMoney) && isTechnicalCooperation(unit);
  const single =
    funding.scopes.length === 1 && !funding.unmatched
      ? funding.scopes[0]
      : null;
  // No mandate list of the subprogramme's own (A/81/6 prints sub-lists
  // only for some subprogrammes; 37 have none): the office's list.
  let officeScope: MandateScope | null = null;
  if (single && single.count === 0) {
    if (!unit.section)
      throw new Error(`Programme unit ${unit.key} has no budget section`);
    const scopes = officeMandates(
      mandates,
      unit.section.number,
      unit.entity.id,
    );
    // None for the office either (ICJ, the resident coordinator system:
    // the registry lists 0 documents): no mandates fact.
    officeScope = scopes.find((scope) => scope.count > 0) ?? null;
  }
  // A count of 0 is not shown: not all entities list their mandates in the
  // programme budget, so 0 does not mean "no mandates" (owner, 18 Dec 2026).
  const listed = funding.scopes.filter((scope) => scope.count > 0);
  // The notes of the figure, behind one mark beside its label (V1 #15).
  const notes = [
    cooperation &&
      `${acronym}'s component of budget section 23, Regular programme of technical cooperation (regular budget). It is not included in ${acronym}'s own expenditure below.`,
    shown && `${moneySplit(shown)}.`,
    peacekeeping && peacekeepingNote,
  ].filter((note): note is string => Boolean(note));
  return (
    <div>
      <PanelFacts className={styles.programmeFacts}>
        {shown && (
          <PanelFact
            label={
              forOffice
                ? `Expenditure in ${year}, all sources, ${officeOnlyPhrase(entityNoun(unit.entity))} (${acronym})`
                : cooperation
                  ? `Expenditure in ${year}, ${technicalCooperationLabel.long}`
                  : `Expenditure in ${year}, all sources`
            }
            value={<MoneyFigure money={shown} />}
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
            // The expenditure view of Open UN shows the same "2025
            // expenditure" figures (C5).
            href={funding.link.href}
            site={openSiteName}
          />
        )}
        {cooperation && whole && (
          <PanelFact
            label={`Expenditure in ${year}, all sources, ${acronym} without its budget section 23 component`}
            value={<MoneyFigure money={whole} />}
          />
        )}
        {single && single.count > 0 && (
          <MandatesFact label="Mandates" scope={single} />
        )}
        {officeScope && (
          <MandatesFact
            label={`The budget lists mandates for ${acronym} as a whole`}
            scope={officeScope}
          />
        )}
      </PanelFacts>
      {!single && listed.length > 0 && (
        <>
          <PanelMeta>Mandates the budget lists</PanelMeta>
          <PanelLinks label="Mandates the budget lists">
            {listed.map((scope) => (
              <PanelLink
                key={scope.href}
                href={scope.href}
                external
                description={mandateCount(scope.count)}
              >
                {scope.label}
              </PanelLink>
            ))}
          </PanelLinks>
        </>
      )}
      {funding.scopes.length === 0 && funding.fallback && (
        <>
          <PanelMeta>Mandates the budget lists</PanelMeta>
          <PanelLinks label="Mandates the budget lists">
            <PanelLink href={funding.fallback} external>
              Mandates of budget section {unit.section?.number}
            </PanelLink>
          </PanelLinks>
        </>
      )}
    </div>
  );
}

/** Loading or failure line of the budget texts (objective, strategy). */
export function TextState({
  failed,
  retry,
}: {
  failed?: boolean;
  retry: () => void;
}) {
  return (
    <p role="status" className={styles.panelSmall}>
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

/** A long budget text in the one "Read more" of the panels: clipped to 4
 * lines over 400 characters; open when a search word is inside, so every
 * mark shows. The citations stay with the text (SourceText, not
 * collapsible itself). */
function LongText({
  groups,
  query,
}: {
  groups: SourceGroup[];
  query?: string | null;
}) {
  const text = groups.flatMap((group) => group.paragraphs).join(" ");
  const words = (query ?? "")
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word.length > 1);
  const lower = text.toLowerCase();
  return (
    <PanelReadMore
      length={text.length}
      reveal={words.some((word) => lower.includes(word))}
      revealKey={query ?? ""}
    >
      <PanelText>
        <SourceText
          groups={groups}
          query={query}
          collapsible={false}
          cite={groups.length === 1 ? "none" : "inline"}
        />
      </PanelText>
    </PanelReadMore>
  );
}

/** "What does it do?": the office's "Mandates and background" as printed
 * (paragraph numbers left out; citation and "Show original" with them).
 * Long texts start clipped ("Read more"). Nothing when the budget
 * prints none for the office (no placeholder). */
export function OfficeBackground({
  entity,
  query,
}: {
  entity: BudgetEntity;
  query?: string | null;
}) {
  const groups: SourceGroup[] = (entity.mandatesAndBackground ?? []).map(
    (part) => ({
      title: null,
      paragraphs: [part.text],
      source: part.source,
      symbol: part.symbol,
      origin: part.blocks,
    }),
  );
  if (!groups.length) return null;
  return (
    <PanelSection
      question="What does it do?"
      source={sourceTextMark(groups, "Source of the mandates and background")}
    >
      <LongText groups={groups} query={query} />
    </PanelSection>
  );
}

/** "What does it aim for, and how?": the objective and the strategy of a
 * programme unit together (the strategy is the "how" of the objective),
 * at the body size, after the results. Long texts start clipped. */
function Aims({
  contents,
  query,
  question = "What does it aim for, and how?",
}: {
  contents: ReturnType<typeof unitContents>;
  query?: string | null;
  question?: string;
}) {
  const groups = [
    ...sourceGroups(contents, "objectives"),
    ...sourceGroups(contents, "strategy"),
  ];
  if (!groups.length) return null;
  return (
    <PanelSection
      question={question}
      source={sourceTextMark(groups, "Source of the objective and strategy")}
    >
      <LongText groups={groups} query={query} />
    </PanelSection>
  );
}

/** "How does it work?" on the office panel: the office's own objective
 * and strategy (its "Overall orientation" after "Mandates and
 * background"; DPPA paras 3.I.3–3.I.10). */
export function OfficeAims({
  entity,
  query,
}: {
  entity: BudgetEntity;
  query?: string | null;
}) {
  return (
    <Aims
      contents={unitContents(entity)}
      query={query}
      question="How does it work?"
    />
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
  unitMoney: MoneyData | null;
  /** The chapter's headline names peacekeeping (said beside the money). */
  peacekeeping?: boolean;
  /** Opens the office panel of this unit's office ("Who runs it?"). Absent
   * when the unit is the office itself (an office without subprogrammes):
   * its panel then holds the office texts and evaluations. */
  onOpenOffice?: () => void;
  /** "Copy link" of the panel. */
  share?: PanelShare;
  /** The free-text search: its words are marked on the result cards and
   * in the budget texts. */
  query?: string | null;
} & Shared &
  WithContext;

/** Everything about one programme unit (r11 order): money and mandates,
 * what it achieved, what it aims for and how (objective and strategy, the
 * budget's own texts), who runs it and its evaluations. Office texts stand
 * only on the office panel (a subprogramme links to it), except for an
 * office without subprogrammes, whose panel this is. */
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
  backLabel = "Back",
  trail,
  returnFocus,
  unitMoney,
  peacekeeping = false,
  onOpenOffice,
  share,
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
  const isOffice = !onOpenOffice;
  return (
    <Drawer
      programme
      // The area of work: context above the title; the path is the
      // budget's (owner, 21 Dec 2026).
      eyebrow={areaShortName(story.name, context)}
      open
      onClose={onClose}
      onBack={onBack}
      backLabel={backLabel}
      trail={trail}
      returnFocus={returnFocus}
      share={share}
      title={unitDisplayName(unit)}
      color={areaColor(story.name, context)}
      subtitle={
        unit.subprogrammeId ? (
          <p>
            {unit.entity.name}
            {acronym !== unit.entity.name && ` (${acronym})`}
          </p>
        ) : acronym !== unitDisplayName(unit) ? (
          <p>{acronym}</p>
        ) : undefined
      }
    >
      <div className={styles.panel} style={areaStyle(story.name, context)}>
        <PanelSections className={styles.resultSections}>
          {!file.entity && <TextState {...file} />}
          <Facts
            unitMoney={unitMoney}
            peacekeeping={peacekeeping}
            unit={unit}
            edition={edition}
            budget={budget}
            mandates={mandates}
          />
          <PanelSection
            id="programme-results"
            question="Selected results"
            hint={
              results.length === unit.results.length
                ? `${resultCountText(results.length)} · ${achievedCount(results).toLocaleString("en")} achieved in ${edition - 2}`
                : `${results.length.toLocaleString("en")} of ${resultCountText(unit.results.length)} match`
            }
          >
            {/* "Selected" (plan of 15 Dec 2026, §3.3): the budget reports
              about 4 results per programme, not all its work. */}
            <p className={`${styles.panelSmall} ${budgetStyles.listNote}`}>
              {unit.subprogrammeId
                ? "The programme budget reports a few results for each subprogramme."
                : `The programme budget reports a few results for each ${entityNoun(unit.entity)}.`}
            </p>
            <ul className={styles.related}>
              {results.map((result) => (
                <li key={result.id} data-nav-key={`result:${result.id}`}>
                  <ResultLink
                    result={result}
                    onOpen={openResult}
                    note={query ? searchMatch(result, query).note : null}
                    query={query}
                  />
                </li>
              ))}
            </ul>
          </PanelSection>
          {isOffice && file.entity && (
            <OfficeBackground
              key={`background-${unit.key}`}
              entity={file.entity}
              query={query}
            />
          )}
          <Aims key={`aims-${unit.key}`} contents={contents} query={query} />
          {onOpenOffice && (
            <PanelSection question="Who runs it?">
              <PanelText>
                <p>
                  {/* "Programme" for the reader; the budget path keeps
                      "Subprogramme N" (owner, 18 Dec 2026). */}
                  Run by the {unit.entity.name}.
                </p>
              </PanelText>
              <PanelLinks>
                <PanelLink onClick={onOpenOffice}>About {acronym}</PanelLink>
              </PanelLinks>
            </PanelSection>
          )}
          {onOpenOffice ? (
            <OfficeEvaluationsPointer
              key={`evaluations-${unit.entity.id}`}
              entityId={unit.entity.id}
              office={acronym}
              onOpenOffice={onOpenOffice}
            />
          ) : (
            <OfficeEvaluations
              key={`evaluations-${unit.entity.id}`}
              entityId={unit.entity.id}
              noun={entityNoun(unit.entity)}
            />
          )}
        </PanelSections>
      </div>
    </Drawer>
  );
}
