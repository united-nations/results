"use client";

import { entityTitle, toneStyle } from "../system-orgs/model";
import { EntityLogo } from "../system-orgs/EntityCard";
import { HighlightText } from "./HighlightText";
import { cardColor, type Quote } from "./model";
import styles from "./system-results.module.css";

/** One 2024 highlight of the strip: the sentence in large light type on
 * the colour of the organization's type, and who it is about. Opens the
 * organization's panel. */
export function HighlightCard({
  quote,
  onOpen,
}: {
  quote: Quote;
  onOpen: (code: string) => void;
}) {
  const { record, card } = quote;
  const color = cardColor(card.entity);
  return (
    <article className={styles.quote} style={toneStyle(color)} data-open="">
      <p className={styles.quoteText}>
        <HighlightText record={record} />
      </p>
      <footer className={styles.quoteFoot}>
        <EntityLogo entity={card.entity} size="sm" color={color} />
        <span className="min-w-0">
          <button
            type="button"
            className={`${styles.quoteOpen} ${styles.quoteWho}`}
            onClick={() => onOpen(card.entity.code)}
            aria-haspopup="dialog"
          >
            {entityTitle(card.entity)}
            {record.department ? ` · ${record.department}` : ""}
          </button>
          <span className="block">2024 annual report</span>
        </span>
      </footer>
    </article>
  );
}
