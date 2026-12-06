"use client";

/* eslint-disable @next/next/no-img-element -- Official goal artwork. */
import { withBasePath } from "@/lib/paths";
import {
  entityColor,
  entityTitle,
  goalColors,
  snapshot,
  toneStyle,
} from "../system-orgs/model";
import { EntityLogo } from "../system-orgs/EntityCard";
import { HighlightText } from "./HighlightText";
import type { Quote } from "./model";
import styles from "./system-results.module.css";

/** One 2024 highlight: the sentence in large light type, the Goal artwork
 * of the organization's largest Goal, and who said it. Opens the
 * organization's panel when it has a card. */
export function HighlightCard({
  quote,
  onOpen,
}: {
  quote: Quote;
  onOpen: (code: string) => void;
}) {
  const { record, card } = quote;
  const goal = card
    ? snapshot.goals.find((item) => item.number === card.entity.primarySdg)
    : undefined;
  const color = card ? entityColor(card.entity) : goalColors[0];
  const who = card ? entityTitle(card.entity) : quote.name;
  return (
    <article
      className={styles.quote}
      style={toneStyle(color)}
      data-open={card ? "" : undefined}
    >
      {goal?.icon && (
        <img
          src={withBasePath(goal.icon)}
          alt=""
          width={72}
          height={72}
          loading="lazy"
          className={styles.quoteArt}
        />
      )}
      <p className={styles.quoteText}>
        <HighlightText record={record} />
      </p>
      <footer className={styles.quoteFoot}>
        {card && <EntityLogo entity={card.entity} size="sm" />}
        <span className="min-w-0">
          {card ? (
            <button
              type="button"
              className={`${styles.quoteOpen} ${styles.quoteWho}`}
              onClick={() => onOpen(card.entity.code)}
              aria-haspopup="dialog"
            >
              {who}
              {record.department ? ` · ${record.department}` : ""}
            </button>
          ) : (
            <span className={styles.quoteWho}>{who}</span>
          )}
          <span className="block">2024 annual report</span>
        </span>
      </footer>
    </article>
  );
}
