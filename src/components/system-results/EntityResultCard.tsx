"use client";

import { cn } from "@/lib/utils";
import {
  categoryLabel,
  entityColor,
  entityTitle,
  plainName,
  toneStyle,
} from "../system-orgs/model";
import { EntityLogo, GoalSplitBar } from "../system-orgs/EntityCard";
import orgs from "../system-orgs/orgs.module.css";
import { HighlightText } from "./HighlightText";
import { ReportLink } from "./ReportLink";
import type { Card } from "./model";
import styles from "./system-results.module.css";

/** An organization: name, its first 2024 highlight, the number of
 * highlights and its annual report. The name opens the side panel; the
 * whole card is its click target (the report link stays its own). */
export function EntityResultCard({
  card,
  onOpen,
}: {
  card: Card;
  onOpen: (code: string) => void;
}) {
  const { entity, results } = card;
  const name = plainName(entity);
  const first = results.highlights2024[0];
  const count = results.highlights2024.length;
  return (
    <article className={orgs.card} style={toneStyle(entityColor(entity))}>
      <GoalSplitBar entity={entity} className={orgs.cardBar} />
      <div className={orgs.cardHead}>
        <EntityLogo entity={entity} />
        <div className="min-w-0">
          <h3 className={orgs.cardTitle}>
            <button
              type="button"
              className={orgs.cardOpen}
              onClick={() => onOpen(entity.code)}
              aria-haspopup="dialog"
            >
              {entityTitle(entity)}
            </button>
          </h3>
          {name !== entityTitle(entity) && (
            <p className={orgs.cardName}>{name}</p>
          )}
        </div>
      </div>
      <p className={styles.cardKind}>{categoryLabel(entity.category)}</p>
      {first ? (
        <div className="flex flex-col gap-2">
          <p className={styles.cardQuote}>
            {first.department && (
              <span className={styles.department}>{first.department}</span>
            )}
            <HighlightText record={first} />
          </p>
          <p className={styles.cardCount}>
            <strong>{count}</strong> {count === 1 ? "highlight" : "highlights"}{" "}
            · 2024 annual report
            {results.departmentReports.length > 0 ? "s" : ""}
          </p>
        </div>
      ) : (
        <p className={cn(styles.noHighlights)}>No highlights compiled.</p>
      )}
      <ReportLink report={results.report} />
    </article>
  );
}
