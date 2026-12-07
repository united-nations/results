"use client";

import { useId, useRef, useState } from "react";
import { CircleDashed, Globe, MapPin } from "lucide-react";
import { formatBudgetHeading } from "@/lib/budget-text";
import type { ExplorerResult } from "@/lib/result-explorer";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { cn } from "@/lib/utils";
import { areaStyle } from "@/components/look/area";
import { Pill } from "@/components/look/primitives";
import {
  achievementLabel,
  resultProgramme,
  resultStatus,
  resultTitles,
  statementLead,
  oictWhereText,
  statementSiteMadeText,
  statusSiteMadeText,
  technicalCooperation,
} from "./describe";
import { FigureSummary, figureSiteMadeText } from "./FigureChart";
import { Highlight } from "./Highlight";
import { ResultDetailPanel } from "./ResultDetailPanel";
import { resultWhere } from "./world";
import styles from "./card.module.css";

export type ResultCardProps = {
  result: ExplorerResult;
  context: SecretariatContext;
  /** Budget edition (VariantProps.edition): 2027 → "Achieved in 2025". */
  edition: number;
  /** Called on click instead of opening the built-in detail panel. */
  onOpen?: (result: ExplorerResult) => void;
  /** "sm": a compact card (smaller type, the number and its label without
   * a graphic), e.g. for the related results in the result panel. */
  size?: "sm" | "md" | "lg";
  /** "onPhoto": frosted card for use on a photo background. */
  tone?: "light" | "onPhoto";
  /** False hides the programme name in the footer, for places where a
   * heading already names the programme (the acronym and place stay). */
  showProgramme?: boolean;
  /** A short line under the fact, e.g. where a search matched text the
   * card does not show. */
  note?: string | null;
  /** The free-text search: its words are marked in the title, the fact
   * and the quoted part of the note, and in the built-in panel. */
  query?: string | null;
  className?: string;
};

/** Class for the list item of a card in a row grid (not masonry): the
 * title, fact and footer of the cards in one row line up (subgrid). */
export const resultRowCell = styles.rowCell;

/** A note with a quoted excerpt ("Match in the full text: “…”"): the
 * search words are marked in the quote only, not in the lead words. */
function NoteText({ note, query }: { note: string; query?: string | null }) {
  const quote = note.indexOf("“");
  if (quote < 0) return <Highlight text={note} query={query} />;
  return (
    <>
      {note.slice(0, quote)}
      <Highlight text={note.slice(quote)} query={query} />
    </>
  );
}

/** A result as a calm card: status and who it serves, the title, one real
 * figure or statement, and the programme and place. The card takes its
 * natural height. Opens the full result in a side panel. */
export function ResultCard({
  result,
  context,
  edition,
  onOpen,
  size = "md",
  tone = "light",
  showProgramme = true,
  note,
  query,
  className,
}: ResultCardProps) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const title = formatBudgetHeading(resultTitles(result).title);
  const status = resultStatus(result, edition);
  const programme = resultProgramme(result, context);
  const where = resultWhere(result.locations, context);
  const highlight = result.highlight;
  const PlaceIcon = where?.kind === "global" ? Globe : MapPin;
  const label = highlight ? achievementLabel(result) : null;
  const cooperation = technicalCooperation(result);

  return (
    <>
      <button
        ref={button}
        type="button"
        className={cn(styles.card, className)}
        data-size={size}
        data-tone={tone}
        data-highlight={highlight?.kind ?? "none"}
        style={areaStyle(result.priority, context)}
        aria-labelledby={`${id}-title`}
        aria-describedby={[
          status.note && `${id}-status`,
          `${id}-fact`,
          `${id}-meta`,
        ]
          .filter(Boolean)
          .join(" ")}
        onClick={() => (onOpen ? onOpen(result) : setOpen(true))}
      >
        {status.note && (
          <span className={styles.top}>
            <Pill id={`${id}-status`} tone="outline" icon={CircleDashed}>
              {status.note}
              <span className="sr-only">
                {" "}
                ({statusSiteMadeText(status.note)})
              </span>
            </Pill>
          </span>
        )}

        <span id={`${id}-title`} className={styles.title}>
          <Highlight text={title} query={query} />
        </span>

        <span id={`${id}-fact`} className={styles.fact}>
          {/* Site-made (C3, R8): the card picks and words the fact. Said
              to screen readers here; the panel that the card opens (by
              click, tap or keyboard) shows the same words. */}
          {highlight && (
            <span className="sr-only">
              {highlight.kind === "figure"
                ? figureSiteMadeText(highlight, false)
                : statementSiteMadeText(highlight, true)}{" "}
            </span>
          )}
          {label && <span className={styles.factLabel}>{label}</span>}
          {highlight?.kind === "figure" && (
            <FigureSummary
              figure={highlight}
              edition={edition}
              size={size}
              query={query}
            />
          )}
          {highlight?.kind === "statement" && (
            <span className={styles.statement}>
              <span className={styles.statementLead}>
                {statementLead(highlight)}:
              </span>{" "}
              <Highlight
                text={highlight.text.split("\n").join(" · ")}
                query={query}
              />
            </span>
          )}
          {result.verdict && size !== "sm" && (
            // The budget's own words on the planned target (D4), quoted
            // from the result text; the site sets no value against it.
            <span className={styles.verdict}>
              <span className="sr-only">The budget text says: </span>“
              {result.verdict}”
            </span>
          )}
          {result.sourceNote && size !== "sm" && (
            // Site text: the budget's chart and text disagree (the panel
            // gives the full note with its pages).
            <span className={styles.verdict} role="note">
              <span className="font-semibold">Note on the source:</span>{" "}
              {result.sourceNote}
            </span>
          )}
          {cooperation && (
            <span className={styles.cooperation}>{cooperation.text}</span>
          )}
          {note && (
            <span className={styles.note}>
              <NoteText note={note} query={query} />
            </span>
          )}
        </span>

        <span id={`${id}-meta`} className={styles.footer}>
          {showProgramme && (
            <span
              className={styles.programme}
              title={`${programme.name} · ${programme.entityName}`}
            >
              {programme.name}
            </span>
          )}
          <span className={styles.meta}>
            {programme.acronym && (
              <span className={styles.acronym}>{programme.acronym}</span>
            )}
            {where && (
              <span className={styles.where} title={oictWhereText(where)}>
                <PlaceIcon aria-hidden className={styles.placeIcon} />
                <span className={styles.whereText}>{where.label}</span>
                {/* The tooltip in words for screen readers (R8); the
                    panel shows the same note as visible text. */}
                <span className="sr-only"> ({oictWhereText(where)})</span>
              </span>
            )}
          </span>
        </span>
      </button>
      {!onOpen && open && (
        <ResultDetailPanel
          result={result}
          context={context}
          edition={edition}
          query={query}
          open={open}
          onOpenChange={setOpen}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            button.current?.focus();
          }}
        />
      )}
    </>
  );
}
