"use client";

import type { CSSProperties } from "react";
import { typography } from "@un-eosg/ui/typography";
import { BudgetResultPreview } from "@/components/BudgetResultPreview";
import { HierarchyCategoryLabel } from "@/components/HierarchyCategoryLabel";
import { ResultThumbnail } from "@/components/ResultThumbnail";
import styles from "@/components/ResultCard.module.css";
import { formatBudgetHeading } from "@/lib/budget-text";
import type { ExplorerResult } from "@/lib/result-explorer";
import { displayLocationCodes } from "@/lib/result-location-coverage";
import {
  entityLabel,
  resultKindLabel,
  shortEntityName,
  type ProgrammeUnit,
} from "../shared/units";

function locationLabel(locations: ExplorerResult["locations"]) {
  if (locations === "global") return "Global reach";
  if (!locations?.length) return null;
  const count = new Set(displayLocationCodes(locations)).size;
  if (!count) return null;
  return `${count} ${count === 1 ? "location" : "locations"}`;
}

/** A result card whose metadata names the programme, not only the entity
 * acronym, and says in plain words whether the result is achieved or planned. */
export function ChapterResultCard({
  result,
  unit,
  edition,
  showProgramme = true,
}: {
  result: ExplorerResult;
  unit?: ProgrammeUnit;
  edition: number;
  showProgramme?: boolean;
}) {
  const title = formatBudgetHeading(result.title);
  const entity = result.reference.context.entity;
  // C4: short programme or office name, always followed by the acronym.
  const name = unit
    ? unit.subprogrammeId
      ? unit.name
      : shortEntityName(unit.name)
    : shortEntityName(entity.name);
  const acronym = entityLabel(entity);
  const programme = acronym === name ? name : `${name} · ${acronym}`;
  const programmeTitle = unit?.subprogrammeId
    ? `${unit.name} · ${entity.name}`
    : entity.name;
  const facts = [
    resultKindLabel(result, edition),
    locationLabel(result.locations),
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <BudgetResultPreview
      summary={result.reference}
      edition={edition}
      trigger={
        <button
          type="button"
          aria-label={title}
          className={styles.card}
          style={
            {
              // Neutral, like the other new views: no colour coding (C5).
              "--tile-color": "var(--muted-foreground)",
            } as CSSProperties
          }
        >
          <span className={styles.content}>
            <span
              className={`${typography.body} font-normal break-words text-foreground`}
            >
              {title}
              <HierarchyCategoryLabel category="Result" />
            </span>
            <span className={styles.footer}>
              {result.thumbnail && (
                <span className={styles.thumbnail} aria-hidden="true">
                  <ResultThumbnail data={result.thumbnail} />
                </span>
              )}
              <span className={`${typography.caption} ${styles.metadata}`}>
                {showProgramme && (
                  <span className="block truncate" title={programmeTitle}>
                    {programme}
                  </span>
                )}
                <span className="block truncate">{facts}</span>
              </span>
            </span>
          </span>
        </button>
      }
    />
  );
}
