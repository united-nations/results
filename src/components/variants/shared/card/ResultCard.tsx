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
  resultProgramme,
  resultStatus,
  resultTitles,
  statementLead,
} from "./describe";
import { FigureSummary } from "./FigureChart";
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
  size?: "md" | "lg";
  /** "onPhoto": frosted card for use on a photo background. */
  tone?: "light" | "onPhoto";
  /** False hides the programme name in the footer, for places where a
   * heading already names the programme (the acronym and place stay). */
  showProgramme?: boolean;
  /** A short line under the fact, e.g. where a search matched text the
   * card does not show. */
  note?: string | null;
  className?: string;
};

/** Class for the list item of a card in a row grid (not masonry): the
 * title, fact and footer of the cards in one row line up (subgrid). */
export const resultRowCell = styles.rowCell;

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
            </Pill>
          </span>
        )}

        <span id={`${id}-title`} className={styles.title}>
          {title}
        </span>

        <span id={`${id}-fact`} className={styles.fact}>
          {highlight?.kind === "figure" && (
            <FigureSummary figure={highlight} edition={edition} size={size} />
          )}
          {highlight?.kind === "statement" && (
            <span className={styles.statement}>
              <span className={styles.statementLead}>
                {statementLead(highlight)}:
              </span>{" "}
              {highlight.text.split("\n").join(" · ")}
            </span>
          )}
          {note && <span className={styles.note}>{note}</span>}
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
              <span
                className={styles.where}
                title={
                  where.kind === "places" ? where.names.join("; ") : undefined
                }
              >
                <PlaceIcon aria-hidden className={styles.placeIcon} />
                <span className={styles.whereText}>{where.label}</span>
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
