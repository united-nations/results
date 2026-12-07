"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronRight,
  CircleDashed,
  Globe,
  MapPin,
} from "lucide-react";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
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
import { Eyebrow, Pill } from "@/components/look/primitives";
import { SidePanel } from "@/components/look/SidePanel";
import {
  achievementLabel,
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
import { highlightParts, relatedResults } from "./text";
import { WorldDots } from "./WorldDots";
import { resultWhere } from "./world";
import styles from "./card.module.css";

/** Related results shown before "Show all". */
const relatedShown = 5;

/** A result text longer than this (characters) starts collapsed to a few
 * lines with "Read more"; a shorter one shows in full. (Built data, 7 Dec
 * 2026: the top quarter of the result texts, about 220 of 951, is longer
 * than 1,400 characters; the clip shows about 500.) */
export const narrativeCollapseAt = 1400;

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

/** The result narrative as body copy, with the search words marked and
 * `source` (the source icon) after its last words. A text longer than
 * `narrativeCollapseAt` starts clipped to about six lines, with "Read
 * more" (aria-expanded) under it and the source icon after that button
 * (the clip would hide it); a search word in the text opens it, so every
 * mark shows. Keyed per result by the caller (each starts collapsed). */
function Narrative({
  text,
  query,
  source,
}: {
  text: string;
  query?: string | null;
  source?: ReactNode;
}) {
  const id = useId();
  const search = query?.trim() ?? "";
  const long = text.length > narrativeCollapseAt;
  const match =
    !!search && highlightParts(text, search).some((part) => part.match);
  // The reader's choice, for the search it was made with.
  const [choice, setChoice] = useState<{
    query: string;
    open: boolean;
  } | null>(null);
  const open = choice?.query === search ? choice.open : match;
  const collapsed = long && !open;
  const blocks = formatBudgetText([text]);
  const last = blocks.length - 1;
  const trailing = (index: number) =>
    !collapsed && index === last ? source : null;
  return (
    <>
      <div
        id={id}
        className={styles.panelProse}
        data-collapsed={collapsed || undefined}
      >
        {blocks.map((block, index) =>
          block.kind === "list" ? (
            <ul key={index}>
              {block.items.map((item, at) => {
                const end = at === block.items.length - 1;
                const children = item.children.length;
                return (
                  <li key={at}>
                    <Highlight text={item.text} query={query} />
                    {end && !children && trailing(index)}
                    {children > 0 && (
                      <ul>
                        {item.children.map((child, at) => (
                          <li key={at}>
                            <Highlight text={child} query={query} />
                            {end && at === children - 1 && trailing(index)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : block.kind === "heading" ? (
            <p key={index} className="font-semibold text-foreground">
              <Highlight text={formatBudgetHeading(block.text)} query={query} />
              {trailing(index)}
            </p>
          ) : (
            <p key={index}>
              <Highlight text={block.text} query={query} />
              {trailing(index)}
            </p>
          ),
        )}
      </div>
      {long && (
        <div className={styles.sourceActions}>
          <button
            type="button"
            className={styles.readMore}
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setChoice({ query: search, open: !open })}
          >
            {open ? "Show less" : "Read more"}
            <ChevronDown
              aria-hidden
              className={open ? "size-4 rotate-180" : "size-4"}
            />
          </button>
          {collapsed && source}
        </div>
      )}
    </>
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
        // On the Results page in the Stories view (the view that reads
        // ?programme=, n6-stories/panel-url.ts): keep its other parameters
        // (filters); the result key goes (it would win over the
        // programme). Any other page or view: the plain link (Stories is
        // the default view).
        const here = new URL(window.location.href);
        const view = here.searchParams.get("view");
        if (
          here.pathname !== new URL(href, here).pathname ||
          (view !== null && view !== "n6-stories")
        )
          return;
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

/** Section 23: what the result contributes to, as the budget prints it
 * in the result heading, with a link to each result it names (on this
 * site) and the printed heading in "Show original". */
function Contribution({
  result,
  record,
  edition,
  onOpenResultId,
}: {
  result: ExplorerResult;
  record?: BudgetResult;
  edition: number;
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
  return (
    <section className={styles.panelSection} aria-label="Technical cooperation">
      <p className={styles.panelSmall}>
        {cooperation.lead} · contributes to:
        {citation && heading && (
          <SourceCitation
            citation={citation}
            original={heading.map((block) => ({
              role: block.role,
              raw: block.raw,
            }))}
          />
        )}
      </p>
      <ul className={styles.panelStatement}>
        {cooperation.targets.map((target) => (
          <li key={`${target.printed}-${target.id}`}>
            {onOpenResultId ? (
              <button
                type="button"
                className="text-start font-medium text-[var(--color-un-blue-text)] underline underline-offset-4"
                onClick={() => onOpenResultId(target.id)}
              >
                {target.resultTitle}
              </button>
            ) : (
              <a
                href={`?result=${target.id}`}
                className="font-medium text-[var(--color-un-blue-text)] underline underline-offset-4"
                onClick={(event) => {
                  // Keep the other parameters of the page (view=, filters):
                  // the href alone would drop them.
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
                  url.searchParams.set("result", target.id);
                  window.location.assign(url);
                }}
              >
                {target.resultTitle}
              </a>
            )}{" "}
            <span className="text-muted-foreground">
              ({target.label}, subprogramme {target.subprogramme}
              {target.component !== undefined &&
                `, component ${target.component}`}
              , A/{edition - 1946}/6 (Sect. {target.section}))
            </span>
          </li>
        ))}
      </ul>
    </section>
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
            <a
              href={budgetDocumentHref(record.symbol, note.paragraphPage)}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-4"
            >
              p. {note.paragraphPage}
            </a>
            ; {note.figure},{" "}
            <a
              href={budgetDocumentHref(record.symbol, note.figurePage)}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-4"
            >
              p. {note.figurePage}
            </a>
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

/** The source icon of the key figure or statement (after its label or
 * its last line): the printed figure or table, with "Show original" (for
 * a figure, also the values as printed; a table, so never inside a
 * <p>). */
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
  programme,
  context,
  edition,
  query,
  onOpen,
  expanded,
  onExpandedChange,
}: {
  results: ExplorerResult[];
  programme: string;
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
    <section className={styles.panelSection} aria-labelledby="related-title">
      <Eyebrow id="related-title" as="div">
        More from {programme}
      </Eyebrow>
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
    </section>
  );
}

/** Side panel with the full result, in reading order: header (area,
 * title, status, a link to its programme); the key figure or statement;
 * the result text of the budget as body copy (long texts behind "Read
 * more"); for whom and where; the measures and figures of the budget with
 * the source link; then the other results of the same subprogramme. The
 * programme's own texts (objective, strategy) are in the programme panel,
 * not here (owner, 7 Dec 2026). No boxes inside the panel: sections are
 * divided by space and thin rules.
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
  // The source icon of a key statement, after its last line.
  const statementSource =
    highlight?.kind === "statement" && budget.record ? (
      <HighlightSource highlight={highlight} record={budget.record} />
    ) : null;
  const hasDetails =
    !!budget.record &&
    (budget.record.measures.length > 0 ||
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
    body.current?.closest('[role="dialog"]')?.scrollTo({ top: 0 });
    body.current?.focus({ preventScroll: true });
  }, [result.id]);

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
      meta={
        <span className={styles.panelHeaderMeta}>
          {status.note && (
            <Pill
              tone="outline"
              icon={CircleDashed}
              className={styles.pillOnTint}
            >
              {status.note}
            </Pill>
          )}
          <ProgrammeLink
            result={result}
            name={programme.name}
            acronym={programme.acronym}
            onOpen={onOpenProgramme}
          />
        </span>
      }
    >
      <div ref={body} tabIndex={-1} className={styles.panel}>
        {trail && <div className={styles.panelTrail}>{trail}</div>}

        {(highlight || titles.also.length > 0) && (
          <section
            className={styles.panelLead}
            aria-label={
              highlight?.kind === "figure" ? "Key figure" : "Key statement"
            }
          >
            {highlight && achievementLabel(result) && (
              <Eyebrow>{achievementLabel(result)}</Eyebrow>
            )}
            {highlight?.kind === "figure" && (
              <FigureSummary
                figure={highlight}
                edition={edition}
                size="lg"
                detail
                query={query}
                source={
                  budget.record && (
                    <HighlightSource
                      highlight={highlight}
                      record={budget.record}
                    />
                  )
                }
              />
            )}
            {highlight?.kind === "statement" && (
              <>
                <Eyebrow>{statementLead(highlight)}</Eyebrow>
                <ul className={styles.panelStatement}>
                  {highlight.text.split("\n").map((line, index, lines) => (
                    <li key={line}>
                      <Highlight text={line} query={query} />
                      {!highlight.otherRows?.length &&
                        !highlight.target &&
                        index === lines.length - 1 &&
                        statementSource}
                    </li>
                  ))}
                </ul>
                {/* A table with two data rows: each row of the same
                    year as its own list, never joined (B3). */}
                {highlight.otherRows?.map((other, row, rows) => (
                  <ul
                    key={other.row}
                    className={styles.panelStatement}
                    aria-label={`Row ${other.row} of ${highlight.source}`}
                  >
                    {other.text.split("\n").map((line, index, lines) => (
                      <li key={line}>
                        <Highlight text={line} query={query} />
                        {!highlight.target &&
                          row === rows.length - 1 &&
                          index === lines.length - 1 &&
                          statementSource}
                      </li>
                    ))}
                  </ul>
                ))}
                {highlight.target && (
                  <>
                    <Eyebrow>
                      {statementLead({ ...highlight.target, type: "planned" })}
                    </Eyebrow>
                    <ul className={styles.panelStatement} data-planned>
                      {highlight.target.text
                        .split("\n")
                        .map((line, index, lines) => (
                          <li key={line}>
                            <Highlight text={line} query={query} />
                            {index === lines.length - 1 && statementSource}
                          </li>
                        ))}
                    </ul>
                  </>
                )}
              </>
            )}
            {titles.also.length > 0 && (
              // One budget record for several results (Section 23): the
              // text below covers all of them.
              <p className={styles.panelSmall}>
                The budget reports this result in one text with:{" "}
                {titles.also.map(formatBudgetHeading).join("; ")}.
              </p>
            )}
            {highlight && budget.record && shownAbove.has(highlight.source) && (
              <HighlightNotes highlight={highlight} record={budget.record} />
            )}
            {result.verdict && (
              // The budget's own words on the planned target (D4), from
              // the result text below (its citation covers them).
              <p className={styles.panelSmall}>
                The budget text says: “{result.verdict}”
              </p>
            )}
            <SourceNotes record={budget.record} />
          </section>
        )}

        <Contribution
          result={result}
          record={budget.record}
          edition={edition}
          onOpenResultId={onOpenResultId}
        />

        <section aria-label="Result text" className="space-y-3">
          {budget.record?.part && (
            // The printed part of the budget the text stands in: for a
            // "Proposed programme plan for 2027" result the text is the
            // plan, even where a 2025 value leads the panel (D1).
            <Eyebrow as="div">{budget.record.part.heading}</Eyebrow>
          )}
          {budget.record ? (
            budget.record.narrative ? (
              <Narrative
                key={result.id}
                text={budget.record.narrative}
                query={query}
                source={<SourceCitation {...narrativeSource(budget.record)} />}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                No narrative text was extracted for this result; see the budget
                document.
              </p>
            )
          ) : (
            <LoadState {...budget} />
          )}
        </section>

        {(result.beneficiaries.length > 0 || where) && (
          <dl className={styles.facts}>
            {result.beneficiaries.length > 0 && (
              <div>
                <dt>For whom</dt>
                <dd>
                  <ul className={styles.panelWho}>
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
                </dd>
              </div>
            )}
            {where && (
              <div className={styles.factWide}>
                <dt>Where</dt>
                <dd>
                  {where.kind === "global" ? (
                    // A world map with every dot lit says nothing.
                    <span className={styles.globalBadge}>
                      <span aria-hidden className={styles.globalIcon}>
                        <Globe />
                      </span>
                      <span>
                        <span className="block font-medium">Global</span>
                        <span className="block text-sm text-muted-foreground">
                          Tagged as global coverage
                        </span>
                      </span>
                    </span>
                  ) : (
                    <>
                      <span className="flex items-center gap-1.5 font-medium">
                        <MapPin
                          aria-hidden
                          className="size-4 flex-none text-[var(--area-ink)]"
                        />
                        {where.label}
                      </span>
                      <WorldDots
                        where={where}
                        crop
                        className={styles.panelMap}
                      />
                      {where.codes.length > 2 && (
                        <p className="text-sm text-muted-foreground">
                          {where.names.join("; ")}
                        </p>
                      )}
                    </>
                  )}
                </dd>
              </div>
            )}
          </dl>
        )}
        {(result.beneficiaries.length > 0 || where) && (
          // "For whom" and "Where" are not budget text (C4, D6).
          <p className={styles.tagSource}>
            Tags: separate classification, not in the budget
          </p>
        )}

        <section className={styles.panelSection} aria-label="Budget source">
          <Eyebrow as="div">In the budget document</Eyebrow>
          {hasDetails && budget.record && (
            <div className={styles.panelDetails}>
              <BudgetResultDetails
                result={{ ...budget.record, narrative: "" }}
                edition={edition}
                citations
                skipFigures={shownAbove}
              />
            </div>
          )}
          {/* The page that holds the result's own text (C1). */}
          <ExternalLink
            href={result.reference.source}
            className="inline-block text-sm font-medium text-[var(--color-un-blue-text)] underline underline-offset-4"
          >
            Open the budget document
            {budget.record?.page !== undefined &&
              ` at page ${budget.record.page}`}
          </ExternalLink>
        </section>

        {others.length > 0 && onOpenResult && (
          <RelatedResults
            key={result.id}
            results={others}
            programme={programme.name}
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
      </div>
    </SidePanel>
  );
}
