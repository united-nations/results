"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import {
  budgetDocumentHref,
  pageText,
  type BudgetCitation,
  type OriginalBlock,
} from "@/lib/budget-citation";
import { cn } from "@/lib/utils";
import styles from "./card.module.css";

/** The pages of a citation, each a link into the PDF: "p. 15",
 * "pp. 15–16". */
function Pages({ citation }: { citation: BudgetCitation }) {
  const { pages, symbol } = citation;
  if (!pages.length) return null;
  const link = (page: number) => (
    <a
      key={page}
      href={budgetDocumentHref(symbol, page)}
      target="_blank"
      rel="noreferrer"
      className={styles.citeLink}
      aria-label={`${symbol}, page ${page} (opens the PDF in a new tab)`}
    >
      {page}
    </a>
  );
  return pages.length === 1 ? (
    <>p. {link(pages[0])}</>
  ) : (
    <>
      pp. {link(pages[0])}–{link(pages.at(-1)!)}
    </>
  );
}

/** One printed block, verbatim: white space as printed (the tab after a
 * paragraph number, line breaks between table rows), then its Word
 * footnotes. */
function OriginalLine({ block }: { block: OriginalBlock }) {
  return (
    <>
      <p className={styles.originalText} data-role={block.role}>
        {block.raw}
      </p>
      {block.footnotes &&
        block.footnotes.split(" | ").map((note) => (
          <p key={note} className={styles.originalNote}>
            {note}
          </p>
        ))}
    </>
  );
}

/** The source line of a block of budget text (C2): "A/81/6 (Sect. 30),
 * paras 30.49–30.50, p. 15", the page linked to the PDF, and a "Show
 * original" button that opens the text as printed (paragraph numbers,
 * "(a)" markers, note letters and notes; no edits). `extra`: more
 * printed matter for the original view (e.g. the values of a figure as
 * printed). */
export function SourceCitation({
  citation,
  original,
  originalFrom,
  extra,
  className,
}: {
  citation: BudgetCitation;
  original?: readonly OriginalBlock[];
  /** Where the original text comes from when it is not the text as
   * printed (R9), shown above it: "Text from the Word version of A/81/6
   * (Sect. 3)/Add.2 …". */
  originalFrom?: string;
  extra?: ReactNode;
  className?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const hasOriginal = !!original?.length;
  return (
    <div className={cn(styles.cite, className)}>
      <p className={styles.citeLine}>
        {/* One inline run of text, links inside it: the spaces after the
            commas and after "p." stay (they would be lost at the edges of
            flex items). */}
        <span>
          {citation.symbol}
          {citation.locator && `, ${citation.locator}`}
          {citation.pages.length > 0 && ", "}
          <Pages citation={citation} />
          {!citation.pages.length && citation.missReason && (
            <span data-miss-reason={citation.missReason}>
              , page not located
            </span>
          )}
        </span>
        {hasOriginal && (
          <button
            type="button"
            className={styles.citeToggle}
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "Hide original" : "Show original"}
            <ChevronDown
              aria-hidden
              className={open ? "size-3.5 rotate-180" : "size-3.5"}
            />
          </button>
        )}
      </p>
      {hasOriginal && (
        <div
          id={id}
          role="region"
          aria-label={`Original text, ${citation.symbol}${citation.locator ? `, ${citation.locator}` : ""}${citation.pages.length ? `, ${pageText(citation.pages)}` : ""}`}
          hidden={!open}
          className={styles.original}
        >
          {open && (
            <>
              {originalFrom && (
                <p className={styles.originalNote}>{originalFrom}</p>
              )}
              {original!.map((block, index) => (
                <OriginalLine key={index} block={block} />
              ))}
              {extra}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** A visible, quiet line on text the site makes from the budget (C3,
 * R8): "Chosen and labelled by this site from Figure 30.VIII." Plain
 * text, so keyboard, touch and screen-reader users get it too (no
 * tooltip). */
export function SiteMade({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <span className={cn(styles.siteMade, className)}>{children}</span>;
}
