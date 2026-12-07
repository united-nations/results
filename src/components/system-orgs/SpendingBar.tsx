"use client";

import { useEffect, useState } from "react";
import { srcAttrs } from "@/lib/sources/attrs";
import { money } from "./model";
import styles from "./orgs.module.css";

export type BarPart = {
  key: string;
  label: string;
  amount: number;
  color: string;
};

/** Share of a part, as the bar and its list show it. */
export const partShare = (amount: number, sum: number) => {
  const share = Math.round((amount / sum) * 100);
  return share >= 1 ? `${share}%` : "<1%";
};

/** The text of the whole bar for screen readers (its aria-label). */
export const barText = (title: string, parts: readonly BarPart[]) => {
  const sum = parts.reduce((total, part) => total + part.amount, 0);
  return `${title}: ${parts
    .map(
      (part) =>
        `${part.label} ${money(part.amount)} (${partShare(part.amount, sum)})`,
    )
    .join("; ")}`;
};

/** One spending breakdown as a thin stacked bar (low in the panel): its
 * title and largest part in one line, then the bar. The bar is one
 * keyboard stop (role="img", every part in its aria-label). Hover or
 * focus shows the list of all parts under the bar (the part under the
 * pointer marked); Escape hides the list and leaves the panel open. */
export function SpendingBar({
  title,
  label,
  parts,
  from,
  note,
}: {
  title: string;
  /** Name of the bar for screen readers ("Spending by goal, 2025"). */
  label: string;
  /** Largest first. */
  parts: readonly BarPart[];
  /** Sources overlay: the data the amounts come from. */
  from: string;
  note: string;
}) {
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const open = (focused || hovered) && !dismissed;
  const sum = parts.reduce((total, part) => total + part.amount, 0);

  /* Escape hides the list. The side panel (Radix Dialog) closes on an
   * Escape keydown that reaches the document, so this listens on the
   * window in the capture phase, before the document, and stops it. */
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setDismissed(true);
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () =>
      window.removeEventListener("keydown", onKey, { capture: true });
  }, [open]);

  if (!parts.length || sum <= 0) return null;
  const [largest] = parts;
  return (
    <div>
      <p className={styles.spendHead}>
        <span className={styles.spendTitle}>{title}</span>
        <span className={styles.spendTop}>
          Largest: {largest.label}, {partShare(largest.amount, sum)}
        </span>
      </p>
      {/* Pointer events on the wrapper, so the pointer can move from the
          bar onto the list and the list stays open (WCAG 1.4.13). */}
      <div
        className={styles.spendWrap}
        onMouseEnter={() => {
          setHovered(true);
          setDismissed(false);
        }}
        onMouseLeave={() => {
          setHovered(false);
          setActive(null);
          setDismissed(false);
        }}
      >
        {/* The focusable bar has a taller hit area than its thin track. */}
        <div
          role="img"
          tabIndex={0}
          aria-label={barText(label, parts)}
          className={styles.spendBar}
          onFocus={() => {
            setFocused(true);
            setDismissed(false);
          }}
          onBlur={() => {
            setFocused(false);
            setDismissed(false);
          }}
          {...srcAttrs("data", from, note)}
        >
          <span className={styles.spendTrack}>
            {parts.map((part) => (
              <span
                key={part.key}
                style={{ flexGrow: part.amount / sum, background: part.color }}
                data-active={active === part.key || undefined}
                onMouseEnter={() => setActive(part.key)}
              />
            ))}
          </span>
        </div>
        {open && (
          // The aria-label of the bar says the same; this is for the eye.
          <ul aria-hidden className={styles.spendParts}>
            {parts.map((part) => (
              <li
                key={part.key}
                data-active={active === part.key || undefined}
                data-dim={(active && active !== part.key) || undefined}
                onMouseEnter={() => setActive(part.key)}
              >
                <span
                  className={styles.legendDot}
                  style={{ background: part.color }}
                />
                <span className="min-w-0 flex-1">{part.label}</span>
                <span className="tabular-nums">
                  {money(part.amount)} · {partShare(part.amount, sum)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
