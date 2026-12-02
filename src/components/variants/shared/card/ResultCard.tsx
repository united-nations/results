"use client";

import { useId, useRef, useState } from "react";
import { CircleCheck, CircleDashed, Globe, MapPin } from "lucide-react";
import { formatBudgetHeading } from "@/lib/budget-text";
import type { ExplorerResult } from "@/lib/result-explorer";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { cn } from "@/lib/utils";
import { areaStyle } from "@/components/look/area";
import {
  beneficiaryLabel,
  beneficiaryShortLabel,
} from "@/components/look/beneficiary";
import { Pill } from "@/components/look/primitives";
import { resultProgramme, resultStatus, statementLead } from "./describe";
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
  className?: string;
};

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
  className,
}: ResultCardProps) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const title = formatBudgetHeading(result.title);
  const status = resultStatus(result, edition);
  const programme = resultProgramme(result, context);
  const where = resultWhere(result.locations, context);
  const highlight = result.highlight;
  const [firstGroup, ...otherGroups] = result.beneficiaries;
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
        aria-describedby={`${id}-status ${id}-fact ${id}-meta`}
        onClick={() => (onOpen ? onOpen(result) : setOpen(true))}
      >
        <span className={styles.top}>
          <Pill
            id={`${id}-status`}
            tone={status.achieved ? "solid" : "tint"}
            icon={status.achieved ? CircleCheck : CircleDashed}
          >
            {status.label}
          </Pill>
          {firstGroup && (
            <span
              className={styles.whoTag}
              title={result.beneficiaries.join("\n")}
            >
              <span className="sr-only">
                For {result.beneficiaries.map(beneficiaryLabel).join("; ")}.
              </span>
              <span aria-hidden className={styles.whoName}>
                {beneficiaryShortLabel(firstGroup)}
              </span>
              {otherGroups.length > 0 && (
                <span aria-hidden className={styles.whoMore}>
                  +{otherGroups.length}
                </span>
              )}
            </span>
          )}
        </span>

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
