"use client";

import {
  categoryLabel,
  entityTitle,
  plainName,
  toneStyle,
} from "../system-orgs/model";
import { EntityLogo } from "../system-orgs/EntityCard";
import orgs from "../system-orgs/orgs.module.css";
import { highlightLabel } from "@/lib/system-results";
import { HighlightText } from "./HighlightText";
import { ReportLink } from "./ReportLink";
import { cardColor, type Card } from "./model";
import styles from "./system-results.module.css";

/** An organization: name and type, one 2024 highlight (labelled as such),
 * then, below a rule, its annual report. The name opens the side panel;
 * the whole card is its click target (the report link stays its own). */
export function EntityResultCard({
  card,
  onOpen,
}: {
  card: Card;
  onOpen: (code: string) => void;
}) {
  const { entity, results } = card;
  const color = cardColor(entity);
  const name = plainName(entity);
  const count = results.highlights2024.length;
  const lead = results.lead;
  const more = lead ? count - 1 : count;
  return (
    <article className={orgs.card} style={toneStyle(color)}>
      <span aria-hidden className={styles.cardBar} />
      <div className={orgs.cardHead}>
        <EntityLogo entity={entity} color={color} />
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
      <div className={styles.cardHighlight}>
        <span className={styles.blockLabel}>{highlightLabel}</span>
        {lead ? (
          <p className={styles.cardQuote}>
            {lead.department && (
              <span className={styles.department}>{lead.department}</span>
            )}
            <HighlightText record={lead} />
          </p>
        ) : (
          <p className={styles.noHighlights}>
            {count ? "Shown above." : "None compiled."}
          </p>
        )}
        {more > 0 && (
          <p className={styles.cardCount}>{more} more in the profile</p>
        )}
      </div>
      <ReportLink report={results.report} />
    </article>
  );
}
