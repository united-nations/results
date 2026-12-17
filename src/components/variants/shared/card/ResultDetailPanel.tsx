"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { ChevronDown, ChevronRight, CircleDashed } from "lucide-react";
import {
  BudgetResultDetails,
  PrintedValues,
} from "@/components/BudgetResultDetails";
import { overviewResultEntries } from "@/lib/budget-overview";
import {
  budgetDocumentHref,
  instrumentSource,
  narrativeSource,
  type BudgetCitation,
} from "@/lib/budget-citation";
import {
  highlightCoversFigure,
  type ResultHighlight,
} from "@/lib/result-highlight";
import type { BudgetResult } from "@/lib/programme-budget";
import { formatBudgetHeading, formatBudgetText } from "@/lib/budget-text";
import { figureTimeSeries } from "@/lib/budget-time-series";
import type { ExplorerResult } from "@/lib/result-explorer";
import {
  programmeUnitKey,
  type SecretariatContext,
} from "@/lib/secretariat-context";
import { withBasePath } from "@/lib/paths";
import { areaColor, areaShortName, areaStyle } from "@/components/look/area";
import {
  beneficiaryIcon,
  beneficiaryLabel,
} from "@/components/look/beneficiary";
import {
  PanelLink,
  PanelLinks,
  PanelMeta,
  PanelPlace,
  PanelReadMore,
  PanelSection,
  PanelSections,
  PanelSourceLink,
} from "@/components/look/PanelKit";
import { Pill } from "@/components/look/primitives";
import { SidePanel } from "@/components/look/SidePanel";
import {
  achievementLabel,
  planMark,
  achievementOrder,
  resultProgramme,
  resultStatus,
  resultTitles,
  statementLead,
  technicalCooperation,
} from "./describe";
import { FigureSummary, figureSummaryChart } from "./FigureChart";
import { Highlight } from "./Highlight";
import { useEntityFile } from "./entity-file";
import { ResultCard } from "./ResultCard";
import { SourceCitation } from "./SourceCitation";
import { TargetBar } from "./TargetBar";
import { highlightParts, relatedResults } from "./text";
import { WorldDots } from "./WorldDots";
import { resultWhere } from "./world";
import { resultShareUrl } from "./share";
import styles from "./card.module.css";

/** Related results shown before "Show all". */
const relatedShown = 5;

/** The budget record of the result (narrative, measures, figures), loaded
 * from the entity file on demand like the site's other result panels. */
function useBudgetRecord(result: ExplorerResult) {
  const { entity, loaded, failed, retry } = useEntityFile(
    result.reference.entity,
  );
  const record = entity
    ? overviewResultEntries(entity).find(
        (entry) => entry.summary.id === result.id,
      )?.result
    : undefined;
  return { record, loaded, failed, retry };
}

function LoadState({
  failed,
  loaded,
  retry,
}: {
  failed?: boolean;
  loaded: boolean;
  retry: () => void;
}) {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      {failed ? (
        <>
          The budget text could not be loaded.{" "}
          <button
            type="button"
            className="underline underline-offset-4"
            onClick={retry}
          >
            Try again
          </button>
        </>
      ) : loaded ? (
        "The budget text of this result was not found."
      ) : (
        "Loading the budget text…"
      )}
    </p>
  );
}

/** The result narrative as body copy (16/1.5), with the search words
 * marked. Its source is the mark beside the section heading (r10 kit).
 * A long text starts clipped to 4 lines with the panel "Read more"
 * (PanelReadMore, r11); a search word in the text opens it, so every
 * mark shows. Keyed per result by the caller (each starts clipped). The
 * "Progress towards the objective … below" paragraph is not in the data
 * (the import drops it, r11). */
function Narrative({ text, query }: { text: string; query?: string | null }) {
  const search = query?.trim() ?? "";
  const match =
    !!search && highlightParts(text, search).some((part) => part.match);
  const blocks = formatBudgetText([text]);
  return (
    <PanelReadMore length={text.length} reveal={match} revealKey={search}>
      <div className={styles.panelProse}>
        {blocks.map((block, index) =>
          block.kind === "list" ? (
            <ul key={index}>
              {block.items.map((item, at) => (
                <li key={at}>
                  <Highlight text={item.text} query={query} />
                  {item.children.length > 0 && (
                    <ul>
                      {item.children.map((child, at) => (
                        <li key={at}>
                          <Highlight text={child} query={query} />
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          ) : block.kind === "heading" ? (
            <p key={index} className="font-semibold text-foreground">
              <Highlight text={formatBudgetHeading(block.text)} query={query} />
            </p>
          ) : (
            <p key={index}>
              <Highlight text={block.text} query={query} />
            </p>
          ),
        )}
      </div>
    </PanelReadMore>
  );
}

/** The programme of the result, as a link: it opens the programme in the
 * side panel (`onOpen`), where the reader finds its texts and all its
 * results. Without `onOpen`: a link to the Results page with
 * `?programme=` (a full page load; on the Results page itself the other
 * parameters stay). */
function ProgrammeLink({
  result,
  name,
  acronym,
  onOpen,
}: {
  result: ExplorerResult;
  name: string;
  acronym: string | null;
  onOpen?: (level: { kind: "unit"; key: string }) => void;
}) {
  const key = programmeUnitKey(result);
  const content = (
    <>
      <span className={styles.programmeLinkLead}>Programme:</span>{" "}
      <span className={styles.programmeLinkName}>
        {name}
        {acronym && ` (${acronym})`}
      </span>
      <ChevronRight aria-hidden className={styles.programmeLinkIcon} />
    </>
  );
  if (onOpen)
    return (
      <button
        type="button"
        className={styles.programmeLink}
        onClick={() => onOpen({ kind: "unit", key })}
      >
        {content}
      </button>
    );
  const href = withBasePath(
    `/secretariat/results/?programme=${encodeURIComponent(key)}`,
  );
  return (
    <a
      href={href}
      className={styles.programmeLink}
      onClick={(event) => {
        if (
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        // On the Results page (its one view reads ?programme=,
        // n6-stories/panel-url.ts): keep its other parameters (filters);
        // the result key goes (it would win over the programme). Any
        // other page: the plain link.
        const here = new URL(window.location.href);
        if (here.pathname !== new URL(href, here).pathname) return;
        event.preventDefault();
        here.searchParams.delete("result");
        here.searchParams.set("programme", key);
        window.location.assign(here);
      }}
    >
      {content}
    </a>
  );
}

/** Section 23: "What does it contribute to?", as the budget prints it in
 * the result heading, with a link to each result it names (on this site;
 * no inline citation) and the printed heading in "Show original" (the
 * mark beside the question). Nothing for other results. */
function Contribution({
  id,
  result,
  record,
  onOpenResultId,
}: {
  id: string;
  result: ExplorerResult;
  record?: BudgetResult;
  onOpenResultId?: (id: string) => void;
}) {
  const cooperation = technicalCooperation(result);
  if (!cooperation) return null;
  const heading = record?.blocks.filter(
    (block) => block.role === "result_heading",
  );
  const pages = [
    ...new Set(
      (heading ?? [])
        .map((block) => block.page)
        .filter((page): page is number => page !== null),
    ),
  ];
  const citation: BudgetCitation | null = record
    ? {
        symbol: record.symbol,
        locator: "result heading",
        pages,
        ...(pages.length ? {} : { missReason: "not found" }),
      }
    : null;
  const keepParams = (id: string) => (event: MouseEvent) => {
    // Keep the other parameters of the page (filters): the href
    // alone would drop them.
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    const url = new URL(window.location.href);
    url.searchParams.set("result", id);
    window.location.assign(url);
  };
  return (
    <PanelSection
      id={id}
      question="What does it contribute to?"
      hint={cooperation.lead}
      source={
        citation && heading ? (
          <SourceCitation
            citation={citation}
            original={heading.map((block) => ({
              role: block.role,
              raw: block.raw,
            }))}
            variant="mark"
            label="Source of the result heading"
          />
        ) : null
      }
    >
      <PanelLinks label="Results it contributes to">
        {cooperation.targets.map((target) =>
          onOpenResultId ? (
            <PanelLink
              key={`${target.printed}-${target.id}`}
              onClick={() => onOpenResultId(target.id)}
            >
              {target.resultTitle}
            </PanelLink>
          ) : (
            <PanelLink
              key={`${target.printed}-${target.id}`}
              href={`?result=${target.id}`}
              onClick={keepParams(target.id)}
            >
              {target.resultTitle}
            </PanelLink>
          ),
        )}
      </PanelLinks>
    </PanelSection>
  );
}

/** A reviewed note where the budget's chart and text disagree (Figure
 * 17.II): both values stay as printed; the note names the paragraph and
 * the figure, each linked to its page. */
function SourceNotes({ record }: { record?: BudgetResult }) {
  if (!record?.sourceNotes?.length) return null;
  return (
    <>
      {record.sourceNotes.map((note) => (
        <div
          key={`${note.figure}-${note.paragraph}`}
          role="note"
          className={styles.panelSmall}
        >
          <p>
            <span className="font-semibold text-foreground">
              Note on the source:
            </span>{" "}
            {note.text}
          </p>
          <p>
            {record.symbol}, para. {note.paragraph},{" "}
            <PanelSourceLink
              href={budgetDocumentHref(record.symbol, note.paragraphPage)}
              label={`p. ${note.paragraphPage}`}
              srName={`${record.symbol}, para. ${note.paragraph}, page ${note.paragraphPage}`}
            />
            ; {note.figure},{" "}
            <PanelSourceLink
              href={budgetDocumentHref(record.symbol, note.figurePage)}
              label={`p. ${note.figurePage}`}
              srName={`${record.symbol}, ${note.figure}, page ${note.figurePage}`}
            />
          </p>
        </div>
      ))}
    </>
  );
}

/** The printed figure or table the key figure or statement comes from. */
function highlightInstrument(highlight: ResultHighlight, record: BudgetResult) {
  const instrument =
    highlight.kind === "figure"
      ? record.figures.find((figure) => figure.label === highlight.source)
      : record.tables.find((table) => table.label === highlight.source);
  if (!instrument)
    throw new Error(
      `No ${highlight.source} in ${record.symbol}: ${record.title}`,
    );
  return instrument;
}

/** The source mark of the key figure or statement, beside the section
 * heading: the printed figure or table, with "Show original" (for a
 * figure, also the values as printed). */
function HighlightSource({
  highlight,
  record,
}: {
  highlight: ResultHighlight;
  record: BudgetResult;
}) {
  const instrument = highlightInstrument(highlight, record);
  return (
    <SourceCitation
      {...instrumentSource(record, instrument)}
      variant="mark"
      label={`Source of the key ${highlight.kind === "figure" ? "figure" : "statement"}`}
      extra={
        "series" in instrument ? (
          <PrintedValues figure={instrument} />
        ) : undefined
      }
    />
  );
}

/** The printed notes of the key figure (it is not drawn again below,
 * where they would show). */
function HighlightNotes({
  highlight,
  record,
}: {
  highlight: ResultHighlight;
  record: BudgetResult;
}) {
  const { notes } = highlightInstrument(highlight, record);
  if (!notes) return null;
  return (
    <div className={styles.panelSmall}>
      {notes.split(" | ").map((note) => (
        <p key={note}>{note}</p>
      ))}
    </div>
  );
}

/** Other results of the same subprogramme as compact result cards (the
 * same card as on the page, size "sm"); a card opens that result in this
 * panel. The first few, then "Show all". */
function RelatedResults({
  results,
  context,
  edition,
  query,
  onOpen,
  expanded,
  onExpandedChange,
}: {
  results: ExplorerResult[];
  context: SecretariatContext;
  edition: number;
  query?: string | null;
  onOpen: (result: ExplorerResult) => void;
  /** "Show all" is on (kept by the panel per result, so Back to this
   * result finds the card it left from). */
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
}) {
  const all = expanded;
  const shown = all ? results : results.slice(0, relatedShown);
  return (
    <PanelSection
      question="What else does this programme achieve?"
      hint={`${results.length} more ${results.length === 1 ? "result" : "results"}`}
    >
      <ul className={styles.related}>
        {shown.map((result) => (
          <li
            key={result.id}
            data-nav-key={`result:${result.id}`}
            className={styles.rowCell}
          >
            <ResultCard
              result={result}
              context={context}
              edition={edition}
              size="sm"
              showProgramme={false}
              query={query}
              onOpen={onOpen}
            />
          </li>
        ))}
      </ul>
      {results.length > relatedShown && (
        <button
          type="button"
          className={styles.readMore}
          aria-expanded={all}
          onClick={() => onExpandedChange(!all)}
        >
          {all ? "Show fewer" : `Show all ${results.length} results`}
          <ChevronDown
            aria-hidden
            className={all ? "size-4 rotate-180" : "size-4"}
          />
        </button>
      )}
    </PanelSection>
  );
}

/** The key statement of a result (a table value in words): each line at
 * body size (r11: no lead size); the year lead ("2025", "Target 2027")
 * is the first words of the first line, not a heading. A plan line is in
 * 80% ink. */
function Statement({
  lead,
  text,
  query,
  planned = false,
  label,
}: {
  lead: string;
  text: string;
  query?: string | null;
  planned?: boolean;
  label?: string;
}) {
  return (
    <ul
      className={styles.panelStatement}
      data-planned={planned || undefined}
      aria-label={label}
    >
      {text.split("\n").map((line, index) => (
        <li key={line}>
          {index === 0 && (
            <span className={styles.statementLead}>{lead}: </span>
          )}
          <Highlight text={line} query={query} />
        </li>
      ))}
    </ul>
  );
}

/** "Who benefits, and where?" (r11): the text on the left – "For:" with
 * the groups inline, "Where:" with the place label and, for more than
 * two places, their names in the same line – and a small map on the
 * right (PanelPlace). Global or no places: no map. */
function WhoAndWhere({
  result,
  where,
}: {
  result: ExplorerResult;
  where: ReturnType<typeof resultWhere>;
}) {
  const text = (
    <div className={styles.panelWhoText}>
      {result.beneficiaries.length > 0 && (
        <div className={styles.panelWhoLine}>
          <span className={styles.panelWhoLead}>For:</span>{" "}
          <ul className={styles.panelWho} aria-label="For whom">
            {result.beneficiaries.map((group) => {
              const Icon = beneficiaryIcon(group);
              return (
                <li key={group} title={group}>
                  <Icon aria-hidden />
                  {beneficiaryLabel(group)}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {where && (
        <p className={styles.panelWhoLine}>
          <span className={styles.panelWhoLead}>Where:</span>{" "}
          {where.kind === "global" ? "Global" : where.label}
          {where.kind === "places" && where.codes.length > 2 && (
            <> – {where.names.join(", ")}</>
          )}
        </p>
      )}
    </div>
  );
  if (!where || where.kind === "global") return text;
  return (
    <PanelPlace
      map={<WorldDots where={where} crop className={styles.panelMap} />}
    >
      {text}
    </PanelPlace>
  );
}

/** The years that the measures and figures below the key figure show,
 * as a hint ("2023–2027"); null for one year or none. */
function yearSpan(
  record: BudgetResult,
  edition: number,
  skipFigures: ReadonlySet<string>,
  skipTables: ReadonlySet<string>,
) {
  const years = [
    ...record.measures
      .filter((measure) => !skipTables.has(measure.table))
      .map((measure) => measure.year),
    ...record.figures
      .filter((figure) => !skipFigures.has(figure.label))
      .flatMap((figure) =>
        (figureTimeSeries(figure, edition - 2) ?? []).flatMap((series) =>
          series.points.map((point) => point.year),
        ),
      ),
  ];
  if (!years.length) return null;
  const first = Math.min(...years);
  const last = Math.max(...years);
  return first === last ? null : `${first}–${last}`;
}

/** Side panel with the full result (r11), in reading order:
 * header (area line, title; programme link, budget document, status;
 * copy link and close); "What was achieved in 2025?" – the key figure or
 * statement with the target bar; "How has it changed over the years?" –
 * the other figures and measures, always open, 2025 marked; "What
 * happened in 2025?" – the result text of the budget (long texts behind
 * "Read more"); "Who benefits, and where?" – text left, map right; for
 * Section 23, "What does it contribute to?"; then the other results of
 * the same subprogramme. The programme's own texts (objective, strategy)
 * are in the programme panel, not here (owner, 7 Dec 2026). No boxes
 * inside the panel: sections are divided by space and thin rules.
 *
 * Controlled: pass `open` and `onOpenChange`. On close, focus returns to
 * the element that had it when the panel opened (pass `onCloseAutoFocus`
 * to change that). `trail` (e.g. the budget path Budget › Part › Section ›
 * Subprogramme as a <nav>) shows first, under the header. `query` marks
 * the search words. `related` (results of the same programme unit; the
 * result itself is left out) with `onOpenResult` shows the "More from"
 * list at the bottom. `onOpenProgramme` opens the programme of the result
 * in the side panel; without it, the programme link loads the Results
 * page with `?programme=`. */
/** The year the key figure stands for, as the chart prints it: a school
 * year stays "2024/25" (Figure 26.IX), never the 2024.5 the series use. */
function highlightPeriod(highlight: ResultHighlight) {
  if (highlight.kind !== "figure") return String(highlight.year);
  const point = [...highlight.actual, ...highlight.planned].find(
    (entry) => entry.year === highlight.year,
  );
  return point?.period ?? String(highlight.year);
}

export function ResultDetailPanel({
  result,
  context,
  edition,
  open,
  onOpenChange,
  onCloseAutoFocus,
  trail,
  query,
  related,
  onOpenResult,
  onOpenResultId,
  onOpenProgramme,
}: {
  result: ExplorerResult;
  context: SecretariatContext;
  edition: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus?: (event: Event) => void;
  /** Shown at the top of the body, above the figure and the facts. */
  trail?: ReactNode;
  /** The free-text search; its words are marked. */
  query?: string | null;
  /** Results to pick the related ones from (same programme unit). */
  related?: readonly ExplorerResult[];
  /** Opens another result in this panel (for the related list). */
  onOpenResult?: (result: ExplorerResult) => void;
  /** Opens a result by its id in this panel (the result a Section 23
   * result contributes to); without it, a `?result=` link. */
  onOpenResultId?: (id: string) => void;
  /** Opens the programme of the result in the side panel: called with
   * its programme unit (the key of programmeUnitKey). */
  onOpenProgramme?: (level: { kind: "unit"; key: string }) => void;
}) {
  const status = resultStatus(result, edition);
  const programme = resultProgramme(result, context);
  const where = resultWhere(result.locations, context);
  const highlight = result.highlight;
  const titles = resultTitles(result);
  const budget = useBudgetRecord(result);
  const others =
    related && onOpenResult
      ? achievementOrder(relatedResults(result, related))
      : [];
  const baseId = `result-${useId().replace(/:/g, "")}`;
  // The figure the panel already draws as its key figure (every series
  // of it, as a chart) is not drawn again below (its source shows with
  // the key figure).
  const shownAbove = new Set(
    budget.record &&
      highlight?.kind === "figure" &&
      figureSummaryChart(highlight, edition)
      ? budget.record.figures
          .filter((figure) =>
            highlightCoversFigure(highlight, figure, edition - 2),
          )
          .map((figure) => figure.label)
      : [],
  );
  // The table of a key statement is not shown again below when the
  // statement shows every value of it (the years of the statement and of
  // its target); a table with other years stays.
  const tablesAbove = new Set<string>();
  if (highlight?.kind === "statement" && budget.record) {
    const years = new Set([highlight.year, highlight.target?.year]);
    const cells = budget.record.measures.filter(
      (measure) => measure.table === highlight.source,
    );
    if (cells.length && cells.every((measure) => years.has(measure.year)))
      tablesAbove.add(highlight.source);
  }
  const plan = planMark(budget.record?.part?.kind, edition);
  const hasDetails =
    !!budget.record &&
    (budget.record.measures.some(
      (measure) => !tablesAbove.has(measure.table),
    ) ||
      budget.record.figures.some((figure) => !shownAbove.has(figure.label)));

  // The panel stays mounted when it moves to another result: start the
  // new one at the top, with focus in the panel (not on a removed row).
  // Results whose related list shows all: kept while the panel moves from
  // result to result, so Back returns to a card after the first few.
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const body = useRef<HTMLDivElement>(null);
  const shownId = useRef(result.id);
  useEffect(() => {
    if (shownId.current === result.id) return;
    shownId.current = result.id;
    // The shell (the dialog) is the one scroller of the panel.
    body.current?.closest('[role="dialog"]')?.scrollTo({ top: 0 });
    body.current?.focus({ preventScroll: true });
  }, [result.id]);

  const achieved = status.achieved;
  const year = result.achievement?.year ?? edition - 2;

  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      onCloseAutoFocus={onCloseAutoFocus}
      color={areaColor(result.priority, context)}
      style={areaStyle(result.priority, context)}
      eyebrow={areaShortName(result.priority, context)}
      title={
        <Highlight text={formatBudgetHeading(titles.title)} query={query} />
      }
      closeLabel="Close result"
      share={{
        label: "Copy link to this result",
        url: () => resultShareUrl(result.id, window.location),
      }}
      meta={
        <span className={styles.panelHeaderMeta}>
          <ProgrammeLink
            result={result}
            name={programme.name}
            acronym={programme.acronym}
            onOpen={onOpenProgramme}
          />
          {/* The page that holds the result's own text (C1), as
              mandates.un.org "View PDF". */}
          <PanelSourceLink
            href={result.reference.source}
            label="Budget document"
            srName="Budget document of this result"
          />
          {status.note && (
            <Pill tone="outline" icon={CircleDashed}>
              {status.note}
            </Pill>
          )}
        </span>
      }
    >
      <div ref={body} tabIndex={-1} className={styles.panel}>
        {trail && <div className={styles.panelTrail}>{trail}</div>}

        <PanelSections>
          {highlight && (
            <PanelSection
              id={`${baseId}-key`}
              question={
                (
                  highlight.kind === "figure"
                    ? highlight.valueType === "actual"
                    : highlight.type === "actual"
                )
                  ? `What was achieved in ${highlightPeriod(highlight)}?`
                  : `What is planned for ${highlightPeriod(highlight)}?`
              }
              // The question names the year: the hint says only what the
              // value is (D1).
              hint={achievementLabel(result) ? "performance measure" : null}
              source={
                budget.record ? (
                  <HighlightSource
                    highlight={highlight}
                    record={budget.record}
                  />
                ) : null
              }
            >
              <div className={styles.panelLead}>
                {highlight.kind === "figure" && (
                  <FigureSummary
                    figure={highlight}
                    edition={edition}
                    size="lg"
                    detail
                    query={query}
                  />
                )}
                {highlight.kind === "statement" && (
                  <>
                    <Statement
                      lead={statementLead(highlight)}
                      text={highlight.text}
                      query={query}
                    />
                    {/* A table with two data rows: each row of the same
                        year as its own list, never joined (B3). */}
                    {highlight.otherRows?.map((other) => (
                      <Statement
                        key={other.row}
                        lead={statementLead(highlight)}
                        text={other.text}
                        query={query}
                        label={`Row ${other.row} of ${highlight.source}`}
                      />
                    ))}
                    {highlight.target && (
                      <Statement
                        lead={statementLead({
                          ...highlight.target,
                          type: "planned",
                        })}
                        text={highlight.target.text}
                        query={query}
                        planned
                      />
                    )}
                  </>
                )}
                {result.progress && (
                  // The budget's own verdict on the planned target (D4):
                  // label and printed figures, no quote (T2; the citation
                  // above covers them), and the target bar where the guards
                  // allow it (r10).
                  <TargetBar
                    progress={result.progress}
                    labelled
                    valueShown={highlight.kind === "figure"}
                    shownYear={highlight.year}
                  />
                )}
                {budget.record && shownAbove.has(highlight.source) && (
                  <HighlightNotes
                    highlight={highlight}
                    record={budget.record}
                  />
                )}
                <SourceNotes record={budget.record} />
              </div>
            </PanelSection>
          )}

          {hasDetails && budget.record && (
            // The timelines and figures: the core of the result, high in
            // the panel and never behind a disclosure (owner, 10 Dec 2026).
            <PanelSection
              id={`${baseId}-measures`}
              question="How has it changed over the years?"
              hint={yearSpan(budget.record, edition, shownAbove, tablesAbove)}
            >
              <div className={styles.panelDetails}>
                {!highlight && result.progress && (
                  // No key figure (Figure 17.II: chart and text disagree):
                  // the budget's verdict and its bar from the text stay.
                  <TargetBar progress={result.progress} labelled />
                )}
                <BudgetResultDetails
                  result={{ ...budget.record, narrative: "" }}
                  edition={edition}
                  citations
                  panel
                  skipFigures={shownAbove}
                  skipTables={tablesAbove}
                />
                {!highlight && <SourceNotes record={budget.record} />}
              </div>
            </PanelSection>
          )}

          <PanelSection
            id={`${baseId}-text`}
            question={
              plan || !achieved
                ? `What is the plan for ${edition}?`
                : `What happened in ${year}?`
            }
            source={
              budget.record?.narrative ? (
                <SourceCitation
                  {...narrativeSource(budget.record)}
                  variant="mark"
                  label="Source of the result text"
                />
              ) : null
            }
          >
            {titles.also.length > 0 && (
              // One budget record for several results (Section 23): the
              // text covers all of them.
              <PanelMeta className="mb-3">
                The budget reports this result in one text with:{" "}
                {titles.also.map(formatBudgetHeading).join("; ")}.
              </PanelMeta>
            )}
            {budget.record ? (
              budget.record.narrative ? (
                <Narrative
                  key={result.id}
                  text={budget.record.narrative}
                  query={query}
                />
              ) : (
                <PanelMeta>
                  No narrative text was extracted for this result; see the
                  budget document.
                </PanelMeta>
              )
            ) : (
              <LoadState {...budget} />
            )}
          </PanelSection>

          {(result.beneficiaries.length > 0 || where) && (
            <PanelSection
              id={`${baseId}-who`}
              question={
                result.beneficiaries.length > 0 && where
                  ? "Who benefits, and where?"
                  : where
                    ? "Where?"
                    : "Who benefits?"
              }
            >
              <WhoAndWhere result={result} where={where} />
            </PanelSection>
          )}

          <Contribution
            id={`${baseId}-contributes`}
            result={result}
            record={budget.record}
            onOpenResultId={onOpenResultId}
          />

          {others.length > 0 && onOpenResult && (
            <RelatedResults
              key={result.id}
              results={others}
              context={context}
              edition={edition}
              query={query}
              onOpen={onOpenResult}
              expanded={expanded.has(result.id)}
              onExpandedChange={(next) =>
                setExpanded((value) => {
                  const changed = new Set(value);
                  if (next) changed.add(result.id);
                  else changed.delete(result.id);
                  return changed;
                })
              }
            />
          )}
        </PanelSections>
      </div>
    </SidePanel>
  );
}
