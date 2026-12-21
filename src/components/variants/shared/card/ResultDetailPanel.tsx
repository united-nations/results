"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronRight, CircleDashed } from "lucide-react";
import { overviewResultEntries } from "@/lib/budget-overview";
import { budgetDocumentHref } from "@/lib/budget-citation";
import {
  resultDetailBlocks,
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
import { entityNoun } from "@/lib/entity-noun";
import { areaColor, areaShortName, areaStyle } from "@/components/look/area";
import { beneficiaryLabel } from "@/components/look/beneficiary";
import {
  PanelLink,
  PanelLinks,
  PanelMeta,
  PanelReadMore,
  PanelSection,
  PanelSections,
  PanelSourceLink,
  readMoreAt,
} from "@/components/look/PanelKit";
import { Pill } from "@/components/look/primitives";
import { SidePanel } from "@/components/look/SidePanel";
import {
  achievementOrder,
  figureMeasure,
  sharedSeriesLabel,
  keyHeading,
  narrativeHeading,
  resultProgramme,
  resultStatus,
  resultTitles,
  showsVerdict,
  statementLead,
  technicalCooperation,
  verdictRepeated,
} from "./describe";
import { FigureSummary } from "./FigureChart";
import { FigureTable, MeasureTable } from "./SeriesTable";
import { ResultLink } from "./ResultLink";
import { Highlight } from "./Highlight";
import { useEntityFile } from "./entity-file";
import panelStyles from "@/components/look/panel.module.css";
import { VerdictLine } from "./TargetBar";
import { highlightParts, relatedResults } from "./text";
import { ReportRow } from "@/components/peacekeeping/Figure";
import pkStyles from "@/components/peacekeeping/peacekeeping.module.css";
import { WorldDots } from "./WorldDots";
import { resultWhere } from "./world";
import { resultShareUrl } from "./share";
import { BudgetSource, DocumentSource } from "./BudgetSource";
import styles from "./card.module.css";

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
    <p role="status" className={styles.panelSmall}>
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
            <p key={index} className={styles.proseHeading}>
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

/** The programme of the result, as a link under the title (C3): it
 * opens the programme in the side panel (`onOpen`), where the reader
 * finds its texts and all its results. "Programme DESA · Statistics" for
 * a subprogramme (the office, then the programme); for an office without
 * subprogrammes the office, "Programme Office of Legal Affairs (OLA)".
 * Without `onOpen` (outside the Results page): a plain link to the
 * Results page with `?programme=`. */
function ProgrammeLink({
  result,
  programme,
  onOpen,
}: {
  result: ExplorerResult;
  programme: ReturnType<typeof resultProgramme>;
  onOpen?: (level: { kind: "unit"; key: string }) => void;
}) {
  const key = programmeUnitKey(result);
  const { name, acronym } = programme;
  const content = (
    <>
      <span className={styles.fieldLabel}>Programme</span>{" "}
      <span className={styles.programmeLinkName}>
        {programme.unit?.subprogrammeId
          ? acronym
            ? `${acronym} · ${name}`
            : name
          : acronym
            ? `${name} (${acronym})`
            : name}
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
  return (
    <a
      href={withBasePath(
        `/secretariat/results/?programme=${encodeURIComponent(key)}`,
      )}
      className={styles.programmeLink}
    >
      {content}
    </a>
  );
}

/** Section 23: "What does it contribute to?", as the budget prints it in
 * the result heading, with a link to each result it names (on this site).
 * Each result opens in this panel
 * (`onOpenResultId`, the Results page); without it, a plain `?result=`
 * link. Nothing for other results. */
function Contribution({
  id,
  result,
  onOpenResultId,
}: {
  id: string;
  result: ExplorerResult;
  onOpenResultId?: (id: string) => void;
}) {
  const cooperation = technicalCooperation(result);
  if (!cooperation) return null;
  return (
    <PanelSection
      id={id}
      question="What does it contribute to?"
      hint={cooperation.lead}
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

/** The printed notes of the figure or table of the key value: they show
 * with it, and not again with the rest of that figure or table below. */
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
        <NoteText key={note} note={note} />
      ))}
    </div>
  );
}

/** One printed note. A footnote ("a The methodology …", its letter
 * marks a word of the figure's title) reads as one: "Footnote a" before
 * its text (owner, 21 Dec 2026). */
function NoteText({ note }: { note: string }) {
  const footnote = /^([a-z])\s+([\s\S]+)$/.exec(note);
  if (!footnote) return <p>{note}</p>;
  return (
    <p>
      <span className="font-medium">Footnote {footnote[1]}:</span> {footnote[2]}
    </p>
  );
}

/** All other results of the same subprogramme (or office without
 * subprogrammes), each a link by its title that opens that result in this
 * panel (owner, 17 Dec 2026: the whole list, not the first few). A
 * subprogramme printed in components (ECA's subregional offices) lists
 * the result's own component first, then the others (owner, 21 Dec 2026:
 * twenty results of five offices read as one list). */
function RelatedResults({
  result,
  results,
  query,
  onOpen,
}: {
  result: ExplorerResult;
  results: ExplorerResult[];
  query?: string | null;
  onOpen: (result: ExplorerResult) => void;
}) {
  const subprogramme = !programmeUnitKey(result).endsWith(":entity");
  const list = (entries: ExplorerResult[]) => (
    <ul className={styles.related}>
      {entries.map((entry) => (
        <li key={entry.id} data-nav-key={`result:${entry.id}`}>
          <ResultLink result={entry} query={query} onOpen={onOpen} />
        </li>
      ))}
    </ul>
  );
  // One list per component, the result's own first (then budget order).
  const groups = [
    ...Map.groupBy(results, (entry) => entry.component ?? null),
  ].sort(
    ([a], [b]) =>
      Number(b === (result.component ?? null)) -
      Number(a === (result.component ?? null)),
  );
  const grouped =
    new Set([result, ...results].map((entry) => entry.component ?? null)).size >
    1;
  return (
    <PanelSection
      question={`What else does this ${subprogramme ? "subprogramme" : entityNoun(result.reference.context.entity)} achieve?`}
      hint={`${results.length} more ${results.length === 1 ? "result" : "results"}`}
    >
      {grouped ? (
        <div className={styles.relatedGroups}>
          {groups.map(([component, entries]) => (
            <div key={component ?? ""}>
              <h4 className={styles.relatedGroupHead}>
                {component === (result.component ?? null)
                  ? `Also in ${component ?? "the subprogramme"}`
                  : (component ?? "Other results of the subprogramme")}
              </h4>
              {list(entries)}
            </div>
          ))}
        </div>
      ) : (
        list(results)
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
          {index === 0 && planned && (
            <span className={styles.statementLead}>{lead}: </span>
          )}
          <Highlight text={line} query={query} />
        </li>
      ))}
    </ul>
  );
}

/** "Who benefits, and where?": the map for places, then the field
 * "Where" with the place summary ("Global", "Chad and Gabon", "12
 * countries in Africa") and, for more than two places, their names (the
 * first four, then "See all"), then the field "Who benefits" with the
 * groups. "Where", not "Countries" (owner, 17 Dec 2026): some places are
 * territories or areas. Each field is "Label value" on one line, no colon
 * (design review, 18 Dec 2026). */
function WhoAndWhere({
  result,
  where,
}: {
  result: ExplorerResult;
  where: ReturnType<typeof resultWhere>;
}) {
  const [all, setAll] = useState(false);
  const names =
    where?.kind === "places" && where.codes.length > 2 ? where.names : [];
  return (
    <div className={styles.panelWhoText}>
      {where?.kind === "places" && (
        <WorldDots where={where} crop className={styles.panelMap} />
      )}
      {where && (
        <p>
          <span className={styles.fieldLabel}>Where</span>{" "}
          {where.kind === "global" ? "Global" : where.label}
          {names.length > 0 && (
            <> – {(all ? names : names.slice(0, 4)).join(", ")}</>
          )}
          {names.length > 4 && (
            <>
              {" "}
              <button
                type="button"
                aria-expanded={all}
                onClick={() => setAll(!all)}
              >
                {all ? "Show fewer" : `See all ${names.length}`}
              </button>
            </>
          )}
        </p>
      )}
      {result.beneficiaries.length > 0 && (
        <p>
          <span className={styles.fieldLabel}>Who benefits</span>{" "}
          {result.beneficiaries
            .map((group) => beneficiaryLabel(group))
            .join(", ")}
        </p>
      )}
    </div>
  );
}

type DetailBlocks = ReturnType<typeof resultDetailBlocks>;

/** The years that "over the years" shows, as a hint ("2023–2027"); null
 * for one year or none. */
function yearSpan({ figures, tables }: DetailBlocks) {
  const years = [
    ...tables.flatMap(({ cells }) => cells.map((cell) => cell.year)),
    ...figures.flatMap(({ entries }) =>
      entries.flatMap(({ highlight }) =>
        [...highlight.actual, ...highlight.planned].map((point) =>
          Math.floor(point.year),
        ),
      ),
    ),
  ];
  if (!years.length) return null;
  const first = Math.min(...years);
  const last = Math.max(...years);
  return first === last ? null : `${first}–${last}`;
}

/** Printed notes, one paragraph each (" | " joins them in the data). */
function Notes({ notes }: { notes?: string }) {
  if (!notes) return null;
  return (
    <div className={styles.figureNotes}>
      {notes.split(" | ").map((note) => (
        <NoteText key={note} note={note} />
      ))}
    </div>
  );
}

/** The series groups of one printed figure, each in the design of the
 * key figure (number, label, chart; owner, 21 Dec 2026: no second chart
 * in another look, no printed figure caption), on one scale when they
 * share a unit. */
function SeriesFigures({
  entries,
  domain,
  edition,
  query,
  lead,
}: {
  entries: DetailBlocks["figures"][number]["entries"];
  domain?: number;
  edition: number;
  query?: string | null;
  /** The label of the key figure above them (the same printed figure). */
  lead?: string;
}) {
  // What the series share is said once (above them, or in the key
  // figure's label); each chart names its own series (owner, 21 Dec
  // 2026: no long title repeated five times).
  const labels = sharedSeriesLabel(
    entries.map((entry) => entry.highlight.label),
    lead,
  );
  return (
    <>
      {labels && !lead && (
        <h4 className={styles.figureBlockHead}>{labels.shared}</h4>
      )}
      {entries.map((entry, index) => (
        <FigureSummary
          key={`${entry.name}-${index}`}
          figure={
            labels
              ? { ...entry.highlight, label: labels.own[index] }
              : entry.highlight
          }
          edition={edition}
          detail
          numbered={false}
          domain={domain}
          query={query}
        />
      ))}
    </>
  );
}

/** "Over the years" (E1, E2): every printed figure and table of the
 * result that the key value does not show. A figure: each series group
 * in the design of the key figure (SeriesFigures); a figure whose
 * categories are not years as a plain table under what it measures. A table: its rows year by year,
 * every year. The printed notes under each, unless they show with the
 * key value. */
function Details({
  blocks,
  edition,
  keySource,
  query,
}: {
  blocks: DetailBlocks;
  edition: number;
  keySource?: string;
  query?: string | null;
}) {
  const unnamed = blocks.tables
    .filter(({ cells }) => /^Table\s/i.test(cells[0].label))
    .map(({ table }) => table);
  return (
    <>
      {blocks.figures.map(({ figure, view, entries }) => (
        <section key={figure.label} className={styles.figureBlock}>
          {view.kind === "table" ? (
            <>
              <h4 className={styles.figureBlockHead}>
                {figureMeasure(figure)}
              </h4>
              <FigureTable
                figure={figure}
                reportedThrough={edition - 2}
                label={figureMeasure(figure)}
              />
            </>
          ) : (
            <SeriesFigures
              entries={entries}
              domain={view.domain}
              edition={edition}
              query={query}
            />
          )}
          {figure.label !== keySource && <Notes notes={figure.notes} />}
        </section>
      ))}
      {blocks.tables.map(({ table, cells }) => {
        const label = cells[0].label;
        // Several tables without a name of their own: numbered, so two
        // never look the same (Section 23).
        const at = unnamed.indexOf(table);
        const heading = !/^Table\s/i.test(label)
          ? formatBudgetHeading(label)
          : unnamed.length > 1
            ? `Performance measure ${at + 1} of ${unnamed.length}`
            : null;
        return (
          <section key={table.label} className={styles.figureBlock}>
            {/* No printed number ("Table 9.2") as a heading (owner, 21
                Dec 2026); a row label that says what the table measures
                stays. */}
            {heading && <h4 className={styles.figureBlockHead}>{heading}</h4>}
            <MeasureTable
              measures={cells}
              label={heading ?? "Year by year"}
              highlightYear={edition - 2}
            />
            {table.label !== keySource && <Notes notes={table.notes} />}
          </section>
        );
      })}
    </>
  );
}

/** The result text with its loading state and the note on joined Section
 * 23 titles. */
function ResultText({
  result,
  budget,
  query,
  also,
}: {
  result: ExplorerResult;
  budget: ReturnType<typeof useBudgetRecord>;
  query?: string | null;
  also: string[];
}) {
  return (
    <>
      {also.length > 0 && (
        // One budget record for several results (Section 23): the text
        // covers all of them.
        <PanelMeta className="mb-[var(--result-inside)]">
          The budget reports this result in one text with:{" "}
          {also.map(formatBudgetHeading).join("; ")}.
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
            No narrative text was extracted for this result; see the budget
            document.
          </PanelMeta>
        )
      ) : (
        <LoadState {...budget} />
      )}
    </>
  );
}

/** The result in the side panel. Header (solid area colour, as the
 * programme panel): the budget path (`trail`), the area, the title, then
 * the programme line where there is no path (C3) and the status.
 * Body, in this order (D4): the key value under a heading by format and
 * value (D1), with the budget's verdict for "performance and target"
 * results (D2) and, for those, the result text (D3); "over the years"
 * (every other figure and table, E); the result text under a heading by
 * format (D3); who benefits and where; what it contributes to (Section
 * 23); the other results of the subprogramme; the source.
 * `docked`, `handover`: passed to the SidePanel (one top for the panels
 * of the Results page; no slide-in between panels). */
type ResultDetailPanelProps = {
  result: ExplorerResult;
  context: SecretariatContext;
  edition: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus?: (event: Event) => void;
  /** The budget path above the area name (Part › Section › Office ›
   * Subprogramme). */
  trail?: ReactNode;
  /** The panel sits directly under the site header (SidePanel). */
  docked?: boolean;
  /** The panel replaces another panel: no slide-in (SidePanel). */
  handover?: boolean;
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
  /** Back to the panel before: a link at the start of the control row. */
  onBack?: () => void;
  /** The title of the panel Back goes to. */
  backLabel?: string;
};

/** The side panel of a result: a programme budget record, or a
 * peacekeeping result (version "With peacekeeping"). Two components, so a
 * switch between the kinds remounts the panel (their hooks differ). */
export function ResultDetailPanel(props: ResultDetailPanelProps) {
  return props.result.peacekeeping ? (
    <PeacekeepingResultDetail {...props} />
  ) : (
    <BudgetResultDetailPanel {...props} />
  );
}

function BudgetResultDetailPanel({
  result,
  context,
  edition,
  open,
  onOpenChange,
  onCloseAutoFocus,
  trail,
  docked,
  handover,
  query,
  related,
  onOpenResult,
  onOpenResultId,
  onOpenProgramme,
  onBack,
  backLabel,
}: ResultDetailPanelProps) {
  const status = resultStatus(result, edition);
  const programme = resultProgramme(result, context);
  const where = resultWhere(result.locations, context);
  const highlight = result.highlight;
  const titles = resultTitles(result);
  const budget = useBudgetRecord(result);
  const record = budget.record;
  const others =
    related && onOpenResult
      ? achievementOrder(relatedResults(result, related))
      : [];
  const baseId = `result-${useId().replace(/:/g, "")}`;
  // The printed format: of the loaded record, else the one its 2025
  // achievement names; null before the record loads for a result without
  // one (a plan format).
  const format = record?.part?.kind ?? result.achievement?.format ?? null;
  const allBlocks = record
    ? resultDetailBlocks(record, highlight, edition - 2)
    : null;
  // The other series of the key figure show with it, under the key value
  // (owner, 21 Dec 2026: countries at the top and cities far below read
  // as two things); "over the years" has the rest.
  const keyFigure =
    highlight?.kind === "figure"
      ? allBlocks?.figures.find(
          (block) =>
            block.figure.label === highlight.source &&
            block.view.kind === "series",
        )
      : undefined;
  const keyDomain =
    keyFigure?.view.kind === "series" ? keyFigure.view.domain : undefined;
  const blocks = allBlocks && {
    ...allBlocks,
    figures: allBlocks.figures.filter((block) => block !== keyFigure),
  };
  const hasDetails =
    !!blocks && blocks.figures.length + blocks.tables.length > 0;
  // "Performance and target": the text says what happened against the
  // target; it sits under the key value, no section of its own (D3).
  const textWithKey = !!highlight && format === "performance_and_target";
  const verdict =
    result.progress && showsVerdict(format) ? result.progress : null;
  const showVerdict =
    !!verdict &&
    !(
      textWithKey &&
      record &&
      verdictRepeated(verdict, record.narrative, readMoreAt)
    );

  // The panel stays mounted when it moves to another result: start the
  // new one at the top, with focus in the panel (not on a removed row).
  const body = useRef<HTMLDivElement>(null);
  const shownId = useRef(result.id);
  useEffect(() => {
    if (shownId.current === result.id) return;
    shownId.current = result.id;
    // The shell (the dialog) is the one scroller of the panel.
    body.current?.closest('[role="dialog"]')?.scrollTo({ top: 0 });
    body.current?.focus({ preventScroll: true });
  }, [result.id]);

  const offset = trail && !docked ? panelStyles.belowFilters : "";

  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      onCloseAutoFocus={onCloseAutoFocus}
      docked={docked}
      handover={handover}
      className={`${panelStyles.resultShell} ${panelStyles.programmeShell} ${offset}`}
      overlayClassName={`${panelStyles.resultOverlay} ${offset}`}
      beforeTitle={trail && <div className={styles.panelTrail}>{trail}</div>}
      dot={false}
      color={areaColor(result.priority, context)}
      style={areaStyle(result.priority, context)}
      // The area of work: context above the title, not a path step
      // (owner, 21 Dec 2026).
      eyebrow={areaShortName(result.priority, context)}
      title={
        <Highlight text={formatBudgetHeading(titles.title)} query={query} />
      }
      closeLabel="Close result"
      back={onBack ? { label: backLabel ?? "", onClick: onBack } : undefined}
      share={{
        label: "Copy link to this result",
        url: () => resultShareUrl(result.id, window.location),
      }}
      meta={
        <div className={styles.panelMetaLines}>
          {/* The path names the subprogramme; without one (a result
              panel outside the Results page) this line leads to it. */}
          {!trail && (
            <ProgrammeLink
              result={result}
              programme={programme}
              onOpen={onOpenProgramme}
            />
          )}
          {status.note && (
            <Pill tone="outline" icon={CircleDashed}>
              {status.note}
            </Pill>
          )}
        </div>
      }
    >
      <div
        ref={body}
        tabIndex={-1}
        className={`${styles.panel} ${styles.resultScale}`}
      >
        <PanelSections className={styles.resultSections}>
          {highlight && (
            <PanelSection
              id={`${baseId}-key`}
              question={keyHeading(format, highlight)}
            >
              <div className={styles.panelLead}>
                {highlight.kind === "figure" && (
                  <FigureSummary
                    figure={highlight}
                    edition={edition}
                    size="lg"
                    detail
                    query={query}
                    domain={keyDomain}
                  />
                )}
                {keyFigure && (
                  <SeriesFigures
                    entries={keyFigure.entries}
                    domain={keyDomain}
                    edition={edition}
                    query={query}
                    lead={
                      highlight.kind === "figure" ? highlight.label : undefined
                    }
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
                    {/* No "Target 2027" line under a 2025 statement
                        (owner, 21 Dec 2026): the table below shows every
                        year, 2027 too. */}
                  </>
                )}
                {showVerdict && verdict && (
                  // The budget's own verdict on the planned target (D2,
                  // D4): label and printed figures, no quote (T2; the
                  // citation above covers them). No target bar.
                  <VerdictLine
                    progress={verdict}
                    valueShown={highlight.kind === "figure"}
                    shownYear={highlight.year}
                  />
                )}
                {record && (
                  <HighlightNotes highlight={highlight} record={record} />
                )}
                <SourceNotes record={record} />
                {textWithKey && (
                  <ResultText
                    result={result}
                    budget={budget}
                    query={query}
                    also={titles.also}
                  />
                )}
              </div>
            </PanelSection>
          )}

          {hasDetails && record && blocks && (
            // The timelines and figures: the core of the result, high in
            // the panel and never behind a disclosure (owner, 10 Dec 2026).
            <PanelSection
              id={`${baseId}-measures`}
              question="How has it changed over the years?"
              hint={yearSpan(blocks)}
            >
              <div className={styles.panelDetails}>
                <Details
                  blocks={blocks}
                  edition={edition}
                  keySource={highlight?.source}
                  query={query}
                />
              </div>
            </PanelSection>
          )}

          {!textWithKey && (
            <PanelSection
              id={`${baseId}-text`}
              question={narrativeHeading(
                format,
                edition,
                programmeUnitKey(result).endsWith(":entity")
                  ? entityNoun(result.reference.context.entity)
                  : "subprogramme",
              )}
            >
              {!highlight && showVerdict && verdict && (
                // No key value (Figure 17.II: chart and text disagree):
                // the budget's verdict from the text stays.
                <div className="mb-[var(--result-inside)]">
                  <VerdictLine progress={verdict} />
                </div>
              )}
              {!highlight && <SourceNotes record={record} />}
              <ResultText
                result={result}
                budget={budget}
                query={query}
                also={titles.also}
              />
            </PanelSection>
          )}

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
              <WhoAndWhere key={result.id} result={result} where={where} />
            </PanelSection>
          )}

          <Contribution
            id={`${baseId}-contributes`}
            result={result}
            onOpenResultId={onOpenResultId}
          />

          {others.length > 0 && onOpenResult && (
            <RelatedResults
              key={result.id}
              result={result}
              results={others}
              query={query}
              onOpen={onOpenResult}
            />
          )}
        </PanelSections>
        <BudgetSource
          href={result.reference.source}
          edition={edition}
          of={result.id}
        />
      </div>
    </SidePanel>
  );
}

/** A peacekeeping result: an expected accomplishment of a mission's
 * budget report. The key figure (2024/25), every indicator of the
 * accomplishment (years on click), who and where, the mission's other
 * results; the report linked once. No budget record, no money. */
function PeacekeepingResultDetail({
  result,
  context,
  edition,
  open,
  onOpenChange,
  onCloseAutoFocus,
  trail,
  docked,
  handover,
  query,
  related,
  onOpenResult,
  onBack,
  backLabel,
}: ResultDetailPanelProps) {
  const info = result.peacekeeping!;
  const noun = entityNoun(result.reference.context.entity);
  const where = resultWhere(result.locations, context);
  const highlight = result.highlight;
  const page = /#page=(\d+)$/.exec(result.reference.source)?.[1];
  const others =
    related && onOpenResult
      ? related.filter((entry) => entry.id !== result.id)
      : [];
  const baseId = `result-${useId().replace(/:/g, "")}`;
  const leads = new Map(
    Object.entries(info.aims).map(([id, direction]) => [id, { direction }]),
  );
  const shown = info.indicators.filter((i) => !info.context.includes(i.id));
  const situation = info.indicators.filter((i) => info.context.includes(i.id));
  const offset = trail && !docked ? panelStyles.belowFilters : "";
  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      onCloseAutoFocus={onCloseAutoFocus}
      docked={docked}
      handover={handover}
      className={`${panelStyles.resultShell} ${panelStyles.programmeShell} ${offset}`}
      overlayClassName={`${panelStyles.resultOverlay} ${offset}`}
      beforeTitle={trail && <div className={styles.panelTrail}>{trail}</div>}
      dot={false}
      color={areaColor(result.priority, context)}
      style={areaStyle(result.priority, context)}
      eyebrow={areaShortName(result.priority, context)}
      title={<Highlight text={result.title} query={query} />}
      closeLabel="Close result"
      back={onBack ? { label: backLabel ?? "", onClick: onBack } : undefined}
      share={{
        label: "Copy link to this result",
        url: () => resultShareUrl(result.id, window.location),
      }}
      meta={
        <div className={styles.panelMetaLines}>
          <a
            className={styles.programmeLink}
            href={withBasePath(
              `/secretariat/peacekeeping/?mission=${info.mission.id}`,
            )}
          >
            <span className={styles.fieldLabel}>
              {info.mission.kind === "support-office" ? "Office" : "Mission"}
            </span>{" "}
            <span className={styles.programmeLinkName}>
              {info.mission.acronym} · {info.mission.place}
            </span>
            <ChevronRight aria-hidden className={styles.programmeLinkIcon} />
          </a>
        </div>
      }
    >
      <div className={`${styles.panel} ${styles.resultScale}`}>
        <PanelSections className={styles.resultSections}>
          {highlight?.kind === "figure" && (
            <PanelSection
              id={`${baseId}-key`}
              question={`What was achieved in ${highlight.actual.at(-1)?.period ?? "2024/25"}?`}
            >
              <div className={styles.panelLead}>
                <FigureSummary
                  figure={highlight}
                  edition={edition}
                  size="lg"
                  detail
                  query={query}
                />
              </div>
            </PanelSection>
          )}
          <PanelSection
            id={`${baseId}-measures`}
            question={`How does the ${noun} measure it?`}
            hint={`${info.component}`}
          >
            <ul className={pkStyles.reportRows}>
              {shown.map((indicator) => (
                <ReportRow
                  key={indicator.id}
                  indicator={indicator}
                  lead={leads.get(indicator.id)}
                />
              ))}
            </ul>
          </PanelSection>
          {situation.length > 0 && (
            <PanelSection
              id={`${baseId}-situation`}
              question="What is the situation?"
              hint={`Figures the ${noun} does not control`}
            >
              <ul className={pkStyles.reportRows}>
                {situation.map((indicator) => (
                  <ReportRow key={indicator.id} indicator={indicator} />
                ))}
              </ul>
            </PanelSection>
          )}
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
              <WhoAndWhere key={result.id} result={result} where={where} />
            </PanelSection>
          )}
          {others.length > 0 && onOpenResult && (
            <RelatedResults
              key={result.id}
              result={result}
              results={others}
              query={query}
              onOpen={onOpenResult}
            />
          )}
        </PanelSections>
        <DocumentSource
          href={result.reference.source}
          label={`Read the original in the ${noun}’s budget report`}
          place={
            page ? `${info.mission.symbol}, page ${page}` : info.mission.symbol
          }
        />
      </div>
    </SidePanel>
  );
}
