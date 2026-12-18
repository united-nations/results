"use client";

import { useId, useRef, useState } from "react";
import {
  ArrowRight,
  CircleDashed,
  Globe,
  MapPin,
  MapPinOff,
} from "lucide-react";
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
  technicalCooperation,
} from "./describe";
import { FigureSummary } from "./FigureChart";
import { Highlight } from "./Highlight";
import { ResultDetailPanel } from "./ResultDetailPanel";
import { VerdictLine } from "./TargetBar";
import { resultReach } from "./world";
import { useReachPlace } from "./reach-place";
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
  featured?: boolean;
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
  featured = false,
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
  // The reach badge (every card): "Global", "No specific place", the
  // countries, or "Argentina + 4 others" under a country filter.
  const where = resultReach(result.locations, context, useReachPlace());
  const highlight = result.highlight;
  const PlaceIcon =
    where.kind === "global"
      ? Globe
      : where.kind === "none"
        ? MapPinOff
        : MapPin;
  // A plan-format result's value is a performance measure (D1). Figure
  // cards say so, with the year last; statement cards show no label, so
  // no card leads with a year after its title (owner, V8 M1). The panel
  // keeps the year in its question.
  const label =
    highlight?.kind === "figure" && achievementLabel(result)
      ? `Performance measure · ${result.achievement?.year}`
      : null;
  const cooperation = technicalCooperation(result);

  return (
    <>
      <button
        ref={button}
        type="button"
        className={cn(styles.card, featured && styles.featured, className)}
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
            </Pill>
          </span>
        )}

        <span id={`${id}-title`} className={styles.title}>
          <Highlight text={title} query={query} />
        </span>

        <span id={`${id}-fact`} className={styles.fact}>
          {!featured && label && (
            <span className={styles.factLabel}>{label}</span>
          )}
          {highlight?.kind === "figure" && (
            <FigureSummary
              figure={highlight}
              edition={edition}
              size={featured ? "sm" : size}
              numberSize={featured ? "lg" : undefined}
              query={query}
            />
          )}
          {highlight?.kind === "statement" && (
            <span className={styles.statement}>
              {/* No year in front of a 2025 statement (owner, 8 Dec 2026):
                  the page and the label above say the year. A planned
                  statement keeps "Target 2027:", which says what it is. */}
              {highlight.type === "planned" && (
                <>
                  <span className={styles.statementLead}>
                    {statementLead(highlight)}:
                  </span>{" "}
                </>
              )}
              <Highlight
                text={highlight.text.split("\n").join(" · ")}
                query={query}
              />
            </span>
          )}
          {result.progress && size !== "sm" && (
            // The budget's own verdict on the planned target (D4): mark,
            // label and the printed figures, no quote (T2). The big number
            // names the actual, so a figure card prints only the plan. No
            // target bar anywhere (owner, 18 Dec 2026).
            <VerdictLine
              progress={result.progress}
              valueShown={highlight?.kind === "figure"}
              shownYear={highlight?.year}
            />
          )}
          {result.sourceNote && size !== "sm" && (
            // Site text: the budget's chart and text disagree (the panel
            // gives the full note with its pages). No role: the card is a
            // button, whose content is plain text to assistive technology.
            <span className={styles.verdict}>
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

        {featured ? (
          <span id={`${id}-meta`} className={styles.featuredAction}>
            Click to see more <ArrowRight aria-hidden size={16} />
          </span>
        ) : (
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
              <span
                className={styles.where}
                data-reach={where.kind}
                title={oictWhereText(where) ?? undefined}
              >
                <PlaceIcon aria-hidden className={styles.placeIcon} />
                <span className={styles.whereText}>{where.label}</span>
                {/* The tooltip in words for screen readers (R8). */}
                {oictWhereText(where) && (
                  <span className="sr-only"> ({oictWhereText(where)})</span>
                )}
              </span>
            </span>
          </span>
        )}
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
